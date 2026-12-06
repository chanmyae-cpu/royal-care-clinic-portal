# Royal Care Clinic (Mandalay) — Functional & Non-Functional Requirements

## 1. Role Separation: Patient View vs. Staff Desk

| Surface | Intended Users | Core Purpose |
| --- | --- | --- |
| **Patient View** | Patients & Clinic Guests | Discover Mandalay specialists, compare fees & consultation modes (In-Clinic / Video), reserve an available time slot atomically, view/print a 3D Digital Clinic Pass (`RCC-XXXX`), and reschedule or cancel online (up to 2 hours prior). |
| **Staff Desk** | Receptionists (`STAFF`) & Attending Specialists (`DOCTOR`) | Monitor daily clinic KPIs, search patients by name or `RCC-XXXX` pass code, check in arriving patients, record follow-up clinical notes upon completion, register walk-in patients, hold/reopen slots, reveal masked phone numbers safely, and inspect the security/activity audit log. |

---

## 2. Functional Requirements

### A. Patient View
1. **Multilingual & Theme Preferences**: Switch seamlessly between **English (`EN`)** and **Myanmar (`မြန်မာ`)**, and toggle **Light Mode** / **Dark Mode** with persistence across visits.
2. **Welcome Intro & First-Time Tutorial**:
   - Looping animated Doctor & Staff welcome scene on initial load with a single-click **Enter Clinic** / **Skip** control and Navbar replay option.
   - Interactive **First-Time Tutorial** guiding new patients through discovery, booking, and pass management (reopenable anytime via **Guide**).
3. **Specialist Discovery & Filtering**:
   - Display 8 verified Mandalay specialists with studio portraits, credentials, suite locations, spoken languages, and MMK consultation fees.
   - Filter by keyword/symptom, medical specialty, open availability toggle, and 7-day `Asia/Yangon` (MMT) date strip.
   - Display all schedules in **12-hour AM/PM format** grouped by **Morning**, **Afternoon**, **Evening**, and **Night** with clear visual time-of-day icons.
4. **Atomic Booking & Digital Clinic Pass**:
   - Prevent double-booking via database-level `SERIALIZABLE` / `BEGIN IMMEDIATE` locks and unique active-slot constraints.
   - Generate a unique `RCC-XXXX` pass code with copy and print actions.
5. **Self-Service Reschedule & Cancellation**:
   - Allow authenticated patients and proof-verified guests (`cancel_token`) to reschedule or cancel `BOOKED` visits online up to **2 hours** before appointment time (`Asia/Yangon`), immediately freeing the slot.
   - Within 2 hours of appointment time, gracefully block self-cancellation and display the reception desk hotline (`+95 9 788 410 200`).

### B. Staff Desk
1. **Role-Based Access Control (RBAC)**:
   - `DOCTOR` accounts see and manage only their own specialist schedule (`403 Forbidden` on cross-doctor queries).
   - `STAFF` (Reception) accounts oversee all 8 doctors across the 7-day window.
2. **Real-Time Queue & KPIs**:
   - Display Total Booked, Waiting Now, Completed, and Open Slots.
   - Filter by queue stage (`All`, `Needs Action`, `Completed`, `Open`, `Blocked`), search by patient name or `RCC-XXXX` code, and switch between **Cards** and **Table** layouts.
3. **Visit Lifecycle Controls**:
   - One-click **Check In Patient**, **Complete & Note** (with clinician summary note), **No-Show**, and **Cancel**.
   - **Walk-In Registration** assigning walk-in patients directly into open slots.
   - **Hold / Reopen Slots** with collision detection (`409` protection if a patient already holds the slot).
4. **Privacy & Audit Ledger**:
   - Mask patient phone numbers by default (`09 •••• 2380`); explicit **Show** toggle writes a `PHONE_REVEALED` entry to the append-only audit ledger.

---

## 3. Non-Functional Requirements

1. **Security & DDoS Protection**:
   - Per-IP sliding-window rate limits (`120 req/min` API, `10 req/min` Auth, `15 req/min` Bookings) and `64 KB` request body limit (`HTTP 413`).
   - Progressive **5-attempt account/IP lockout** (`15-minute` cooldown) and constant-time PBKDF2-HMAC-SHA256 verification against timing enumeration.
   - Signed HMAC-SHA256 bearer tokens with server-side `jti` revocation on logout.
   - Security response headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `CSP`, `no-store` on auth/staff endpoints) and parameterized SQL queries (zero SQL injection / angle-bracket XSS sanitization).
2. **Data Integrity & Persistence**:
   - Dual-engine support for **MySQL 8.0 (`InnoDB`, `utf8mb4`, `SERIALIZABLE`)** and local SQLite fallback (`WAL` + `BEGIN IMMEDIATE`) with zero-PII public directory endpoints.
3. **Usability, Accessibility & Responsiveness**:
   - WCAG 2.1 AA contrast across Light and Dark modes, minimum `44px` touch targets, keyboard `Escape`/`Enter` drawer controls, responsive mobile-to-desktop layouts, and `prefers-reduced-motion` support.
4. **Performance**:
   - GPU-composited `transform`/`opacity` animations at 60fps and automatic 10-second background schedule synchronization.
