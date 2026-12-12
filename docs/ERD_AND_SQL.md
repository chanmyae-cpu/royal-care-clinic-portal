# Royal Care Clinic — Real Database ERD & SQL Schema

This document mirrors the **exact 11-table database schema** implemented in [`backend/app/db.py`](../backend/app/db.py) for **Royal Care Clinic (Mandalay, Myanmar — `Asia/Yangon`, MMT)**.

- **Dual-Engine Design:** Runs on **MySQL 8.0+ (`InnoDB`, `utf8mb4_unicode_ci`)** in production (`DB_ENGINE=mysql`) and **SQLite (`WAL` mode)** for zero-setup development, automated security tests, and lightweight hosting (`DB_ENGINE=sqlite`).
- **Importable MySQL Workbench Script:** [`backend/scripts/schema_mysql.sql`](../backend/scripts/schema_mysql.sql)

---

## 1. Visual Entity-Relationship Diagram (Mermaid ERD)

> GitHub renders this diagram automatically. Relationships show logical foreign keys enforced by the FastAPI application layer and unique database constraints.

```mermaid
erDiagram
    SPECIALTIES {
        varchar id PK "VARCHAR(32)"
        varchar name_en UK "VARCHAR(100)"
        varchar name_my "VARCHAR(140)"
        tinyint is_active "TINYINT(1)"
    }

    DOCTORS {
        varchar id PK "VARCHAR(32)"
        varchar name "VARCHAR(120)"
        varchar specialty FK "Matches specialties.name_en"
        varchar credentials "VARCHAR(200)"
        int experience_years
        varchar languages_json "JSON array"
        varchar room_number "VARCHAR(120)"
        tinyint supports_in_clinic
        tinyint supports_video
        int fee_mmk
        varchar bio "VARCHAR(600)"
        varchar symptoms_json "JSON array"
        varchar work_start "HH:MM e.g. 09:00"
        varchar work_end "HH:MM e.g. 18:00"
        varchar break_start "Nullable HH:MM"
        varchar break_end "Nullable HH:MM"
        varchar working_days_json "0..6 JSON array"
        tinyint is_active
    }

    USERS {
        int id PK "AUTO_INCREMENT"
        varchar email UK "VARCHAR(160)"
        varchar password_hash "PBKDF2-SHA256 salted"
        varchar full_name "VARCHAR(120)"
        varchar phone "VARCHAR(40)"
        enum role "PATIENT, DOCTOR, STAFF, ADMIN"
        varchar doctor_id FK "Nullable for non-doctors"
        varchar patient_number "PT-XXXX anonymized ID"
        tinyint is_active
    }

    APPOINTMENTS {
        int id PK "AUTO_INCREMENT"
        varchar booking_code UK "RCC-XXXX"
        varchar doctor_id FK
        varchar slot_date "YYYY-MM-DD MMT"
        varchar slot_time "HH:MM 20-min step"
        int duration_minutes "Default 20"
        enum visit_mode "IN_CLINIC or VIDEO"
        enum status "BOOKED, CHECKED_IN, COMPLETED, NO_SHOW, CANCELLED"
        tinyint active_slot_lock "1 active, NULL cancelled"
        int patient_user_id FK "Nullable for guest/walk-in"
        varchar patient_number "PT-XXXX"
        varchar patient_name "Private to patient"
        varchar patient_phone "Masked in staff views"
        varchar patient_email "VARCHAR(160)"
        varchar reason "VARCHAR(400)"
        varchar clinical_note "VARCHAR(600)"
        varchar cancel_reason "VARCHAR(240)"
        tinyint is_walk_in
        varchar created_at "ISO-8601 MMT"
        varchar updated_at "ISO-8601 MMT"
    }

    BLOCKED_SLOTS {
        int id PK "AUTO_INCREMENT"
        varchar doctor_id FK
        varchar slot_date "YYYY-MM-DD"
        varchar slot_time "HH:MM"
        varchar reason "VARCHAR(220)"
        varchar blocked_by "VARCHAR(160)"
        varchar created_at "ISO-8601 MMT"
    }

    DOCTOR_HOLIDAYS {
        int id PK "AUTO_INCREMENT"
        varchar doctor_id FK
        varchar holiday_date "YYYY-MM-DD"
        varchar reason "VARCHAR(220)"
        varchar created_by "VARCHAR(160)"
        varchar created_at "ISO-8601 MMT"
    }

    NOTIFICATION_PREFERENCES {
        int user_id PK,FK
        varchar target_date PK "YYYY-MM-DD"
        tinyint enabled "1 ON, 0 OFF"
        varchar updated_at "ISO-8601 MMT"
    }

    NOTIFICATIONS {
        int id PK "AUTO_INCREMENT"
        int user_id FK
        varchar target_date "YYYY-MM-DD"
        varchar booking_code "Nullable RCC-XXXX"
        varchar title "VARCHAR(180)"
        varchar message "VARCHAR(500)"
        varchar kind "INFO, BOOKING, REMINDER, CANCEL"
        tinyint is_read
        varchar created_at "ISO-8601 MMT"
    }

    CLINIC_SETTINGS {
        int id PK "Singleton id = 1"
        varchar clinic_name "VARCHAR(120)"
        varchar city "VARCHAR(120)"
        varchar address "VARCHAR(240)"
        varchar reception_hotline "VARCHAR(40)"
        varchar timezone "Asia/Yangon"
        varchar opening_time "08:00"
        varchar closing_time "20:00"
        int slot_duration_minutes "20"
        int cancel_cutoff_hours "2"
        tinyint notifications_default_on
    }

    AUDIT_LOGS {
        int id PK "AUTO_INCREMENT"
        varchar timestamp_mmt "ISO-8601 MMT"
        varchar actor_email "VARCHAR(160)"
        varchar actor_name "VARCHAR(120)"
        varchar actor_role "VARCHAR(32)"
        varchar action "VARCHAR(64)"
        varchar target_ref "VARCHAR(120)"
        varchar details "VARCHAR(500)"
    }

    REVOKED_TOKENS {
        varchar jti PK "JWT Token ID"
        varchar revoked_at "ISO-8601 MMT"
    }

    SPECIALTIES ||--o{ DOCTORS : "categorizes"
    DOCTORS |o--o{ USERS : "doctor_id"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    DOCTORS ||--o{ BLOCKED_SLOTS : "holds slot"
    DOCTORS ||--o{ DOCTOR_HOLIDAYS : "takes leave"
    USERS |o--o{ APPOINTMENTS : "books"
    USERS ||--o{ NOTIFICATION_PREFERENCES : "sets reminder"
    USERS ||--o{ NOTIFICATIONS : "receives alerts"
```

---

## 2. Real Table Reference & Key Integrity Rules

| Table | Purpose | Critical Constraints & Indexes |
| --- | --- | --- |
| `users` | Auth & RBAC identities (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`) | `UNIQUE(email)`; salted PBKDF2-SHA256 hashes; `patient_number` (`PT-XXXX`) keeps patient identity redacted on clinical queues |
| `specialties` | Bilingual clinic departments (`name_en`, `name_my`) | `UNIQUE(name_en)`; supports soft-deactivation via `is_active` |
| `doctors` | Specialist catalog, fees (MMK), rooms, work & break schedules | Dynamic 20-min slot generation from `work_start`, `work_end`, `break_start`, `break_end`, `working_days_json` |
| `doctor_holidays` | Full-day doctor leave / holiday overrides | `UNIQUE(doctor_id, holiday_date)` prevents duplicate leave entries |
| `clinic_settings` | Global singleton clinic configuration (`id = 1`) | Stores clinic hours (`opening_time`/`closing_time`), `slot_duration_minutes` (`20`), `cancel_cutoff_hours` (`2`) |
| `appointments` | Core booking & consultation lifecycle records | `UNIQUE(booking_code)`; **`UNIQUE(doctor_id, slot_date, slot_time, active_slot_lock)`** (`1` when active, `NULL` when `CANCELLED`) atomically prevents double-booking while allowing cancelled slots to be rebooked; `INDEX(slot_date, doctor_id)`, `INDEX(patient_email)` |
| `blocked_slots` | Reception / doctor manual time-slot holds | `UNIQUE(doctor_id, slot_date, slot_time)` |
| `notification_preferences` | Per-user per-date reminder `ON`/`OFF` state | Composite `PRIMARY KEY(user_id, target_date)` |
| `notifications` | User-scoped in-app booking & reminder alerts | `INDEX(user_id, id DESC)` for fast inbox loading |
| `audit_logs` | Immutable accountability trail (bookings, phone reveals, revocations, CRUD) | `INDEX(id DESC)` for newest-first Admin/Staff inspection |
| `revoked_tokens` | Immediate server-side logout JWT denylist (`jti`) | `PRIMARY KEY(jti)` blocks replay of logged-out tokens |

### How Double-Booking Prevention Works (`active_slot_lock`)
In both MySQL (`InnoDB`) and SQLite (`WAL`), `NULL` values do not collide inside a `UNIQUE` index:
- When a booking is active (`BOOKED`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`), `active_slot_lock = 1`.
- Two concurrent requests for the same `(doctor_id, slot_date, slot_time)` collide immediately at the database engine level (`uq_active_appointment_slot`).
- When an appointment is cancelled (`status = 'CANCELLED'`), the backend sets `active_slot_lock = NULL`, preserving historical cancellation audit records while instantly freeing that 20-minute slot for another patient.

---

## 3. Complete MySQL 8.0 SQL Schema (Actual Project DDL)

Run directly in MySQL Workbench or CLI (same script saved in [`backend/scripts/schema_mysql.sql`](../backend/scripts/schema_mysql.sql)):

```sql
CREATE DATABASE IF NOT EXISTS royal_care_clinic
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE royal_care_clinic;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS specialties (
    id VARCHAR(32) PRIMARY KEY,
    name_en VARCHAR(100) NOT NULL UNIQUE,
    name_my VARCHAR(140) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS doctor_holidays (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id VARCHAR(32) NOT NULL,
    holiday_date VARCHAR(16) NOT NULL,
    reason VARCHAR(220) NOT NULL,
    created_by VARCHAR(160) NOT NULL,
    created_at VARCHAR(48) NOT NULL,
    UNIQUE KEY uq_doctor_holiday (doctor_id, holiday_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id INT NOT NULL,
    target_date VARCHAR(16) NOT NULL,
    enabled TINYINT(1) NOT NULL DEFAULT 1,
    updated_at VARCHAR(48) NOT NULL,
    PRIMARY KEY (user_id, target_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocked_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_id VARCHAR(32) NOT NULL,
    slot_date VARCHAR(16) NOT NULL,
    slot_time VARCHAR(16) NOT NULL,
    reason VARCHAR(220) NOT NULL,
    blocked_by VARCHAR(160) NOT NULL,
    created_at VARCHAR(48) NOT NULL,
    UNIQUE KEY uq_blocked_slot (doctor_id, slot_date, slot_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    revoked_at VARCHAR(48) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 4. SQLite WAL Schema (Development & Lightweight Mode)

Matches `_create_sqlite_schema()` in [`backend/app/db.py`](../backend/app/db.py):

```sql
PRAGMA journal_mode = WAL;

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
);

CREATE TABLE IF NOT EXISTS specialties (
    id TEXT PRIMARY KEY,
    name_en TEXT UNIQUE NOT NULL,
    name_my TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1
);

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
);

CREATE TABLE IF NOT EXISTS doctor_holidays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doctor_id TEXT NOT NULL,
    holiday_date TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(doctor_id, holiday_date)
);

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
);

CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id INTEGER NOT NULL,
    target_date TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, target_date)
);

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
);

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
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_appointment_slot
ON appointments(doctor_id, slot_date, slot_time, active_slot_lock);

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

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    revoked_at TEXT NOT NULL
);
```

---

## 5. What Else to Put in the Database for Phase 2 Production Scale

Your current 11 tables cover booking, RBAC, privacy (`PT-XXXX`), schedules, holidays, holds, calendar, in-app reminders, audit logs, and JWT revocation. When scaling Royal Care Clinic into a full hospital/clinic EMR & billing suite, add:

1. **`payments_invoices`** — Track consultation fee payment status (`UNPAID`, `PAID_CASH`, `PAID_KBZPAY`, `PAID_WAVEPAY`, `REFUNDED`), receipt number, amount in MMK, and reception cashier ID.
2. **`prescriptions` & `visit_vitals`** — Store structured blood pressure, pulse, weight, diagnosis code, and prescribed medications per `appointment_id` (encrypted/restricted strictly to attending doctors & the patient).
3. **`password_reset_tokens`** — Expiring hashed one-time reset tokens (`token_hash`, `user_id`, `expires_at`, `used_at`) for self-service password recovery (`FR-003`).
4. **`outbound_reminder_jobs`** — Background queue table for SMS / Viber / Email reminders (`24h` and `2h` before `slot_date + slot_time`, retry counter, delivery status).
5. **Physical `FOREIGN KEY` constraints + `updated_at` triggers** — Enforce `ON DELETE RESTRICT` / `ON DELETE CASCADE` directly in cloud MySQL 8.0 (e.g., Aiven, PlanetScale, Railway, or AWS RDS) so Render's ephemeral SQLite file is replaced with persistent cloud storage.
