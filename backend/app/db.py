from __future__ import annotations

import asyncio
import os
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import timedelta
from pathlib import Path
from typing import Any, Iterator, Optional

import pymysql
from pymysql.cursors import DictCursor

from .catalog import DOCTORS_BY_ID, DOCTORS_CATALOG, next_seven_mmt_dates, now_mmt
from .config import get_env
from .security import hash_password

DEFAULT_SQLITE_PATH = Path(__file__).resolve().parent.parent / "royal_care.db"
WRITE_LOCK = asyncio.Lock()

ACTIVE_DB_ENGINE: str = "sqlite"
MYSQL_STATUS_MESSAGE: str = "Not configured"

DEMO_ACCOUNTS = [
    {
        "email": "patient@royalcare.mm",
        "password": "RoyalPatient2026!",
        "full_name": "Daw May Thu Kyaw",
        "phone": "09123456789",
        "role": "PATIENT",
        "doctor_id": None,
        "patient_number": "PT-1001",
    },
    {
        "email": "kyawzin@royalcare.mm",
        "password": "RoyalDoctor2026!",
        "full_name": "Dr. Kyaw Zin Htet",
        "phone": "09123456701",
        "role": "DOCTOR",
        "doctor_id": "doc-1",
        "patient_number": None,
    },
    {
        "email": "reception@royalcare.mm",
        "password": "RoyalStaff2026!",
        "full_name": "Clinic Reception Desk",
        "phone": "09123456702",
        "role": "STAFF",
        "doctor_id": None,
        "patient_number": None,
    },
]


def _get_sqlite_path() -> Path:
    custom = os.environ.get("RCC_DB_PATH")
    return Path(custom) if custom else DEFAULT_SQLITE_PATH


def _is_mysql_configured() -> bool:
    if os.environ.get("RCC_FORCE_SQLITE") == "1":
        return False
    engine = get_env("DB_ENGINE", "sqlite").lower()
    password = get_env("MYSQL_PASSWORD", "")
    return engine == "mysql" and bool(password) and password != "YOUR_MYSQL_PASSWORD"


def _mysql_params() -> dict[str, Any]:
    db_name = get_env("MYSQL_DATABASE", "royal_care_clinic")
    if not re.fullmatch(r"[A-Za-z0-9_]{1,64}", db_name):
        raise ValueError("Invalid MYSQL_DATABASE identifier")
    return {
        "host": get_env("MYSQL_HOST", "127.0.0.1"),
        "port": int(get_env("MYSQL_PORT", "3306") or "3306"),
        "user": get_env("MYSQL_USER", "root"),
        "password": get_env("MYSQL_PASSWORD", ""),
        "database": db_name,
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
        "connect_timeout": 4,
    }


class DbSession:
    """Unified parameterized database adapter supporting MySQL 8.0 and SQLite."""

    def __init__(self, conn: Any, engine: str) -> None:
        self.conn = conn
        self.engine = engine

    def _adapt(self, sql: str) -> str:
        return sql.replace("?", "%s") if self.engine == "mysql" else sql

    def fetchone(self, sql: str, params: tuple[Any, ...] | list[Any] = ()) -> Optional[dict[str, Any]]:
        adapted = self._adapt(sql)
        if self.engine == "mysql":
            with self.conn.cursor() as cur:
                cur.execute(adapted, params)
                row = cur.fetchone()
                return dict(row) if row is not None else None
        row = self.conn.execute(adapted, params).fetchone()
        return dict(row) if row is not None else None

    def fetchall(self, sql: str, params: tuple[Any, ...] | list[Any] = ()) -> list[dict[str, Any]]:
        adapted = self._adapt(sql)
        if self.engine == "mysql":
            with self.conn.cursor() as cur:
                cur.execute(adapted, params)
                return [dict(r) for r in cur.fetchall()]
        rows = self.conn.execute(adapted, params).fetchall()
        return [dict(r) for r in rows]

    def execute(self, sql: str, params: tuple[Any, ...] | list[Any] = ()) -> int:
        adapted = self._adapt(sql)
        if self.engine == "mysql":
            with self.conn.cursor() as cur:
                cur.execute(adapted, params)
                return int(cur.lastrowid or 0)
        cur = self.conn.execute(adapted, params)
        return int(cur.lastrowid or 0)


@contextmanager
def get_connection(immediate: bool = False) -> Iterator[DbSession]:
    if ACTIVE_DB_ENGINE == "mysql":
        params = _mysql_params()
        conn = pymysql.connect(**params)
        try:
            if immediate:
                with conn.cursor() as cur:
                    cur.execute("SET SESSION TRANSACTION ISOLATION LEVEL SERIALIZABLE")
                conn.begin()
            yield DbSession(conn, "mysql")
            if immediate:
                conn.commit()
        except Exception:
            if immediate:
                try:
                    conn.rollback()
                except Exception:
                    pass
            raise
        finally:
            conn.close()
        return

    conn = sqlite3.connect(str(_get_sqlite_path()), timeout=10.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        if immediate:
            conn.execute("BEGIN IMMEDIATE;")
        yield DbSession(conn, "sqlite")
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


def is_integrity_error(exc: Exception) -> bool:
    if isinstance(exc, sqlite3.IntegrityError):
        return True
    if isinstance(exc, pymysql.err.IntegrityError):
        return True
    return False


def generate_booking_code(db: DbSession) -> str:
    """Generate a unique RCC-XXXX booking code."""
    alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
    for _ in range(25):
        suffix = "".join(secrets.choice(alphabet) for _ in range(4))
        code = f"RCC-{suffix}"
        exists = db.fetchone("SELECT 1 AS found FROM appointments WHERE booking_code = ?", (code,))
        if not exists:
            return code
    raise RuntimeError("Failed to allocate unique booking code")


def generate_patient_number(db: DbSession) -> str:
    """Allocate a unique anonymized Patient ID such as PT-4821."""
    for _ in range(30):
        num = 1000 + secrets.randbelow(8999)
        code = f"PT-{num}"
        u_exists = db.fetchone("SELECT 1 AS found FROM users WHERE patient_number = ?", (code,))
        a_exists = db.fetchone("SELECT 1 AS found FROM appointments WHERE patient_number = ?", (code,))
        if not u_exists and not a_exists:
            return code
    raise RuntimeError("Failed to allocate unique patient number")


def _table_has_column(db: DbSession, table: str, column: str) -> bool:
    if db.engine == "mysql":
        row = db.fetchone(
            """
            SELECT 1 AS found FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
            """,
            (table, column),
        )
        return row is not None
    rows = db.fetchall(f"PRAGMA table_info({table})")
    return any(str(r.get("name")) == column for r in rows)


def _ensure_schema_columns(db: DbSession) -> None:
    """Upgrade existing MySQL/SQLite tables safely with anonymized patient_number & is_active."""
    if not _table_has_column(db, "users", "patient_number"):
        db.execute(
            "ALTER TABLE users ADD COLUMN patient_number VARCHAR(24) NULL"
            if db.engine == "mysql"
            else "ALTER TABLE users ADD COLUMN patient_number TEXT"
        )
    if not _table_has_column(db, "users", "is_active"):
        db.execute(
            "ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1"
            if db.engine == "mysql"
            else "ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1"
        )
    if not _table_has_column(db, "appointments", "patient_number"):
        db.execute(
            "ALTER TABLE appointments ADD COLUMN patient_number VARCHAR(24) NOT NULL DEFAULT 'PT-1000'"
            if db.engine == "mysql"
            else "ALTER TABLE appointments ADD COLUMN patient_number TEXT NOT NULL DEFAULT 'PT-1000'"
        )

    # Backfill deterministic patient_number on legacy rows
    legacy_users = db.fetchall("SELECT id, role FROM users WHERE role = 'PATIENT' AND (patient_number IS NULL OR patient_number = '')")
    for u in legacy_users:
        pno = generate_patient_number(db)
        db.execute("UPDATE users SET patient_number = ? WHERE id = ?", (pno, u["id"]))

    legacy_appts = db.fetchall("SELECT id, patient_user_id FROM appointments WHERE patient_number IS NULL OR patient_number = '' OR patient_number = 'PT-1000'")
    for a in legacy_appts:
        pno = None
        if a.get("patient_user_id"):
            ur = db.fetchone("SELECT patient_number FROM users WHERE id = ?", (a["patient_user_id"],))
            if ur and ur.get("patient_number"):
                pno = str(ur["patient_number"])
        if not pno:
            pno = f"PT-{1100 + int(a['id'])}"
        db.execute("UPDATE appointments SET patient_number = ? WHERE id = ?", (pno, a["id"]))


def append_audit_log(
    db: DbSession,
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
    db.execute(
        """
        INSERT INTO audit_logs (timestamp_mmt, actor_email, actor_name, actor_role, action, target_ref, details)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (ts, actor_email, actor_name, actor_role, action, target_ref, details),
    )


def upsert_blocked_slot(
    db: DbSession,
    *,
    doctor_id: str,
    slot_date: str,
    slot_time: str,
    reason: str,
    blocked_by: str,
    created_at: str,
) -> None:
    if db.engine == "mysql":
        db.execute(
            """
            INSERT INTO blocked_slots (doctor_id, slot_date, slot_time, reason, blocked_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE reason = VALUES(reason), blocked_by = VALUES(blocked_by)
            """,
            (doctor_id, slot_date, slot_time, reason, blocked_by, created_at),
        )
    else:
        db.execute(
            """
            INSERT INTO blocked_slots (doctor_id, slot_date, slot_time, reason, blocked_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(doctor_id, slot_date, slot_time)
            DO UPDATE SET reason = excluded.reason, blocked_by = excluded.blocked_by
            """,
            (doctor_id, slot_date, slot_time, reason, blocked_by, created_at),
        )


def _create_mysql_schema(db_params: dict[str, Any]) -> None:
    db_name = db_params["database"]
    bootstrap_params = {k: v for k, v in db_params.items() if k != "database"}
    conn = pymysql.connect(**bootstrap_params)
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()

    with get_connection(immediate=True) as db:
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                email VARCHAR(160) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                full_name VARCHAR(120) NOT NULL,
                phone VARCHAR(40) NOT NULL,
                role ENUM('PATIENT', 'DOCTOR', 'STAFF') NOT NULL,
                doctor_id VARCHAR(32) NULL,
                patient_number VARCHAR(24) NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS appointments (
                id INT AUTO_INCREMENT PRIMARY KEY,
                booking_code VARCHAR(24) NOT NULL UNIQUE,
                doctor_id VARCHAR(32) NOT NULL,
                slot_date VARCHAR(16) NOT NULL,
                slot_time VARCHAR(16) NOT NULL,
                visit_mode ENUM('IN_CLINIC', 'VIDEO') NOT NULL,
                status ENUM('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED') NOT NULL,
                active_slot_lock TINYINT NULL,
                patient_user_id INT NULL,
                patient_number VARCHAR(24) NOT NULL DEFAULT 'PT-1000',
                patient_name VARCHAR(120) NOT NULL,
                patient_phone VARCHAR(40) NOT NULL,
                patient_email VARCHAR(160) NOT NULL,
                reason VARCHAR(400) NOT NULL,
                clinical_note VARCHAR(600) NOT NULL DEFAULT '',
                cancel_reason VARCHAR(240) NOT NULL DEFAULT '',
                is_walk_in TINYINT(1) NOT NULL DEFAULT 0,
                created_at VARCHAR(48) NOT NULL,
                updated_at VARCHAR(48) NOT NULL,
                UNIQUE KEY uq_active_appointment_slot (doctor_id, slot_date, slot_time, active_slot_lock),
                INDEX idx_appt_date (slot_date, doctor_id),
                INDEX idx_appt_patient_email (patient_email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS blocked_slots (
                id INT AUTO_INCREMENT PRIMARY KEY,
                doctor_id VARCHAR(32) NOT NULL,
                slot_date VARCHAR(16) NOT NULL,
                slot_time VARCHAR(16) NOT NULL,
                reason VARCHAR(220) NOT NULL,
                blocked_by VARCHAR(160) NOT NULL,
                created_at VARCHAR(48) NOT NULL,
                UNIQUE KEY uq_blocked_slot (doctor_id, slot_date, slot_time)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                timestamp_mmt VARCHAR(48) NOT NULL,
                actor_email VARCHAR(160) NOT NULL,
                actor_name VARCHAR(120) NOT NULL,
                actor_role VARCHAR(32) NOT NULL,
                action VARCHAR(64) NOT NULL,
                target_ref VARCHAR(120) NOT NULL,
                details VARCHAR(500) NOT NULL,
                INDEX idx_audit_ts (id DESC)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS revoked_tokens (
                jti VARCHAR(64) PRIMARY KEY,
                revoked_at VARCHAR(48) NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )


def _create_sqlite_schema() -> None:
    with get_connection(immediate=False) as db:
        db.conn.execute("PRAGMA journal_mode = WAL;")

    with get_connection(immediate=True) as db:
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                full_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('PATIENT', 'DOCTOR', 'STAFF')),
                doctor_id TEXT,
                patient_number TEXT,
                is_active INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_code TEXT UNIQUE NOT NULL,
                doctor_id TEXT NOT NULL,
                slot_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                visit_mode TEXT NOT NULL CHECK(visit_mode IN ('IN_CLINIC', 'VIDEO')),
                status TEXT NOT NULL CHECK(status IN ('BOOKED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CANCELLED')),
                active_slot_lock INTEGER,
                patient_user_id INTEGER,
                patient_number TEXT NOT NULL DEFAULT 'PT-1000',
                patient_name TEXT NOT NULL,
                patient_phone TEXT NOT NULL,
                patient_email TEXT NOT NULL,
                reason TEXT NOT NULL,
                clinical_note TEXT NOT NULL DEFAULT '',
                cancel_reason TEXT NOT NULL DEFAULT '',
                is_walk_in INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        db.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS uq_active_appointment_slot
            ON appointments(doctor_id, slot_date, slot_time, active_slot_lock)
            """
        )
        db.execute(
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
            )
            """
        )
        db.execute(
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
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS revoked_tokens (
                jti TEXT PRIMARY KEY,
                revoked_at TEXT NOT NULL
            )
            """
        )


def init_db(force_seed: bool = False) -> None:
    """Initialize MySQL 8.0 (when configured) or SQLite fallback with idempotent seed data."""
    global ACTIVE_DB_ENGINE, MYSQL_STATUS_MESSAGE

    if _is_mysql_configured():
        try:
            params = _mysql_params()
            ACTIVE_DB_ENGINE = "mysql"
            _create_mysql_schema(params)
            MYSQL_STATUS_MESSAGE = f"Connected to MySQL 8.0 ({params['host']}:{params['port']}/{params['database']})"
        except Exception as exc:
            ACTIVE_DB_ENGINE = "sqlite"
            MYSQL_STATUS_MESSAGE = f"MySQL fallback to SQLite ({type(exc).__name__})"
            _create_sqlite_schema()
    else:
        ACTIVE_DB_ENGINE = "sqlite"
        if get_env("DB_ENGINE", "sqlite").lower() == "mysql":
            MYSQL_STATUS_MESSAGE = "Set MYSQL_PASSWORD in backend/.env to connect MySQL 8.0 (SQLite active)"
        else:
            MYSQL_STATUS_MESSAGE = "SQLite local database active"
        _create_sqlite_schema()

    with get_connection(immediate=True) as db:
        _ensure_schema_columns(db)
        for account in DEMO_ACCOUNTS:
            existing = db.fetchone("SELECT id FROM users WHERE email = ?", (account["email"],))
            if not existing:
                db.execute(
                    """
                    INSERT INTO users (email, password_hash, full_name, phone, role, doctor_id, patient_number, is_active)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
                    """,
                    (
                        account["email"],
                        hash_password(account["password"]),
                        account["full_name"],
                        account["phone"],
                        account["role"],
                        account["doctor_id"],
                        account.get("patient_number"),
                    ),
                )
            elif account.get("patient_number"):
                db.execute(
                    "UPDATE users SET patient_number = COALESCE(NULLIF(patient_number, ''), ?) WHERE id = ?",
                    (account["patient_number"], existing["id"]),
                )

        row_count = db.fetchone("SELECT COUNT(*) AS c FROM appointments")
        existing_appts = int(row_count["c"]) if row_count else 0
        if existing_appts == 0 or force_seed:
            if force_seed:
                db.execute("DELETE FROM appointments")
                db.execute("DELETE FROM blocked_slots")
                db.execute("DELETE FROM audit_logs")
                db.execute("DELETE FROM revoked_tokens")
            _seed_realistic_clinic_state(db)


def _seed_realistic_clinic_state(db: DbSession) -> None:
    """Populate realistic Mandalay clinic state relative to current Asia/Yangon date/time."""
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    today = dates[0]
    tomorrow = dates[1]
    day_after = dates[2]
    created_ts = (current - timedelta(hours=3)).isoformat(timespec="seconds")

    patient_row = db.fetchone("SELECT id FROM users WHERE email = ?", ("patient@royalcare.mm",))
    patient_id = int(patient_row["id"]) if patient_row else None

    doc6_slots = DOCTORS_BY_ID["doc-6"]["daily_slots"]
    current_hhmm = current.strftime("%H:%M")
    two_hr_cutoff_hhmm = (current + timedelta(hours=2)).strftime("%H:%M")
    near_slot = next((s for s in doc6_slots if current_hhmm < s <= two_hr_cutoff_hhmm), doc6_slots[-1])

    seed_appointments = [
        {
            "booking_code": "RCC-4102",
            "patient_number": "PT-1001",
            "doctor_id": "doc-3",
            "slot_date": today,
            "slot_time": "09:30",
            "visit_mode": "IN_CLINIC",
            "status": "COMPLETED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09123456789",
            "patient_email": "patient@royalcare.mm",
            "reason": "Pediatric seasonal cough & wellness check",
            "clinical_note": "Lungs clear on auscultation. Continue hydration and monitor temperature for 48 hours.",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-7824",
            "patient_number": "PT-1001",
            "doctor_id": "doc-6",
            "slot_date": today,
            "slot_time": near_slot,
            "visit_mode": "VIDEO",
            "status": "BOOKED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09123456789",
            "patient_email": "patient@royalcare.mm",
            "reason": "Blood pressure medication review and lab follow-up",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-9031",
            "patient_number": "PT-1001",
            "doctor_id": "doc-1",
            "slot_date": tomorrow,
            "slot_time": "10:00",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09123456789",
            "patient_email": "patient@royalcare.mm",
            "reason": "Routine ECG and cardiology consultation",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-3319",
            "patient_number": "PT-1001",
            "doctor_id": "doc-5",
            "slot_date": day_after,
            "slot_time": "14:30",
            "visit_mode": "IN_CLINIC",
            "status": "CANCELLED",
            "patient_user_id": patient_id,
            "patient_name": "Daw May Thu Kyaw",
            "patient_phone": "09123456789",
            "patient_email": "patient@royalcare.mm",
            "reason": "Persistent afternoon migraine consultation",
            "clinical_note": "",
            "cancel_reason": "Shifted to morning slot",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-5120",
            "patient_number": "PT-1002",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "09:00",
            "visit_mode": "IN_CLINIC",
            "status": "COMPLETED",
            "patient_user_id": None,
            "patient_name": "Registered Patient PT-1002",
            "patient_phone": "09123456703",
            "patient_email": "pt1002@example.mm",
            "reason": "Annual hypertension & lipid screening",
            "clinical_note": "BP 128/82 mmHg. Repeat lipid panel in 3 months.",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-6408",
            "patient_number": "PT-1003",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "15:00",
            "visit_mode": "IN_CLINIC",
            "status": "CHECKED_IN",
            "patient_user_id": None,
            "patient_name": "Registered Patient PT-1003",
            "patient_phone": "09123456704",
            "patient_email": "pt1003@example.mm",
            "reason": "Mild palpitations checkup",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-6412",
            "patient_number": "PT-1004",
            "doctor_id": "doc-1",
            "slot_date": today,
            "slot_time": "16:30",
            "visit_mode": "VIDEO",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Registered Patient PT-1004",
            "patient_phone": "09123456705",
            "patient_email": "pt1004@example.mm",
            "reason": "Home BP monitor log interpretation",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
        {
            "booking_code": "RCC-7190",
            "patient_number": "PT-1005",
            "doctor_id": "doc-2",
            "slot_date": today,
            "slot_time": "16:00",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Walk-In Patient PT-1005",
            "patient_phone": "09123456706",
            "patient_email": "pt1005@example.mm",
            "reason": "Recurring forearm eczema flare",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 1,
        },
        {
            "booking_code": "RCC-8205",
            "patient_number": "PT-1006",
            "doctor_id": "doc-4",
            "slot_date": today,
            "slot_time": "17:30",
            "visit_mode": "IN_CLINIC",
            "status": "BOOKED",
            "patient_user_id": None,
            "patient_name": "Registered Patient PT-1006",
            "patient_phone": "09123456707",
            "patient_email": "pt1006@example.mm",
            "reason": "Right knee sprain after exercise",
            "clinical_note": "",
            "cancel_reason": "",
            "is_walk_in": 0,
        },
    ]

    seen_active: set[tuple[str, str, str]] = set()
    for appt in seed_appointments:
        key = (str(appt["doctor_id"]), str(appt["slot_date"]), str(appt["slot_time"]))
        is_cancelled = appt["status"] == "CANCELLED"
        if not is_cancelled:
            if key in seen_active:
                continue
            seen_active.add(key)

        db.execute(
            """
            INSERT INTO appointments (
                booking_code, patient_number, doctor_id, slot_date, slot_time, visit_mode, status,
                active_slot_lock, patient_user_id, patient_name, patient_phone, patient_email, reason,
                clinical_note, cancel_reason, is_walk_in, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                appt["booking_code"],
                appt["patient_number"],
                appt["doctor_id"],
                appt["slot_date"],
                appt["slot_time"],
                appt["visit_mode"],
                appt["status"],
                None if is_cancelled else 1,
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

    blocked_seeds = [
        ("doc-1", today, "14:00", "Cardiac review hold"),
        ("doc-2", today, "14:30", "Clinical procedure block"),
        ("doc-5", today, "15:30", "Inpatient neurology consults"),
    ]
    for doc_id, b_date, b_time, b_reason in blocked_seeds:
        if (doc_id, b_date, b_time) in seen_active:
            continue
        upsert_blocked_slot(
            db,
            doctor_id=doc_id,
            slot_date=b_date,
            slot_time=b_time,
            reason=b_reason,
            blocked_by="reception@royalcare.mm",
            created_at=created_ts,
        )

    fill_slots = [("doc-7", today, "14:00"), ("doc-7", today, "15:00"), ("doc-7", today, "16:30")]
    for idx, (doc_id, f_date, f_time) in enumerate(fill_slots):
        if (doc_id, f_date, f_time) not in seen_active:
            seen_active.add((doc_id, f_date, f_time))
            db.execute(
                """
                INSERT INTO appointments (
                    booking_code, patient_number, doctor_id, slot_date, slot_time, visit_mode, status,
                    active_slot_lock, patient_user_id, patient_name, patient_phone, patient_email, reason,
                    clinical_note, cancel_reason, is_walk_in, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'BOOKED', 1, ?, ?, ?, ?, ?, '', '', 0, ?, ?)
                """,
                (
                    f"RCC-770{idx+1}",
                    f"PT-101{idx+1}",
                    doc_id,
                    f_date,
                    f_time,
                    "IN_CLINIC",
                    None,
                    f"Registered Patient PT-101{idx+1}",
                    f"0912345678{idx+1}",
                    f"pt101{idx+1}@example.mm",
                    "Echocardiography follow-up",
                    created_ts,
                    created_ts,
                ),
            )

    append_audit_log(
        db,
        actor_email="system@royalcare.mm",
        actor_name="Clinic Scheduler",
        actor_role="STAFF",
        action="CLINIC_DAY_INITIALIZED",
        target_ref=today,
        details=f"Initialized {len(DOCTORS_CATALOG)} specialist clinic schedules",
    )
    append_audit_log(
        db,
        actor_email="reception@royalcare.mm",
        actor_name="Clinic Reception Desk",
        actor_role="STAFF",
        action="PATIENT_CHECKED_IN",
        target_ref="RCC-6408",
        details="Checked in Patient PT-1003 for Cardiology (3:00 PM MMT)",
    )
    append_audit_log(
        db,
        actor_email="kyawzin@royalcare.mm",
        actor_name="Dr. Kyaw Zin Htet",
        actor_role="DOCTOR",
        action="VISIT_COMPLETED",
        target_ref="RCC-5120",
        details="Completed Cardiology consultation for Patient PT-1002",
    )
