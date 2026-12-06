# Royal Care Clinic — Mandalay, Myanmar

Full-stack specialist scheduling, atomic slot locking, digital patient pass, and doctor/staff workspace portal for **Royal Care Clinic** in Mandalay (`Asia/Yangon`, MMT).

## Architecture

- **`/frontend`**: React 18, TypeScript, Vite, Tailwind CSS 3.4, Framer Motion, Lucide React — styled in the *Calm Spatial Atelier* design system (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`). Proxies `/api` cleanly to `http://127.0.0.1:8000`.
- **`/backend`**: FastAPI + SQLite (`WAL` mode + `BEGIN IMMEDIATE` atomic slot locking) with `Asia/Yangon` 7-day schedules, RBAC (`PATIENT`, `DOCTOR`, `STAFF`), 2-hour self-cancellation enforcement, slot-block collision detection (`409 Conflict`), masked PII phone reveal, walk-in intake, and an append-only audit trail.

## Quick Start

### 1. Start the FastAPI Backend (`http://127.0.0.1:8000`)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

## Prototype Sign-In Accounts

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@royalcare.mm` | `RoyalPatient2026!` |
| Specialist Doctor | `kyawzin@royalcare.mm` | `RoyalDoctor2026!` |
| Reception Staff | `reception@royalcare.mm` | `RoyalStaff2026!` |
