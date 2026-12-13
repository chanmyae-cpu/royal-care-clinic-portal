# Royal Care Clinic — Mandalay, Myanmar

Bilingual outpatient clinic management and 20-minute specialist appointment booking platform for **Royal Care Clinic** in Chanayethazan Township, Mandalay (`Asia/Yangon`, MMT).

- **Live Web App (GitHub Pages):** https://chanmyae-cpu.github.io/royal-care-clinic-portal/
- **Live API Backend (Render):** https://royal-care-clinic-portal.onrender.com
- **Database ERD & Full SQL Schema:** [`docs/ERD_AND_SQL.md`](./docs/ERD_AND_SQL.md) & [`backend/scripts/schema_mysql.sql`](./backend/scripts/schema_mysql.sql)
- **Design System Spec (`Mintlify` + Antigravity Spatial Motion):** [`DESIGN.md`](./DESIGN.md)
- **Full Concept & SRS Comparison Matrix:** [`docs/CONCEPT_AND_REQUIREMENTS_COMPARISON.md`](./docs/CONCEPT_AND_REQUIREMENTS_COMPARISON.md)

---

## Project Concept & Core Pillars

1. **Deterministic 20-Minute Consultation Engine:** Slots compute dynamically from doctor working days, start/end hours, daily lunch breaks, leave/holidays, and reception holds — serialized atomically (`WRITE_LOCK` / MySQL InnoDB unique slot locks) to prevent double bookings.
2. **Privacy-First Patient Coordination (`PT-XXXX`):** Patient real names remain private to the patient. Doctors, front-desk staff, calendars, and audit logs use anonymized `PT-XXXX` IDs and `RCC-XXXX` booking passes.
3. **Clean Desktop + Android-Friendly Mobile Experience:** Desktop displays full Morning / Afternoon / Evening slot grids, while mobile/Android devices simplify discovery with one-tap earliest-slot booking, collapsible slot drawers (`All Times`), and a thumb-zone bottom navigation dock alongside `1, 2, 3` clarity numbering.
4. **Bilingual & Theme-Aware (`EN` / `မြန်မာ`, Light & Dark):** Includes Clinic Mission Intro with verified humanitarian nursing/Red Cross quotes, Bilingual Clinic Policy modal, Visual Monthly Calendar, and per-date Reminder `ON`/`OFF` controls.

---

## Original SRS Requirements vs. Current Implementation Summary

Complete line-by-line traceability against `FR-001..FR-046` & `NFR-001..NFR-021` is documented in [`docs/CONCEPT_AND_REQUIREMENTS_COMPARISON.md`](./docs/CONCEPT_AND_REQUIREMENTS_COMPARISON.md) and [`docs/requirements/SRS.md`](./docs/requirements/SRS.md):

| Area | Implemented Today (`✅`) | Planned Phase 2 (`⏳`) |
| --- | --- | --- |
| **Patient Flow** | Register (`PATIENT`), login/logout (`jti` revocation), search by name/specialty/open slots, 20-min AM/PM booking, `RCC-XXXX` pass, online cancel/reschedule (`2h` cutoff), Calendar, Date Reminder `ON`/`OFF` | Self-service password reset (`FR-003`), profile edit UI (`FR-004`), SMS/Viber external reminders |
| **Doctor Console** | Scoped own schedule (`doctor_id` RBAC), anonymized `PT-XXXX` view, check-in/complete/clinical notes, break hours & leave dates | Dedicated self-edit bio form (`FR-010`) |
| **Reception Staff Desk** | Full **Create** (walk-in or future scheduled date), **Update/Reschedule** (change doctor, date, slot, mode, status, reason, note), **Cancel with Reason**, Check-In, No-Show, Delete/Revoke access, audited phone lookup | QR-code reception check-in scanner |
| **Administrator** | Doctors & Specialties CRUD, Staff/Doctor/Admin account provisioning & deactivation, Clinic hours/cutoff/slot rules, live analytics, audit log viewer | Downloadable CSV/PDF report export (`FR-039`), server-side audit filter pagination (`FR-045`) |
| **Security & Infra** | Salted PBKDF2-SHA256, 5-attempt lockout, rate limits (`120/15/10` per min), `64 KB` payload cap, SQL injection & XSS validation, CSP/CORP/CORS headers | Persistent cloud MySQL (`DB_ENGINE=mysql`) + automated off-box DB backups for live clinic production |

---

## Database ERD (Real Project Schema — 11 Tables)

Exact schema running in [`backend/app/db.py`](./backend/app/db.py) (**MySQL 8.0 InnoDB** + **SQLite WAL**). Full column definitions, indexes, concurrency locks (`active_slot_lock`), and runnable SQL scripts are in [`docs/ERD_AND_SQL.md`](./docs/ERD_AND_SQL.md) and [`backend/scripts/schema_mysql.sql`](./backend/scripts/schema_mysql.sql).

```mermaid
erDiagram
    SPECIALTIES ||--o{ DOCTORS : "categorizes"
    DOCTORS |o--o{ USERS : "doctor_id"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    DOCTORS ||--o{ BLOCKED_SLOTS : "holds slot"
    DOCTORS ||--o{ DOCTOR_HOLIDAYS : "leave dates"
    USERS |o--o{ APPOINTMENTS : "patient_user_id"
    USERS ||--o{ NOTIFICATION_PREFERENCES : "date reminders"
    USERS ||--o{ NOTIFICATIONS : "inbox alerts"

    USERS {
        int id PK
        varchar email UK
        enum role
        varchar doctor_id FK
        varchar patient_number
        tinyint is_active
    }
    DOCTORS {
        varchar id PK
        varchar name
        varchar specialty
        int fee_mmk
        varchar work_start
        varchar work_end
        tinyint is_active
    }
    APPOINTMENTS {
        int id PK
        varchar booking_code UK
        varchar doctor_id FK
        varchar slot_date
        varchar slot_time
        enum status
        tinyint active_slot_lock
        int patient_user_id FK
        varchar patient_number
    }
    BLOCKED_SLOTS {
        int id PK
        varchar doctor_id FK
        varchar slot_date
        varchar slot_time
    }
    DOCTOR_HOLIDAYS {
        int id PK
        varchar doctor_id FK
        varchar holiday_date
    }
    CLINIC_SETTINGS {
        int id PK
        varchar opening_time
        varchar closing_time
        int slot_duration_minutes
        int cancel_cutoff_hours
    }
    AUDIT_LOGS {
        int id PK
        varchar timestamp_mmt
        varchar actor_role
        varchar action
        varchar target_ref
    }
    REVOKED_TOKENS {
        varchar jti PK
        varchar revoked_at
    }
```

---

## Tech Stack & Guides

- **Frontend (`/frontend`):** React 18, TypeScript, Vite, Tailwind CSS 3.4, Framer Motion, Lucide React
- **Backend (`/backend`):** FastAPI + MySQL 8.0 (`PyMySQL`, InnoDB `utf8mb4`) / SQLite WAL for development & verification
- **Deployment & Domains:** [`DEPLOYMENT.md`](./DEPLOYMENT.md) (`GitHub Pages`, `Render`, `Vercel`, `Netlify`, local `MySQL80`)
- **Security Hardening:** [`SECURITY.md`](./SECURITY.md)

---

## Local Setup & Security Tests

### 1. Backend (`http://127.0.0.1:8000`)
```powershell
cd backend
pip install -r requirements.txt
# Optional: connect local Windows MySQL 8.0 interactively
.\scripts\connect_mysql.ps1
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`http://127.0.0.1:5173`)
```powershell
cd frontend
npm install
npm run dev
```

### 3. Automated Security & Staff CRUD Verification
```powershell
cd backend
python tests/test_security_pentest.py
```

### Evaluation Accounts (Localhost Development Only)
Seeded local evaluation emails (`patient@royalcare.mm`, `kyawzin@royalcare.mm`, `reception@royalcare.mm`, `admin@royalcare.mm`) are defined in [`backend/app/db.py`](./backend/app/db.py). Quick 1-click role login is blocked outside `localhost` (`RCC_ALLOW_DEMO_LOGIN=false`), and seeded accounts should be deactivated or rotated immediately via **Admin → Users** before live clinic operations (see [`SECURITY.md`](./SECURITY.md)).
