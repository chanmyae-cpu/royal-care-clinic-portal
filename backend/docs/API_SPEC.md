# Royal Care Clinic REST API Specification (OpenAPI 3.1 Aligned)

Base URL (via Vite proxy): `/api` -> `http://127.0.0.1:8000/api`
Interactive Swagger UI (development): `http://127.0.0.1:8000/docs`

## Rate Limits & Security Headers
- **Global API**: `120 requests / 60s` per IP (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`)
- **Auth Login / Register**: `10 requests / 60s` per IP + 5-failure 15-minute lockout
- **Booking Creation**: `15 requests / 60s` per IP
- **Max Request Body**: `64 KB` (`HTTP 413`)
- **Security Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `CSP`, `Cache-Control: no-store` on `/api/auth/*` and `/api/staff/*`

## Endpoints

### Public & Patient Discovery
- `GET /api/health` — Clinic health, timezone (`Asia/Yangon`), active DB engine (`mysql` | `sqlite`)
- `GET /api/doctors?date=YYYY-MM-DD&specialty=...&q=...&available_only=false` — Specialist list & slot matrix (zero PII)

### Authentication
- `POST /api/auth/login` — Email/password sign-in returning signed JWT-style HMAC token (`jti` included)
- `POST /api/auth/register` — Register patient account (`PATIENT`)
- `POST /api/auth/demo-login` — Localhost dev quick-login (disabled with `403` when `RCC_ENV=production`)
- `POST /api/auth/logout` — Revokes active token `jti` server-side
- `GET /api/auth/me` — Current authenticated user profile

### Appointments
- `POST /api/appointments` — Atomic `SERIALIZABLE` / `BEGIN IMMEDIATE` slot lock; returns `201` with `booking_code` (`RCC-XXXX`) and `cancel_token`, or `409` on race collision
- `GET /api/appointments/my?codes=...&tokens=...` — Signed-in user bookings and HMAC-proof-verified guest bookings
- `POST /api/appointments/{booking_code}/cancel` — Cancels booking & frees `active_slot_lock` (2-hour MMT cutoff enforced for patients)
- `POST /api/appointments/{booking_code}/reschedule` — Atomically shifts booking to a new date/time for the same specialist

### Staff & Doctor Operations (`DOCTOR` | `STAFF` RBAC)
- `GET /api/staff/schedule?date=YYYY-MM-DD&doctor_id=...&q=...` — KPIs & chronological timeline (`DOCTOR` strictly scoped to own `doctor_id`)
- `POST /api/staff/walk-in` — Desk walk-in booking into any open slot
- `POST /api/staff/appointments/{id}/check-in` — Marks `BOOKED` → `CHECKED_IN`
- `POST /api/staff/appointments/{id}/complete` — Marks visit `COMPLETED` with clinician follow-up note
- `POST /api/staff/appointments/{id}/no-show` — Marks `NO_SHOW`
- `POST /api/staff/appointments/{id}/reveal-phone` — Reveals masked patient phone & appends `PHONE_REVEALED` audit event
- `POST /api/staff/slots/block` — Places hold on open slot (`409 SLOT_ALREADY_BOOKED` if occupied)
- `POST /api/staff/slots/unblock` — Reopens blocked slot
- `GET /api/staff/audit-logs?limit=60` — Append-only operational ledger
- `GET /api/staff/security-status` — Active DB engine & defensive protection summary
