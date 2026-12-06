# Royal Care Clinic — Mandalay, Myanmar

Full-stack specialist scheduling, atomic slot locking, digital patient pass, GTA-6-inspired looping Doctor & Staff welcome intro, and hardened doctor/reception workspace for **Royal Care Clinic** in Mandalay (`Asia/Yangon`, MMT).

## Architecture

- **`/frontend`**: React 18, TypeScript, Vite, Tailwind CSS 3.4, Framer Motion, Lucide React (`Plus Jakarta Sans` + `Inter` + `JetBrains Mono`). Proxies `/api` cleanly to `http://127.0.0.1:8000`.
- **`/backend`**: FastAPI + **MySQL 8.0** (`PyMySQL`, InnoDB `SERIALIZABLE` atomic locks, `utf8mb4`) with automatic SQLite fallback for zero-config dev/tests.

## Connect Your Local MySQL 8.0 Server

`MySQL80` listens on `127.0.0.1:3306`. To connect FastAPI directly to your MySQL server:

1. Open `backend/.env` (created automatically, git-ignored).
2. Set your local MySQL password:
   ```env
   DB_ENGINE=mysql
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_actual_mysql_password
   MYSQL_DATABASE=royal_care_clinic
   ```
   *(Optional)* Run `backend/scripts/setup_mysql.sql` in MySQL Workbench if you prefer a dedicated `royal_care` user.
3. Verify connection & automatic schema/seed creation:
   ```bash
   cd backend
   python scripts/verify_mysql.py
   ```

## Run Locally

### 1. Backend (`http://127.0.0.1:8000`)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

## Security Hardening & Verification

- **DDoS & Flood Shield**: Per-IP sliding-window rate limits (`120/min` API, `10/min` Auth, `15/min` Bookings) + `64 KB` payload size cap (`HTTP 413`).
- **Staff Login Protection**: 5-attempt progressive account/IP lockout (`15m`), constant-time password checks (no timing user-enumeration), `jti` token revocation on logout, and loopback/dev-only prototype login gating (`RCC_ALLOW_DEMO_LOGIN=false` in production).
- **RBAC & Data Privacy**: Doctors are strictly scoped to their own schedule; patient phone numbers are masked until explicitly revealed and logged; unauthenticated IDOR cancellations are blocked via HMAC `cancel_token`.
- Run defensive security test suite:
  ```bash
  cd backend
  python tests/test_security_pentest.py
  ```

## Prototype Sign-In Accounts (Localhost Dev)

| Role | Email | Password |
| --- | --- | --- |
| Patient | `patient@royalcare.mm` | `RoyalPatient2026!` |
| Specialist Doctor | `kyawzin@royalcare.mm` | `RoyalDoctor2026!` |
| Reception Staff | `reception@royalcare.mm` | `RoyalStaff2026!` |
