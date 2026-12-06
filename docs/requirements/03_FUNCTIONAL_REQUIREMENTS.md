# 03 — Functional Requirements Specification

**Document ID:** `RCC-SRS-03`  
**Coverage:** Categories `FR-01` through `FR-17` (Requirements `FR-001` – `FR-046`)  
**Prioritisation Scale (MoSCoW):** `Must Have` | `Should Have` | `Could Have` | `Won't Have (Initial)`

---

## `FR-01`: Authentication and Account Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-001` | Patient Registration | Allow new patients to create an account using email, full name, Myanmar phone number, and password. | Patient (Public) | Must Have | System validates inputs, forces role to `PATIENT`, assigns unique `PT-XXXX`, hashes password with per-user salted PBKDF2-HMAC-SHA256, and prevents privilege injection. | Attempting to pass `role=ADMIN` or `STAFF` in payload still results in `PATIENT` or rejection; duplicate email returns HTTP `409`. |
| `FR-002` | Authenticated Login & Logout | Allow all four roles to log in via email/password and revoke their token on logout. | All Roles | Must Have | System verifies credentials in constant time, issues signed bearer token with unique `jti`, records failed logins, and invalidates `jti` on logout. | Valid credentials return `200`; 5 failed attempts trigger temporary lockout (`429`); logged-out token immediately returns `401`. |
| `FR-003` | Password Recovery | Provide account password reset flow with time-limited token or admin assistance. | All Roles | Should Have | Generates single-use expiring recovery token or allows admin-triggered reset without revealing whether email exists publicly. | Reset endpoint returns generic confirmation; expired or reused reset token is rejected (`400`/`401`). *(Email vs desk verification tracked in `OQ-001`.)* |
| `FR-004` | Personal Profile Management | Allow signed-in users to inspect and edit permitted profile attributes (name, phone, preferred language). | All Roles | Must Have | Updates permitted fields only; rejects email/role tampering by non-admins. | Updated phone/language persists across reload; submitting protected fields (`role`) is ignored or rejected (`403`). |
| `FR-005` | Account Deactivation Enforcement | Automatically block logins and revoke active sessions for deactivated accounts. | Admin (Actor), All Users (Subject) | Must Have | Auth middleware checks `is_active == 1` on every authenticated request. | Deactivated account receives `401`/`403` on next API call even with an unexpired token. |

---

## `FR-02`: Role Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-006` | Four-Role RBAC Enforcement | Enforce server-side authorization checks for `PATIENT`, `DOCTOR`, `STAFF`, and `ADMIN`. | All Roles | Must Have | Every protected route validates role membership from server-stored identity, not client headers/localStorage. | Patient calling `/api/staff/*` or `/api/admin/*` receives `403`; Staff calling `/api/admin/*` receives `403`. |
| `FR-007` | Privileged Account Gating | Ensure `ADMIN`, `DOCTOR`, and `STAFF` accounts can only be provisioned by an authenticated `ADMIN`. | Admin | Must Have | Public endpoints refuse privileged creation; only `/api/admin/users` or staff/doctor onboarding creates non-patient roles. | Unauthenticated or `PATIENT` request to privileged creation returns `401`/`403`. |

---

## `FR-03`: Doctor Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-008` | Add & Update Doctor Profiles | Create new doctor records and edit credentials, bio, experience, languages, specialty, consultation fee, and consultation modes. | Admin | Must Have | Persists specialist record linked to specialty and default schedule template; validates positive integer fee and non-empty credentials. | Newly added doctor immediately appears in directory and admin table with generated 20-min schedule slots. |
| `FR-009` | Deactivate Doctor Account | Deactivate an outgoing or inactive doctor without deleting historical appointments. | Admin | Must Have | Sets doctor `is_active = false`, stops future slot generation, and flags existing upcoming bookings for clinic follow-up. | Deactivated doctor is hidden from new patient booking search while past appointments remain intact for audit/history. |
| `FR-010` | Doctor Self Profile View & Permitted Updates | Allow doctors to review their public/internal profile and edit clinic-permitted fields (languages/bio). | Doctor | Should Have | Restricts modifications strictly to permitted fields on `doctor_id == self.doctor_id`. | Editing own permitted bio succeeds (`200`); editing fee or another doctor's profile fails (`403`). |

---

## `FR-04`: Specialty Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-011` | Medical Specialty CRUD | Create, rename (with bilingual English & Myanmar labels), activate/archive, and list specialties. | Admin | Should Have | Validates unique specialty name; preserves referential integrity if doctors are assigned. | Creating `"ENT"` makes `"ENT"` selectable in filter bar and doctor assignment forms in both `EN` and `မြန်မာ`. |
| `FR-012` | Specialty Filtering & Search | Filter active doctors and appointments by selected specialty. | All Roles | Must Have | Query matches canonical specialty ID/name across bilingual views. | Selecting `"Cardiology"` displays only Cardiology specialists and their open 20-min slots. |

---

## `FR-05`: Doctor Search

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-013` | Search by Name, Symptom, Specialty & Availability | Allow users to search doctors by doctor name, specialty, keywords, date, and open-slot-only toggle. | Patient, Staff, Admin | Must Have | Filters doctors server-side in `< 200ms` (proposed target) and computes earliest available slot per doctor. | Typing `"Kyaw"` or filtering `available_only=true` omits doctors with zero free 20-min slots on that date. |
| `FR-014` | Public Privacy-Safe Directory View | Display doctor qualifications, fees, languages, and open/booked slot states without exposing patient data. | Public, Patient | Must Have | Directory API strips all booked patient IDs/names/phones before returning slot statuses. | Network inspection of `GET /api/doctors` confirms zero patient names, emails, or `PT-XXXX` IDs appear. |

---

## `FR-06`: Appointment Scheduling (20-Minute Model)

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-015` | 20-Minute Slot Matrix Generation | Compute available slots at exact 20-minute intervals from each doctor's working hours minus breaks, holidays, and active bookings. | System, Doctor, Admin | Must Have | Generates `[start, start+20m)` grid in `Asia/Yangon`; excludes breaks (`break_start..break_end`), holidays, blocked holds, and past timestamps. | For `09:00–11:00` with no break, system yields `09:00`, `09:20`, `09:40`, `10:00`, `10:20`, `10:40`. |
| `FR-016` | Working Days, Hours & Break Configuration | Configure per-doctor working days of week, start/end times, and daily break intervals. | Admin, Doctor (Permitted) | Must Have | Validates `start < end`, break falls inside working window, and updates open slots dynamically. | Adding break `12:00–13:00` removes `12:00`, `12:20`, `12:40` from open slots immediately. |
| `FR-017` | Holidays, Time Off & Ad-Hoc Slot Holds | Register doctor holidays/leave dates or hold individual 20-min slots (`Ward rounds`, `Procedure hold`). | Doctor, Staff, Admin | Must Have | Prevents bookings in held/holiday windows; refuses blocking a slot that already holds an active appointment (`409`). | Blocking an occupied slot returns `409`; marking a full holiday date hides all open booking slots on that date. |

---

## `FR-07`: Appointment Booking

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-018` | Atomic Slot Booking & Double-Check | Confirm appointment availability atomically during submission and issue booking code `RCC-XXXX`. | Patient, Staff, Admin | Must Have | Inside `SERIALIZABLE` / `BEGIN IMMEDIATE` transaction: verifies non-past MMT time, active schedule, no holiday/break, and unique `(doctor_id, slot_date, slot_time, active_slot_lock)`. | Two concurrent requests for the same slot yield exactly one `201 Created` and one `409 Conflict`. |
| `FR-019` | Booking Confirmation Pass | Present instant confirmation screen/pass with booking code, anonymized ID (`PT-XXXX`), specialist, date/time (12h AM/PM), and clinic instructions. | Patient, Staff | Must Have | Displays bilingual confirmation summary and print-friendly booking pass immediately after `201`. | Newly created appointment renders with valid `RCC-XXXX`, `PT-XXXX`, and 20-min slot range (e.g., `09:00 AM – 09:20 AM`). |

---

## `FR-08`: Appointment Cancellation & Rescheduling

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-020` | Eligible Patient Self-Cancellation | Allow patients to cancel their own upcoming booking before the clinic cutoff policy and release the slot. | Patient | Must Have | Verifies ownership and policy cutoff (currently 2h in baseline; formal policy in `OQ-002`), sets `status=CANCELLED`, sets `active_slot_lock=NULL`, logs reason. | Cancelled slot immediately flips back to open in directory; cancelling past cutoff returns `400`/`403`. |
| `FR-021` | Staff/Admin Cancellation with Mandatory Reason | Allow authorized staff/admin to cancel appointments on desk request or doctor emergency with recorded reason. | Staff, Admin | Must Have | Requires non-empty reason, frees `active_slot_lock`, triggers patient/doctor notification, writes audit log. | Empty reason is rejected (`422`); valid reason releases slot and records audit entry. |
| `FR-022` | Appointment Rescheduling | Move an active `BOOKED` visit atomically to another open 20-minute slot for the specialist. | Patient (Policy-gated), Staff, Admin | Should Have | Validates new target slot atomically and updates date/time without leaving an orphan lock on old slot. | Old slot becomes open and new slot becomes booked in one atomic commit. |

---

## `FR-09`: Appointment Management & Visual Calendar

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-023` | Visual Appointment Calendar View | Display a monthly/weekly interactive calendar grid marking appointment counts/statuses per date so users can click any day to inspect visits. | All Roles | Must Have | Renders MMT calendar grid with indicators per day; selecting a day loads only role-permitted bookings/schedule items for that date. | Clicking a marked date displays that day's 20-min schedule/bookings cleanly in both `EN` and `မြန်မာ`. |
| `FR-024` | Queue Status Lifecycle Updates | Transition appointments (`BOOKED` -> `CHECKED_IN` -> `COMPLETED` / `NO_SHOW`) and attach concise operational notes. | Doctor (Assigned), Staff, Admin | Must Have | Enforces legal state transitions and records updater timestamp/role in audit log. | Marking `COMPLETED` records follow-up note without freeing the historical slot for new bookings (`BR-010`). |
| `FR-025` | Multi-Criteria Appointment Filtering | Filter appointments across date, range (day/week/month), doctor, specialty, status, and booking/patient code. | Doctor (Own), Staff, Admin | Must Have | Returns filtered schedule cleanly without exposing unpermitted PII. | Staff filtering by `"Doctor=doc-1"` + `"Status=BOOKED"` shows matching rows accurately. |

---

## `FR-10`: Patient Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-026` | Patient History & Upcoming/Past Tabs | Allow patients to view upcoming, past, and cancelled appointments cleanly. | Patient | Must Have | Splits visits chronologically against current `Asia/Yangon` clock. | Patient sees `BOOKED`/`CHECKED_IN` under Upcoming and `COMPLETED`/`CANCELLED`/`NO_SHOW` under Past. |
| `FR-027` | Privacy-Redacted Patient Reference (`PT-XXXX`) | Represent patient identity via `PT-XXXX` across doctor queues and routine staff lists while permitting own-name visibility to the patient. | Patient, Doctor, Staff, Admin | Must Have | Redacts real names/emails on doctor/staff views (`Patient #PT-XXXX`); requires explicit audited unlock for emergency staff phone callback. | Doctor schedule response contains `Patient #PT-XXXX` and zero real patient name strings. |
| `FR-028` | Patient Access Revocation & Record Management | Allow authorized Staff/Admin to inspect active `PT-XXXX` summary accounts and revoke portal login access if requested or abusive. | Staff, Admin | Should Have | Deactivates portal access (`is_active=0`), invalidates active tokens, scrubs personal contact fields on request, and logs action. | Revoked patient receives `401` immediately and audit log records revocation under `PT-XXXX`. |

---

## `FR-11`: Staff Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-029` | Walk-In Patient Registration & Proxy Booking | Allow Reception Staff/Admin to book an open 20-minute slot for a walk-in or phone-in patient. | Staff, Admin | Must Have | Allocates/reuses `PT-XXXX`, marks `is_walk_in=true`, enforces same atomic lock as online bookings. | Walk-in booking occupies slot immediately so web users cannot double-book it. |
| `FR-030` | Staff Provisioning & Role Assignment | Create, activate/deactivate, and update `STAFF` accounts and permissions. | Admin | Must Have | Enforces admin-only authorization; validates email uniqueness and strong temporary credential setup. | Admin creates a receptionist account; that user can access Staff Desk (`200`) but receives `403` on Admin routes. |

---

## `FR-12`: Notifications & Date Reminder Controls

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-031` | Per-Date Notification Reminder On/Off Tab | Provide an interactive Notifications tab/control allowing users to toggle appointment date reminders `ON` or `OFF` for booked/selected dates. | All Roles | Must Have | Persists per-user/per-date (or per-appointment) reminder preference cleanly on server and reflects active badge state immediately. | Toggling date reminder `OFF` -> `ON` persists across browser reload (`GET` returns updated `enabled: true`). |
| `FR-032` | In-App Event Notifications | Generate role-scoped in-app alerts on booking confirmation, cancellation, check-in, doctor holiday/schedule change, and upcoming date reminders (where enabled). | All Roles | Should Have | Stores unread/read notification records visible in the Notification tab/drawer; enforces read/mark-read ownership. | Cancelling an appointment creates an alert for the affected patient and assigned doctor/reception queue. |
| `FR-033` | Notification Channel Policy Settings | Allow Admin to enable/disable clinic-wide default reminder behaviors and external channel settings (in-app vs pending SMS/email). | Admin | Could Have | Stores global toggle defaults without fabricating active SMS delivery if carrier gateway is not configured (`OQ-008`). | Admin updating global default updates `clinic_settings` cleanly and writes audit record. |

---

## `FR-13`: Dashboard Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-034` | Patient Booking & Personal Portal | Unified booking discovery, digital passes, visual calendar, and notification reminder tab tailored to patients. | Patient | Must Have | Accessible from landing view with minimal clutter and single-click navigation between Directory, Calendar, and Notifications. | Signed-in patient switches seamlessly across Directory, My Bookings/Calendar, and Date Notifications. |
| `FR-035` | Doctor Workspace Dashboard | Scoped daily timeline, visual doctor calendar, schedule/break preferences, and assigned `PT-XXXX` queue controls. | Doctor | Must Have | Loads strictly assigned appointments and doctor-specific metrics. | Doctor sees only their own slots and assigned `PT-XXXX` visits. |
| `FR-036` | Staff Desk Dashboard | Daily/weekly/monthly schedule view, KPI counts, walk-in action, search/filters, and emergency contact control. | Staff | Must Have | Renders fast filterable view across all clinic specialists for the selected date/range. | Staff filters 20-min schedule cleanly on desktop and 390px mobile. |
| `FR-037` | Administrator Control Dashboard | Executive overview showing total doctors, total patients, bookings/cancellations analytics, user management, specialty/policy config, and audit viewer. | Admin | Must Have | Only accessible to `ADMIN` (`403` otherwise); consolidates clinic governance cleanly. | Non-admin navigating or querying Admin endpoints receives `403`. |

---

## `FR-14`: Reports and Analytics

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-038` | Appointment & Cancellation Analytics | Calculate total appointments, completion rate, no-show count, cancellation reasons summary, and breakdown per specialty/doctor over selected dates. | Admin, Staff (Limited Summary) | Should Have | Aggregates anonymized counts without exporting bulk raw patient PII lists. | Admin report shows accurate sum matching underlying DB counts per status and doctor. |
| `FR-039` | CSV/Printable Summary Export | Export anonymized daily/monthly utilization counts for clinic management review. | Admin | Could Have | Strips personal identifiers (`PT-XXXX` only if itemized) before export. | Export contains zero personal email/phone/name strings unless explicitly audited. |

---

## `FR-15`: Language Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-040` | Full English & Natural Myanmar Toggle | Allow instant UI switching between English (`EN`) and natural, clinic-idiomatic Myanmar (`မြန်မာ`) across all four roles. | All Roles | Must Have | Applies Unicode typography, generous Myanmar line-height/spacing, and localized date/daypart/status labels dynamically. | Switching `EN <-> မြန်မာ` updates Intro, Nav, Directory, Calendar, Notifications, Staff, and Admin text with zero untranslated broken keys. |
| `FR-041` | Persisted Language Preference | Save user's language choice in browser preference and user account profile. | All Roles | Should Have | Restores preferred language automatically on reload and login. | Reloading browser retains selected language consistently. |

---

## `FR-16`: Clinic Settings

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-042` | Global Clinic Configuration | Manage clinic display name, Mandalay address, reception phone, timezone (default `Asia/Yangon`), opening/closing hours, slot duration policy (`20 min` default), and cancellation cutoff hours. | Admin | Must Have | Persists configuration in `clinic_settings`; reflects updated hours/meta across public endpoints. | Admin saving updated opening hours updates `/api/health` / directory metadata immediately. |
| `FR-043` | Clinic Mission Intro & Humanitarian Quote Config | Present clinic logo, mission/goal, and verified Red Cross / nursing humanitarian quotes on arrival before entering the booking desk. | Public / Admin | Should Have | Renders authentic human-crafted clinic welcome screen cleanly in Light & Dark mode without robotic AI framing. | First visit shows Royal Care Clinic logo, clinic goal, verified humanitarian quote, and crisp Enter trigger. |

---

## `FR-17`: Audit and Activity Management

| ID | Name | Description | Roles | Priority | Expected System Behaviour | Acceptance Criteria |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-044` | Immutable Operational Audit Ledger | Append timestamped (`Asia/Yangon`) logs for logins, lockouts, bookings, cancellations, phone reveals, slot holds, doctor/staff onboarding, settings updates, and access revocations. | System, Admin, Staff (Read-limited) | Must Have | Database stores append-only entries (`actor_role`, `action`, `target_ref`, anonymized `details`); no UI endpoint exists to edit or delete audit rows. | Performing a sensitive action (e.g., phone reveal or role creation) immediately appends a verified `audit_logs` record. |
| `FR-045` | Audit Filtering & Search | Filter audit entries by action category, actor role, date, and target reference (`RCC-XXXX` / `PT-XXXX`). | Admin, Staff (Operational Subset) | Should Have | Paginates cleanly and never leaks unmasked personal passwords or session secrets. | Admin filters by `PHONE_REVEALED` and sees matching timestamped entries. |
| `FR-046` | Anti-AI / Authentic Clinic Copy Compliance | Ensure all UI strings, tooltips, disclaimers, and system messages read naturally like an authentic healthcare service rather than AI/demo scaffolding. | All Roles | Should Have | Removes references to `"AI"`, `"Demo"`, `"Prototype"`, or internal technical database jargon (`sqlite`, `table`, etc.) from patient-facing text. | Inspection of patient-visible strings confirms natural English/Myanmar medical reception terminology only. |
