# Royal Care Clinic — Project Concept & Original Requirements (SRS) Comparison

**Project Name:** Royal Care Clinic (`royal-care-clinic-portal`)  
**Location & Timezone:** Chanayethazan Township, Mandalay, Myanmar · `Asia/Yangon` (`MMT`, UTC+06:30)  
**Bilingual Support:** English (`EN`) and Natural Myanmar (`မြန်မာ`)

---

## 1. Full System Concept & Architecture

Royal Care Clinic is designed around **three founding healthcare principles**:

1. **Zero Waiting-Room Chaos (Deterministic 20-Minute Scheduling):**
   Every specialist consultation slot is computed dynamically in 20-minute intervals (`09:00`, `09:20`, `09:40`…) from working hours minus lunch/daily breaks, doctor leave/holidays, administrative holds, and past MMT times. Reservations execute inside serialized database locks (`WRITE_LOCK` + unique active slot index) so simultaneous clicks never double-book.
2. **Confidentiality by Design (`PT-XXXX` Privacy Model):**
   Patient legal names and personal contacts are visible only to the owning patient. Doctors, front-desk reception, audit ledgers, and analytics operate through non-sequential `PT-XXXX` IDs and `RCC-XXXX` booking passes.
3. **Human-Centered Bilingual Accessibility (`EN` + `မြန်မာ`, Light + Dark Mode, Android-Friendly UX):**
   Features a calm clinic mission intro with verified Red Cross & nursing quotes, bilingual Clinic Policy charter, Visual Monthly Calendar, per-date notification reminder `ON`/`OFF` controls, adaptive Light/Dark custom scrollbars, and progressive mobile slot disclosure + Android thumb-zone bottom navigation.

### High-Level Architecture

```
+-------------------------------------------------------------------+
|  Client Apps (Web + Mobile / Android Chrome + Future TWA/Compose) |
|  https://chanmyae-cpu.github.io/royal-care-clinic-portal/         |
|  - IntroScene | Hero | DoctorDirectory | Calendar | Notifications |
|  - StaffWorkspace (CRUD) | AdminWorkspace | Bilingual Policy      |
+---------------------------------+---------------------------------+
                                  | HTTPS JSON + Bearer HMAC Token
                                  v
+-------------------------------------------------------------------+
|  FastAPI Backend (https://royal-care-clinic-portal.onrender.com)  |
|  - Security Shield (Rate Limits, 64KB Cap, CSP, CORP, Audit Log)  |
|  - RBAC Guard (PATIENT | DOCTOR | STAFF | ADMIN)                  |
|  - 20-Min Slot Engine + Atomic Slot Lock + PT-XXXX Redactor       |
+---------------------------------+---------------------------------+
                                  | Parameterized SQL
                                  v
+-------------------------------------------------------------------+
|  Relational Storage: MySQL 8.0 (Local / Cloud) or SQLite (WAL)    |
+-------------------------------------------------------------------+
```

---

## 2. Original Requirements (SRS) vs. Current Implementation Comparison

Baseline SRS sources: [`docs/requirements/SRS.md`](./requirements/SRS.md), [`03_FUNCTIONAL_REQUIREMENTS.md`](./requirements/03_FUNCTIONAL_REQUIREMENTS.md), [`04_NON_FUNCTIONAL_REQUIREMENTS.md`](./requirements/04_NON_FUNCTIONAL_REQUIREMENTS.md), [`11_REQUIREMENTS_TRACEABILITY.md`](./requirements/11_REQUIREMENTS_TRACEABILITY.md).

### A. User Roles Comparison

| SRS Role | Original Requirement Scope | Current Status | Notes on Live Implementation |
| --- | --- | --- | --- |
| **Patient** | Self-signup/login, doctor/specialty search, 20-min slot booking, pass view, self cancel/reschedule, visual calendar, notification preferences, own history | **Implemented** (`✅`) | Protected by `PT-XXXX` identity & 2-hour cutoff policy. Profile self-edit UI (`FR-004`) and forgot-password flow (`FR-003`) are Phase 2. |
| **Doctor** | Login, scoped own daily queue, view calendar, manage permitted working hours/breaks/leave, add clinical notes | **Implemented** (`✅`) | Strictly scoped by `doctor_id` (`403` on cross-doctor access); receives `PT-XXXX` anonymized patient labels only. |
| **Staff / Receptionist** | Daily/weekly/monthly schedule view, search (`PT-XXXX`/`RCC-XXXX`), walk-in & advance proxy booking, update/reschedule bookings, check-in/no-show/complete, cancel with reason, patient access revocation, audited phone reveal | **Implemented** (`✅`) | Full **Create** (walk-in or advance scheduled date), **Update** (specialist, date, slot, mode, status, reason, note), **Cancel** (with logged reason), and **Delete/Revoke** with `PT-XXXX` confidentiality. |
| **Administrator** | Secure admin login, clinic analytics, add/update/deactivate doctors, provision/deactivate staff/doctors/admins, specialty CRUD, clinic hours & slot/cutoff configuration, audit ledger | **Implemented** (`✅`) | Protected exclusively behind `ADMIN` RBAC; verified in automated security tests (`test_security_pentest.py`). CSV export (`FR-039`) is Phase 2. |

### B. Functional Requirements Traceability (`FR-01` – `FR-17`)

| Category | IDs | Status | What Is Verified Built vs. Remaining Gap |
| --- | --- | --- | --- |
| **`FR-01` Auth & Accounts** | `FR-001`–`FR-005` | **Core Complete** (`FR-001, 002, 005` ✅ / `FR-003, 004` ⏳) | PBKDF2-SHA256 hashing, HMAC `jti` revocation, 5-attempt 15-min lockout, active-user check built. **Gap:** Self-service password reset (`FR-003`) & user profile edit page (`FR-004`) pending Phase 2 (Admin can provision replacement staff/doctor accounts today). |
| **`FR-02` Role Management** | `FR-006`, `FR-007` | **Implemented** (`✅`) | 4-role RBAC (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`); public signup locked strictly to `PATIENT`. |
| **`FR-03` Doctor Management** | `FR-008`–`FR-010` | **Core Complete** (`FR-008, 009` ✅ / `FR-010` ⏳) | Admin adds, edits, and soft-deactivates doctors (`is_active`). **Gap:** Dedicated doctor bio self-editor UI pending (`FR-010`). |
| **`FR-04` Specialties** | `FR-011`, `FR-012` | **Implemented** (`✅`) | Bilingual EN/MY specialties table, admin creation, and directory filtering active. |
| **`FR-05` Doctor Search** | `FR-013`, `FR-014` | **Implemented** (`✅`) | Search by name/symptoms, department, date, open-only toggle; zero patient PII exposed publicly. |
| **`FR-06` 20-Min Scheduling** | `FR-015`–`FR-017` | **Implemented** (`✅`) | Dynamic 20-min slot generator subtracting working days, break ranges, holidays, and slot holds. |
| **`FR-07` Booking & Pass** | `FR-018`, `FR-019` | **Implemented** (`✅`) | Atomic booking lock (`RCC-XXXX` & `PT-XXXX`), duplicate slot conflict `409`, printable digital pass. |
| **`FR-08` Cancel & Reschedule** | `FR-020`–`FR-022` | **Implemented** (`✅`) | Patient 2h cutoff self-cancel/reschedule + full **Staff Create / Update / Cancel with reason** (`PATCH /api/staff/appointments/{id}`, `POST /api/staff/appointments`). |
| **`FR-09` Visual Calendar** | `FR-023`–`FR-025` | **Implemented** (`✅`) | Monthly MMT grid with compact mobile headers, click-to-inspect daily schedule, status lifecycle actions. |
| **`FR-10` Patient Privacy** | `FR-026`–`FR-028` | **Implemented** (`✅`) | Upcoming/Past history, strict `PT-XXXX` masking (`Secret Patient Name` oracle test returns 0 rows), staff portal revocation. |
| **`FR-11` Staff Desk** | `FR-029`, `FR-030` | **Implemented** (`✅`) | Advance + walk-in proxy bookings, card & table views, audited phone reveal, admin staff provisioning. |
| **`FR-12` Notifications** | `FR-031`–`FR-033` | **Implemented (In-App)** (`✅`) | Interactive per-date `ON`/`OFF` toggles, unread inbox alerts, Admin global toggle. *(External SMS/Viber push queued for Phase 2.)* |
| **`FR-13` Dashboards** | `FR-034`–`FR-037` | **Implemented** (`✅`) | Dedicated views for Patient, Doctor, Staff, and Admin with desktop navbar & Android bottom thumb dock. |
| **`FR-14` Analytics & Reports** | `FR-038`, `FR-039` | **Partial** (`FR-038` ✅ / `FR-039` ⏳) | Live Admin specialty & doctor KPIs implemented. **Gap:** Downloadable CSV/PDF report export (`FR-039`) planned next. |
| **`FR-15` Bilingual Localization** | `FR-040`, `FR-041` | **Implemented** (`✅`) | Instant EN / Myanmar switch, breathable Unicode styling, persisted browser preference. |
| **`FR-16` Clinic Settings** | `FR-042`, `FR-043` | **Implemented** (`✅`) | Admin controls opening/closing hours, slot minutes, cancellation cutoff, address, hotline; humanitarian Intro + Bilingual Clinic Policy Charter modal added. |
| **`FR-17` Audit & Integrity** | `FR-044`–`FR-046` | **Core Complete** (`FR-044, 046` ✅ / `FR-045` ⏳) | Append-only audit log for auth, locks, edits, revocations; natural clinical UI copy (`1, 2, 3` steps). **Gap:** Server-side search/filter pagination on audit viewer UI (`FR-045`). |

### C. Enhancements Delivered Beyond Original Baseline
- **Android / Mobile UX:** Scroll-locked `100dvh` Intro, compact Myanmar calendar headers, progressive collapsible doctor slots (`All Times (N)` drawer on `< md`), and bottom thumb-zone dock (`< lg`).
- **Dual-Theme Aesthetic + Scrollbars:** Pre-paint Dark/Light initialization and theme-reactive gradient capsule scrollbars.
- **Bilingual Clinic Policy Charter Modal:** Easy-to-understand 6-rule patient/staff policy dialog in both English and Myanmar.
- **Screen Privacy Shield:** `user-select: none` and blur-on-unfocus protections on confidential staff/doctor panels.

---

## 3. Recommended Android Options & Future Enhancements

### Android Distribution Options
1. **Option 1 — Progressive Web App (PWA) *(Fastest, Zero App-Store Delay)*:** Add a `manifest.webmanifest`, icons, and service worker to `/frontend` so Android Chrome offers **"Install Royal Care Clinic"** directly onto phones/tablets with full-screen navigation.
2. **Option 2 — TWA / Capacitor `.apk` *(Play Store & Clinic Tablet Install)*:** Package `/frontend/dist` inside a Capacitor or Trusted Web Activity wrapper pointing cleanly to the mobile-simplified React UI and FastAPI backend.
3. **Option 3 — Native Android App (Kotlin + Jetpack Compose):** Ideal if the clinic later requires offline front-desk queuing, Firebase Cloud Messaging (FCM) push notifications, or Bluetooth thermal ticket printing, while keeping the **exact same FastAPI REST endpoints**.

### Recommended Non-Functional & Extra Features Roadmap
- **Infrastructure & Reliability (`NFR`):** Persistent managed MySQL (`TiDB Cloud` / `RDS` / Singapore VPS) replacing ephemeral Render Free SQLite; automated daily encrypted DB snapshots (`RPO <= 24h`); Uptime monitoring (`/api/health`); paid always-on backend instance (eliminating 50s free cold starts).
- **Account Security (`NFR` / `FR`):** Self-service email/OTP password reset flow (`FR-003`), optional TOTP 2FA for Staff/Admin logins, and downloadable CSV audit/analytics exports (`FR-039`, `FR-045`).
- **Patient Experience Extras:** Automated SMS / Viber appointment reminders (tied cleanly to the existing per-date `notification_preferences` `ON`/`OFF` table!), QR-code check-in scanner for `RCC-XXXX` passes at reception, and clinic holiday calendar bulk importer.
