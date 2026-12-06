# Royal Care Clinic — Mandalay, Myanmar

Bilingual outpatient clinic management and specialist appointment booking platform for **Royal Care Clinic** in Chanayethazan Township, Mandalay (`Asia/Yangon`, MMT).

## Key Features

- **Clinic Welcome & Mission Intro**: Custom vector clinic crest, clinic mission statement, rotating humanitarian nursing and Red Cross quotes, and Light/Dark theme + English (`EN`) / Myanmar (`မြန်မာ`) controls.
- **20-Minute Appointment Engine**: Fixed 20-minute specialist consultation slots computed from doctor working schedules, daily break intervals, off-days, and clinic holidays with serialized double-booking protection.
- **Visual Monthly Calendar**: Interactive MMT calendar allowing patients, doctors, staff, and administrators to inspect appointments across dates and check slot availability at a glance.
- **Date Notification On/Off Controls**: Dedicated Notifications tab and inline calendar toggles to turn date reminders **ON** or **OFF** per appointment date, plus in-app booking and schedule alerts.
- **Privacy-First Coordination (`PT-XXXX`)**: Patient full names stay private to the owning patient; doctor schedules, front-desk queues, and audit logs display anonymized `PT-XXXX` IDs and `RCC-XXXX` pass codes.
- **Four Role Workspaces (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`)**:
  - **Patient**: Specialist directory, booking pass, Visual Calendar, Notifications toggle tab, online rescheduling/cancellation.
  - **Doctor**: Scoped daily queue (`PT-XXXX`), visit notes, working hours/break setup, and leave management.
  - **Reception Staff**: Multi-doctor schedule filters, walk-in registration, check-ins, audited emergency phone lookup, and patient portal access revocation.
  - **Administrator**: Analytics overview, doctor & staff account provisioning, bilingual specialty management, clinic opening hours, slot duration & cancellation policy controls, and audit log viewer.

## Requirements Documentation (`SRS`)

Complete system requirements documentation is available in [`docs/requirements/SRS.md`](./docs/requirements/SRS.md) (`01_PROJECT_OVERVIEW.md` through `11_REQUIREMENTS_TRACEABILITY.md`).

## Tech Stack

- **Frontend (`/frontend`)**: React 18, TypeScript, Vite, Tailwind CSS 3.4, Framer Motion, Lucide React (`/api` proxied to `http://127.0.0.1:8000`).
- **Backend (`/backend`)**: FastAPI + MySQL 8.0 (`PyMySQL`, InnoDB `SERIALIZABLE` slot locks, `utf8mb4`) with automatic SQLite WAL support for local development and testing.

## Local Setup & Run

### 1. Backend (`http://127.0.0.1:8000`)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

*(Optional MySQL 8.0)* Copy `backend/.env.example` to `backend/.env`, set `DB_ENGINE=mysql` and `MYSQL_PASSWORD`, then verify with `python scripts/verify_mysql.py`.

### 2. Frontend (`http://127.0.0.1:5173`)

```bash
cd frontend
npm install
npm run dev
```

## Security Verification

Run the automated backend security and functional suite:

```bash
cd backend
python tests/test_security_pentest.py
```

## Evaluation Accounts (Localhost Development)

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@royalcare.mm` | `RoyalPatient2026!` |
| Specialist Doctor | `kyawzin@royalcare.mm` | `RoyalDoctor2026!` |
| Reception Staff | `reception@royalcare.mm` | `RoyalStaff2026!` |
| Clinic Administrator | `admin@royalcare.mm` | `RoyalAdmin2026!` |
