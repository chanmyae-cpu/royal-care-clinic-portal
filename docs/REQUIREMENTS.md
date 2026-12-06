# Royal Care Clinic — Functional & Non-Functional Requirements

## 1. Unified Portal & Role Separation

| Role / Surface | Intended Users | Access & Privacy Scope |
| --- | --- | --- |
| **Patient View** | Patients & Registered Guests | Discover specialists, view fees & AM/PM availability, book atomically (stored under assigned Patient ID `PT-XXXX`), view/print personal Digital Pass (`RCC-XXXX`), and reschedule/cancel online up to 2 hours before visit time. **Only the patient sees their full real name.** |
| **Doctor Console** | Attending Specialists (`DOCTOR`) | Scoped strictly to their own appointments by **Patient Number (`PT-XXXX`)** only (`403 Forbidden` on cross-doctor access). May check in patients, record clinical notes, or mark no-show. Cannot view personal patient names, emails, or delete patient accounts. |
| **Staff Desk** | Front Desk Reception (`STAFF`) | Oversee all specialist queues by **Patient Number (`PT-XXXX`)**, register walk-ins, hold/reopen slots, perform emergency audited callbacks, and **delete / revoke patient access** (`DELETE /api/staff/patients/{pt_no}/access` & booking removal). Real patient names remain redacted across staff views and audit logs. |

---

## 2. Functional Requirements

### A. Patient Flow & User Manual
1. **Visual Clinic Guide & Onboarding Manual**:
   - Interactive first-screen visual walkthrough showing how to pick a specialist, how `PT-XXXX` privacy protects personal names, and how each clinic role operates (with Light/Dark mode and `EN`/`မြန်မာ` toggles).
2. **Multilingual & Theme Preferences**:
   - Instant **English (`EN`)** and **Myanmar (`မြန်မာ`)** switching with proper Myanmar script phrase spacing (`data-lang="my"`).
   - System-wide **Light Mode** and **Dark Mode** applied uniformly across Guide, Hero, Directory, Footer, Modals, Drawers, and Staff Desk.
3. **Appointment Booking & Privacy-First Persistence**:
   - Pick any open Morning / Afternoon / Evening slot (displayed in 12-hour AM/PM with daypart icons).
   - Server assigns a permanent anonymized **Patient Number (`PT-XXXX`)**; appointments save to Staff/Doctor desks exclusively by Patient ID (`Patient #PT-XXXX`).
4. **3D Spatial Tap Feedback**:
   - Desktop fine mouse pointers render a smooth tracked Syringe cursor (`💉`) paired with **3D tilted concentric water-drop tap waves** on click. Touch/Android devices render **3D water-drop tap ripples** cleanly without stray hover cursors.

### B. Staff Desk & Doctor Console
1. **All-in-One Authenticated Sign-In**:
   - Single portal login supporting **Patients**, **Doctors**, and **Reception Staff**, plus Patient self-registration (`PATIENT` role locked server-side).
   - Automatically displays the **Staff & Doctor Access Manual** on first staff sign-in (and via the **Access Manual** button).
2. **Patient Access Revocation (`STAFF` Only)**:
   - Reception Staff can view anonymized Patient IDs (`PT-XXXX`) via `Patient Access`, revoke portal logins immediately (`is_active = 0`, instant bearer token invalidation), scrub personal details, and free active slot locks.
3. **Copy & Capture Deterrence (`PrivacyShieldSurface`)**:
   - Blocks text selection, copy, cut, drag, and right-click cloning on sensitive bookings, passes, and clinic schedules.
   - Blurs protected cards when the window loses focus (`blur`/`visibilitychange`/`PrintScreen`) and applies a non-interactive watermark plus print suppression on tables. *(Note: Browser-layer shields deter digital copying and casual capture, though no web application can physically block OS hardware cameras.)*

---

## 3. Non-Functional Requirements

1. **Security & Anti-Abuse Hardening**:
   - Sliding-window per-IP rate limits (`120/min` API, `10/min` Auth, `15/min` Bookings) and `64 KB` request body cap (`HTTP 413`).
   - 5-failure 15-minute progressive brute-force login lockout + constant-time PBKDF2-HMAC-SHA256 verification.
   - Server-enforced `jti` token revocation AND real-time `is_active` validation on every authenticated request.
   - Server-side PII redaction + search-oracle prevention (`Staff` search matches `PT-XXXX`/`RCC-XXXX` only, never hidden real names).
   - Hardened security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-origin`, `CSP`, `no-store` on `/api/auth/` & `/api/staff/`).
2. **Data Integrity & Concurrency**:
   - Dual-engine support for MySQL 8.0 (`InnoDB`, `utf8mb4`, `SERIALIZABLE`) and SQLite (`WAL`, `BEGIN IMMEDIATE`) with unique active-slot lock constraints.
3. **Usability & Zero Clutter**:
   - Blank name placeholders, non-personal placeholder phones (`09123456789`), no artificial room numbers, and responsive layouts across `390px` mobile and `1280px+` desktop.
