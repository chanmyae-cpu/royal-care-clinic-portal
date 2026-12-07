from __future__ import annotations

from calendar import monthrange
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
import json
import secrets
from typing import Any, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials

from . import db as db_mod
from .catalog import (
    CLINIC_INFO,
    DOCTORS_BY_ID,
    generate_20min_slots,
    next_seven_mmt_dates,
    now_mmt,
    slot_start_mmt,
)
from .config import allow_demo_login, get_cors_origins, get_env, is_production
from .db import (
    WRITE_LOCK,
    append_audit_log,
    create_user_notification,
    generate_booking_code,
    generate_patient_number,
    get_clinic_settings,
    get_connection,
    init_db,
    is_integrity_error,
    load_doctor_by_id,
    load_doctors_list,
    upsert_blocked_slot,
)
from .schemas import (
    AdminCreateDoctorRequest,
    AdminCreateUserRequest,
    AdminOverviewResponse,
    AdminUpdateDoctorRequest,
    AdminUpdateUserStatusRequest,
    AppointmentOut,
    AuditLogEntry,
    AuthResponse,
    BlockSlotRequest,
    CalendarDaySummary,
    CalendarMonthResponse,
    CancelAppointmentRequest,
    ClinicMeta,
    ClinicSettingsOut,
    CompleteAppointmentRequest,
    CreateAppointmentRequest,
    CreateSpecialtyRequest,
    DateNotificationToggleRequest,
    DemoLoginRequest,
    DoctorHolidayOut,
    DoctorHolidayRequest,
    DoctorOut,
    DoctorScheduleConfigRequest,
    DoctorsDirectoryResponse,
    LoginRequest,
    NotificationItemOut,
    NotificationPreferenceOut,
    NotificationsOverviewResponse,
    PatientAccessSummary,
    RegisterRequest,
    RescheduleAppointmentRequest,
    RevealPhoneResponse,
    SecurityStatusResponse,
    SlotOut,
    SpecialtyOut,
    StaffCreateAppointmentRequest,
    StaffKPIs,
    StaffScheduleResponse,
    StaffScheduleRow,
    StaffUpdateAppointmentRequest,
    UnblockSlotRequest,
    UpdateClinicSettingsRequest,
    UpdateMyProfileRequest,
    UpdateSpecialtyRequest,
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
    require_admin,
    require_staff_or_admin,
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
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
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
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["X-XSS-Protection"] = "0"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'"
    if path.startswith("/api/auth/") or path.startswith("/api/staff/") or path.startswith("/api/admin/") or path.startswith("/api/notifications"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    for hk, hv in rate_headers.items():
        response.headers[hk] = hv
    return response


def _row_to_appointment(
    row: dict[str, Any],
    *,
    viewer_role: str = "PATIENT",
    mask_patient_phone: bool = False,
    include_cancel_token: bool = False,
    doctor_lookup: Optional[dict[str, dict[str, Any]]] = None,
    cutoff_hours: int = 2,
) -> AppointmentOut:
    doc = (doctor_lookup or DOCTORS_BY_ID).get(str(row["doctor_id"])) or DOCTORS_BY_ID.get("doc-1") or {}
    current = now_mmt()
    slot_dt = slot_start_mmt(str(row["slot_date"]), str(row["slot_time"]))
    can_self_cancel = row["status"] == "BOOKED" and (slot_dt - current) >= timedelta(hours=cutoff_hours)
    patient_no = str(row.get("patient_number") or f"PT-{1000 + int(row['id'])}")
    is_clinical_viewer = viewer_role in {"DOCTOR", "STAFF", "ADMIN"}

    # Strict Patient Privacy: staff, doctors, and admin schedule views see Patient Number only.
    display_name = f"Patient #{patient_no}" if is_clinical_viewer else str(row["patient_name"])
    email_val = "Private" if is_clinical_viewer else str(row["patient_email"])
    if is_clinical_viewer:
        phone_val = "ID-Only Privacy"
    elif mask_patient_phone:
        phone_val = mask_phone(str(row["patient_phone"]))
    else:
        phone_val = str(row["patient_phone"])

    c_token = (
        create_guest_cancel_token(str(row["booking_code"]), str(row["patient_email"]))
        if include_cancel_token and not is_clinical_viewer
        else None
    )
    return AppointmentOut(
        id=int(row["id"]),
        booking_code=str(row["booking_code"]),
        patient_number=patient_no,
        doctor_id=str(row["doctor_id"]),
        doctor_name=str(doc.get("name", "Clinic Specialist")),
        doctor_specialty=str(doc.get("specialty", "General Medicine")),
        doctor_credentials=str(doc.get("credentials", "")),
        room_number=str(doc.get("room_number", doc.get("specialty", "Clinic"))),
        fee_mmk=int(doc.get("fee_mmk", 30000)),
        slot_date=str(row["slot_date"]),
        slot_time=str(row["slot_time"]),
        duration_minutes=int(row.get("duration_minutes") or 20),
        visit_mode=row["visit_mode"],
        status=row["status"],
        patient_name=display_name,
        patient_phone=phone_val,
        patient_email=email_val,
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
    doctor: dict[str, Any],
    target_date: str,
    current_mmt_dt,
) -> tuple[list[SlotOut], int, bool, Optional[str]]:
    """Compute public 20-min availability statuses for a doctor on a given MMT date (zero PII)."""
    doc_id = str(doctor["id"])
    daily_slots: list[str] = list(doctor["daily_slots"])

    weekday_idx = datetime.strptime(target_date, "%Y-%m-%d").weekday()
    working_days = list(doctor.get("working_days", [0, 1, 2, 3, 4, 5, 6]))
    hol_row = db.fetchone(
        "SELECT reason FROM doctor_holidays WHERE doctor_id = ? AND holiday_date = ?",
        (doc_id, target_date),
    )
    is_off = (weekday_idx not in working_days) or (hol_row is not None)
    off_reason = str(hol_row["reason"]) if hol_row else ("Scheduled day off" if weekday_idx not in working_days else None)

    if is_off:
        slots_closed = [
            SlotOut(slot_time=slot_t, status="BLOCKED", block_reason=off_reason or "Off duty")
            for slot_t in daily_slots
        ]
        return slots_closed, 0, True, off_reason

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
            is_fast = open_count <= 4 or (open_count <= 6 and slot_t in {"10:00", "17:20", "18:00"})
            slots_out.append(SlotOut(slot_time=slot_t, status="FILLING_FAST" if is_fast else "AVAILABLE"))
        elif kind == "BOOKED":
            slots_out.append(SlotOut(slot_time=slot_t, status="BOOKED"))
        else:
            slots_out.append(SlotOut(slot_time=slot_t, status="BLOCKED", block_reason=reason))

    return slots_out, open_count, False, None


@app.get("/api/health")
def health_check() -> dict[str, str]:
    with get_connection() as db:
        settings = get_clinic_settings(db)
    return {
        "status": "ok",
        "clinic": str(settings["clinic_name"]),
        "timezone": str(settings["timezone"]),
        "db_engine": db_mod.ACTIVE_DB_ENGINE,
        "db_status": db_mod.MYSQL_STATUS_MESSAGE,
    }


@app.get("/api/specialties", response_model=list[SpecialtyOut])
def list_public_specialties() -> list[SpecialtyOut]:
    with get_connection() as db:
        rows = db.fetchall("SELECT * FROM specialties WHERE is_active = 1 ORDER BY name_en ASC")
    return [
        SpecialtyOut(
            id=str(r["id"]),
            name_en=str(r["name_en"]),
            name_my=str(r["name_my"]),
            is_active=bool(r["is_active"]),
        )
        for r in rows
    ]


@app.get("/api/doctors", response_model=DoctorsDirectoryResponse)
def get_doctors(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    specialty: Optional[str] = Query(default=None, max_length=60),
    q: Optional[str] = Query(default=None, max_length=80),
    available_only: bool = Query(default=False),
) -> DoctorsDirectoryResponse:
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    today_iso = current.strftime("%Y-%m-%d")
    max_iso = (current + timedelta(days=60)).strftime("%Y-%m-%d")
    selected_date = date if (date and today_iso <= date <= max_iso) else dates[0]

    with get_connection() as db:
        settings = get_clinic_settings(db)
        catalog = load_doctors_list(db, include_inactive=False)
        today_open_total = 0
        doctors_out: list[DoctorOut] = []

        for doc in catalog:
            _, doc_today_open, _, _ = _compute_slots_for_doctor(db, doc, dates[0], current)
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
                        " ".join(doc["symptoms_tags"]),
                    ]
                ).lower()
                if needle and needle not in haystack:
                    continue

            slots, open_count, is_holiday, hol_reason = _compute_slots_for_doctor(
                db, doc, selected_date, current
            )
            if available_only and open_count == 0:
                continue

            next_date: Optional[str] = None
            next_time: Optional[str] = None
            for d_candidate in dates:
                cand_slots, _, _, _ = _compute_slots_for_doctor(db, doc, d_candidate, current)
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
                    experience_years=int(doc["experience_years"]),
                    languages=list(doc["languages"]),
                    room_number=str(doc["room_number"]),
                    supports_in_clinic=bool(doc["supports_in_clinic"]),
                    supports_video=bool(doc["supports_video"]),
                    fee_mmk=int(doc["fee_mmk"]),
                    bio=str(doc["bio"]),
                    symptoms_tags=list(doc["symptoms_tags"]),
                    work_start=str(doc["work_start"]),
                    work_end=str(doc["work_end"]),
                    break_start=doc.get("break_start"),
                    break_end=doc.get("break_end"),
                    working_days=list(doc["working_days"]),
                    slot_duration_minutes=int(doc["slot_duration_minutes"]),
                    is_active=bool(doc["is_active"]),
                    is_holiday_on_date=is_holiday,
                    holiday_reason=hol_reason,
                    next_available_date=next_date,
                    next_available_time=next_time,
                    open_slots_count=open_count,
                    slots=slots,
                )
            )

    meta = ClinicMeta(
        clinic_name=str(settings["clinic_name"]),
        city=str(settings["city"]),
        address=str(settings["address"]),
        timezone=str(settings["timezone"]),
        current_time_mmt=current.strftime("%H:%M:%S"),
        current_date_mmt=dates[0],
        hours=str(settings["hours"]),
        opening_time=str(settings["opening_time"]),
        closing_time=str(settings["closing_time"]),
        slot_duration_minutes=int(settings["slot_duration_minutes"]),
        cancel_cutoff_hours=int(settings["cancel_cutoff_hours"]),
        reception_hotline=str(settings["reception_hotline"]),
        total_specialists=len(catalog),
        total_open_slots_today=today_open_total,
        available_dates=dates,
        db_engine=db_mod.ACTIVE_DB_ENGINE,
        demo_login_enabled=allow_demo_login(),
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

        if int(user_row.get("is_active", 1)) != 1:
            append_audit_log(
                db,
                actor_email=email,
                actor_name="Revoked Account",
                actor_role=str(user_row["role"]),
                action="REVOKED_LOGIN_BLOCKED",
                target_ref=str(user_row.get("patient_number") or email),
                details=f"Blocked sign-in from deactivated account ({client_ip})",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your clinic portal access was removed by reception desk.",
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
            actor_name=str(user_row.get("patient_number") or user_row["full_name"]),
            actor_role=str(user_row["role"]),
            action="USER_LOGIN",
            target_ref=str(user_row.get("patient_number") or user_row["email"]),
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
            patient_number=user_row.get("patient_number"),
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
            "SELECT * FROM users WHERE role = ? AND is_active = 1 ORDER BY id ASC LIMIT 1",
            (payload.role,),
        )
        if not user_row:
            raise HTTPException(status_code=404, detail=f"No active {payload.role} account found")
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
            actor_name=str(user_row.get("patient_number") or user_row["role"]),
            actor_role=str(user_row["role"]),
            action="USER_LOGIN",
            target_ref=str(user_row.get("patient_number") or user_row["email"]),
            details=f"Portal sign-in ({user_row['role']})",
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
            patient_number=user_row.get("patient_number"),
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
        patient_no = generate_patient_number(db)
        user_id = db.execute(
            """
            INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id, patient_number, is_active)
            VALUES (?, ?, ?, ?, 'PATIENT', NULL, ?, 1)
            """,
            (email, hash_password(payload.password), payload.full_name.strip(), payload.phone.strip(), patient_no),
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
            patient_number=patient_no,
        ),
    )


@app.get("/api/auth/me", response_model=UserProfile)
def get_me(user: dict[str, object] = Depends(get_current_user)) -> UserProfile:
    with get_connection() as db:
        row = db.fetchone("SELECT * FROM users WHERE id = ?", (int(str(user["sub"])),))
        if not row or int(row.get("is_active", 1)) != 1:
            raise HTTPException(status_code=401, detail="User account no longer active")
        return UserProfile(
            id=int(row["id"]),
            email=str(row["email"]),
            full_name=str(row["full_name"]),
            phone=str(row["phone"]),
            role=row["role"],
            doctor_id=row["doctor_id"],
            patient_number=row.get("patient_number"),
            is_active=bool(row.get("is_active", 1)),
        )


@app.put("/api/auth/profile", response_model=UserProfile)
def update_my_profile(
    payload: UpdateMyProfileRequest,
    user: dict[str, object] = Depends(get_current_user),
) -> UserProfile:
    user_id = int(str(user["sub"]))
    with get_connection(immediate=True) as db:
        row = db.fetchone("SELECT * FROM users WHERE id = ?", (user_id,))
        if not row or int(row.get("is_active", 1)) != 1:
            raise HTTPException(status_code=401, detail="User account no longer active")
        new_name = payload.full_name.strip() if payload.full_name else str(row["full_name"])
        new_phone = payload.phone.strip() if payload.phone else str(row["phone"])
        db.execute(
            "UPDATE users SET full_name = ?, phone = ? WHERE id = ?",
            (new_name, new_phone, user_id),
        )
        updated = db.fetchone("SELECT * FROM users WHERE id = ?", (user_id,))
        assert updated is not None
        return UserProfile(
            id=int(updated["id"]),
            email=str(updated["email"]),
            full_name=str(updated["full_name"]),
            phone=str(updated["phone"]),
            role=updated["role"],
            doctor_id=updated["doctor_id"],
            patient_number=updated.get("patient_number"),
            is_active=bool(updated.get("is_active", 1)),
        )


def _validate_slot_target(
    db: db_mod.DbSession,
    *,
    doctor_id: str,
    slot_date: str,
    slot_time: str,
    visit_mode: str,
    allow_past: bool = False,
    exclude_appointment_id: Optional[int] = None,
) -> tuple[dict[str, Any], dict[str, Any], int, int]:
    """Validate scheduling rules, holidays, clinic holds, and atomic slot availability."""
    current = now_mmt()
    today_iso = current.strftime("%Y-%m-%d")
    max_iso = (current + timedelta(days=60)).strftime("%Y-%m-%d")
    if slot_date < today_iso or slot_date > max_iso:
        raise HTTPException(
            status_code=400,
            detail="Selected date must be within the next 60 days in Mandalay (MMT).",
        )

    slot_dt = slot_start_mmt(slot_date, slot_time)
    if not allow_past and slot_dt <= current:
        raise HTTPException(status_code=400, detail="This time slot has already passed in Mandalay (MMT).")

    settings = get_clinic_settings(db)
    duration_min = int(settings.get("slot_duration_minutes", 20))
    cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
    doc = load_doctor_by_id(db, doctor_id)
    if not doc or not doc.get("is_active", True):
        raise HTTPException(status_code=404, detail="Selected specialist is currently unavailable")

    if visit_mode == "VIDEO" and not doc["supports_video"]:
        raise HTTPException(
            status_code=400,
            detail=f"{doc['name']} sees patients in-clinic only.",
        )

    weekday_idx = datetime.strptime(slot_date, "%Y-%m-%d").weekday()
    if weekday_idx not in list(doc.get("working_days", [0, 1, 2, 3, 4, 5, 6])):
        raise HTTPException(
            status_code=400,
            detail=f"{doc['name']} is not scheduled to work on this day.",
        )

    hol = db.fetchone(
        "SELECT reason FROM doctor_holidays WHERE doctor_id = ? AND holiday_date = ?",
        (doctor_id, slot_date),
    )
    if hol:
        raise HTTPException(
            status_code=409,
            detail=f"{doc['name']} is unavailable on {slot_date} ({hol['reason']}).",
        )

    if slot_time not in doc["daily_slots"]:
        raise HTTPException(
            status_code=400,
            detail=f"Selected time is not part of this specialist's {duration_min}-minute schedule.",
        )

    blocked = db.fetchone(
        """
        SELECT reason FROM blocked_slots
        WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
        """,
        (doctor_id, slot_date, slot_time),
    )
    if blocked:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This slot was just held by clinic reception ({blocked['reason']}). Please choose another time.",
        )

    if exclude_appointment_id is not None:
        existing = db.fetchone(
            """
            SELECT booking_code FROM appointments
            WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
              AND active_slot_lock = 1 AND id != ?
            """,
            (doctor_id, slot_date, slot_time, exclude_appointment_id),
        )
    else:
        existing = db.fetchone(
            """
            SELECT booking_code FROM appointments
            WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
              AND active_slot_lock = 1
            """,
            (doctor_id, slot_date, slot_time),
        )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another patient just reserved this slot moments ago. Your schedule has been refreshed.",
        )

    return doc, settings, duration_min, cutoff_hours


async def _atomic_create_appointment(
    *,
    payload: CreateAppointmentRequest,
    patient_user_id: Optional[int],
    actor_email: str,
    actor_name: str,
    actor_role: str,
    is_walk_in: bool,
) -> AppointmentOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            doc, _settings, duration_min, cutoff_hours = _validate_slot_target(
                db,
                doctor_id=payload.doctor_id,
                slot_date=payload.slot_date,
                slot_time=payload.slot_time,
                visit_mode=payload.visit_mode,
                allow_past=is_walk_in,
            )

            patient_no: Optional[str] = None
            clean_email = payload.patient_email.strip().lower()
            is_clinical_actor = actor_role in {"DOCTOR", "STAFF", "ADMIN"}
            if patient_user_id is None and is_clinical_actor and clean_email and not clean_email.startswith("walkin"):
                matched_user = db.fetchone(
                    "SELECT id, patient_number FROM users WHERE LOWER(email) = ? AND role = 'PATIENT' AND is_active = 1 LIMIT 1",
                    (clean_email,),
                )
                if matched_user:
                    patient_user_id = int(matched_user["id"])
                    if matched_user.get("patient_number"):
                        patient_no = str(matched_user["patient_number"])
            if patient_user_id is not None and not patient_no:
                ur = db.fetchone("SELECT patient_number FROM users WHERE id = ?", (patient_user_id,))
                if ur and ur.get("patient_number"):
                    patient_no = str(ur["patient_number"])
            if not patient_no and clean_email and not clean_email.startswith("walkin"):
                prior = db.fetchone(
                    "SELECT patient_number FROM appointments WHERE LOWER(patient_email) = ? AND patient_number IS NOT NULL LIMIT 1",
                    (clean_email,),
                )
                if prior and prior.get("patient_number"):
                    patient_no = str(prior["patient_number"])
            if not patient_no:
                patient_no = generate_patient_number(db)

            booking_code = generate_booking_code(db)
            ts = now_mmt().isoformat(timespec="seconds")
            try:
                new_id = db.execute(
                    """
                    INSERT INTO appointments (
                        booking_code, patient_number, doctor_id, slot_date, slot_time, duration_minutes,
                        visit_mode, status, active_slot_lock, patient_user_id, patient_name,
                        patient_phone, patient_email, reason, clinical_note, cancel_reason,
                        is_walk_in, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'BOOKED', 1, ?, ?, ?, ?, ?, '', '', ?, ?, ?)
                    """,
                    (
                        booking_code,
                        patient_no,
                        payload.doctor_id,
                        payload.slot_date,
                        payload.slot_time,
                        duration_min,
                        payload.visit_mode,
                        patient_user_id,
                        payload.patient_name.strip(),
                        payload.patient_phone.strip(),
                        clean_email,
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

            create_user_notification(
                db,
                user_id=patient_user_id,
                target_date=payload.slot_date,
                booking_code=booking_code,
                title=f"Booking Confirmed ({booking_code})",
                message=f"Reserved {doc['name']} on {payload.slot_date} at {payload.slot_time} MMT ({duration_min} min).",
                kind="BOOKING",
            )
            doc_user = db.fetchone(
                "SELECT id FROM users WHERE role = 'DOCTOR' AND doctor_id = ? AND is_active = 1 LIMIT 1",
                (payload.doctor_id,),
            )
            if doc_user:
                create_user_notification(
                    db,
                    user_id=int(doc_user["id"]),
                    target_date=payload.slot_date,
                    booking_code=booking_code,
                    title="New Appointment Scheduled",
                    message=f"Patient {patient_no} scheduled {payload.slot_date} at {payload.slot_time} MMT.",
                    kind="BOOKING",
                )

            append_audit_log(
                db,
                actor_email=actor_email,
                actor_name=patient_no if not is_clinical_actor else actor_name,
                actor_role=actor_role,
                action="WALK_IN_CREATED" if is_walk_in else ("STAFF_BOOKING_CREATED" if is_clinical_actor else "BOOKING_CREATED"),
                target_ref=booking_code,
                details=(
                    f"Locked {doc['name']} · {payload.slot_date} {payload.slot_time} MMT ({duration_min}m) "
                    f"({payload.visit_mode}) for Patient {patient_no}"
                ),
            )
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
            return _row_to_appointment(
                appt_row,
                viewer_role="STAFF" if is_clinical_actor else "PATIENT",
                mask_patient_phone=is_clinical_actor,
                include_cancel_token=not is_clinical_actor,
                doctor_lookup=doc_map,
                cutoff_hours=cutoff_hours,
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
        settings = get_clinic_settings(db)
        cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
        doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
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
                    r,
                    mask_patient_phone=False,
                    include_cancel_token=True,
                    doctor_lookup=doc_map,
                    cutoff_hours=cutoff_hours,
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
                        r,
                        mask_patient_phone=False,
                        include_cancel_token=True,
                        doctor_lookup=doc_map,
                        cutoff_hours=cutoff_hours,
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

            role = str(user["role"]) if user else "PATIENT"
            allowed_cancel_states = {"BOOKED", "CHECKED_IN"} if role in {"DOCTOR", "STAFF", "ADMIN"} else {"BOOKED"}
            if row["status"] not in allowed_cancel_states:
                raise HTTPException(
                    status_code=409,
                    detail=f"Cannot cancel an appointment in '{row['status']}' state.",
                )

            settings = get_clinic_settings(db)
            cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}

            if role in {"DOCTOR", "STAFF", "ADMIN"}:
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
                if cutoff_hours > 0 and (slot_dt - now_mmt()) < timedelta(hours=cutoff_hours):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail={
                            "code": "CANCELLATION_WINDOW_CLOSED",
                            "message": (
                                f"Online self-cancellation closes {cutoff_hours} hours before the {row['slot_time']} MMT slot. "
                                f"Please call Royal Care reception directly so our desk can assist."
                            ),
                            "reception_phone": str(settings["reception_hotline"]),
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
            if row.get("patient_user_id"):
                create_user_notification(
                    db,
                    user_id=int(row["patient_user_id"]),
                    target_date=str(row["slot_date"]),
                    booking_code=code,
                    title=f"Appointment Cancelled ({code})",
                    message=f"Visit on {row['slot_date']} at {row['slot_time']} MMT cancelled ({reason_clean}).",
                    kind="CANCELLATION",
                )
            doc_user = db.fetchone(
                "SELECT id FROM users WHERE role = 'DOCTOR' AND doctor_id = ? AND is_active = 1 LIMIT 1",
                (row["doctor_id"],),
            )
            if doc_user:
                create_user_notification(
                    db,
                    user_id=int(doc_user["id"]),
                    target_date=str(row["slot_date"]),
                    booking_code=code,
                    title=f"Slot Released ({code})",
                    message=f"Patient {row.get('patient_number') or ''} cancelled {row['slot_date']} {row['slot_time']} MMT.",
                    kind="CANCELLATION",
                )
            append_audit_log(
                db,
                actor_email=str(user["email"]) if user else str(row["patient_email"]),
                actor_name=str(user["name"]) if (user and role in {"DOCTOR", "STAFF", "ADMIN"}) else str(row.get("patient_number") or "Patient"),
                actor_role=role,
                action="BOOKING_CANCELLED",
                target_ref=code,
                details=f"Cancelled {row['slot_date']} {row['slot_time']} MMT · Patient {row.get('patient_number') or ''} · Reason: {reason_clean}",
            )
            return _row_to_appointment(
                updated,
                viewer_role=role,
                mask_patient_phone=(role in {"DOCTOR", "STAFF", "ADMIN"}),
                doctor_lookup=doc_map,
                cutoff_hours=cutoff_hours,
            )


@app.post("/api/appointments/{booking_code}/reschedule", response_model=AppointmentOut)
async def reschedule_appointment(
    booking_code: str,
    payload: RescheduleAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    """Atomically move an existing BOOKED appointment to a new open slot for the same specialist."""
    code = booking_code.strip().upper()
    current = now_mmt()
    today_iso = current.strftime("%Y-%m-%d")
    max_iso = (current + timedelta(days=60)).strftime("%Y-%m-%d")
    if payload.slot_date < today_iso or payload.slot_date > max_iso:
        raise HTTPException(status_code=400, detail="New date is outside the 60-day MMT booking window.")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            settings = get_clinic_settings(db)
            cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}

            row = db.fetchone("SELECT * FROM appointments WHERE booking_code = ?", (code,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            if row["status"] != "BOOKED":
                raise HTTPException(status_code=409, detail=f"Cannot reschedule an appointment in '{row['status']}' state.")

            doc = doc_map.get(str(row["doctor_id"]))
            if not doc or payload.slot_time not in doc["daily_slots"]:
                raise HTTPException(status_code=400, detail="Selected time is not part of this specialist's schedule.")

            weekday_idx = datetime.strptime(payload.slot_date, "%Y-%m-%d").weekday()
            if weekday_idx not in list(doc.get("working_days", [0, 1, 2, 3, 4, 5, 6])):
                raise HTTPException(status_code=400, detail="Specialist is off on the selected date.")
            hol = db.fetchone(
                "SELECT reason FROM doctor_holidays WHERE doctor_id = ? AND holiday_date = ?",
                (row["doctor_id"], payload.slot_date),
            )
            if hol:
                raise HTTPException(status_code=409, detail=f"Doctor unavailable on {payload.slot_date} ({hol['reason']}).")

            new_slot_dt = slot_start_mmt(payload.slot_date, payload.slot_time)
            if new_slot_dt <= current:
                raise HTTPException(status_code=400, detail="Cannot reschedule into a past time slot.")

            role = str(user["role"]) if user else "PATIENT"
            if role in {"DOCTOR", "STAFF", "ADMIN"}:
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
                if cutoff_hours > 0 and (old_slot_dt - current) < timedelta(hours=cutoff_hours):
                    raise HTTPException(
                        status_code=400,
                        detail={
                            "code": "CANCELLATION_WINDOW_CLOSED",
                            "message": (
                                f"Online changes close {cutoff_hours} hours before {row['slot_time']} MMT. "
                                "Please call Royal Care reception directly."
                            ),
                            "reception_phone": str(settings["reception_hotline"]),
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
            if row.get("patient_user_id"):
                create_user_notification(
                    db,
                    user_id=int(row["patient_user_id"]),
                    target_date=payload.slot_date,
                    booking_code=code,
                    title=f"Appointment Rescheduled ({code})",
                    message=f"Moved to {payload.slot_date} at {payload.slot_time} MMT.",
                    kind="RESCHEDULE",
                )
            append_audit_log(
                db,
                actor_email=str(user["email"]) if user else str(row["patient_email"]),
                actor_name=str(user["name"]) if (user and role in {"DOCTOR", "STAFF", "ADMIN"}) else str(row.get("patient_number") or "Patient"),
                actor_role=role,
                action="BOOKING_RESCHEDULED",
                target_ref=code,
                details=f"Patient {row.get('patient_number') or ''} moved from {row['slot_date']} {row['slot_time']} to {payload.slot_date} {payload.slot_time} MMT",
            )
            return _row_to_appointment(
                updated,
                viewer_role=role,
                mask_patient_phone=(role in {"DOCTOR", "STAFF", "ADMIN"}),
                include_cancel_token=(role == "PATIENT"),
                doctor_lookup=doc_map,
                cutoff_hours=cutoff_hours,
            )


@app.get("/api/staff/schedule", response_model=StaffScheduleResponse)
def get_staff_schedule(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    doctor_id: Optional[str] = Query(default=None, max_length=32),
    specialty: Optional[str] = Query(default=None, max_length=80),
    q: Optional[str] = Query(default=None, max_length=80),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> StaffScheduleResponse:
    dates = next_seven_mmt_dates()
    target_date = date or dates[0]

    with get_connection() as db:
        settings = get_clinic_settings(db)
        cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
        catalog = load_doctors_list(db, include_inactive=False)
        doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}

        selected_doctor_id = doctor_id
        if user.get("role") == "DOCTOR":
            own_doc = str(user.get("doctor_id") or "")
            if selected_doctor_id and selected_doctor_id != own_doc:
                _enforce_doctor_scope(user, selected_doctor_id, db)
            selected_doctor_id = own_doc

        target_doctors = (
            [doc_map[selected_doctor_id]]
            if selected_doctor_id and selected_doctor_id in doc_map
            else catalog
        )
        if specialty and specialty.lower() != "all":
            target_doctors = [d for d in target_doctors if str(d["specialty"]).lower() == specialty.lower()]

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

            hol = db.fetchone(
                "SELECT reason FROM doctor_holidays WHERE doctor_id = ? AND holiday_date = ?",
                (doc_id, target_date),
            )
            weekday_idx = datetime.strptime(target_date, "%Y-%m-%d").weekday()
            is_day_off = (hol is not None) or (weekday_idx not in list(doc.get("working_days", [0, 1, 2, 3, 4, 5, 6])))
            day_off_reason = str(hol["reason"]) if hol else ("Scheduled day off" if weekday_idx not in list(doc.get("working_days", [0, 1, 2, 3, 4, 5, 6])) else None)

            for slot_t in doc["daily_slots"]:
                slot_key = f"{doc_id}:{target_date}:{slot_t}"
                if slot_t in appt_by_time:
                    appt_row = appt_by_time[slot_t]
                    appt_out = _row_to_appointment(
                        appt_row,
                        viewer_role=str(user.get("role", "STAFF")),
                        mask_patient_phone=True,
                        doctor_lookup=doc_map,
                        cutoff_hours=cutoff_hours,
                    )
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
                            fee_mmk=int(doc["fee_mmk"]),
                            slot_date=target_date,
                            slot_time=slot_t,
                            state=st,  # type: ignore[arg-type]
                            appointment=appt_out,
                        )
                    )
                elif is_day_off:
                    rows.append(
                        StaffScheduleRow(
                            slot_key=slot_key,
                            doctor_id=doc_id,
                            doctor_name=str(doc["name"]),
                            doctor_specialty=str(doc["specialty"]),
                            room_number=str(doc["room_number"]),
                            fee_mmk=int(doc["fee_mmk"]),
                            slot_date=target_date,
                            slot_time=slot_t,
                            state="BLOCKED",
                            block_reason=day_off_reason or "Off duty",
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
                            fee_mmk=int(doc["fee_mmk"]),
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
                            fee_mmk=int(doc["fee_mmk"]),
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
                        needle in r.appointment.patient_number.lower()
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


@app.post("/api/staff/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_staff_appointment(
    payload: StaffCreateAppointmentRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    """Create a scheduled advance booking or immediate walk-in on a patient's behalf."""
    with get_connection() as db:
        _enforce_doctor_scope(user, payload.doctor_id, db)

    return await _atomic_create_appointment(
        payload=payload,
        patient_user_id=None,
        actor_email=str(user["email"]),
        actor_name=str(user["name"]),
        actor_role=str(user["role"]),
        is_walk_in=payload.is_walk_in,
    )


@app.post("/api/staff/walk-in", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_walk_in(
    payload: WalkInAppointmentRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    with get_connection() as db:
        _enforce_doctor_scope(user, payload.doctor_id, db)

    return await _atomic_create_appointment(
        payload=payload,
        patient_user_id=None,
        actor_email=str(user["email"]),
        actor_name=str(user["name"]),
        actor_role=str(user["role"]),
        is_walk_in=True,
    )


@app.patch("/api/staff/appointments/{appointment_id}", response_model=AppointmentOut)
async def update_staff_appointment(
    appointment_id: int,
    payload: StaffUpdateAppointmentRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    """Update specialist, date, 20-min slot, visit mode, reason, note, or workflow status."""
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")

            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            if row["status"] == "CANCELLED":
                raise HTTPException(status_code=409, detail="Cancelled appointments cannot be edited.")

            target_doctor_id = (payload.doctor_id or str(row["doctor_id"])).strip()
            _enforce_doctor_scope(user, target_doctor_id, db)

            target_date = payload.slot_date or str(row["slot_date"])
            target_time = payload.slot_time or str(row["slot_time"])
            target_mode = payload.visit_mode or str(row["visit_mode"])
            target_reason = (payload.reason if payload.reason is not None else str(row["reason"])).strip()
            target_note = (
                payload.clinical_note
                if payload.clinical_note is not None
                else str(row.get("clinical_note") or "")
            ).strip()
            target_status = payload.status or str(row["status"])

            schedule_changed = (
                target_doctor_id != str(row["doctor_id"])
                or target_date != str(row["slot_date"])
                or target_time != str(row["slot_time"])
            )
            needs_slot_lock = target_status in {"BOOKED", "CHECKED_IN"}

            if schedule_changed or (needs_slot_lock and row.get("active_slot_lock") != 1):
                doc, _settings, duration_min, cutoff_hours = _validate_slot_target(
                    db,
                    doctor_id=target_doctor_id,
                    slot_date=target_date,
                    slot_time=target_time,
                    visit_mode=target_mode,
                    allow_past=not schedule_changed,
                    exclude_appointment_id=appointment_id,
                )
            else:
                settings = get_clinic_settings(db)
                duration_min = int(row.get("duration_minutes") or settings.get("slot_duration_minutes", 20))
                cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
                doc = load_doctor_by_id(db, target_doctor_id)
                if not doc:
                    raise HTTPException(status_code=404, detail="Selected specialist not found")
                if target_mode == "VIDEO" and not doc["supports_video"]:
                    raise HTTPException(
                        status_code=400,
                        detail=f"{doc['name']} sees patients in-clinic only.",
                    )

            ts = now_mmt().isoformat(timespec="seconds")
            next_lock = 1 if target_status in {"BOOKED", "CHECKED_IN"} else None
            try:
                db.execute(
                    """
                    UPDATE appointments
                    SET doctor_id = ?, slot_date = ?, slot_time = ?, duration_minutes = ?,
                        visit_mode = ?, reason = ?, clinical_note = ?, status = ?,
                        active_slot_lock = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        target_doctor_id,
                        target_date,
                        target_time,
                        duration_min,
                        target_mode,
                        target_reason,
                        target_note,
                        target_status,
                        next_lock,
                        ts,
                        appointment_id,
                    ),
                )
            except Exception as exc:
                if is_integrity_error(exc):
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Target slot was just booked by another request.",
                    ) from exc
                raise

            updated = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            assert updated is not None
            bcode = str(row["booking_code"])
            pno = str(row.get("patient_number") or "PT-1000")
            if schedule_changed and row.get("patient_user_id"):
                create_user_notification(
                    db,
                    user_id=int(row["patient_user_id"]),
                    target_date=target_date,
                    booking_code=bcode,
                    title=f"Appointment Updated ({bcode})",
                    message=f"Updated to {doc['name']} on {target_date} at {target_time} MMT ({target_mode}).",
                    kind="RESCHEDULE",
                )
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="APPOINTMENT_UPDATED",
                target_ref=bcode,
                details=(
                    f"Updated Patient {pno} ({bcode}): {doc['name']} · {target_date} {target_time} MMT · "
                    f"{target_mode} · Status {target_status}"
                ),
            )
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
            return _row_to_appointment(
                updated,
                viewer_role=str(user.get("role", "STAFF")),
                mask_patient_phone=True,
                doctor_lookup=doc_map,
                cutoff_hours=cutoff_hours,
            )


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
            pno = str(row.get("patient_number") or "PT-1000")
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PATIENT_CHECKED_IN",
                target_ref=str(row["booking_code"]),
                details=f"Checked in Patient {pno} ({row['slot_time']} MMT)",
            )
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
            return _row_to_appointment(
                updated,
                viewer_role=str(user.get("role", "STAFF")),
                mask_patient_phone=True,
                doctor_lookup=doc_map,
            )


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
            pno = str(row.get("patient_number") or "PT-1000")
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="VISIT_COMPLETED",
                target_ref=str(row["booking_code"]),
                details=f"Completed consultation for Patient {pno}" + (" · Note recorded" if note else ""),
            )
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
            return _row_to_appointment(
                updated,
                viewer_role=str(user.get("role", "STAFF")),
                mask_patient_phone=True,
                doctor_lookup=doc_map,
            )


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
            pno = str(row.get("patient_number") or "PT-1000")
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="MARKED_NO_SHOW",
                target_ref=str(row["booking_code"]),
                details=f"Marked Patient {pno} as no-show ({row['slot_time']} MMT)",
            )
            doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}
            return _row_to_appointment(
                updated,
                viewer_role=str(user.get("role", "STAFF")),
                mask_patient_phone=True,
                doctor_lookup=doc_map,
            )


@app.post("/api/staff/appointments/{appointment_id}/reveal-phone", response_model=RevealPhoneResponse)
async def reveal_patient_phone(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_admin),
) -> RevealPhoneResponse:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            pno = str(row.get("patient_number") or "PT-1000")
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PHONE_REVEALED",
                target_ref=str(row["booking_code"]),
                details=f"Emergency callback lookup logged for Patient {pno}",
            )
            return RevealPhoneResponse(
                appointment_id=int(row["id"]),
                booking_code=str(row["booking_code"]),
                patient_phone=str(row["patient_phone"]),
            )


@app.get("/api/staff/patients", response_model=list[PatientAccessSummary])
def list_patient_access(
    user: dict[str, object] = Depends(require_staff_or_admin),
) -> list[PatientAccessSummary]:
    """List anonymized Patient Numbers (PT-XXXX) and access state for Front Desk / Admin management."""

    with get_connection() as db:
        user_rows = db.fetchall(
            "SELECT patient_number, is_active FROM users WHERE role = 'PATIENT' AND patient_number IS NOT NULL"
        )
        appt_rows = db.fetchall(
            "SELECT patient_number, status, slot_date FROM appointments WHERE patient_number IS NOT NULL"
        )

    summary_map: dict[str, dict[str, Any]] = {}
    for ur in user_rows:
        pno = str(ur["patient_number"])
        summary_map[pno] = {
            "patient_number": pno,
            "account_active": int(ur.get("is_active", 1)) == 1,
            "has_account": True,
            "total_bookings": 0,
            "active_bookings": 0,
            "last_visit_date": None,
        }

    for ar in appt_rows:
        pno = str(ar["patient_number"])
        entry = summary_map.setdefault(
            pno,
            {
                "patient_number": pno,
                "account_active": True,
                "has_account": False,
                "total_bookings": 0,
                "active_bookings": 0,
                "last_visit_date": None,
            },
        )
        entry["total_bookings"] += 1
        if ar["status"] in {"BOOKED", "CHECKED_IN"}:
            entry["active_bookings"] += 1
        s_date = str(ar["slot_date"])
        if entry["last_visit_date"] is None or s_date > str(entry["last_visit_date"]):
            entry["last_visit_date"] = s_date

    ordered = sorted(summary_map.values(), key=lambda x: str(x["patient_number"]))
    return [PatientAccessSummary(**item) for item in ordered]


@app.delete("/api/staff/patients/{patient_number}/access")
async def revoke_patient_access(
    patient_number: str,
    user: dict[str, object] = Depends(require_staff_or_admin),
) -> dict[str, str]:
    """Reception / Admin control: deactivate patient access, scrub personal details, and free active slot locks."""

    pno = patient_number.strip().upper()
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            u_match = db.fetchone("SELECT id FROM users WHERE patient_number = ? AND role = 'PATIENT'", (pno,))
            a_matches = db.fetchall("SELECT id, status FROM appointments WHERE patient_number = ?", (pno,))
            if not u_match and not a_matches:
                raise HTTPException(status_code=404, detail="Patient number not found")

            ts = now_mmt().isoformat(timespec="seconds")
            if u_match:
                db.execute("UPDATE users SET is_active = 0 WHERE id = ?", (u_match["id"],))

            db.execute(
                """
                UPDATE appointments
                SET status = CASE WHEN status IN ('BOOKED', 'CHECKED_IN') THEN 'CANCELLED' ELSE status END,
                    active_slot_lock = NULL,
                    patient_name = 'Access Removed',
                    patient_phone = '0000000000',
                    patient_email = ?,
                    cancel_reason = CASE WHEN status IN ('BOOKED', 'CHECKED_IN') THEN 'Access removed by clinic staff' ELSE cancel_reason END,
                    updated_at = ?
                WHERE patient_number = ?
                """,
                (f"{pno.lower()}@removed.invalid", ts, pno),
            )
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user.get("role", "STAFF")),
                action="PATIENT_ACCESS_REVOKED",
                target_ref=pno,
                details=f"Removed portal access and active holds for Patient {pno}",
            )
    return {"status": "revoked", "patient_number": pno}


@app.delete("/api/staff/appointments/{appointment_id}")
async def delete_staff_appointment(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_admin),
) -> dict[str, str]:
    """Reception / Admin control to remove an appointment record cleanly and release its slot."""

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM appointments WHERE id = ?", (appointment_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            bcode = str(row["booking_code"])
            pno = str(row.get("patient_number") or "PT-1000")
            db.execute("DELETE FROM appointments WHERE id = ?", (appointment_id,))
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role="STAFF",
                action="APPOINTMENT_REMOVED",
                target_ref=bcode,
                details=f"Removed booking {bcode} for Patient {pno} and released slot",
            )
    return {"status": "removed", "booking_code": bcode}


@app.post("/api/staff/slots/block", status_code=status.HTTP_201_CREATED)
async def block_slot(
    payload: BlockSlotRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> dict[str, str]:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            doc = load_doctor_by_id(db, payload.doctor_id)
            if not doc:
                raise HTTPException(status_code=404, detail="Doctor not found")
            _enforce_doctor_scope(user, payload.doctor_id, db)
            active = db.fetchone(
                """
                SELECT booking_code, patient_number, status FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                  AND status IN ('BOOKED', 'CHECKED_IN')
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            if active:
                pno = str(active.get("patient_number") or "PT-1000")
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "SLOT_ALREADY_BOOKED",
                        "message": (
                            f"Cannot block {payload.slot_time} MMT — Patient #{pno} "
                            f"({active['booking_code']}) currently holds this slot. Cancel or reschedule first."
                        ),
                        "affected_patient": f"Patient #{pno}",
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
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            doc = load_doctor_by_id(db, payload.doctor_id)
            if not doc:
                raise HTTPException(status_code=404, detail="Doctor not found")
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
            doc = load_doctor_by_id(db, str(user.get("doctor_id") or ""))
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


# ==============================================================================
# VISUAL CALENDAR & DATE NOTIFICATION TOGGLES
# ==============================================================================


@app.get("/api/calendar", response_model=CalendarMonthResponse)
def get_calendar_month(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    doctor_id: Optional[str] = Query(default=None, max_length=32),
    codes: Optional[str] = Query(default=None, max_length=400),
    tokens: Optional[str] = Query(default=None, max_length=2500),
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> CalendarMonthResponse:
    """Return a clean monthly visual calendar summary strictly scoped to the caller's role & permissions."""
    current = now_mmt()
    today_iso = current.strftime("%Y-%m-%d")
    target_month = month or current.strftime("%Y-%m")
    yr, mo = [int(x) for x in target_month.split("-")]
    days_in_month = monthrange(yr, mo)[1]
    month_dates = [f"{target_month}-{d:02d}" for d in range(1, days_in_month + 1)]
    start_date, end_date = month_dates[0], month_dates[-1]

    role = str(user.get("role")) if user else "PATIENT"
    code_list = [c.strip().upper() for c in (codes or "").split(",") if c.strip()][:20]
    token_list = [t.strip() for t in (tokens or "").split(",") if t.strip()][:20]
    code_token_map = {code_list[i]: token_list[i] for i in range(min(len(code_list), len(token_list)))}

    with get_connection() as db:
        settings = get_clinic_settings(db)
        default_notif = bool(settings.get("notifications_default_on", True))
        cutoff_hours = int(settings.get("cancel_cutoff_hours", 2))
        catalog = load_doctors_list(db, include_inactive=False)
        doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}

        scoped_doc_id = doctor_id
        if role == "DOCTOR" and user:
            own_doc = str(user.get("doctor_id") or "")
            if scoped_doc_id and scoped_doc_id != own_doc:
                _enforce_doctor_scope(user, scoped_doc_id, db)
            scoped_doc_id = own_doc

        # Load relevant appointments respecting strict ownership/RBAC rules
        appts_by_date: dict[str, list[AppointmentOut]] = {d: [] for d in month_dates}
        if role in {"DOCTOR", "STAFF", "ADMIN"} and user:
            params: list[Any] = [start_date, end_date]
            sql = "SELECT * FROM appointments WHERE slot_date BETWEEN ? AND ?"
            if scoped_doc_id and scoped_doc_id != "ALL":
                sql += " AND doctor_id = ?"
                params.append(scoped_doc_id)
            sql += " ORDER BY slot_date ASC, slot_time ASC"
            for r in db.fetchall(sql, params):
                appts_by_date.setdefault(str(r["slot_date"]), []).append(
                    _row_to_appointment(
                        r,
                        viewer_role=role,
                        mask_patient_phone=True,
                        doctor_lookup=doc_map,
                        cutoff_hours=cutoff_hours,
                    )
                )
        else:
            seen_codes: set[str] = set()
            if user:
                rows = db.fetchall(
                    """
                    SELECT * FROM appointments
                    WHERE (patient_user_id = ? OR LOWER(patient_email) = ?)
                      AND slot_date BETWEEN ? AND ?
                    ORDER BY slot_date ASC, slot_time ASC
                    """,
                    (int(str(user["sub"])), str(user["email"]).lower(), start_date, end_date),
                )
                for r in rows:
                    bcode = str(r["booking_code"])
                    seen_codes.add(bcode)
                    appts_by_date.setdefault(str(r["slot_date"]), []).append(
                        _row_to_appointment(
                            r,
                            viewer_role="PATIENT",
                            mask_patient_phone=False,
                            include_cancel_token=True,
                            doctor_lookup=doc_map,
                            cutoff_hours=cutoff_hours,
                        )
                    )
            if code_token_map:
                placeholders = ",".join("?" for _ in code_token_map)
                rows = db.fetchall(
                    f"SELECT * FROM appointments WHERE booking_code IN ({placeholders}) AND slot_date BETWEEN ? AND ?",
                    [*code_token_map.keys(), start_date, end_date],
                )
                for r in rows:
                    bcode = str(r["booking_code"])
                    proof = code_token_map.get(bcode, "")
                    if bcode not in seen_codes and proof and verify_guest_cancel_token(bcode, str(r["patient_email"]), proof):
                        seen_codes.add(bcode)
                        appts_by_date.setdefault(str(r["slot_date"]), []).append(
                            _row_to_appointment(
                                r,
                                viewer_role="PATIENT",
                                mask_patient_phone=False,
                                include_cancel_token=True,
                                doctor_lookup=doc_map,
                                cutoff_hours=cutoff_hours,
                            )
                        )

        pref_map: dict[str, bool] = {}
        if user:
            pref_rows = db.fetchall(
                "SELECT target_date, enabled FROM notification_preferences WHERE user_id = ? AND target_date BETWEEN ? AND ?",
                (int(str(user["sub"])), start_date, end_date),
            )
            pref_map = {str(p["target_date"]): bool(p["enabled"]) for p in pref_rows}

        hol_rows = db.fetchall(
            "SELECT doctor_id, holiday_date, reason FROM doctor_holidays WHERE holiday_date BETWEEN ? AND ?",
            (start_date, end_date),
        )
        hol_by_date_doc = {(str(h["holiday_date"]), str(h["doctor_id"])): str(h["reason"]) for h in hol_rows}

        target_docs = [doc_map[scoped_doc_id]] if (scoped_doc_id and scoped_doc_id in doc_map) else catalog
        days_out: list[CalendarDaySummary] = []

        for d_iso in month_dates:
            day_appts = appts_by_date.get(d_iso, [])
            open_cnt = 0
            day_hol = False
            hol_reason: Optional[str] = None
            if d_iso >= today_iso and target_docs:
                for doc in target_docs:
                    _, d_open, d_off, d_reason = _compute_slots_for_doctor(db, doc, d_iso, current)
                    open_cnt += d_open
                    if scoped_doc_id and d_off:
                        day_hol = True
                        hol_reason = d_reason
                if not scoped_doc_id and hol_by_date_doc and all((d_iso, str(doc["id"])) in hol_by_date_doc for doc in target_docs):
                    day_hol = True
                    hol_reason = "Clinic holiday"

            days_out.append(
                CalendarDaySummary(
                    date=d_iso,
                    open_slots_count=open_cnt,
                    booked_count=sum(1 for a in day_appts if a.status == "BOOKED"),
                    checked_in_count=sum(1 for a in day_appts if a.status == "CHECKED_IN"),
                    completed_count=sum(1 for a in day_appts if a.status == "COMPLETED"),
                    cancelled_count=sum(1 for a in day_appts if a.status == "CANCELLED"),
                    is_holiday=day_hol,
                    holiday_reason=hol_reason,
                    reminder_enabled=pref_map.get(d_iso, default_notif),
                    appointments=day_appts,
                )
            )

    return CalendarMonthResponse(month=target_month, today_mmt=today_iso, days=days_out)


@app.get("/api/notifications", response_model=NotificationsOverviewResponse)
def get_notifications_overview(
    user: dict[str, object] = Depends(get_current_user),
) -> NotificationsOverviewResponse:
    """Return user's per-date notification On/Off preferences and recent alerts."""
    user_id = int(str(user["sub"]))
    role = str(user.get("role", "PATIENT"))
    current = now_mmt()
    today_iso = current.strftime("%Y-%m-%d")

    with get_connection() as db:
        settings = get_clinic_settings(db)
        default_enabled = bool(settings.get("notifications_default_on", True))
        doc_map = {str(d["id"]): d for d in load_doctors_list(db, include_inactive=True)}

        prefs_rows = db.fetchall(
            "SELECT target_date, enabled FROM notification_preferences WHERE user_id = ? ORDER BY target_date ASC",
            (user_id,),
        )
        pref_map = {str(r["target_date"]): bool(r["enabled"]) for r in prefs_rows}

        date_appts: dict[str, list[dict[str, Any]]] = {}
        if role == "PATIENT":
            rows = db.fetchall(
                """
                SELECT slot_date, doctor_id FROM appointments
                WHERE (patient_user_id = ? OR LOWER(patient_email) = ?)
                  AND status IN ('BOOKED', 'CHECKED_IN')
                  AND slot_date >= ?
                ORDER BY slot_date ASC
                """,
                (user_id, str(user.get("email", "")).lower(), today_iso),
            )
            for r in rows:
                date_appts.setdefault(str(r["slot_date"]), []).append(r)
        elif role == "DOCTOR" and user.get("doctor_id"):
            rows = db.fetchall(
                """
                SELECT slot_date, doctor_id FROM appointments
                WHERE doctor_id = ? AND status IN ('BOOKED', 'CHECKED_IN') AND slot_date >= ?
                ORDER BY slot_date ASC
                """,
                (str(user["doctor_id"]), today_iso),
            )
            for r in rows:
                date_appts.setdefault(str(r["slot_date"]), []).append(r)

        candidate_dates = sorted({today_iso, *pref_map.keys(), *date_appts.keys()})
        date_preferences: list[NotificationPreferenceOut] = []
        for d_iso in candidate_dates:
            rows_on_day = date_appts.get(d_iso, [])
            docs_summary = sorted(
                {str(doc_map.get(str(r["doctor_id"]), {}).get("name", "Specialist")) for r in rows_on_day}
            )
            date_preferences.append(
                NotificationPreferenceOut(
                    target_date=d_iso,
                    enabled=pref_map.get(d_iso, default_enabled),
                    appointment_count=len(rows_on_day),
                    doctors_summary=docs_summary,
                )
            )

        notif_rows = db.fetchall(
            "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40",
            (user_id,),
        )
        notifications = [
            NotificationItemOut(
                id=int(n["id"]),
                target_date=str(n["target_date"]),
                booking_code=n.get("booking_code"),
                title=str(n["title"]),
                message=str(n["message"]),
                kind=str(n.get("kind", "INFO")),
                is_read=bool(n.get("is_read", 0)),
                created_at=str(n["created_at"]),
            )
            for n in notif_rows
        ]
        unread_count = sum(1 for n in notifications if not n.is_read)

    return NotificationsOverviewResponse(
        default_enabled=default_enabled,
        date_preferences=date_preferences,
        notifications=notifications,
        unread_count=unread_count,
    )


@app.put("/api/notifications/date-toggle", response_model=NotificationPreferenceOut)
def toggle_date_notification(
    payload: DateNotificationToggleRequest,
    user: dict[str, object] = Depends(get_current_user),
) -> NotificationPreferenceOut:
    """Turn date-based clinic reminder notifications ON or OFF for the signed-in user."""
    user_id = int(str(user["sub"]))
    ts = now_mmt().isoformat(timespec="seconds")
    with get_connection(immediate=True) as db:
        if db.engine == "mysql":
            db.execute(
                """
                INSERT INTO notification_preferences (user_id, target_date, enabled, updated_at)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), updated_at = VALUES(updated_at)
                """,
                (user_id, payload.target_date, 1 if payload.enabled else 0, ts),
            )
        else:
            db.execute(
                """
                INSERT INTO notification_preferences (user_id, target_date, enabled, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id, target_date)
                DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at
                """,
                (user_id, payload.target_date, 1 if payload.enabled else 0, ts),
            )
    return NotificationPreferenceOut(
        target_date=payload.target_date,
        enabled=payload.enabled,
        appointment_count=0,
        doctors_summary=[],
    )


@app.post("/api/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, str]:
    user_id = int(str(user["sub"]))
    with get_connection(immediate=True) as db:
        row = db.fetchone("SELECT id, user_id FROM notifications WHERE id = ?", (notif_id,))
        if not row or int(row["user_id"]) != user_id:
            raise HTTPException(status_code=404, detail="Notification not found")
        db.execute("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?", (notif_id, user_id))
    return {"status": "read"}


@app.post("/api/notifications/read-all")
def mark_all_notifications_read(
    user: dict[str, object] = Depends(get_current_user),
) -> dict[str, str]:
    user_id = int(str(user["sub"]))
    with get_connection(immediate=True) as db:
        db.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user_id,))
    return {"status": "all_read"}


# ==============================================================================
# DOCTOR SCHEDULE, BREAKS & HOLIDAY CONFIGURATION
# ==============================================================================


@app.get("/api/doctor/holidays", response_model=list[DoctorHolidayOut])
def list_doctor_holidays(
    doctor_id: Optional[str] = Query(default=None, max_length=32),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> list[DoctorHolidayOut]:
    role = str(user.get("role"))
    target_doc = doctor_id
    with get_connection() as db:
        if role == "DOCTOR":
            own_doc = str(user.get("doctor_id") or "")
            if target_doc and target_doc != own_doc:
                _enforce_doctor_scope(user, target_doc, db)
            target_doc = own_doc

        if target_doc:
            rows = db.fetchall(
                "SELECT * FROM doctor_holidays WHERE doctor_id = ? ORDER BY holiday_date ASC",
                (target_doc,),
            )
        else:
            rows = db.fetchall("SELECT * FROM doctor_holidays ORDER BY holiday_date ASC")
    return [
        DoctorHolidayOut(
            id=int(r["id"]),
            doctor_id=str(r["doctor_id"]),
            holiday_date=str(r["holiday_date"]),
            reason=str(r["reason"]),
            created_by=str(r["created_by"]),
            created_at=str(r["created_at"]),
        )
        for r in rows
    ]


@app.post("/api/doctor/holidays", response_model=DoctorHolidayOut, status_code=status.HTTP_201_CREATED)
async def create_doctor_holiday(
    payload: DoctorHolidayRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> DoctorHolidayOut:
    role = str(user.get("role"))
    target_doc = payload.doctor_id or str(user.get("doctor_id") or "")
    if role == "STAFF":
        raise HTTPException(status_code=403, detail="Doctors or Administrators manage doctor holidays.")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            _enforce_doctor_scope(user, target_doc, db)
            doc = load_doctor_by_id(db, target_doc)
            if not doc:
                raise HTTPException(status_code=404, detail="Doctor not found")

            active = db.fetchone(
                "SELECT COUNT(*) AS c FROM appointments WHERE doctor_id = ? AND slot_date = ? AND status IN ('BOOKED', 'CHECKED_IN')",
                (target_doc, payload.holiday_date),
            )
            if active and int(active["c"]) > 0:
                raise HTTPException(
                    status_code=409,
                    detail=f"Cannot mark {payload.holiday_date} as leave while {active['c']} active booking(s) remain.",
                )

            ts = now_mmt().isoformat(timespec="seconds")
            if db.engine == "mysql":
                db.execute(
                    """
                    INSERT INTO doctor_holidays (doctor_id, holiday_date, reason, created_by, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE reason = VALUES(reason)
                    """,
                    (target_doc, payload.holiday_date, payload.reason.strip(), str(user["email"]), ts),
                )
            else:
                db.execute(
                    """
                    INSERT INTO doctor_holidays (doctor_id, holiday_date, reason, created_by, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(doctor_id, holiday_date)
                    DO UPDATE SET reason = excluded.reason
                    """,
                    (target_doc, payload.holiday_date, payload.reason.strip(), str(user["email"]), ts),
                )
            row = db.fetchone(
                "SELECT * FROM doctor_holidays WHERE doctor_id = ? AND holiday_date = ?",
                (target_doc, payload.holiday_date),
            )
            assert row is not None
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=role,
                action="DOCTOR_HOLIDAY_SET",
                target_ref=f"{doc['name']} · {payload.holiday_date}",
                details=payload.reason.strip(),
            )
            return DoctorHolidayOut(
                id=int(row["id"]),
                doctor_id=str(row["doctor_id"]),
                holiday_date=str(row["holiday_date"]),
                reason=str(row["reason"]),
                created_by=str(row["created_by"]),
                created_at=str(row["created_at"]),
            )


@app.delete("/api/doctor/holidays/{holiday_id}")
async def delete_doctor_holiday(
    holiday_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> dict[str, str]:
    role = str(user.get("role"))
    if role == "STAFF":
        raise HTTPException(status_code=403, detail="Doctors or Administrators manage doctor holidays.")
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM doctor_holidays WHERE id = ?", (holiday_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Holiday entry not found")
            _enforce_doctor_scope(user, str(row["doctor_id"]), db)
            db.execute("DELETE FROM doctor_holidays WHERE id = ?", (holiday_id,))
    return {"status": "removed"}


@app.put("/api/doctor/schedule-config")
async def update_doctor_schedule_config(
    payload: DoctorScheduleConfigRequest,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> dict[str, Any]:
    role = str(user.get("role"))
    if role == "STAFF":
        raise HTTPException(status_code=403, detail="Only Doctors or Administrators may update working hours.")
    target_doc = payload.doctor_id or str(user.get("doctor_id") or "")
    if payload.work_start >= payload.work_end:
        raise HTTPException(status_code=400, detail="Working start time must precede end time.")
    if payload.break_start and payload.break_end and payload.break_start >= payload.break_end:
        raise HTTPException(status_code=400, detail="Break start time must precede break end time.")

    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            _enforce_doctor_scope(user, target_doc, db)
            doc = load_doctor_by_id(db, target_doc)
            if not doc:
                raise HTTPException(status_code=404, detail="Doctor not found")
            clean_days = sorted({d for d in payload.working_days if 0 <= d <= 6})
            if not clean_days:
                raise HTTPException(status_code=400, detail="Select at least one working day.")
            db.execute(
                """
                UPDATE doctors
                SET work_start = ?, work_end = ?, break_start = ?, break_end = ?, working_days_json = ?
                WHERE id = ?
                """,
                (
                    payload.work_start,
                    payload.work_end,
                    payload.break_start,
                    payload.break_end,
                    json.dumps(clean_days),
                    target_doc,
                ),
            )
            append_audit_log(
                db,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=role,
                action="DOCTOR_SCHEDULE_UPDATED",
                target_ref=str(doc["name"]),
                details=f"Hours {payload.work_start}-{payload.work_end}, break {payload.break_start or 'None'}-{payload.break_end or 'None'}",
            )
            settings = get_clinic_settings(db)
            slots = generate_20min_slots(
                payload.work_start,
                payload.work_end,
                payload.break_start,
                payload.break_end,
                int(settings.get("slot_duration_minutes", 20)),
            )
    return {"status": "updated", "doctor_id": target_doc, "generated_slots": slots}


# ==============================================================================
# ADMINISTRATOR GOVERNANCE ENDPOINTS (STRICTLY ADMIN-ONLY)
# ==============================================================================


@app.get("/api/admin/overview", response_model=AdminOverviewResponse)
def get_admin_overview(
    _admin: dict[str, object] = Depends(require_admin),
) -> AdminOverviewResponse:
    with get_connection() as db:
        doctors = load_doctors_list(db, include_inactive=True)
        user_rows = db.fetchall("SELECT role, is_active FROM users")
        appt_rows = db.fetchall("SELECT doctor_id, status FROM appointments")

    doc_map = {str(d["id"]): d for d in doctors}
    total_patients = sum(1 for u in user_rows if u["role"] == "PATIENT")
    active_patients = sum(1 for u in user_rows if u["role"] == "PATIENT" and int(u.get("is_active", 1)) == 1)
    total_staff = sum(1 for u in user_rows if u["role"] == "STAFF" and int(u.get("is_active", 1)) == 1)

    by_spec_map: dict[str, dict[str, int]] = {}
    by_doc_map: dict[str, dict[str, Any]] = {}
    for d in doctors:
        by_doc_map[str(d["id"])] = {
            "doctor_id": str(d["id"]),
            "name": str(d["name"]),
            "specialty": str(d["specialty"]),
            "total": 0,
            "completed": 0,
            "cancelled": 0,
        }

    for a in appt_rows:
        did = str(a["doctor_id"])
        st = str(a["status"])
        spec = str(doc_map.get(did, {}).get("specialty", "General Medicine"))
        s_bucket = by_spec_map.setdefault(spec, {"total": 0, "completed": 0, "cancelled": 0})
        s_bucket["total"] += 1
        if st == "COMPLETED":
            s_bucket["completed"] += 1
        elif st == "CANCELLED":
            s_bucket["cancelled"] += 1

        if did in by_doc_map:
            by_doc_map[did]["total"] += 1
            if st == "COMPLETED":
                by_doc_map[did]["completed"] += 1
            elif st == "CANCELLED":
                by_doc_map[did]["cancelled"] += 1

    return AdminOverviewResponse(
        total_doctors=len(doctors),
        active_doctors=sum(1 for d in doctors if d.get("is_active", True)),
        total_patients=total_patients,
        active_patients=active_patients,
        total_staff=total_staff,
        total_appointments=len(appt_rows),
        booked_count=sum(1 for a in appt_rows if a["status"] == "BOOKED"),
        checked_in_count=sum(1 for a in appt_rows if a["status"] == "CHECKED_IN"),
        completed_count=sum(1 for a in appt_rows if a["status"] == "COMPLETED"),
        cancelled_count=sum(1 for a in appt_rows if a["status"] == "CANCELLED"),
        no_show_count=sum(1 for a in appt_rows if a["status"] == "NO_SHOW"),
        by_specialty=[{"specialty": k, **v} for k, v in sorted(by_spec_map.items())],
        by_doctor=list(by_doc_map.values()),
    )


@app.get("/api/admin/users", response_model=list[UserProfile])
def admin_list_users(
    _admin: dict[str, object] = Depends(require_admin),
) -> list[UserProfile]:
    with get_connection() as db:
        rows = db.fetchall("SELECT id, email, full_name, phone, role, doctor_id, patient_number, is_active FROM users ORDER BY id ASC")
    return [
        UserProfile(
            id=int(r["id"]),
            email=str(r["email"]),
            full_name=str(r["full_name"]),
            phone=str(r["phone"]),
            role=r["role"],
            doctor_id=r["doctor_id"],
            patient_number=r.get("patient_number"),
            is_active=bool(r.get("is_active", 1)),
        )
        for r in rows
    ]


@app.post("/api/admin/users", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
async def admin_create_user(
    payload: AdminCreateUserRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> UserProfile:
    email = payload.email.strip().lower()
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            if db.fetchone("SELECT id FROM users WHERE LOWER(email) = ?", (email,)):
                raise HTTPException(status_code=409, detail="Email already exists")
            pno = generate_patient_number(db) if payload.role == "PATIENT" else None
            if payload.role == "DOCTOR" and payload.doctor_id:
                if not load_doctor_by_id(db, payload.doctor_id):
                    raise HTTPException(status_code=404, detail="Assigned doctor profile not found")
            uid = db.execute(
                """
                INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id, patient_number, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    email,
                    hash_password(payload.password),
                    payload.full_name.strip(),
                    payload.phone.strip(),
                    payload.role,
                    payload.doctor_id if payload.role == "DOCTOR" else None,
                    pno,
                ),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="ADMIN_USER_CREATED",
                target_ref=email,
                details=f"Provisioned {payload.role} account",
            )
            return UserProfile(
                id=uid,
                email=email,
                full_name=payload.full_name.strip(),
                phone=payload.phone.strip(),
                role=payload.role,
                doctor_id=payload.doctor_id if payload.role == "DOCTOR" else None,
                patient_number=pno,
                is_active=True,
            )


@app.patch("/api/admin/users/{user_id}/status", response_model=UserProfile)
async def admin_update_user_status(
    user_id: int,
    payload: AdminUpdateUserStatusRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> UserProfile:
    if int(str(admin["sub"])) == user_id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Administrator cannot deactivate their own active session.")
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM users WHERE id = ?", (user_id,))
            if not row:
                raise HTTPException(status_code=404, detail="User not found")
            new_role = payload.role or row["role"]
            new_doc = payload.doctor_id if payload.doctor_id is not None else row["doctor_id"]
            if new_role != "DOCTOR":
                new_doc = None
            db.execute(
                "UPDATE users SET is_active = ?, role = ?, doctor_id = ? WHERE id = ?",
                (1 if payload.is_active else 0, new_role, new_doc, user_id),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="ADMIN_USER_UPDATED",
                target_ref=str(row["email"]),
                details=f"Set role={new_role}, active={payload.is_active}",
            )
            updated = db.fetchone("SELECT * FROM users WHERE id = ?", (user_id,))
            assert updated is not None
            return UserProfile(
                id=int(updated["id"]),
                email=str(updated["email"]),
                full_name=str(updated["full_name"]),
                phone=str(updated["phone"]),
                role=updated["role"],
                doctor_id=updated["doctor_id"],
                patient_number=updated.get("patient_number"),
                is_active=bool(updated.get("is_active", 1)),
            )


@app.get("/api/admin/doctors", response_model=list[DoctorOut])
def admin_list_doctors(
    _admin: dict[str, object] = Depends(require_admin),
) -> list[DoctorOut]:
    current = now_mmt()
    today_iso = current.strftime("%Y-%m-%d")
    with get_connection() as db:
        docs = load_doctors_list(db, include_inactive=True)
        out: list[DoctorOut] = []
        for doc in docs:
            slots, open_cnt, is_hol, hol_reason = _compute_slots_for_doctor(db, doc, today_iso, current)
            out.append(
                DoctorOut(
                    id=str(doc["id"]),
                    name=str(doc["name"]),
                    specialty=str(doc["specialty"]),
                    credentials=str(doc["credentials"]),
                    experience_years=int(doc["experience_years"]),
                    languages=list(doc["languages"]),
                    room_number=str(doc["room_number"]),
                    supports_in_clinic=bool(doc["supports_in_clinic"]),
                    supports_video=bool(doc["supports_video"]),
                    fee_mmk=int(doc["fee_mmk"]),
                    bio=str(doc["bio"]),
                    symptoms_tags=list(doc["symptoms_tags"]),
                    work_start=str(doc["work_start"]),
                    work_end=str(doc["work_end"]),
                    break_start=doc.get("break_start"),
                    break_end=doc.get("break_end"),
                    working_days=list(doc["working_days"]),
                    slot_duration_minutes=int(doc["slot_duration_minutes"]),
                    is_active=bool(doc["is_active"]),
                    is_holiday_on_date=is_hol,
                    holiday_reason=hol_reason,
                    next_available_date=today_iso if open_cnt > 0 else None,
                    next_available_time=next((s.slot_time for s in slots if s.status in {"AVAILABLE", "FILLING_FAST"}), None),
                    open_slots_count=open_cnt,
                    slots=slots,
                )
            )
    return out


@app.post("/api/admin/doctors", response_model=DoctorOut, status_code=status.HTTP_201_CREATED)
async def admin_create_doctor(
    payload: AdminCreateDoctorRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> DoctorOut:
    if payload.work_start >= payload.work_end:
        raise HTTPException(status_code=400, detail="Working start time must precede end time.")
    doc_id = f"doc-{secrets.token_hex(3)}"
    dept = f"{payload.specialty.strip()} Department"
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            db.execute(
                """
                INSERT INTO doctors (
                    id, name, specialty, credentials, experience_years, languages_json,
                    room_number, supports_in_clinic, supports_video, fee_mmk, bio,
                    symptoms_json, work_start, work_end, break_start, break_end,
                    working_days_json, is_active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, 1)
                """,
                (
                    doc_id,
                    payload.name.strip(),
                    payload.specialty.strip(),
                    payload.credentials.strip(),
                    payload.experience_years,
                    json.dumps(payload.languages),
                    dept,
                    1 if payload.supports_in_clinic else 0,
                    1 if payload.supports_video else 0,
                    payload.fee_mmk,
                    payload.bio.strip(),
                    payload.work_start,
                    payload.work_end,
                    payload.break_start,
                    payload.break_end,
                    json.dumps(sorted({d for d in payload.working_days if 0 <= d <= 6}) or [0, 1, 2, 3, 4, 5, 6]),
                ),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="DOCTOR_CREATED",
                target_ref=doc_id,
                details=f"Added {payload.name.strip()} ({payload.specialty.strip()})",
            )
            doc = load_doctor_by_id(db, doc_id)
            assert doc is not None
            slots, open_cnt, _, _ = _compute_slots_for_doctor(db, doc, now_mmt().strftime("%Y-%m-%d"), now_mmt())
            return DoctorOut(
                id=doc_id,
                name=str(doc["name"]),
                specialty=str(doc["specialty"]),
                credentials=str(doc["credentials"]),
                experience_years=int(doc["experience_years"]),
                languages=list(doc["languages"]),
                room_number=str(doc["room_number"]),
                supports_in_clinic=bool(doc["supports_in_clinic"]),
                supports_video=bool(doc["supports_video"]),
                fee_mmk=int(doc["fee_mmk"]),
                bio=str(doc["bio"]),
                symptoms_tags=[],
                work_start=str(doc["work_start"]),
                work_end=str(doc["work_end"]),
                break_start=doc.get("break_start"),
                break_end=doc.get("break_end"),
                working_days=list(doc["working_days"]),
                slot_duration_minutes=int(doc["slot_duration_minutes"]),
                is_active=True,
                open_slots_count=open_cnt,
                slots=slots,
            )


@app.put("/api/admin/doctors/{doctor_id}", response_model=DoctorOut)
async def admin_update_doctor(
    doctor_id: str,
    payload: AdminUpdateDoctorRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> DoctorOut:
    if payload.work_start >= payload.work_end:
        raise HTTPException(status_code=400, detail="Working start time must precede end time.")
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            if not load_doctor_by_id(db, doctor_id):
                raise HTTPException(status_code=404, detail="Doctor not found")
            dept = f"{payload.specialty.strip()} Department"
            db.execute(
                """
                UPDATE doctors
                SET name = ?, specialty = ?, credentials = ?, experience_years = ?,
                    languages_json = ?, room_number = ?, supports_in_clinic = ?, supports_video = ?,
                    fee_mmk = ?, bio = ?, work_start = ?, work_end = ?, break_start = ?,
                    break_end = ?, working_days_json = ?, is_active = ?
                WHERE id = ?
                """,
                (
                    payload.name.strip(),
                    payload.specialty.strip(),
                    payload.credentials.strip(),
                    payload.experience_years,
                    json.dumps(payload.languages),
                    dept,
                    1 if payload.supports_in_clinic else 0,
                    1 if payload.supports_video else 0,
                    payload.fee_mmk,
                    payload.bio.strip(),
                    payload.work_start,
                    payload.work_end,
                    payload.break_start,
                    payload.break_end,
                    json.dumps(sorted({d for d in payload.working_days if 0 <= d <= 6}) or [0, 1, 2, 3, 4, 5, 6]),
                    1 if payload.is_active else 0,
                    doctor_id,
                ),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="DOCTOR_UPDATED",
                target_ref=doctor_id,
                details=f"Updated {payload.name.strip()} · active={payload.is_active}",
            )
            doc = load_doctor_by_id(db, doctor_id)
            assert doc is not None
            today_iso = now_mmt().strftime("%Y-%m-%d")
            slots, open_cnt, _, _ = _compute_slots_for_doctor(db, doc, today_iso, now_mmt())
            return DoctorOut(
                id=doctor_id,
                name=str(doc["name"]),
                specialty=str(doc["specialty"]),
                credentials=str(doc["credentials"]),
                experience_years=int(doc["experience_years"]),
                languages=list(doc["languages"]),
                room_number=str(doc["room_number"]),
                supports_in_clinic=bool(doc["supports_in_clinic"]),
                supports_video=bool(doc["supports_video"]),
                fee_mmk=int(doc["fee_mmk"]),
                bio=str(doc["bio"]),
                symptoms_tags=list(doc["symptoms_tags"]),
                work_start=str(doc["work_start"]),
                work_end=str(doc["work_end"]),
                break_start=doc.get("break_start"),
                break_end=doc.get("break_end"),
                working_days=list(doc["working_days"]),
                slot_duration_minutes=int(doc["slot_duration_minutes"]),
                is_active=bool(doc["is_active"]),
                open_slots_count=open_cnt,
                slots=slots,
            )


@app.get("/api/admin/specialties", response_model=list[SpecialtyOut])
def admin_list_specialties(
    _admin: dict[str, object] = Depends(require_admin),
) -> list[SpecialtyOut]:
    with get_connection() as db:
        rows = db.fetchall("SELECT * FROM specialties ORDER BY name_en ASC")
    return [
        SpecialtyOut(
            id=str(r["id"]),
            name_en=str(r["name_en"]),
            name_my=str(r["name_my"]),
            is_active=bool(r["is_active"]),
        )
        for r in rows
    ]


@app.post("/api/admin/specialties", response_model=SpecialtyOut, status_code=status.HTTP_201_CREATED)
async def admin_create_specialty(
    payload: CreateSpecialtyRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> SpecialtyOut:
    spec_id = f"spec-{secrets.token_hex(3)}"
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            if db.fetchone("SELECT id FROM specialties WHERE LOWER(name_en) = ?", (payload.name_en.strip().lower(),)):
                raise HTTPException(status_code=409, detail="Specialty already exists")
            db.execute(
                "INSERT INTO specialties (id, name_en, name_my, is_active) VALUES (?, ?, ?, 1)",
                (spec_id, payload.name_en.strip(), payload.name_my.strip()),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="SPECIALTY_CREATED",
                target_ref=payload.name_en.strip(),
                details=f"Added specialty ({payload.name_my.strip()})",
            )
    return SpecialtyOut(
        id=spec_id,
        name_en=payload.name_en.strip(),
        name_my=payload.name_my.strip(),
        is_active=True,
    )


@app.put("/api/admin/specialties/{spec_id}", response_model=SpecialtyOut)
async def admin_update_specialty(
    spec_id: str,
    payload: UpdateSpecialtyRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> SpecialtyOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            row = db.fetchone("SELECT * FROM specialties WHERE id = ?", (spec_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Specialty not found")
            n_en = payload.name_en.strip() if payload.name_en else str(row["name_en"])
            n_my = payload.name_my.strip() if payload.name_my else str(row["name_my"])
            act = int(row["is_active"]) if payload.is_active is None else (1 if payload.is_active else 0)
            db.execute(
                "UPDATE specialties SET name_en = ?, name_my = ?, is_active = ? WHERE id = ?",
                (n_en, n_my, act, spec_id),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="SPECIALTY_UPDATED",
                target_ref=n_en,
                details=f"Updated active={bool(act)}",
            )
    return SpecialtyOut(id=spec_id, name_en=n_en, name_my=n_my, is_active=bool(act))


@app.get("/api/admin/settings", response_model=ClinicSettingsOut)
def admin_get_settings(
    _admin: dict[str, object] = Depends(require_admin),
) -> ClinicSettingsOut:
    with get_connection() as db:
        s = get_clinic_settings(db)
    return ClinicSettingsOut(
        clinic_name=str(s["clinic_name"]),
        city=str(s["city"]),
        address=str(s["address"]),
        reception_hotline=str(s["reception_hotline"]),
        timezone=str(s["timezone"]),
        opening_time=str(s["opening_time"]),
        closing_time=str(s["closing_time"]),
        slot_duration_minutes=int(s["slot_duration_minutes"]),
        cancel_cutoff_hours=int(s["cancel_cutoff_hours"]),
        notifications_default_on=bool(s["notifications_default_on"]),
    )


@app.put("/api/admin/settings", response_model=ClinicSettingsOut)
async def admin_update_settings(
    payload: UpdateClinicSettingsRequest,
    admin: dict[str, object] = Depends(require_admin),
) -> ClinicSettingsOut:
    if payload.opening_time >= payload.closing_time:
        raise HTTPException(status_code=400, detail="Opening time must precede closing time.")
    async with WRITE_LOCK:
        with get_connection(immediate=True) as db:
            db.execute(
                """
                UPDATE clinic_settings
                SET clinic_name = ?, address = ?, reception_hotline = ?,
                    opening_time = ?, closing_time = ?, slot_duration_minutes = ?,
                    cancel_cutoff_hours = ?, notifications_default_on = ?
                WHERE id = 1
                """,
                (
                    payload.clinic_name.strip(),
                    payload.address.strip(),
                    payload.reception_hotline.strip(),
                    payload.opening_time,
                    payload.closing_time,
                    payload.slot_duration_minutes,
                    payload.cancel_cutoff_hours,
                    1 if payload.notifications_default_on else 0,
                ),
            )
            append_audit_log(
                db,
                actor_email=str(admin["email"]),
                actor_name=str(admin["name"]),
                actor_role="ADMIN",
                action="SETTINGS_UPDATED",
                target_ref="clinic_settings",
                details=(
                    f"Hours {payload.opening_time}-{payload.closing_time}, "
                    f"slot={payload.slot_duration_minutes}m, cutoff={payload.cancel_cutoff_hours}h"
                ),
            )
            s = get_clinic_settings(db)
    return ClinicSettingsOut(
        clinic_name=str(s["clinic_name"]),
        city=str(s["city"]),
        address=str(s["address"]),
        reception_hotline=str(s["reception_hotline"]),
        timezone=str(s["timezone"]),
        opening_time=str(s["opening_time"]),
        closing_time=str(s["closing_time"]),
        slot_duration_minutes=int(s["slot_duration_minutes"]),
        cancel_cutoff_hours=int(s["cancel_cutoff_hours"]),
        notifications_default_on=bool(s["notifications_default_on"]),
    )
