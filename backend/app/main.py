from __future__ import annotations

import sqlite3
from contextlib import asynccontextmanager
from datetime import timedelta
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware

from .catalog import (
    CLINIC_INFO,
    DOCTORS_BY_ID,
    DOCTORS_CATALOG,
    next_seven_mmt_dates,
    now_mmt,
    slot_start_mmt,
)
from .db import WRITE_LOCK, append_audit_log, generate_booking_code, get_connection, init_db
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
    RevealPhoneResponse,
    SlotOut,
    StaffKPIs,
    StaffScheduleResponse,
    StaffScheduleRow,
    UnblockSlotRequest,
    UserProfile,
    WalkInAppointmentRequest,
)
from .security import (
    SlidingWindowRateLimiter,
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    mask_phone,
    require_staff_or_doctor,
    verify_password,
)

@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Royal Care Clinic API",
    description="Mandalay specialist clinic scheduling, atomic slot locking, and staff operations API.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

booking_rate_limiter = SlidingWindowRateLimiter(max_requests=15, window_seconds=60)


def _row_to_appointment(
    row: sqlite3.Row,
    *,
    mask_patient_phone: bool = False,
) -> AppointmentOut:
    doc = DOCTORS_BY_ID[row["doctor_id"]]
    current = now_mmt()
    slot_dt = slot_start_mmt(row["slot_date"], row["slot_time"])
    can_self_cancel = (
        row["status"] == "BOOKED" and (slot_dt - current) >= timedelta(hours=2)
    )
    phone_val = mask_phone(row["patient_phone"]) if mask_patient_phone else row["patient_phone"]
    return AppointmentOut(
        id=int(row["id"]),
        booking_code=row["booking_code"],
        doctor_id=row["doctor_id"],
        doctor_name=doc["name"],
        doctor_specialty=doc["specialty"],
        doctor_credentials=doc["credentials"],
        room_number=doc["room_number"],
        fee_mmk=int(doc["fee_mmk"]),
        slot_date=row["slot_date"],
        slot_time=row["slot_time"],
        visit_mode=row["visit_mode"],
        status=row["status"],
        patient_name=row["patient_name"],
        patient_phone=phone_val,
        patient_email=row["patient_email"],
        reason=row["reason"],
        clinical_note=row["clinical_note"] or "",
        cancel_reason=row["cancel_reason"] or "",
        is_walk_in=bool(row["is_walk_in"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        can_self_cancel=can_self_cancel,
    )


def _compute_slots_for_doctor(
    conn: sqlite3.Connection,
    doctor: dict[str, object],
    target_date: str,
    current_mmt_dt,
) -> tuple[list[SlotOut], int]:
    """Compute public availability statuses for a doctor on a given MMT date (zero PII)."""
    doc_id = str(doctor["id"])
    daily_slots: list[str] = list(doctor["daily_slots"])  # type: ignore[arg-type]

    booked_rows = conn.execute(
        """
        SELECT slot_time FROM appointments
        WHERE doctor_id = ? AND slot_date = ? AND status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW')
        """,
        (doc_id, target_date),
    ).fetchall()
    booked_set = {r["slot_time"] for r in booked_rows}

    blocked_rows = conn.execute(
        """
        SELECT slot_time, reason FROM blocked_slots
        WHERE doctor_id = ? AND slot_date = ?
        """,
        (doc_id, target_date),
    ).fetchall()
    blocked_map = {r["slot_time"]: r["reason"] for r in blocked_rows}

    today_str = current_mmt_dt.strftime("%Y-%m-%d")
    now_hhmm = current_mmt_dt.strftime("%H:%M")

    # First pass to count open slots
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
    return {"status": "ok", "clinic": CLINIC_INFO["clinic_name"], "timezone": CLINIC_INFO["timezone"]}


@app.get("/api/doctors", response_model=DoctorsDirectoryResponse)
def get_doctors(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    specialty: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    available_only: bool = Query(default=False),
) -> DoctorsDirectoryResponse:
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    selected_date = date if date in dates else dates[0]

    with get_connection() as conn:
        today_open_total = 0
        doctors_out: list[DoctorOut] = []

        for doc in DOCTORS_CATALOG:
            # Always accumulate today's real open slot telemetry for Hero counter
            _, doc_today_open = _compute_slots_for_doctor(conn, doc, dates[0], current)
            today_open_total += doc_today_open

            if specialty and specialty.lower() != "all" and doc["specialty"].lower() != specialty.lower():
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

            slots, open_count = _compute_slots_for_doctor(conn, doc, selected_date, current)
            if available_only and open_count == 0:
                continue

            # Find next available date/time across the 7-day window
            next_date: Optional[str] = None
            next_time: Optional[str] = None
            for d_candidate in dates:
                cand_slots, _ = _compute_slots_for_doctor(conn, doc, d_candidate, current)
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
    )
    return DoctorsDirectoryResponse(meta=meta, doctors=doctors_out)


@app.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    email = payload.email.strip().lower()
    with get_connection(immediate=True) as conn:
        user_row = conn.execute("SELECT * FROM users WHERE LOWER(email) = ?", (email,)).fetchone()
        if not user_row or not verify_password(payload.password, user_row["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        token = create_access_token(
            user_id=int(user_row["id"]),
            email=user_row["email"],
            full_name=user_row["full_name"],
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        )
        append_audit_log(
            conn,
            actor_email=user_row["email"],
            actor_name=user_row["full_name"],
            actor_role=user_row["role"],
            action="USER_LOGIN",
            target_ref=user_row["email"],
            details=f"Signed in as {user_row['role']}",
        )
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=int(user_row["id"]),
            email=user_row["email"],
            full_name=user_row["full_name"],
            phone=user_row["phone"],
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        ),
    )


@app.post("/api/auth/demo-login", response_model=AuthResponse)
def demo_login(payload: DemoLoginRequest) -> AuthResponse:
    """One-click prototype sign-in for Patient, Doctor, or Reception Staff."""
    with get_connection(immediate=True) as conn:
        user_row = conn.execute(
            "SELECT * FROM users WHERE role = ? ORDER BY id ASC LIMIT 1",
            (payload.role,),
        ).fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail=f"No seeded {payload.role} account found")
        token = create_access_token(
            user_id=int(user_row["id"]),
            email=user_row["email"],
            full_name=user_row["full_name"],
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        )
        append_audit_log(
            conn,
            actor_email=user_row["email"],
            actor_name=user_row["full_name"],
            actor_role=user_row["role"],
            action="USER_LOGIN",
            target_ref=user_row["email"],
            details=f"Prototype quick sign-in ({user_row['role']})",
        )
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=int(user_row["id"]),
            email=user_row["email"],
            full_name=user_row["full_name"],
            phone=user_row["phone"],
            role=user_row["role"],
            doctor_id=user_row["doctor_id"],
        ),
    )


@app.post("/api/auth/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest) -> AuthResponse:
    email = payload.email.strip().lower()
    with get_connection(immediate=True) as conn:
        existing = conn.execute("SELECT id FROM users WHERE LOWER(email) = ?", (email,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="An account with this email already exists")
        cur = conn.execute(
            """
            INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id)
            VALUES (?, ?, ?, ?, 'PATIENT', NULL)
            """,
            (email, hash_password(payload.password), payload.full_name.strip(), payload.phone.strip()),
        )
        user_id = int(cur.lastrowid)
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
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (int(str(user["sub"])),)).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="User account no longer exists")
        return UserProfile(
            id=int(row["id"]),
            email=row["email"],
            full_name=row["full_name"],
            phone=row["phone"],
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
        with get_connection(immediate=True) as conn:
            blocked = conn.execute(
                """
                SELECT reason FROM blocked_slots
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            ).fetchone()
            if blocked:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"This slot was just blocked by clinic reception ({blocked['reason']}). Please choose another time.",
                )

            existing = conn.execute(
                """
                SELECT booking_code FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                  AND status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW')
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            ).fetchone()
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Another patient just locked this exact slot milliseconds ago. Your view has been refreshed with live availability.",
                )

            booking_code = generate_booking_code(conn)
            ts = now_mmt().isoformat(timespec="seconds")
            try:
                cur = conn.execute(
                    """
                    INSERT INTO appointments (
                        booking_code, doctor_id, slot_date, slot_time, visit_mode, status,
                        patient_user_id, patient_name, patient_phone, patient_email, reason,
                        clinical_note, cancel_reason, is_walk_in, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'BOOKED', ?, ?, ?, ?, ?, '', '', ?, ?, ?)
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
            except sqlite3.IntegrityError as exc:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Slot lock conflict detected. Please select another available slot.",
                ) from exc

            appt_row = conn.execute("SELECT * FROM appointments WHERE id = ?", (int(cur.lastrowid),)).fetchone()
            append_audit_log(
                conn,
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
            return _row_to_appointment(appt_row, mask_patient_phone=False)


@app.post("/api/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
async def create_appointment(
    request: Request,
    payload: CreateAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    booking_rate_limiter.check(request)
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
    codes: Optional[str] = Query(default=None, description="Comma-separated guest booking codes"),
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> list[AppointmentOut]:
    """Return appointments belonging to the signed-in user and/or locally stored guest booking codes."""
    code_list = [c.strip().upper() for c in (codes or "").split(",") if c.strip()]

    if not user and not code_list:
        return []

    with get_connection() as conn:
        clauses: list[str] = []
        params: list[object] = []

        if user:
            clauses.append("patient_user_id = ? OR LOWER(patient_email) = ?")
            params.extend([int(str(user["sub"])), str(user["email"]).lower()])

        if code_list:
            placeholders = ",".join("?" for _ in code_list)
            clauses.append(f"booking_code IN ({placeholders})")
            params.extend(code_list)

        where_sql = " OR ".join(f"({c})" for c in clauses)
        rows = conn.execute(
            f"""
            SELECT * FROM appointments
            WHERE {where_sql}
            ORDER BY slot_date ASC, slot_time ASC
            """,
            params,
        ).fetchall()
        return [_row_to_appointment(r, mask_patient_phone=False) for r in rows]


@app.post("/api/appointments/{booking_code}/cancel", response_model=AppointmentOut)
async def cancel_appointment(
    booking_code: str,
    payload: CancelAppointmentRequest,
    user: Optional[dict[str, object]] = Depends(get_optional_user),
) -> AppointmentOut:
    code = booking_code.strip().upper()
    async with WRITE_LOCK:
        with get_connection(immediate=True) as conn:
            row = conn.execute("SELECT * FROM appointments WHERE booking_code = ?", (code,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")

            if row["status"] != "BOOKED":
                raise HTTPException(
                    status_code=409,
                    detail=f"Cannot cancel an appointment in '{row['status']}' state.",
                )

            role = str(user["role"]) if user else "PATIENT"
            if role == "PATIENT":
                # Verify ownership if signed in
                if user and row["patient_user_id"] is not None:
                    if int(row["patient_user_id"]) != int(str(user["sub"])) and row["patient_email"].lower() != str(user["email"]).lower():
                        raise HTTPException(status_code=403, detail="You may only cancel your own appointments")

                # Enforce 2-hour cutoff before appointment start in Asia/Yangon
                slot_dt = slot_start_mmt(row["slot_date"], row["slot_time"])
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
            conn.execute(
                """
                UPDATE appointments
                SET status = 'CANCELLED', cancel_reason = ?, updated_at = ?
                WHERE id = ?
                """,
                (reason_clean, ts, row["id"]),
            )
            updated = conn.execute("SELECT * FROM appointments WHERE id = ?", (row["id"],)).fetchone()
            append_audit_log(
                conn,
                actor_email=str(user["email"]) if user else row["patient_email"],
                actor_name=str(user["name"]) if user else row["patient_name"],
                actor_role=role,
                action="BOOKING_CANCELLED",
                target_ref=code,
                details=f"Cancelled {row['slot_date']} {row['slot_time']} MMT · Reason: {reason_clean}",
            )
            return _row_to_appointment(updated, mask_patient_phone=(role in {"DOCTOR", "STAFF"}))


@app.get("/api/staff/schedule", response_model=StaffScheduleResponse)
def get_staff_schedule(
    date: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    doctor_id: Optional[str] = Query(default=None),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> StaffScheduleResponse:
    dates = next_seven_mmt_dates()
    target_date = date if date in dates else dates[0]

    # Doctor role defaults to own doctor_id unless explicitly querying allowed doctor
    selected_doctor_id = doctor_id
    if user.get("role") == "DOCTOR" and not selected_doctor_id:
        selected_doctor_id = str(user.get("doctor_id") or "")

    target_doctors = (
        [DOCTORS_BY_ID[selected_doctor_id]]
        if selected_doctor_id and selected_doctor_id in DOCTORS_BY_ID
        else DOCTORS_CATALOG
    )

    with get_connection() as conn:
        rows: list[StaffScheduleRow] = []
        total_bookings = 0
        remaining_queue = 0
        completed_visits = 0
        open_slots = 0

        for doc in target_doctors:
            doc_id = str(doc["id"])
            appts = conn.execute(
                """
                SELECT * FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND status != 'CANCELLED'
                """,
                (doc_id, target_date),
            ).fetchall()
            appt_by_time = {a["slot_time"]: a for a in appts}

            blocks = conn.execute(
                "SELECT slot_time, reason FROM blocked_slots WHERE doctor_id = ? AND slot_date = ?",
                (doc_id, target_date),
            ).fetchall()
            block_by_time = {b["slot_time"]: b["reason"] for b in blocks}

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
        with get_connection(immediate=True) as conn:
            row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            if row["status"] != "BOOKED":
                raise HTTPException(status_code=409, detail=f"Cannot check in from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            conn.execute(
                "UPDATE appointments SET status = 'CHECKED_IN', updated_at = ? WHERE id = ?",
                (ts, appointment_id),
            )
            updated = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            append_audit_log(
                conn,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PATIENT_CHECKED_IN",
                target_ref=row["booking_code"],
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
        with get_connection(immediate=True) as conn:
            row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            if row["status"] not in {"BOOKED", "CHECKED_IN"}:
                raise HTTPException(status_code=409, detail=f"Cannot complete visit from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            note = payload.clinical_note.strip()
            conn.execute(
                "UPDATE appointments SET status = 'COMPLETED', clinical_note = ?, updated_at = ? WHERE id = ?",
                (note, ts, appointment_id),
            )
            updated = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            append_audit_log(
                conn,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="VISIT_COMPLETED",
                target_ref=row["booking_code"],
                details=f"Completed consultation for {row['patient_name']}" + (f" · Note recorded" if note else ""),
            )
            return _row_to_appointment(updated, mask_patient_phone=True)


@app.post("/api/staff/appointments/{appointment_id}/no-show", response_model=AppointmentOut)
async def mark_no_show(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> AppointmentOut:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as conn:
            row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            if row["status"] not in {"BOOKED", "CHECKED_IN"}:
                raise HTTPException(status_code=409, detail=f"Cannot mark no-show from state {row['status']}")
            ts = now_mmt().isoformat(timespec="seconds")
            conn.execute(
                "UPDATE appointments SET status = 'NO_SHOW', updated_at = ? WHERE id = ?",
                (ts, appointment_id),
            )
            updated = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            append_audit_log(
                conn,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="MARKED_NO_SHOW",
                target_ref=row["booking_code"],
                details=f"Marked {row['patient_name']} as no-show ({row['slot_time']} MMT)",
            )
            return _row_to_appointment(updated, mask_patient_phone=True)


@app.post("/api/staff/appointments/{appointment_id}/reveal-phone", response_model=RevealPhoneResponse)
async def reveal_patient_phone(
    appointment_id: int,
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> RevealPhoneResponse:
    async with WRITE_LOCK:
        with get_connection(immediate=True) as conn:
            row = conn.execute("SELECT * FROM appointments WHERE id = ?", (appointment_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Appointment not found")
            append_audit_log(
                conn,
                actor_email=str(user["email"]),
                actor_name=str(user["name"]),
                actor_role=str(user["role"]),
                action="PHONE_REVEALED",
                target_ref=row["booking_code"],
                details=f"Revealed patient contact number for {row['patient_name']}",
            )
            return RevealPhoneResponse(
                appointment_id=int(row["id"]),
                booking_code=row["booking_code"],
                patient_phone=row["patient_phone"],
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
        with get_connection(immediate=True) as conn:
            active = conn.execute(
                """
                SELECT booking_code, patient_name, status FROM appointments
                WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?
                  AND status IN ('BOOKED', 'CHECKED_IN')
                """,
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            ).fetchone()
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
            conn.execute(
                """
                INSERT INTO blocked_slots (doctor_id, slot_date, slot_time, reason, blocked_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(doctor_id, slot_date, slot_time)
                DO UPDATE SET reason = excluded.reason, blocked_by = excluded.blocked_by
                """,
                (
                    payload.doctor_id,
                    payload.slot_date,
                    payload.slot_time,
                    payload.reason.strip(),
                    str(user["email"]),
                    ts,
                ),
            )
            append_audit_log(
                conn,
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
        with get_connection(immediate=True) as conn:
            conn.execute(
                "DELETE FROM blocked_slots WHERE doctor_id = ? AND slot_date = ? AND slot_time = ?",
                (payload.doctor_id, payload.slot_date, payload.slot_time),
            )
            append_audit_log(
                conn,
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
    limit: int = Query(default=60, ge=1, le=200),
    user: dict[str, object] = Depends(require_staff_or_doctor),
) -> list[AuditLogEntry]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [
            AuditLogEntry(
                id=int(r["id"]),
                timestamp_mmt=r["timestamp_mmt"],
                actor_email=r["actor_email"],
                actor_name=r["actor_name"],
                actor_role=r["actor_role"],
                action=r["action"],
                target_ref=r["target_ref"],
                details=r["details"],
            )
            for r in rows
        ]
