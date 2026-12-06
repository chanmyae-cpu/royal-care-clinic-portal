from __future__ import annotations

import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = BACKEND_ROOT / ".env"

if ENV_PATH.exists():
    load_dotenv(ENV_PATH, override=False)


def get_env(key: str, default: str = "") -> str:
    return os.environ.get(key, default).strip()


def is_production() -> bool:
    return get_env("RCC_ENV", "development").lower() == "production"


def allow_demo_login() -> bool:
    if is_production():
        return False
    return get_env("RCC_ALLOW_DEMO_LOGIN", "false").lower() == "true"


# Ephemeral runtime fallback if secret not provided; never hardcode a predictable production key
_RUNTIME_EPHEMERAL_SECRET = secrets.token_hex(32)


def get_auth_secret() -> str:
    configured = get_env("RCC_AUTH_SECRET")
    if not configured or configured == "change-me-to-a-strong-random-64-char-secret":
        return _RUNTIME_EPHEMERAL_SECRET
    return configured


def get_cors_origins() -> list[str]:
    raw = get_env(
        "RCC_CORS_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173,https://chanmyae-cpu.github.io",
    )
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
