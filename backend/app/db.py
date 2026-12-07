from __future__ import annotations

import asyncio
import json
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

from .catalog import (
    CLINIC_INFO,
    DOCTORS_BY_ID,
    DOCTORS_CATALOG,
    SPECIALTIES_SEED,
    generate_20min_slots,
    next_seven_mmt_dates,
    now_mmt,
)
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
    {
        "email": "admin@royalcare.mm",
        "password": "RoyalAdmin2026!",
        "full_name": "Clinic Administrator",
        "phone": "09123456700",
        "role": "ADMIN",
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
    """Safely migrate legacy tables to 4-role ADMIN, duration_minutes, and PT-XXXX support."""
    if db.engine == "sqlite":
        ddl = db.fetchone("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")
        if ddl and "ADMIN" not in str(ddl.get("sql") or ""):
            db.execute("ALTER TABLE users RENAME TO _users_legacy")
            db.execute(
                """
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    full_name TEXT NOT NULL,
                    phone TEXT NOT NULL,
                    role TEXT NOT NULL CHECK(role IN ('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN')),
                    doctor_id TEXT,
                    patient_number TEXT,
                    is_active INTEGER NOT NULL DEFAULT 1
                )
                """
            )
            has_pno = _table_has_column(db, "_users_legacy", "patient_number")
            has_act = _table_has_column(db, "_users_legacy", "is_active")
            db.execute(
                f"""
                INSERT INTO users (id, email, password_hash, full_name, phone, role, doctor_id, patient_number, is_active)
                SELECT id, email, password_hash, full_name, phone, role, doctor_id,
                       {"patient_number" if has_pno else "NULL"},
                       {"COALESCE(is_active, 1)" if has_act else "1"}
                FROM _users_legacy
                """
            )
            db.execute("DROP TABLE _users_legacy")
    else:
        col_info = db.fetchone(
            """
            SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'role'
            """
        )
        if col_info and "ADMIN" not in str(col_info.get("COLUMN_TYPE") or ""):
            db.execute(
                "ALTER TABLE users MODIFY COLUMN role ENUM('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN') NOT NULL"
            )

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
    if not _table_has_column(db, "appointments", "duration_minutes"):
        db.execute(
            "ALTER TABLE appointments ADD COLUMN duration_minutes INT NOT NULL DEFAULT 20"
            if db.engine == "mysql"
            else "ALTER TABLE appointments ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 20"
        )

    legacy_users = db.fetchall(
        "SELECT id, role FROM users WHERE role = 'PATIENT' AND (patient_number IS NULL OR patient_number = '')"
    )
    for u in legacy_users:
        pno = generate_patient_number(db)
        db.execute("UPDATE users SET patient_number = ? WHERE id = ?", (pno, u["id"]))

    legacy_appts = db.fetchall(
        "SELECT id, patient_user_id FROM appointments WHERE patient_number IS NULL OR patient_number = '' OR patient_number = 'PT-1000'"
    )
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


def create_user_notification(
    db: DbSession,
    *,
    user_id: Optional[int],
    target_date: str,
    booking_code: Optional[str],
    title: str,
    message: str,
    kind: str = "INFO",
) -> None:
    """Insert an in-app notification scoped strictly to a single user."""
    if not user_id:
        return
    ts = now_mmt().isoformat(timespec="seconds")
    db.execute(
        """
        INSERT INTO notifications (user_id, target_date, booking_code, title, message, kind, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        """,
        (user_id, target_date, booking_code, title, message, kind, ts),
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
                role ENUM('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN') NOT NULL,
                doctor_id VARCHAR(32) NULL,
                patient_number VARCHAR(24) NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS specialties (
                id VARCHAR(32) PRIMARY KEY,
                name_en VARCHAR(100) NOT NULL UNIQUE,
                name_my VARCHAR(140) NOT NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS doctors (
                id VARCHAR(32) PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                specialty VARCHAR(80) NOT NULL,
                credentials VARCHAR(200) NOT NULL,
                experience_years INT NOT NULL DEFAULT 5,
                languages_json VARCHAR(300) NOT NULL,
                room_number VARCHAR(120) NOT NULL,
                supports_in_clinic TINYINT(1) NOT NULL DEFAULT 1,
                supports_video TINYINT(1) NOT NULL DEFAULT 0,
                fee_mmk INT NOT NULL DEFAULT 30000,
                bio VARCHAR(600) NOT NULL,
                symptoms_json VARCHAR(500) NOT NULL DEFAULT '[]',
                work_start VARCHAR(8) NOT NULL DEFAULT '09:00',
                work_end VARCHAR(8) NOT NULL DEFAULT '18:00',
                break_start VARCHAR(8) NULL,
                break_end VARCHAR(8) NULL,
                working_days_json VARCHAR(64) NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
                is_active TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS doctor_holidays (
                id INT AUTO_INCREMENT PRIMARY KEY,
                doctor_id VARCHAR(32) NOT NULL,
                holiday_date VARCHAR(16) NOT NULL,
                reason VARCHAR(220) NOT NULL,
                created_by VARCHAR(160) NOT NULL,
                created_at VARCHAR(48) NOT NULL,
                UNIQUE KEY uq_doctor_holiday (doctor_id, holiday_date)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS clinic_settings (
                id INT PRIMARY KEY,
                clinic_name VARCHAR(120) NOT NULL,
                city VARCHAR(120) NOT NULL,
                address VARCHAR(240) NOT NULL,
                reception_hotline VARCHAR(40) NOT NULL,
                timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Yangon',
                opening_time VARCHAR(8) NOT NULL DEFAULT '08:00',
                closing_time VARCHAR(8) NOT NULL DEFAULT '20:00',
                slot_duration_minutes INT NOT NULL DEFAULT 20,
                cancel_cutoff_hours INT NOT NULL DEFAULT 2,
                notifications_default_on TINYINT(1) NOT NULL DEFAULT 1
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS notification_preferences (
                user_id INT NOT NULL,
                target_date VARCHAR(16) NOT NULL,
                enabled TINYINT(1) NOT NULL DEFAULT 1,
                updated_at VARCHAR(48) NOT NULL,
                PRIMARY KEY (user_id, target_date)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS notifications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                target_date VARCHAR(16) NOT NULL,
                booking_code VARCHAR(24) NULL,
                title VARCHAR(180) NOT NULL,
                message VARCHAR(500) NOT NULL,
                kind VARCHAR(32) NOT NULL DEFAULT 'INFO',
                is_read TINYINT(1) NOT NULL DEFAULT 0,
                created_at VARCHAR(48) NOT NULL,
                INDEX idx_notif_user (user_id, id DESC)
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
                duration_minutes INT NOT NULL DEFAULT 20,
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
                role TEXT NOT NULL CHECK(role IN ('PATIENT', 'DOCTOR', 'STAFF', 'ADMIN')),
                doctor_id TEXT,
                patient_number TEXT,
                is_active INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS specialties (
                id TEXT PRIMARY KEY,
                name_en TEXT UNIQUE NOT NULL,
                name_my TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS doctors (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                specialty TEXT NOT NULL,
                credentials TEXT NOT NULL,
                experience_years INTEGER NOT NULL DEFAULT 5,
                languages_json TEXT NOT NULL,
                room_number TEXT NOT NULL,
                supports_in_clinic INTEGER NOT NULL DEFAULT 1,
                supports_video INTEGER NOT NULL DEFAULT 0,
                fee_mmk INTEGER NOT NULL DEFAULT 30000,
                bio TEXT NOT NULL,
                symptoms_json TEXT NOT NULL DEFAULT '[]',
                work_start TEXT NOT NULL DEFAULT '09:00',
                work_end TEXT NOT NULL DEFAULT '18:00',
                break_start TEXT,
                break_end TEXT,
                working_days_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
                is_active INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS doctor_holidays (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                doctor_id TEXT NOT NULL,
                holiday_date TEXT NOT NULL,
                reason TEXT NOT NULL,
                created_by TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(doctor_id, holiday_date)
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS clinic_settings (
                id INTEGER PRIMARY KEY,
                clinic_name TEXT NOT NULL,
                city TEXT NOT NULL,
                address TEXT NOT NULL,
                reception_hotline TEXT NOT NULL,
                timezone TEXT NOT NULL DEFAULT 'Asia/Yangon',
                opening_time TEXT NOT NULL DEFAULT '08:00',
                closing_time TEXT NOT NULL DEFAULT '20:00',
                slot_duration_minutes INTEGER NOT NULL DEFAULT 20,
                cancel_cutoff_hours INTEGER NOT NULL DEFAULT 2,
                notifications_default_on INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS notification_preferences (
                user_id INTEGER NOT NULL,
                target_date TEXT NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT NOT NULL,
                PRIMARY KEY (user_id, target_date)
            )
            """
        )
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                target_date TEXT NOT NULL,
                booking_code TEXT,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                kind TEXT NOT NULL DEFAULT 'INFO',
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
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
                duration_minutes INTEGER NOT NULL DEFAULT 20,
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


def _seed_reference_tables(db: DbSession) -> None:
    """Ensure clinic_settings, specialties, and doctors catalog tables are seeded idempotently."""
    cfg = db.fetchone("SELECT id FROM clinic_settings WHERE id = 1")
    if not cfg:
        db.execute(
            """
            INSERT INTO clinic_settings (
                id, clinic_name, city, address, reception_hotline, timezone,
                opening_time, closing_time, slot_duration_minutes, cancel_cutoff_hours, notifications_default_on
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
            """,
            (
                CLINIC_INFO["clinic_name"],
                CLINIC_INFO["city"],
                CLINIC_INFO["address"],
                CLINIC_INFO["reception_hotline"],
                CLINIC_INFO["timezone"],
                CLINIC_INFO["opening_time"],
                CLINIC_INFO["closing_time"],
                int(CLINIC_INFO["slot_duration_minutes"]),
                int(CLINIC_INFO["cancel_cutoff_hours"]),
            ),
        )

    spec_cnt_row = db.fetchone("SELECT COUNT(*) AS c FROM specialties")
    if not spec_cnt_row or int(spec_cnt_row["c"]) == 0:
        for spec in SPECIALTIES_SEED:
            db.execute(
                "INSERT INTO specialties (id, name_en, name_my, is_active) VALUES (?, ?, ?, 1)",
                (spec["id"], spec["name_en"], spec["name_my"]),
            )

    doc_cnt_row = db.fetchone("SELECT COUNT(*) AS c FROM doctors")
    if not doc_cnt_row or int(doc_cnt_row["c"]) == 0:
        for doc in DOCTORS_CATALOG:
            db.execute(
                """
                INSERT INTO doctors (
                    id, name, specialty, credentials, experience_years, languages_json,
                    room_number, supports_in_clinic, supports_video, fee_mmk, bio,
                    symptoms_json, work_start, work_end, break_start, break_end,
                    working_days_json, is_active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    doc["id"],
                    doc["name"],
                    doc["specialty"],
                    doc["credentials"],
                    int(doc["experience_years"]),  # type: ignore[arg-type]
                    json.dumps(doc["languages"]),
                    doc["room_number"],
                    1 if doc["supports_in_clinic"] else 0,
                    1 if doc["supports_video"] else 0,
                    int(doc["fee_mmk"]),  # type: ignore[arg-type]
                    doc["bio"],
                    json.dumps(doc["symptoms_tags"]),
                    doc["work_start"],
                    doc["work_end"],
                    doc.get("break_start"),
                    doc.get("break_end"),
                    json.dumps(doc.get("working_days", [0, 1, 2, 3, 4, 5, 6])),
                ),
            )


def _format_time_12h(hhmm: str) -> str:
    try:
        parts = hhmm.strip().split(":", 1)
        h = int(parts[0])
        m = int(parts[1]) if len(parts) > 1 else 0
        period = "AM" if h < 12 else "PM"
        h12 = h % 12 or 12
        return f"{h12}:{m:02d} {period}"
    except Exception:
        return hhmm


def get_clinic_settings(db: DbSession) -> dict[str, Any]:
    row = db.fetchone("SELECT * FROM clinic_settings WHERE id = 1")
    if not row:
        return {
            **CLINIC_INFO,
            "notifications_default_on": True,
        }
    return {
        "clinic_name": str(row["clinic_name"]),
        "city": str(row["city"]),
        "address": str(row["address"]),
        "reception_hotline": str(row["reception_hotline"]),
        "timezone": str(row["timezone"]),
        "opening_time": str(row["opening_time"]),
        "closing_time": str(row["closing_time"]),
        "hours": f"{_format_time_12h(str(row['opening_time']))} – {_format_time_12h(str(row['closing_time']))} MMT",
        "slot_duration_minutes": int(row["slot_duration_minutes"]),
        "cancel_cutoff_hours": int(row["cancel_cutoff_hours"]),
        "notifications_default_on": bool(row.get("notifications_default_on", 1)),
    }


def load_doctors_list(db: DbSession, *, include_inactive: bool = False) -> list[dict[str, Any]]:
    settings = get_clinic_settings(db)
    duration = int(settings.get("slot_duration_minutes", 20))
    where_clause = "" if include_inactive else "WHERE is_active = 1"
    rows = db.fetchall(f"SELECT * FROM doctors {where_clause} ORDER BY id ASC")
    result: list[dict[str, Any]] = []
    for r in rows:
        work_start = str(r.get("work_start") or "09:00")
        work_end = str(r.get("work_end") or "18:00")
        break_start = r.get("break_start")
        break_end = r.get("break_end")
        slots = generate_20min_slots(work_start, work_end, break_start, break_end, duration)
        result.append(
            {
                "id": str(r["id"]),
                "name": str(r["name"]),
                "specialty": str(r["specialty"]),
                "credentials": str(r["credentials"]),
                "experience_years": int(r["experience_years"]),
                "languages": json.loads(str(r["languages_json"] or '["Burmese","English"]')),
                "room_number": str(r["room_number"]),
                "supports_in_clinic": bool(r["supports_in_clinic"]),
                "supports_video": bool(r["supports_video"]),
                "fee_mmk": int(r["fee_mmk"]),
                "bio": str(r["bio"]),
                "symptoms_tags": json.loads(str(r["symptoms_json"] or "[]")),
                "work_start": work_start,
                "work_end": work_end,
                "break_start": str(break_start) if break_start else None,
                "break_end": str(break_end) if break_end else None,
                "working_days": json.loads(str(r.get("working_days_json") or "[0,1,2,3,4,5,6]")),
                "slot_duration_minutes": duration,
                "is_active": bool(r.get("is_active", 1)),
                "daily_slots": slots,
            }
        )
    return result


def load_doctor_by_id(db: DbSession, doctor_id: str) -> Optional[dict[str, Any]]:
    for doc in load_doctors_list(db, include_inactive=True):
        if doc["id"] == doctor_id:
            return doc
    return None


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
        _seed_reference_tables(db)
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
                db.execute("DELETE FROM doctor_holidays")
                db.execute("DELETE FROM notifications")
                db.execute("DELETE FROM notification_preferences")
                db.execute("DELETE FROM audit_logs")
                db.execute("DELETE FROM revoked_tokens")
            _seed_realistic_clinic_state(db)


def _seed_realistic_clinic_state(db: DbSession) -> None:
    """Populate realistic 20-minute Mandalay clinic state relative to current Asia/Yangon date/time."""
    current = now_mmt()
    dates = next_seven_mmt_dates(current)
    today = dates[0]
    tomorrow = dates[1]
    day_after = dates[2]
    created_ts = (current - timedelta(hours=3)).isoformat(timespec="seconds")

    patient_row = db.fetchone("SELECT id FROM users WHERE email = ?", ("patient@royalcare.mm",))
    patient_id = int(patient_row["id"]) if patient_row else None
    doctor_row = db.fetchone("SELECT id FROM users WHERE email = ?", ("kyawzin@royalcare.mm",))
    doctor_user_id = int(doctor_row["id"]) if doctor_row else None

    doc6 = DOCTORS_BY_ID["doc-6"]
    doc6_slots = list(doc6["daily_slots"])  # exact 20-min steps
    current_hhmm = current.strftime("%H:%M")
    two_hr_cutoff_hhmm = (current + timedelta(hours=2)).strftime("%H:%M")
    near_slot = next((s for s in doc6_slots if current_hhmm < s <= two_hr_cutoff_hhmm), doc6_slots[-1])

    seed_appointments = [
        {
            "booking_code": "RCC-4102",
            "patient_number": "PT-1001",
            "doctor_id": "doc-3",
            "slot_date": today,
            "slot_time": "09:20",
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
            "visit_mode": "IN_CLINIC",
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
            "slot_time": "14:20",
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
            "slot_time": "16:20",
            "visit_mode": "IN_CLINIC",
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
            "slot_time": "17:20",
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
                booking_code, patient_number, doctor_id, slot_date, slot_time, duration_minutes,
                visit_mode, status, active_slot_lock, patient_user_id, patient_name,
                patient_phone, patient_email, reason, clinical_note, cancel_reason,
                is_walk_in, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 20, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        ("doc-2", today, "14:20", "Clinical procedure block"),
        ("doc-5", today, "15:20", "Inpatient neurology consults"),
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

    fill_slots = [("doc-7", today, "14:00"), ("doc-7", today, "15:00"), ("doc-7", today, "16:20")]
    for idx, (doc_id, f_date, f_time) in enumerate(fill_slots):
        if (doc_id, f_date, f_time) not in seen_active:
            seen_active.add((doc_id, f_date, f_time))
            db.execute(
                """
                INSERT INTO appointments (
                    booking_code, patient_number, doctor_id, slot_date, slot_time, duration_minutes,
                    visit_mode, status, active_slot_lock, patient_user_id, patient_name,
                    patient_phone, patient_email, reason, clinical_note, cancel_reason,
                    is_walk_in, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 20, 'IN_CLINIC', 'BOOKED', 1, ?, ?, ?, ?, ?, '', '', 0, ?, ?)
                """,
                (
                    f"RCC-770{idx+1}",
                    f"PT-101{idx+1}",
                    doc_id,
                    f_date,
                    f_time,
                    None,
                    f"Registered Patient PT-101{idx+1}",
                    f"0912345678{idx+1}",
                    f"pt101{idx+1}@example.mm",
                    "Echocardiography follow-up",
                    created_ts,
                    created_ts,
                ),
            )

    if patient_id:
        db.execute(
            """
            INSERT INTO notification_preferences (user_id, target_date, enabled, updated_at)
            VALUES (?, ?, 1, ?)
            """,
            (patient_id, tomorrow, created_ts),
        )
        create_user_notification(
            db,
            user_id=patient_id,
            target_date=tomorrow,
            booking_code="RCC-9031",
            title="Upcoming Cardiology Consultation",
            message=f"Confirmed with Dr. Kyaw Zin Htet at 10:00 AM MMT on {tomorrow}.",
            kind="BOOKING",
        )
        create_user_notification(
            db,
            user_id=patient_id,
            target_date=today,
            booking_code="RCC-7824",
            title="Today's Clinic Visit Reminder",
            message=f"Your General Medicine visit with Dr. Aung Ko Ko is scheduled for {today}.",
            kind="REMINDER",
        )

    if doctor_user_id:
        create_user_notification(
            db,
            user_id=doctor_user_id,
            target_date=tomorrow,
            booking_code="RCC-9031",
            title="New Appointment Scheduled",
            message=f"Patient PT-1001 booked 10:00 AM MMT (20 min) on {tomorrow}.",
            kind="BOOKING",
        )

    append_audit_log(
        db,
        actor_email="system@royalcare.mm",
        actor_name="Clinic Scheduler",
        actor_role="ADMIN",
        action="CLINIC_DAY_INITIALIZED",
        target_ref=today,
        details=f"Initialized {len(DOCTORS_CATALOG)} specialist 20-minute clinic schedules",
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
