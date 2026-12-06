from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Any, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials

from . import db as db_mod
from .catalog import (
    CLINIC_INFO,
    DOCTORS_BY_ID,
    DOCTORS_CATALOG,
    next_seven_mmt_dates,
    now_mmt,
    slot_start_mmt,
)
from .config import allow_demo_login, get_cors_origins, get_env, is_production
from .db import (
    WRITE_LOCK,
    append_audit_log,
    generate_booking_code,
    get_connection,
    init_db,
    is_integrity_error,
    upsert_blocked_slot,
)
from .schemas import (
    AppointmentOut,
    AuditLogEntry,
    AuthResponse,
    BlockSlotRequest,
    CancelAppointmentRequest,
    ClinicMeta,
    CompleteAppointmentRequest,
    CreateAppointmentRequest,
    DemoLoginRequest,
    DoctorOut,
    DoctorsDirectoryResponse,
    LoginRequest,
    RegisterRequest,
    RescheduleAppointmentRequest,
    RevealPhoneResponse,
    SecurityStatusResponse,
    SlotOut,
    StaffKPIs,
    StaffScheduleResponse,
    StaffScheduleRow,
    UnblockSlotRequest,
    UserProfile,
    WalkInAppointmentRequest,
)
from .security import (
    DUMMY_PASSWORD_HASH,
    LoginBruteForceGuard,
    SlidingWindowRateLimiter,
    bearer_scheme,
    create_access_token,
    create_guest_cancel_token,
    decode_access_token,
    get_client_ip,
    get_current_user,
    get_optional_user,
    hash_password,
    is_loopback_client,
    mask_phone,
    require_staff_or_doctor,
    verify_guest_cancel_token,
    verify_password,
)

MAX_REQUEST_BODY_BYTES = 64 * 1024  # 64 KB cap to prevent oversized payload floods

global_rate_limiter = SlidingWindowRateLimiter(max_requests=120, window_seconds=60)
auth_rate_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60)
booking_rate_limiter = SlidingWindowRateLimiter(max_requests=15, window_seconds=60)
login_guard = LoginBruteForceGuard(max_failures=5, window_seconds=900, lockout_seconds=900)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Royal Care Clinic API",
    description="Mandalay specialist clinic scheduling, atomic slot locking, and hardened staff operations API.",
    version="2.0.0",
    docs_url=None if is_production() else "/docs",
    redoc_url=None if is_production() else "/redoc",
    openapi_url=None if is_production() else "/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_shield_middleware(request: Request, call_next):
    # 1. Payload size cap against body flood / memory DoS
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_REQUEST_BODY_BYTES:
                return JSONResponse(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    content={"detail": "Request payload exceeds 64 KB security limit."},
                )
        except ValueError:
            return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})

    # 2. Global per-IP DDoS/burst rate limiting on /api/*
    path = request.url.path
    client_ip = get_client_ip(request)
    rate_headers: dict[str, str] = {}
    if path.startswith("/api/"):
        allowed, remaining, retry_after = global_rate_limiter.check(f"global:{client_ip}")
        rate_headers["X-RateLimit-Limit"] = str(global_rate_limiter.max_requests)
        rate_headers["X-RateLimit-Remaining"] = str(remaining)
        if not allowed:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(retry_after), **rate_headers},
                content={"detail": "Rate limit exceeded. Please wait before sending more requests."},
            )

    try:
        response = await call_next(request)
    except Exception:
        # Never expose raw stack traces or SQL internals to callers
        response = JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An internal clinic server error occurred."},
        )

    # 3. Hardened Security Headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["X-XSS-Protection"] = "0"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'"
    if path.startswith("/api/auth/") or path.startswith("/api/staff/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    for hk, hv in rate_headers.items():
        response.headers[hk] = hv
    return response


def _row_to_appointment(
    row: dict[str, Any],
    *,
    mask_patient_phone: bool = False,
    include_cancel_token: bool = False,
) -> AppointmentOut:
    doc = DOCTORS_BY_ID[row["doctor_id"]]
    current = now_mmt()
    slot_dt = slot_start_mmt(str(row["slot_date"]), str(row["slot_time"]))
    can_self_cancel = row["status"] == "BOOKED" and (slot_dt - current) >= timedelta(hours=2)
    phone_val = mask_phone(str(row["patient_phone"])) if mask_patient_phone else str(row["patient_phone"])
    c_token = (
        create_guest_cancel_token(str(row["booking_code"]), str(row["patient_email"]))
        if include_cancel_token
        else None
    )
    return AppointmentOut(
        id=int(row["id"]),
        booking_code=str(row["booking_code"]),
        doctor_id=str(row["doctor_id"]),
        doctor_name=str(doc["name"]),
        doctor_specialty=str(doc["specialty"]),
        doctor_credentials=str(doc["credentials"]),
        room_number=str(doc["room_number"]),
        fee_mmk=int(doc["fee_mmk"]),  # type: ignore[arg-type]
        slot_date=str(row["slot_date"]),
        slot_time=str(row["slot_time"]),
        visit_mode=row["visit_mode"],
        status=row["status"],
        patient_name=str(row["patient_name"]),
        patient_phone=phone_val,
        patient_email=str(row["patient_email"]),
        reason=str(row["reason"]),
        clinical_note=str(row["clinical_note"] or ""),
        cancel_reason=str(row["cancel_reason"] or ""),
        is_walk_in=bool(row["is_walk_in"]),
        created_at=str(row["created_at"]),
        updated_at=str(row["updated_at"]),
        can_self_cancel=can_self_cancel,
        cancel_token=c_token,
    )


def _enforce_doctor_scope(user: dict[str, object], target_doctor_id: str, db: db_mod.DbSession) -> None:
    """Prevent horizontal privilege escalation: a DOCTOR may only access their own schedule."""
    if user.get("role") == "DOCTOR":
        own_doc = str(user.get("doctor_id") or "")
        if not own_doc or target_doctor_id != own_doc:
            append_audit_log(
                db,
                actor_email=str(user.get("email", "")),
                actor_name=str(user.get("name", "")),
                actor_role="DOCTOR",
                action="UNAUTHORIZED_ACCESS_ATTEMPT",
                target_ref=target_doctor_id,
                details=f"Blocked cross-specialist access attempt by doctor {own_doc}",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors may only manage their own specialist schedule.",
            )


def _compute_slots_for_doctor(
    db: db_mod.DbSession,
    doctor: dict[str, object],
    target_date: str,
    current_mmt_dt,
) -> tuple[list[SlotOut], int]:
    """Compute public availability statuses for a doctor on a given MMT date (zero PII)."""
    doc_id = str(doctor["id"])
    daily_slots: list[str] = list(doctor["daily_slots"])  # type: ignore[arg-type]

    booked_rows = db.fetchall(
        """
        SELECT slot_time FROM appointments
        WHERE doctor_id = ? AND slot_date = ? AND status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW')
        """,
        (doc_id, target_date),
    )
    booked_set = {str(r["slot_time"]) for r in booked_rows}

    blocked_rows = db.fetchall(
        """
        SELECT slot_time, reason FROM blocked_slots
        WHERE doctor_id = ? AND slot_date = ?
        """,
        (doc_id, target_date),
    )
    blocked_map = {str(r["slot_time"]): str(r["reason"]) for r in blocked_rows}

    today_str = current_mmt_dt.strftime("%Y-%m-%d")
    now_hhmm = current_mmt_dt.strftime("%H:%M")

    raw_states: list[tuple[str, str, Optional[str]]] = []
    open_count = 0
    for slot_t in daily_slots:
        if slot_t in booked_set:
            raw_states.append((slot_t, "BOOKED", None))
        elif slot_t in blocked_map:
            raw_states.append((slot_t, "BLOCKED", blocked_map[slot_t]))
        elif target_date == today_str and slot_t <= now_hhmm:
            raw_states.append((slot_t, "BLOCKED", "Clinic session elapsed"))
        else:
            open_count += 1
            raw_states.append((slot_t, "OPEN", None))

    slots_out: list[SlotOut] = []
    for slot_t, kind, reason in raw_states:
        if kind == "OPEN":
            is_fast = open_count <= 4 or (open_count <= 6 and slot_t in {"10:00", "17:30", "18:00"})
            slots_out.append(SlotOut(slot_time=slot_t, status="FILLING_FAST" if is_fast else "AVAILABLE"))
        elif kind == "BOOKED":
            slots_out.append(SlotOut(slot_time=slot_t, status="BOOKED"))
        else:
            slots_out.append(SlotOut(slot_time=slot_t, status="BLOCKED", block_reason=reason))

    return slots_out, open_count


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "clinic": CLINIC_INFO["clinic_name"],
        "timezone": CLINIC_INFO["timezone"],
        "db_engine": db_mod.ACTIVE_DB_ENGINE,
        "db_status": db_mod.MYSQL_STATUS_MESSAGE,
    }


@app.get("/api/doctors", response_model=DoctorsDirectoryResponse)
def get_doctors(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    specialty: Optional[str] = Query(default=None, max_length=60),
    q: Optional[str] = Query(default=None, max_length=80),
    available_only: bool = Query(default=False),
) -> DoctorsDirectoryResponse:
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    selected_date = date if date in dates else dates[0]

    with get_connection() as db:
        today_open_total = 0
        doctors_out: list[DoctorOut] = []

        for doc in DOCTORS_CATALOG:
            _, doc_today_open = _compute_slots_for_doctor(db, doc, dates[0], current)
            today_open_total += doc_today_open

            if specialty and specialty.lower() != "all" and str(doc["specialty"]).lower() != specialty.lower():
                continue

            if q:
                needle = q.strip().lower()
                haystack = " ".join(
                    [
                        str(doc["name"]),
                        str(doc["specialty"]),
                        str(doc["credentials"]),
                        str(doc["bio"]),
                        " ".join(doc["symptoms_tags"]),  # type: ignore[arg-type]
                    ]
                ).lower()
                if needle and needle not in haystack:
                    continue

            slots, open_count = _compute_slots_for_doctor(db, doc, selected_date, current)
            if available_only and open_count == 0:
                continue

            next_date: Optional[str] = None
            next_time: Optional[str] = None
            for d_candidate in dates:
                cand_slots, _ = _compute_slots_for_doctor(db, doc, d_candidate, current)
                first_open = next((s for s in cand_slots if s.status in {"AVAILABLE", "FILLING_FAST"}), None)
                if first_open:
                    next_date = d_candidate
                    next_time = first_open.slot_time
                    break

            doctors_out.append(
                DoctorOut(
                    id=str(doc["id"]),
                    name=str(doc["name"]),
                    specialty=str(doc["specialty"]),
                    credentials=str(doc["credentials"]),
                    experience_years=int(doc["experience_years"]),  # type: ignore[arg-type]
                    languages=list(doc["languages"]),  # type: ignore[arg-type]
                    room_number=str(doc["room_number"]),
                    supports_in_clinic=bool(doc["supports_in_clinic"]),
                    supports_video=bool(doc["supports_video"]),
                    fee_mmk=int(doc["fee_mmk"]),  # type: ignore[arg-type]
                    bio=str(doc["bio"]),
                    symptoms_tags=list(doc["symptoms_tags"]),  # type: ignore[arg-type]
                    next_available_date=next_date,
                    next_available_time=next_time,
                    open_slots_count=open_count,
                    slots=slots,
                )
            )

    meta = ClinicMeta(
        clinic_name=CLINIC_INFO["clinic_name"],
        city=CLINIC_INFO["city"],
        address=CLINIC_INFO["address"],
        timezone=CLINIC_INFO["timezone"],
        current_time_mmt=current.strftime("%H:%M:%S"),
        current_date_mmt=dates[0],
        hours=CLINIC_INFO["hours"],
        reception_hotline=CLINIC_INFO["reception_hotline"],
        total_specialists=len(DOCTORS_CATALOG),
        total_open_slots_today=today_open_total,
        available_dates=dates,
        db_engine=db_mod.ACTIVE_DB_ENGINE,
    )
    return DoctorsDirectoryResponse(meta=meta, doctors=doctors_out)


@app.post("/api/auth/login", response_model=AuthResponse)
def login(request: Request, payload: LoginRequest) -> AuthResponse:
    client_ip = get_client_ip(request)
    allowed, _, retry_after = auth_rate_limiter.check(f"auth:{client_ip}")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(retry_after)},
            detail="Too many sign-in requests. Please wait a minute and try again.",
        )

    email = payload.email.strip().lower()
    login_guard.ensure_not_locked(email, client_ip)

    with get_connection(immediate=True) as db:
        user_row = db.fetchone("SELECT * FROM users WHERE LOWER(email) = ?", (email,))
        stored_hash = str(user_row["password_hash"]) if user_row else DUMMY_PASSWORD_HASH
        password_ok = verify_password(payload.password, stored_hash)

        if not user_row or not password_ok:
            locked_now = login_guard.record_failure(email, client_ip)
            append_audit_log(
                db,
                actor_email=email,
                actor_name="Unauthenticated Caller",
                actor_role="UNKNOWN",
                action="LOGIN_LOCKOUT_TRIGGERED" if locked_now else "LOGIN_FAILED",
                target_ref=email,
                details=f"Failed login from {client_ip}" + (" (account locked 15m)" if locked_now else ""),
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )

        login_guard.clear(email, client_ip)
        token = create_access_token(
            user_id=int(user_row["id"]),
            email=str(user_row["email"]),
            full_name=str(user_row["full_name"]),
            role=str(user_row["role"]),
            doctor_id=user_row["doctor_id"],
        )
        append_audit_log(
            db,
            actor_email=str(user_row["email"]),
            actor_name=str(user_row["full_name"]),
            actor_role=str(user_row["role"]),
            action="USER_LOGIN",
            target_ref=str(user_row["email"]),
            details=f"Signed in as {user_row['role']} from {client_ip}",
        )

    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=int(user_row["id"]),
            email=str(user_row["email"]),
            full_name=str(user_row["full_name"]),
            phone=str(user_row["phone"]),
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        ),
    )


@app.post("/api/auth/demo-login", response_model=AuthResponse)
def demo_login(request: Request, payload: DemoLoginRequest) -> AuthResponse:
    """Prototype quick sign-in restricted strictly to local dev + loopback clients."""
    if not allow_demo_login() or not is_loopback_client(request):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Quick prototype login is disabled outside local development.",
        )

    with get_connection(immediate=True) as db:
        user_row = db.fetchone(
            "SELECT * FROM users WHERE role = ? ORDER BY id ASC LIMIT 1",
            (payload.role,),
        )
        if not user_row:
            raise HTTPException(status_code=404, detail=f"No seeded {payload.role} account found")
        token = create_access_token(
            user_id=int(user_row["id"]),
            email=str(user_row["email"]),
            full_name=str(user_row["full_name"]),
            role=str(user_row["role"]),
            doctor_id=user_row["doctor_id"],
        )
        append_audit_log(
            db,
            actor_email=str(user_row["email"]),
            actor_name=str(user_row["full_name"]),
            actor_role=str(user_row["role"]),
            action="USER_LOGIN",
            target_ref=str(user_row["email"]),
            details=f"Local prototype sign-in ({user_row['role']})",
        )
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=int(user_row["id"]),
            email=str(user_row["email"]),
            full_name=str(user_row["full_name"]),
            phone=str(user_row["phone"]),
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        ),
    )


@app.post("/api/auth/logout")
def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, str]:
    jti = str(user.get("jti", ""))
    if credentials and jti:
        with get_connection(immediate=True) as db:
            ts = now_mmt().isoformat(timespec="seconds")
            if db.engine == "mysql":
                db.execute(
                    "INSERT IGNORE INTO revoked_tokens (jti, revoked_at) VALUES (?, ?)",
                    (jti, ts),
                )
            else:
                db.execute(
                    "INSERT OR IGNORE INTO revoked_tokens (jti, revoked_at) VALUES (?, ?)",
                    (jti, ts),
                )
            append_audit_log(
                db,
                actor_email=str(user.get("email", "")),
                actor_name=str(user.get("name", "")),
                actor_role=str(user.get("role", "")),
                action="USER_LOGOUT",
                target_ref=str(user.get("email", "")),
                details="Revoked active bearer token on sign-out",
            )
    return {"status": "signed_out"}


@app.post("/api/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(request: Request, payload: RegisterRequest) -> AuthResponse:
    client_ip = get_client_ip(request)
    allowed, _, retry_after = auth_rate_limiter.check(f"reg:{client_ip}")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(retry_after)},
            detail="Too many registration attempts. Please wait a minute.",
        )

    email = payload.email.strip().lower()
    with get_connection(immediate=True) as db:
        existing = db.fetchone("SELECT id FROM users WHERE LOWER(email) = ?", (email,))
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists")
        user_id = db.execute(
            """
            INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id)
            VALUES (?, ?, ?, ?, 'PATIENT', NULL)
            """,
            (email, hash_password(payload.password), payload.full_name.strip(), payload.phone.strip()),
        )
        token = create_access_token(
            user_id=user_id,
            email=email,
            full_name=payload.full_name.strip(),
            role="PATIENT",
            doctor_id=None,
        )
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=user_id,
            email=email,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            role="PATIENT",
            doctor_id=None,
        ),
    )


@app.get("/api/auth/me", response_model=UserProfile)
def get_me(user: dict[str, object] = Depends(get_current_user)) -> UserProfile:
    with get_connection() as db:
        row = db.fetchone("SELECT * FROM users WHERE id = ?", (int(str(user["sub"])),))
        if not row:
            raise HTTPException(status_code=401, detail="User account no longer exists")
        return UserProfile(
            id=int(row["id"]),
            email=str(row["email"]),
            full_name=str(row["full_name"]),
            phone=str(row["phone"]),
            role=row["role"],
            doctor_id=row["doctor_id"],
        )


async def _atomic_create_appointment(
    *,
    payload: CreateAppointmentRequest,
    patient_user_id: Optional[int],
    actor_email: str,
    actor_name: str,
    actor_role: str,
    is_walk_in: bool,
) -> AppointmentOut:
    doc = DOCTORS_BY_ID.get(payload.doctor_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Selected specialist does not exist")

    if payload.visit_mode == "VIDEO" and not doc["supports_video"]:
        raise HTTPException(
            status_code=400,
            detail=f"{doc['name']} only sees patients in-clinic at {doc['room_number']}.",
        )

    valid_dates = next_seven_mmt_dates()
    if payload.slot_date not in valid_dates:
        raise HTTPException(status_code=400, detail="Selected date is outside the 7-day MMT booking window.")

    if payload.slot_time not in doc["daily_slots"]:
        raise HTTPException(status_code=400, detail="Selected time is not part of this specialist's schedule.")

    current = now_mmt()
    slot_dt = slot_start_mmt(payload.slot_date, payload.slot_time)
    if not is_walk_in and slot_dt <= current:
        raise HTTPException(status_code=400, detail="This time slot has already passed in Mandalay (MMT).")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            blocked = db.fetchone(
                """
                SELECT reason FROM blocked_slots
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            if blocked:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"This slot was just held by clinic reception ({blocked['reason']}). Please choose another time.",
                )

            existing = db.fetchone(
                """
                SELECT booking_code FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                  AND active_slot_lock = 1
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Another patient just reserved this slot moments ago. Your schedule has been refreshed.",
                )

            booking_code = generate_booking_code(db)
            ts = now_mmt().isoformat(timespec="seconds")
            try:
                new_id = db.execute(
                    """
                    INSERT INTO appointments (
                        booking_code, doctor_id, slot_date, slot_time, visit_mode, status,
                        active_slot_lock, patient_user_id, patient_name, patient_phone, patient_email, reason,
                        clinical_note, cancel_reason, is_walk_in, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'BOOKED', 1, ?, ?, ?, ?, ?, '', '', ?, ?, ?)
                    """,
                    (
                        booking_code,
                        payload.doctor_id,
                        payload.slot_date,
                        payload.slot_time,
                        payload.visit_mode,
                        patient_user_id,
                        payload.patient_name.strip(),
                        payload.patient_phone.strip(),
                        payload.patient_email.strip().lower(),
                        payload.reason.strip(),
                        1 if is_walk_in else 0,
                        ts,
                        ts,
                    ),
                )
            except Exception as exc:
                if is_integrity_error(exc):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Slot lock conflict detected. Please select another available slot.",
                    ) from exc
                raise

            appt_row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (new_id,))
            if not appt_row:
                raise HTTPException(status_code=500, detail="Appointment creation verification failed")
            append_audit_log(
                db,
                actor_email=actor_email,
                actor_name=actor_name,
                actor_role=actor_role,
                action="WALK_IN_CREATED" if is_walk_in else "BOOKING_CREATED",
                target_ref=booking_code,
                details=(
                    f"Locked {doc['name']} · {payload.slot_date} {payload.slot_time} MMT "
                    f"({payload.visit_mode}) for {payload.patient_name.strip()}"
                ),
            )
            return _row_to_appointment(
                appt_row,
                mask_patient_phone=False,
                include_cancel_token=not is_walk_in,
            )


@app.post("/api/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    request: Request,
    payload: CreateAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    allowed, _, retry_after = booking_rate_limiter.check(f"book:{get_client_ip(request)}")
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(retry_after)},
            detail="Too many booking requests in a short period. Please wait a moment and try again.",
        )

    patient_user_id = int(str(user["sub"])) if user else None
    actor_email = str(user["email"]) if user else payload.patient_email.strip().lower()
    actor_name = str(user["name"]) if user else payload.patient_name.strip()
    actor_role = str(user["role"]) if user else "PATIENT"

    return await _atomic_create_appointment(
        payload=payload,
        patient_user_id=patient_user_id,
        actor_email=actor_email,
        actor_name=actor_name,
        actor_role=actor_role,
        is_walk_in=False,
    )


@app.get("/api/appointments/my", response_model=list[AppointmentOut])
def list_my_appointments(
    codes: Optional[str] = Query(default=None, max_length=400),
    tokens: Optional[str] = Query(default=None, max_length=2500),
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> list[AppointmentOut]:
    """Return signed-in user's appointments plus verified guest reservations (proof-checked against IDOR)."""
    code_list = [c.strip().upper() for c in (codes or "").split(",") if c.strip()][:20]
    token_list = [t.strip() for t in (tokens or "").split(",") if t.strip()][:20]
    code_token_map = {code_list[i]: token_list[i] for i in range(min(len(code_list), len(token_list)))}

    if not user and not code_token_map:
        return []

    with get_connection() as db:
        results: dict[str, AppointmentOut] = {}

        if user:
            rows = db.fetchall(
                """
                SELECT * FROM appointments
                WHERE patient_user_id = ? OR LOWER(patient_email) = ?
                ORDER BY slot_date ASC, slot_time ASC
                """,
                (int(str(user["sub"])), str(user["email"]).lower()),
            )
            for r in rows:
                results[str(r["booking_code"])] = _row_to_appointment(
                    r, mask_patient_phone=False, include_cancel_token=True
                )

        if code_token_map:
            placeholders = ",".join("?" for _ in code_token_map)
            rows = db.fetchall(
                f"SELECT * FROM appointments WHERE booking_code IN ({placeholders})",
                list(code_token_map.keys()),
            )
            for r in rows:
                bcode = str(r["booking_code"])
                proof = code_token_map.get(bcode, "")
                if proof and verify_guest_cancel_token(bcode, str(r["patient_email"]), proof):
                    results[bcode] = _row_to_appointment(
                        r, mask_patient_phone=False, include_cancel_token=True
                    )

        ordered = sorted(results.values(), key=lambda a: (a.slot_date, a.slot_time))
        return ordered


@app.post("/api/appointments/{booking_code}/cancel", response_model=AppointmentOut)
async def cancel_appointment(
    booking_code: str,
    payload: CancelAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    code = booking_code.strip().upper()
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE booking_code = ?", (code,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")

            if row["status"] != "BOOKED":
                raise HTTPException(
                    status_code=409,
                    detail=f"Cannot cancel an appointment in '{row['status']}' state.",
                )

            role = str(user["role"]) if user else "PATIENT"
            if role in {"DOCTOR", "STAFF"}:
                if user:
                    _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            else:
                # Patient / guest authorization check prevents IDOR cancellations
                if user:
                    is_owner = (
                        row["patient_user_id"] is not None
                        and int(row["patient_user_id"]) == int(str(user["sub"]))
                    ) or str(row["patient_email"]).lower() == str(user["email"]).lower()
                    if not is_owner:
                        raise HTTPException(status_code=403, detail="You may only cancel your own appointments")
                else:
                    token_ok = bool(
                        payload.cancel_token
                        and verify_guest_cancel_token(code, str(row["patient_email"]), payload.cancel_token)
                    )
                    email_ok = bool(
                        payload.confirm_email
                        and payload.confirm_email.strip().lower() == str(row["patient_email"]).lower()
                    )
                    if not (token_ok or email_ok):
                        raise HTTPException(
                            status_code=status.HTTP_403_FORBIDDEN,
                            detail="Verification required to cancel this reservation.",
                        )

                slot_dt = slot_start_mmt(str(row["slot_date"]), str(row["slot_time"]))
                if (slot_dt - now_mmt()) < timedelta(hours=2):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={
                            "code": "CANCELLATION_WINDOW_CLOSED",
                            "message": (
                                f"Online self-cancellation closes 2 hours before the {row['slot_time']} MMT slot. "
                                f"Please call Royal Care reception directly so our desk can assist."
                            ),
                            "reception_phone": CLINIC_INFO["reception_hotline"],
                        },
                    )

            ts = now_mmt().isoformat(timespec="seconds")
            reason_clean = payload.cancel_reason.strip() or "Cancelled online"
            db.execute(
                """
                UPDATE appointments
                SET status = 'CANCELLED', active_slot_lock = NULL, cancel_reason = ?, updated_at = ?
                WHERE id = ?
                """,
                (reason_clean, ts, row["id"]),
            )
            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (row["id"],))
            assert updated is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]) if user else str(row["patient_email"]),
                actor_name=str(user["name"]) if user else str(row["patient_name"]),
                actor_role=role,
                action="BOOKING_CANCELLED",
                target_ref=code,
                details=f"Cancelled {row['slot_date']} {row['slot_time']} MMT · Reason: {reason_clean}",
            )
            return _row_to_appointment(updated, mask_patient_phone=(role in {"DOCTOR", "STAFF"}))


@app.post("/api/appointments/{booking_code}/reschedule", response_model=AppointmentOut)
async def reschedule_appointment(
    booking_code: str,
    payload: RescheduleAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    """Atomically move an existing BOOKED appointment to a new open slot for the same specialist."""
    code = booking_code.strip().upper()
    valid_dates = next_seven_mmt_dates()
    if payload.slot_date not in valid_dates:
        raise HTTPException(status_code=400, detail="New date is outside the 7-day MMT booking window.")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE booking_code = ?", (code,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            if row["status"] != "BOOKED":
                raise HTTPException(status_code=409, detail=f"Cannot reschedule an appointment in '{row['status']}' state.")

            doc = DOCTORS_BY_ID.get(str(row["doctor_id"]))
            if not doc or payload.slot_time not in doc["daily_slots"]:
                raise HTTPException(status_code=400, detail="Selected time is not part of this specialist's schedule.")

            new_slot_dt = slot_start_mmt(payload.slot_date, payload.slot_time)
            if new_slot_dt <= now_mmt():
                raise HTTPException(status_code=400, detail="Cannot reschedule into a past time slot.")

            role = str(user["role"]) if user else "PATIENT"
            if role in {"DOCTOR", "STAFF"}:
                if user:
                    _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            else:
                if user:
                    is_owner = (
                        row["patient_user_id"] is not None
                        and int(row["patient_user_id"]) == int(str(user["sub"]))
                    ) or str(row["patient_email"]).lower() == str(user["email"]).lower()
                    if not is_owner:
                        raise HTTPException(status_code=403, detail="You may only reschedule your own appointments")
                else:
                    token_ok = bool(
                        payload.cancel_token
                        and verify_guest_cancel_token(code, str(row["patient_email"]), payload.cancel_token)
                    )
                    email_ok = bool(
                        payload.confirm_email
                        and payload.confirm_email.strip().lower() == str(row["patient_email"]).lower()
                    )
                    if not (token_ok or email_ok):
                        raise HTTPException(status_code=403, detail="Verification required to reschedule this reservation.")

                old_slot_dt = slot_start_mmt(str(row["slot_date"]), str(row["slot_time"]))
                if (old_slot_dt - now_mmt()) < timedelta(hours=2):
                    raise HTTPException(
                        status_code=400,
                        detail={
                            "code": "CANCELLATION_WINDOW_CLOSED",
                            "message": (
                                f"Online changes close 2 hours before {row['slot_time']} MMT. "
                                "Please call Royal Care reception directly."
                            ),
                            "reception_phone": CLINIC_INFO["reception_hotline"],
                        },
                    )

            blocked = db.fetchone(
                "SELECT reason FROM blocked_slots WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?",
                (row["doctor_id"], payload.slot_date, payload.slot_time),
            )
            if blocked:
                raise HTTPException(status_code=409, detail=f"Target slot is held ({blocked['reason']}).")

            collision = db.fetchone(
                """
                SELECT booking_code FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ? AND active_slot_lock = 1
                """,
                (row["doctor_id"], payload.slot_date, payload.slot_time),
            )
            if collision:
                raise HTTPException(status_code=409, detail="Target slot was just reserved. Please choose another time.")

            ts = now_mmt().isoformat(timespec="seconds")
            db.execute(
                "UPDATE appointments SET slot_date = ?, slot_time = ?, updated_at = ? WHERE id = ?",
                (payload.slot_date, payload.slot_time, ts, row["id"]),
            )
            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (row["id"],))
            assert updated is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]) if user else str(row["patient_email"]),
                actor_name=str(user["name"]) if user else str(row["patient_name"]),
                actor_role=role,
                action="BOOKING_RESCHEDULED",
                target_ref=code,
                details=f"Moved from {row['slot_date']} {row['slot_time']} to {payload.slot_date} {payload.slot_time} MMT",
            )
            return _row_to_appointment(
                updated,
                mask_patient_phone=(role in {"DOCTOR", "STAFF"}),
                include_cancel_token=(role == "PATIENT"),
            )


@app.get("/api/staff/schedule", response_model=StaffScheduleResponse)
def get_staff_schedule(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    doctor_id: Optional[str] = Query(default=None, max_length=32),
    q: Optional[str] = Query(default=None, max_length=80),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> StaffScheduleResponse:
    dates = next_seven_mmt_dates()
    target_date = date if date in dates else dates[0]

    with get_connection() as db:
        selected_doctor_id = doctor_id
        if user.get("role") == "DOCTOR":
            own_doc = str(user.get("doctor_id") or "")
            if selected_doctor_id and selected_doctor_id != own_doc:
                _enforce_doctor_scope(user, selected_doctor_id, db)
            selected_doctor_id = own_doc

        target_doctors = (
            [DOCTORS_BY_ID[selected_doctor_id]]
            if selected_doctor_id and selected_doctor_id in DOCTORS_BY_ID
            else DOCTORS_CATALOG
        )

        rows: list[StaffScheduleRow] = []
        total_bookings = 0
        remaining_queue = 0
        completed_visits = 0
        open_slots = 0

        for doc in target_doctors:
            doc_id = str(doc["id"])
            appts = db.fetchall(
                """
                SELECT * FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND status != 'CANCELLED'
                """,
                (doc_id, target_date),
            )
            appt_by_time = {str(a["slot_time"]): a for a in appts}

            blocks = db.fetchall(
                "SELECT slot_time, reason FROM blocked_slots WHERE doctor_id = ? AND slot_date = ?",
                (doc_id, target_date),
            )
            block_by_time = {str(b["slot_time"]): str(b["reason"]) for b in blocks}

            for slot_t in doc["daily_slots"]:  # type: ignore[attr-defined]
                slot_key = f"{doc_id}:{target_date}:{slot_t}"
                if slot_t in appt_by_time:
                    appt_row = appt_by_time[slot_t]
                    appt_out = _row_to_appointment(appt_row, mask_patient_phone=True)
                    st = appt_out.status
                    total_bookings += 1
                    if st in {"BOOKED", "CHECKED_IN"}:
                        remaining_queue += 1
                    elif st == "COMPLETED":
                        completed_visits += 1
                    rows.append(
                        StaffScheduleRow(
                            slot_key=slot_key,
                            doctor_id=doc_id,
                            doctor_name=str(doc["name"]),
                            doctor_specialty=str(doc["specialty"]),
                            room_number=str(doc["room_number"]),
                            fee_mmk=int(doc["fee_mmk"]),  # type: ignore[arg-type]
                            slot_date=target_date,
                            slot_time=slot_t,
                            state=st,  # type: ignore[arg-type]
                            appointment=appt_out,
                        )
                    )
                elif slot_t in block_by_time:
                    rows.append(
                        StaffScheduleRow(
                            slot_key=slot_key,
                            doctor_id=doc_id,
                            doctor_name=str(doc["name"]),
                            doctor_specialty=str(doc["specialty"]),
                            room_number=str(doc["room_number"]),
                            fee_mmk=int(doc["fee_mmk"]),  # type: ignore[arg-type]
                            slot_date=target_date,
                            slot_time=slot_t,
                            state="BLOCKED",
                            block_reason=block_by_time[slot_t],
                        )
                    )
                else:
                    open_slots += 1
                    rows.append(
                        StaffScheduleRow(
                            slot_key=slot_key,
                            doctor_id=doc_id,
                            doctor_name=str(doc["name"]),
                            doctor_specialty=str(doc["specialty"]),
                            room_number=str(doc["room_number"]),
                            fee_mmk=int(doc["fee_mmk"]),  # type: ignore[arg-type]
                            slot_date=target_date,
                            slot_time=slot_t,
                            state="AVAILABLE",
                        )
                    )

        rows.sort(key=lambda r: (r.slot_time, r.doctor_name))

        if q and q.strip():
            needle = q.strip().lower()
            rows = [
                r
                for r in rows
                if needle in r.doctor_name.lower()
                or needle in r.doctor_specialty.lower()
                or (
                    r.appointment is not None
                    and (
                        needle in r.appointment.patient_name.lower()
                        or needle in r.appointment.booking_code.lower()
                        or needle in r.appointment.reason.lower()
                    )
                )
            ]

    return StaffScheduleResponse(
        date=target_date,
        kpis=StaffKPIs(
            total_bookings=total_bookings,
            remaining_queue=remaining_queue,
            completed_visits=completed_visits,
            open_slots=open_slots,
        ),
        rows=rows,
    )


@app.post("/api/staff/walk-in", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_walk_in(
    payload: WalkInAppointmentRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    with get_connection() as db:
        _enforce_doctor_scope(user, payload.doctor_id, db)

    appt = await _atomic_create_appointment(
        payload=payload,
        patient_user_id=None,
        actor_email=str(user["email"]),
        actor_name=str(user["name"]),
        actor_role=str(user["role"]),
        is_walk_in=True,
    )
    appt.patient_phone = mask_phone(appt.patient_phone)
    return appt


@app.post("/api/staff/appointments/{appointment_id}/check-in", response_model=AppointmentOut)
async def check_in_appointment(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            if row["status"] != "BOOKED":
                raise HTTPException(status_code=409, detail=f"Cannot check in from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            db.execute(
                "UPDATE appointments SET status = 'CHECKED_IN', updated_at = ? WHERE id = ?",
                (ts, appointment_id),
            )
            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            assert updated is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PATIENT_CHECKED_IN",
                target_ref=str(row["booking_code"]),
                details=f"Checked in {row['patient_name']} for {row['slot_time']} MMT",
            )
            return _row_to_appointment(updated, mask_patient_phone=True)


@app.post("/api/staff/appointments/{appointment_id}/complete", response_model=AppointmentOut)
async def complete_appointment(
    appointment_id: int,
    payload: CompleteAppointmentRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            if row["status"] not in {"BOOKED", "CHECKED_IN"}:
                raise HTTPException(status_code=409, detail=f"Cannot complete visit from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            note = payload.clinical_note.strip()
            db.execute(
                "UPDATE appointments SET status = 'COMPLETED', clinical_note = ?, updated_at = ? WHERE id = ?",
                (note, ts, appointment_id),
            )
            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            assert updated is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="VISIT_COMPLETED",
                target_ref=str(row["booking_code"]),
                details=f"Completed consultation for {row['patient_name']}" + (" · Note recorded" if note else ""),
            )
            return _row_to_appointment(updated, mask_patient_phone=True)


@app.post("/api/staff/appointments/{appointment_id}/no-show", response_model=AppointmentOut)
async def mark_no_show(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            if row["status"] not in {"BOOKED", "CHECKED_IN"}:
                raise HTTPException(status_code=409, detail=f"Cannot mark no-show from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            db.execute(
                "UPDATE appointments SET status = 'NO_SHOW', updated_at = ? WHERE id = ?",
                (ts, appointment_id),
            )
            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            assert updated is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="MARKED_NO_SHOW",
                target_ref=str(row["booking_code"]),
                details=f"Marked {row['patient_name']} as no-show ({row['slot_time']} MMT)",
            )
            return _row_to_appointment(updated, mask_patient_phone=True)


@app.post("/api/staff/appointments/{appointment_id}/reveal-phone", response_model=RevealPhoneResponse)
async def reveal_patient_phone(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> RevealPhoneResponse:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PHONE_REVEALED",
                target_ref=str(row["booking_code"]),
                details=f"Revealed patient contact number for {row['patient_name']}",
            )
            return RevealPhoneResponse(
                appointment_id=int(row["id"]),
                booking_code=str(row["booking_code"]),
                patient_phone=str(row["patient_phone"]),
            )


@app.post("/api/staff/slots/block", status_code=status.HTTP_201_CREATED)
async def block_slot(
    payload: BlockSlotRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> dict[str, str]:
    doc = DOCTORS_BY_ID.get(payload.doctor_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            _enforce_doctor_scope(user, payload.doctor_id, db)
            active = db.fetchone(
                """
                SELECT booking_code, patient_name, status FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                  AND status IN ('BOOKED', 'CHECKED_IN')
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            if active:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "SLOT_ALREADY_BOOKED",
                        "message": (
                            f"Cannot block {payload.slot_time} MMT — {active['patient_name']} "
                            f"({active['booking_code']}) currently holds this slot. Cancel or reschedule first."
                        ),
                        "affected_patient": active["patient_name"],
                        "booking_code": active["booking_code"],
                    },
                )

            ts = now_mmt().isoformat(timespec="seconds")
            upsert_blocked_slot(
                db,
                doctor_id=payload.doctor_id,
                slot_date=payload.slot_date,
                slot_time=payload.slot_time,
                reason=payload.reason.strip(),
                blocked_by=str(user["email"]),
                created_at=ts,
            )
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="SLOT_BLOCKED",
                target_ref=f"{doc['name']} · {payload.slot_date} {payload.slot_time}",
                details=f"Blocked slot · {payload.reason.strip()}",
            )
    return {"status": "blocked"}


@app.post("/api/staff/slots/unblock")
async def unblock_slot(
    payload: UnblockSlotRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> dict[str, str]:
    doc = DOCTORS_BY_ID.get(payload.doctor_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            _enforce_doctor_scope(user, payload.doctor_id, db)
            db.execute(
                "DELETE FROM blocked_slots WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?",
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="SLOT_UNBLOCKED",
                target_ref=f"{doc['name']} · {payload.slot_date} {payload.slot_time}",
                details="Reopened slot to live patient booking",
            )
    return {"status": "unblocked"}


@app.get("/api/staff/audit-logs", response_model=list[AuditLogEntry])
def list_audit_logs(
    limit: int = Query(default=60, ge=1, le=100),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> list[AuditLogEntry]:
    with get_connection() as db:
        if user.get("role") == "DOCTOR":
            doc = DOCTORS_BY_ID.get(str(user.get("doctor_id") or ""))
            doc_name = str(doc["name"]) if doc else ""
            rows = db.fetchall(
                """
                SELECT * FROM audit_logs
                WHERE actor_email = ? OR target_ref LIKE ?
                ORDER BY id DESC LIMIT ?
                """,
                (str(user.get("email", "")), f"%{doc_name}%", limit),
            )
        else:
            rows = db.fetchall(
                "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?",
                (limit,),
            )
        return [
            AuditLogEntry(
                id=int(r["id"]),
                timestamp_mmt=str(r["timestamp_mmt"]),
                actor_email=str(r["actor_email"]),
                actor_name=str(r["actor_name"]),
                actor_role=str(r["actor_role"]),
                action=str(r["action"]),
                target_ref=str(r["target_ref"]),
                details=str(r["details"]),
            )
            for r in rows
        ]


@app.get("/api/staff/security-status", response_model=SecurityStatusResponse)
def get_security_status(
    _user: dict[str, object] = Depends(require_staff_or_doctor),
) -> SecurityStatusResponse:
    return SecurityStatusResponse(
        db_engine=db_mod.ACTIVE_DB_ENGINE,
        db_status_message=db_mod.MYSQL_STATUS_MESSAGE,
        environment=get_env("RCC_ENV", "development"),
        demo_login_enabled=allow_demo_login(),
        protections=[
            "Per-IP sliding-window DDoS rate limits (120/min API, 10/min Auth, 15/min Bookings)",
            "64 KB request body cap (HTTP 413 payload flood protection)",
            "5-attempt progressive account & IP lockout (15-min cooldown + audit logging)",
            "Constant-time PBKDF2-HMAC-SHA256 verification against timing enumeration",
            "Signed HMAC-SHA256 bearer tokens with server-side jti revocation on sign-out",
            "Strict RBAC & horizontal isolation (Doctor scoped to own schedule only)",
            "Proof-verified guest cancellation tokens (blocks unauthenticated IDOR)",
            "Parameterized SQL queries & HTML/XSS angle-bracket input sanitization",
            "Security headers: X-Frame-Options DENY, nosniff, CSP, no-store on staff/auth",
        ],
    )
