# 04 — Non-Functional Requirements Specification

**Document ID:** `RCC-SRS-04`  
**Note on Targets:** Quantitative latency and uptime figures below are explicitly labeled as **Proposed Targets** for stakeholder acceptance and deployment sizing unless marked as verified by existing automated tests.

---

## 1. Security (`NFR-SEC`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-001` | Security — Authentication | Passwords must never be stored in plaintext; login sessions must use cryptographically signed tokens with revocation support. | 100% of passwords hashed using per-user salt + PBKDF2-HMAC-SHA256 (`>= 180,000` iterations) with constant-time comparison; logged-out `jti` fails within `< 1s`. | Must Have |
| `NFR-002` | Security — RBAC & Server Enforcement | Every API route must enforce server-side role checks and resource ownership (`PATIENT`, `DOCTOR`, `STAFF`, `ADMIN`). | Automated pentest verifies `401`/`403` for 100% of unauthorized cross-role, cross-doctor, and IDOR calls. | Must Have |
| `NFR-003` | Security — Brute-Force & Flood Protection | Protect login, registration, booking, and API endpoints against credential stuffing and request flooding. | Per-IP sliding-window rate limiting (`10/min` auth, `15/min` booking, `120/min` API) + 5-failure 15-min lockout + `64 KB` payload limit (`HTTP 413`). | Must Have |
| `NFR-004` | Security — Patient Data Protection | Protect patient names, phones, and booking passes from unauthorized disclosure, search-oracle guessing, and casual copying. | Staff search ignores hidden personal names (returns 0 results on name guesses); copy/context-menu/blur shields active on sensitive panels; security headers (`DENY`, `nosniff`, `no-referrer`, `no-store`) sent on API responses. | Must Have |
| `NFR-005` | Security — Input Sanitization & SQLi Defense | Sanitize user inputs against HTML/script injection and use strictly parameterized SQL statements. | Zero raw string SQL interpolation across backend queries; `<` and `>` rejected in text fields with `422`. | Must Have |

---

## 2. Performance (`NFR-PERF`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-006` | Performance — Initial Page Load | Keep web frontend lightweight and fast over urban/regional mobile and broadband networks in Myanmar. | **Proposed Target:** Initial bundle `< 250 KB` gzipped; First Contentful Paint `< 1.8s` on standard 4G connection. | Should Have |
| `NFR-007` | Performance — Doctor & Calendar Search | Specialist directory, 20-minute slot computation, and calendar lookup must feel responsive. | **Proposed Target:** `GET /api/doctors` and calendar month queries resolve in `< 200ms` p95 under normal clinic load (`<= 100` concurrent users). | Must Have |
| `NFR-008` | Performance — Atomic Booking Response | Booking slot lock verification and confirmation should complete promptly without perceptible freeze. | **Proposed Target:** `POST /api/appointments` completes in `< 350ms` p95 with zero deadlocks under concurrent contention. | Must Have |

---

## 3. Usability (`NFR-USE`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-009` | Usability — Calm Clarity & Form Hygiene | Interfaces must avoid cognitive overload, dense jargon, fake room labels, and pre-filled misleading placeholders. | Major cards maintain spacious padding; name fields default blank; placeholder phones use non-personal format (`09123456789`); zero raw technical DB engine labels shown to patients. | Must Have |
| `NFR-010` | Usability — Accessibility & Contrast | Both Light Mode and Dark Mode must preserve clear text readability and large touch targets for older patients and mobile staff. | Interactive buttons/slots meet minimum `44px` touch target height; primary text contrast satisfies WCAG AA (`>= 4.5:1`) in both themes. | Must Have |
| `NFR-011` | Usability — Guided First-Time Experience | Role-appropriate concise user manuals must explain how to book safely and how role views protect patient privacy. | Accessible within 1 click from navigation bar and staff/admin headers in both `EN` and `မြန်မာ`. | Should Have |

---

## 4. Reliability (`NFR-REL`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-012` | Reliability — Zero Double Booking | Prevent overlapping appointments under simultaneous patient/staff clicks using database unique constraints + transactions. | Unique lock `(doctor_id, slot_date, slot_time, active_slot_lock)` inside `SERIALIZABLE` (MySQL) / `BEGIN IMMEDIATE` (SQLite) produces `0` duplicate bookings under parallel stress tests. | Must Have |
| `NFR-013` | Reliability — Graceful Error Handling | API failures, conflict errors (`409`), and validation issues (`422`) must display clear human recovery actions instead of crashing UI state. | Top-level React ErrorBoundary catches render faults; API hooks expose retry and explicit human-readable messages in selected language. | Must Have |

---

## 5. Availability (`NFR-AVL`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-014` | Availability — Clinic Hours Uptime | System must remain stable during Mandalay outpatient operating hours with automatic health checks. | **Proposed Target:** `99.5%` availability during daily clinic operating window (`08:00 AM – 08:00 PM MMT`), monitored via `GET /api/health`. | Should Have |
| `NFR-015` | Availability — Recovery & Backup Readiness | Structured relational schema supporting transactional backups without data loss of committed appointments or audit logs. | **Proposed Target:** Nightly automated database backup retention configured by deployment operations (`RPO <= 24h`, `RTO <= 2h`). | Should Have |

---

## 6. Compatibility (`NFR-CMP`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-016` | Compatibility — Multi-Device Responsiveness | Must function seamlessly on desktop monitors (`1440px+`), laptops (`1280px`), tablets (`768px`), and smartphones (`390px`), including Android touch interaction. | Zero horizontal overflow on core booking, calendar, and workspace flows at `390px`, `768px`, and `1280px`; touch pointer effects never obstruct scrolling/tapping. | Must Have |
| `NFR-017` | Compatibility — Modern Browsers | Support current evergreen Chromium (Chrome/Edge/Android WebView), Safari (iOS/macOS), and Firefox. | Core layout, fonts, dark mode, and animations render cleanly on latest 2 major versions of Chrome, Edge, Safari, and Firefox. | Must Have |

---

## 7. Maintainability (`NFR-MNT`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-018` | Maintainability — Strict Type & Module Separation | Maintain typed schemas (`Pydantic` backend + strict `TypeScript` frontend) and modular role components. | `tsc --noEmit` passes with zero `any` bypasses; shared localization dictionary centralizes `EN` and `မြန်မာ` strings. | Must Have |
| `NFR-019` | Maintainability — Dual-Engine Persistence | Preserve clean parameterized database abstraction (`MySQL 8.0` production / `SQLite` dev & automated verification). | Automated backend test suites pass cleanly on SQLite and verify schema compatibility against MySQL DDL. | Should Have |

---

## 8. Localization (`NFR-LOC`)

| ID | Category | Description | Proposed Measurable Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| `NFR-020` | Localization — Natural Bilingual Text & Myanmar Unicode | Support complete UTF-8 Myanmar Unicode (`Padauk` / `Noto Sans Myanmar`) with natural medical phrasing, not literal machine translations. | Zero Zawgyi encoding; `data-lang="my"` applies breathable line-height (`>= 1.65`) so stacked Burmese vowel/subjoined glyphs never clip. | Must Have |
| `NFR-021` | Localization — Timezone & Clock Clarity | Present all schedule dates, booking cutoffs, and appointment slots explicitly in `Asia/Yangon` (`MMT`) using clear 12-hour `AM`/`PM` formatting and daypart icons. | All server validations compute time against `ZoneInfo("Asia/Yangon")`; patient/doctor/staff UI displays consistent `hh:mm AM/PM` (`MMT`) formatting. | Must Have |
