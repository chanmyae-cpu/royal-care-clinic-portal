from __future__ import annotations

import asyncio
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import timedelta
from pathlib import Path
from typing import Iterator

from .catalog import DOCTORS_BY_ID, DOCTORS_CATALOG, next_seven_mmt_dates, now_mmt
from .security import hash_password

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "royal_care.db"
WRITE_LOCK = asyncio.Lock()

DEMO_ACCOUNTS = [
    {
        "email": "patient@royalcare.mm",
        "password": "RoyalPatient2026!",
        "full_name": "Daw May Thu Kyaw",
        "phone": "09794512380",
        "role": "PATIENT",
        "doctor_id": None,
    },
    {
        "email": "kyawzin@royalcare.mm",
        "password": "RoyalDoctor2026!",
        "full_name": "Dr. Kyaw Zin Htet",
        "phone": "09401288910",
        "role": "DOCTOR",
        "doctor_id": "doc-1",
    },
    {
        "email": "reception@royalcare.mm",
        "password": "RoyalStaff2026!",
        "full_name": "Ma Aye Chan Mon",
        "phone": "09788410200",
        "role": "STAFF",
        "doctor_id": None,
    },
]


def get_db_path() -> Path:
    custom = os.environ.get("RCC_DB_PATH")
    return Path(custom) if custom else DEFAULT_DB_PATH


@contextmanager
def get_connection(immediate: bool = False) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(get_db_path()), timeout=10.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        if immediate:
            conn.execute("BEGIN IMMEDIATE;")
        yield conn
        if immediate:
            conn.execute("COMMIT;")
    except Exception:
        if immediate:
            try:
                conn.execute("ROLLBACK;")
            except sqlite3.Error:
                pass
        raise
    finally:
        conn.close()


def generate_booking_code(conn: sqlite3.Connection) -> str:
    """Generate a unique RCC-XXXX booking code."""
    alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
    for _ in range(25):
        suffix = "".join(secrets.choice(alphabet) for _ in range(4))
        code = f"RCC-{suffix}"
        exists = conn.execute("SELECT 1 FROM appointments WHERE booking_code = ?", (code,)).fetchone()
        if not exists:
            return code
    raise RuntimeError("Failed to allocate unique booking code")


def append_audit_log(
    conn: sqlite3.Connection,
    *,
    actor_email: str,
    actor_name: str,
    actor_role: str,
    action: str,
    target_ref: str,
    details: str,
) -> None:
    """Append an immutable audit trail entry in Asia/Yangon time."""
    ts = now_mmt().isoformat(timespec="seconds")
    conn.execute(
        """
        INSERT INTO audit_logs (timestamp_mmt, actor_email, actor_name, actor_role, action, target_ref, details)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (ts, actor_email, actor_name, actor_role, action, target_ref, details),
    )


def init_db(force_seed: bool = False) -> None:
    """Create schema tables, indexes, and idempotent seed data."""
    with get_connection(immediate=False) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")

    with get_connection(immediate=True) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('PATIENT', 'DOCTOR', 'STAFF')),
                doctor_id TEXT
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_code TEXT UNIQUE NOT NULL,
                doctor_id TEXT NOT NULL,
                slot_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                visit_mode TEXT NOT NULL CHECK(visit_mode IN ('IN_CLINIC', 'VIDEO')),
                status TEXT NOT NULL CHECK(status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED')),
                patient_user_id INTEGER,
                patient_name TEXT NOT NULL,
                patient_phone TEXT NOT NULL,
                patient_email TEXT NOT NULL,
                reason TEXT NOT NULL,
                clinical_note TEXT NOT NULL DEFAULT '',
                cancel_reason TEXT NOT NULL DEFAULT '',
                is_walk_in INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS idx_active_appointment_slot
            ON appointments(doctor_id, slot_date, slot_time)
            WHERE status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW');
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS blocked_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                doctor_id TEXT NOT NULL,
                slot_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                reason TEXT NOT NULL,
                blocked_by TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(doctor_id, slot_date, slot_time)
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp_mmt TEXT NOT NULL,
                actor_email TEXT NOT NULL,
                actor_name TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                target_ref TEXT NOT NULL,
                details TEXT NOT NULL
            );
            """
        )

        # Ensure all demo users exist
        for account in DEMO_ACCOUNTS:
            existing = conn.execute("SELECT id FROM users WHERE email = ?", (account["email"],)).fetchone()
            if not existing:
                conn.execute(
                    """
                    INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        account["email"],
                        hash_password(account["password"]),
                        account["full_name"],
                        account["phone"],
                        account["role"],
                        account["doctor_id"],
                    ),
                )

        existing_appts = conn.execute("SELECT COUNT(*) AS c FROM appointments").fetchone()["c"]
        if existing_appts == 0 or force_seed:
            if force_seed:
                conn.execute("DELETE FROM appointments")
                conn.execute("DELETE FROM blocked_slots")
                conn.execute("DELETE FROM audit_logs")
            _seed_realistic_clinic_state(conn)


def _seed_realistic_clinic_state(conn: sqlite3.Connection) -> None:
    """Populate realistic Mandalay clinic state relative to current Asia/Yangon date/time."""
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    today = dates[0]
    tomorrow = dates[1]
    day_after = dates[2]
    created_ts = (current - timedelta(hours=3)).isoformat(timespec="seconds")

    patient_row = conn.execute("SELECT id FROM users WHERE email = ?", ("patient@royalcare.mm",)).fetchone()
    patient_id = int(patient_row["id"]) if patient_row else None

    # Find a future slot today within 2 hours (if available) for doc-6 to demonstrate 2-hour cutoff rule,
    # otherwise fall back to last slot today.
    doc6_slots = DOCTORS_BY_ID["doc-6"]["daily_slots"]
    current_hhmm = current.strftime("%H:%M")
    two_hr_cutoff_hhmm = (current + timedelta(hours=2)).strftime("%H:%M")
    near_slot = next((s for s in doc6_slots if current_hhmm < s <= two_hr_cutoff_hhmm), doc6_slots[-1])

    seed_appointments = [
        # Demo patient: Completed earlier today
        {
            "booking_code": "RCC-4102",
            "doctor_id": "doc-3",
            "slot_date": today,
            "slot_time": "09:30",
            "visit_mode": "IN_CLINIC",
            "status": "COMPLETED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09794512380",
            "patient_email": "patient@royalcare.mm",
            "reason": "Pediatric seasonal cough & wellness check for son",
            "clinical_note": "Lungs clear on auscultation. Continue hydration and monitor temperature for 48 hours.",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        # Demo patient: Upcoming soon (demonstrates 2-hour cutoff if within 2h)
        {
            "booking_code": "RCC-7824",
            "doctor_id": "doc-6",
            "slot_date": today,
            "slot_time": near_slot,
            "visit_mode": "VIDEO",
            "status": "BOOKED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09794512380",
            "patient_email": "patient@royalcare.mm",
            "reason": "Blood pressure medication review and lab follow-up",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        # Demo patient: Tomorrow morning (freely cancellable >2h)
        {
            "booking_code": "RCC-9031",
            "doctor_id": "doc-1",
            "slot_date": tomorrow,
            "slot_time": "10:00",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09794512380",
            "patient_email": "patient@royalcare.mm",
            "reason": "Routine ECG and cardiology consultation",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        # Demo patient: Cancelled history item
        {
            "booking_code": "RCC-3319",
            "doctor_id": "doc-5",
            "slot_date": day_after,
            "slot_time": "14:30",
            "visit_mode": "IN_CLINIC",
            "status": "CANCELLED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09794512380",
            "patient_email": "patient@royalcare.mm",
            "reason": "Persistent afternoon migraine consultation",
            "clinical_note": "",
            "cancel_reason": "Shifted to morning slot",
            "is_walk_in": 0,
        },
        # Staff schedule realistic activity for today (other clinic patients)
        {
            "booking_code": "RCC-5120",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "09:00",
            "visit_mode": "IN_CLINIC",
            "status": "COMPLETED",
            "patient_user_id": None,
            "patient_name": "U Tun Lin Aung",
            "patient_phone": "09402194412",
            "patient_email": "tunlin.mdy@example.mm",
            "reason": "Annual hypertension & lipid screening",
            "clinical_note": "BP 128/82 mmHg. Maintain Amlodipine 5mg daily; repeat lipid panel in 3 months.",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-6408",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "15:00",
            "visit_mode": "IN_CLINIC",
            "status": "CHECKED_IN",
            "patient_user_id": None,
            "patient_name": "Daw Khin Mar Yee",
            "patient_phone": "09778113904",
            "patient_email": "khinmaryee@example.mm",
            "reason": "Mild palpitations after climbing stairs",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-6412",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "16:30",
            "visit_mode": "VIDEO",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Ko Zaw Min Oo",
            "patient_phone": "09250198831",
            "patient_email": "zawminoo@example.mm",
            "reason": "Home BP monitor log interpretation",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-7190",
            "doctor_id": "doc-2",
            "slot_date": today,
            "slot_time": "16:00",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Ma Hsu Myat San",
            "patient_phone": "09964201178",
            "patient_email": "hsumyat@example.mm",
            "reason": "Recurring forearm eczema flare",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 1,
        },
        {
            "booking_code": "RCC-8205",
            "doctor_id": "doc-4",
            "slot_date": today,
            "slot_time": "17:30",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Ko Thura Hlaing",
            "patient_phone": "09451092234",
            "patient_email": "thurahlaing@example.mm",
            "reason": "Right knee sprain after futsal match",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
    ]

    # Ensure no seed collision if near_slot coincides with another seed slot
    seen_active: set[tuple[str, str, str]] = set()
    for appt in seed_appointments:
        key = (str(appt["doctor_id"]), str(appt["slot_date"]), str(appt["slot_time"]))
        if appt["status"] != "CANCELLED":
            if key in seen_active:
                continue
            seen_active.add(key)
        conn.execute(
            """
            INSERT INTO appointments (
                booking_code, doctor_id, slot_date, slot_time, visit_mode, status,
                patient_user_id, patient_name, patient_phone, patient_email, reason,
                clinical_note, cancel_reason, is_walk_in, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                appt["booking_code"],
                appt["doctor_id"],
                appt["slot_date"],
                appt["slot_time"],
                appt["visit_mode"],
                appt["status"],
                appt["patient_user_id"],
                appt["patient_name"],
                appt["patient_phone"],
                appt["patient_email"],
                appt["reason"],
                appt["clinical_note"],
                appt["cancel_reason"],
                appt["is_walk_in"],
                created_ts,
                created_ts,
            ),
        )

    # Seed blocked clinic slots (department briefing / hospital rounds)
    blocked_seeds = [
        ("doc-1", today, "14:00", "Cardiac Cath Lab conference"),
        ("doc-2", today, "14:30", "Clinical procedure block"),
        ("doc-5", today, "15:30", "Inpatient neurology consults"),
    ]
    for doc_id, b_date, b_time, b_reason in blocked_seeds:
        if (doc_id, b_date, b_time) in seen_active:
            continue
        conn.execute(
            """
            INSERT OR IGNORE INTO blocked_slots (doctor_id, slot_date, slot_time, reason, blocked_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (doc_id, b_date, b_time, b_reason, "reception@royalcare.mm", created_ts),
        )

    # Ensure doc-7 looks "FILLING_FAST" today by reserving a couple morning/mid slots if unused
    fill_slots = [("doc-7", today, "14:00"), ("doc-7", today, "15:00"), ("doc-7", today, "16:30")]
    for idx, (doc_id, f_date, f_time) in enumerate(fill_slots):
        if (doc_id, f_date, f_time) not in seen_active:
            seen_active.add((doc_id, f_date, f_time))
            conn.execute(
                """
                INSERT INTO appointments (
                    booking_code, doctor_id, slot_date, slot_time, visit_mode, status,
                    patient_user_id, patient_name, patient_phone, patient_email, reason,
                    clinical_note, cancel_reason, is_walk_in, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', 0, ?, ?)
                """,
                (
                    f"RCC-770{idx+1}",
                    doc_id,
                    f_date,
                    f_time,
                    "IN_CLINIC",
                    "BOOKED",
                    None,
                    f"Daw Nwe Ni {idx+1}",
                    f"0979110220{idx+1}",
                    f"patient{idx+1}@example.mm",
                    "Echocardiography follow-up",
                    created_ts,
                    created_ts,
                ),
            )

    append_audit_log(
        conn,
        actor_email="system@royalcare.mm",
        actor_name="Royal Care Scheduler",
        actor_role="STAFF",
        action="CLINIC_DAY_INITIALIZED",
        target_ref=today,
        details=f"Initialized {len(DOCTORS_CATALOG)} Mandalay specialist schedules in Asia/Yangon (MMT)",
    )
    append_audit_log(
        conn,
        actor_email="reception@royalcare.mm",
        actor_name="Ma Aye Chan Mon",
        actor_role="STAFF",
        action="PATIENT_CHECKED_IN",
        target_ref="RCC-6408",
        details="Checked in Daw Khin Mar Yee for Dr. Kyaw Zin Htet (15:00 MMT)",
    )
    append_audit_log(
        conn,
        actor_email="kyawzin@royalcare.mm",
        actor_name="Dr. Kyaw Zin Htet",
        actor_role="DOCTOR",
        action="VISIT_COMPLETED",
        target_ref="RCC-5120",
        details="Completed Suite 201 consultation for U Tun Lin Aung",
    )
