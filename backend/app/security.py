from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import get_auth_secret

TOKEN_TTL_SECONDS = 60 * 60 * 8  # 8 hours clinic shift session
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str, salt: Optional[str] = None) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random 16-byte salt."""
    used_salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), used_salt.encode("utf-8"), 120_000)
    return f"{used_salt}${dk.hex()}"


# Precomputed dummy hash so invalid-email logins spend the exact same CPU time
DUMMY_PASSWORD_HASH = hash_password("dummy-timing-shield-password")


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time password verification against stored salt$digest."""
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    candidate = hash_password(password, salt=salt)
    return hmac.compare_digest(candidate, f"{salt}${expected_hex}")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(
    user_id: int,
    email: str,
    full_name: str,
    role: str,
    doctor_id: Optional[str] = None,
) -> str:
    """Create a signed HMAC-SHA256 bearer token with unique jti for revocation."""
    secret = get_auth_secret()
    header = _b64url_encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8")
    )
    now = int(time.time())
    payload_dict = {
        "sub": str(user_id),
        "jti": secrets.token_hex(16),
        "email": email,
        "name": full_name,
        "role": role,
        "doctor_id": doctor_id,
        "iat": now,
        "exp": now + TOKEN_TTL_SECONDS,
    }
    payload = _b64url_encode(json.dumps(payload_dict, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, object]:
    """Verify signature, expiration, and revocation of a bearer token."""
    secret = get_auth_secret()
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Malformed authentication token")
    header, payload, sig_b64 = parts
    signing_input = f"{header}.{payload}".encode("ascii")
    expected_sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token encoding") from exc
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token signature")
    try:
        claims = json.loads(_b64url_decode(payload).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload") from exc
    if int(claims.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired, please sign in again")

    jti = str(claims.get("jti", ""))
    sub = str(claims.get("sub", ""))
    from .db import get_connection

    with get_connection() as db:
        if jti:
            revoked = db.fetchone("SELECT jti FROM revoked_tokens WHERE jti = ?", (jti,))
            if revoked:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Session was signed out or revoked. Please sign in again.",
                )
        if sub.isdigit():
            user_row = db.fetchone("SELECT is_active FROM users WHERE id = ?", (int(sub),))
            if not user_row or int(user_row.get("is_active", 1)) != 1:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Account access has been deactivated. Contact clinic reception.",
                )
    return claims


def create_guest_cancel_token(booking_code: str, patient_email: str) -> str:
    """Create a deterministic HMAC proof so guest browsers can self-cancel only their own bookings."""
    secret = get_auth_secret()
    msg = f"{booking_code.upper()}:{patient_email.strip().lower()}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def verify_guest_cancel_token(booking_code: str, patient_email: str, token: str) -> bool:
    expected = create_guest_cancel_token(booking_code, patient_email)
    return hmac.compare_digest(expected, token.strip())


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[dict[str, object]]:
    """Return decoded claims if Bearer header is present, otherwise None."""
    if not credentials or not credentials.credentials:
        return None
    return decode_access_token(credentials.credentials)


async def get_current_user(
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> dict[str, object]:
    """Require an authenticated user."""
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return user


async def require_staff_or_doctor(
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, object]:
    """Require DOCTOR, STAFF, or ADMIN role."""
    if user.get("role") not in {"DOCTOR", "STAFF", "ADMIN"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff, specialist, or administrator credentials required for this workspace",
        )
    return user


async def require_staff_or_admin(
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, object]:
    """Require STAFF or ADMIN role."""
    if user.get("role") not in {"STAFF", "ADMIN"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Reception staff or administrator credentials required.",
        )
    return user


async def require_admin(
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, object]:
    """Require ADMIN role strictly."""
    if user.get("role") != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator authorization is required for this clinic governance action.",
        )
    return user


def mask_phone(phone: str) -> str:
    """Mask middle digits of a Myanmar phone number for privacy until explicitly revealed."""
    digits = "".join(ch for ch in phone if ch.isdigit() or ch == "+")
    if len(digits) <= 6:
        return "••••••"
    return f"{digits[:3]} •••• {digits[-4:]}"


def get_client_ip(request: Request) -> str:
    """Extract client IP safely (uses direct socket host by default to prevent spoofed X-Forwarded-For bypass)."""
    if request.client and request.client.host:
        return request.client.host
    return "local"


def is_loopback_client(request: Request) -> bool:
    host = get_client_ip(request)
    return host in {"127.0.0.1", "::1", "localhost", "testclient"}


class SlidingWindowRateLimiter:
    """Thread-safe sliding-window rate limiter against DDoS/burst floods."""

    def __init__(self, max_requests: int = 12, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> tuple[bool, int, int]:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            recent = [ts for ts in self._hits.get(key, []) if ts > cutoff]
            if len(recent) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - recent[0])))
                self._hits[key] = recent
                return False, 0, retry_after
            recent.append(now)
            self._hits[key] = recent
            remaining = max(0, self.max_requests - len(recent))
            return True, remaining, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class LoginBruteForceGuard:
    """Progressive lockout guard protecting Staff, Doctor, and Patient logins."""

    def __init__(self, max_failures: int = 5, window_seconds: int = 900, lockout_seconds: int = 900) -> None:
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self._failures: dict[str, list[float]] = {}
        self._locked_until: dict[str, float] = {}
        self._lock = threading.Lock()

    def _keys(self, email: str, ip: str) -> tuple[str, str]:
        return f"acct:{email.lower()}", f"ip_acct:{ip}:{email.lower()}"

    def ensure_not_locked(self, email: str, ip: str) -> None:
        now = time.monotonic()
        with self._lock:
            for key in self._keys(email, ip):
                until = self._locked_until.get(key, 0.0)
                if until > now:
                    mins = max(1, int((until - now) // 60) + 1)
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail=f"Too many failed sign-in attempts. Please retry in {mins} minute(s).",
                    )

    def record_failure(self, email: str, ip: str) -> bool:
        """Record a failed login attempt; returns True if lockout was newly triggered."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        triggered = False
        with self._lock:
            for key in self._keys(email, ip):
                recent = [ts for ts in self._failures.get(key, []) if ts > cutoff]
                recent.append(now)
                self._failures[key] = recent
                if len(recent) >= self.max_failures:
                    self._locked_until[key] = now + self.lockout_seconds
                    triggered = True
        return triggered

    def clear(self, email: str, ip: str) -> None:
        with self._lock:
            for key in self._keys(email, ip):
                self._failures.pop(key, None)
                self._locked_until.pop(key, None)

    def reset_all(self) -> None:
        with self._lock:
            self._failures.clear()
            self._locked_until.clear()
