# 07 — User Stories & Acceptance Criteria

**Document ID:** `RCC-SRS-07`  
**Format:** `"As a [user role], I want to [action], so that [benefit]."`

---

## 1. Patient User Stories (`US-P`)

- **`US-001` Specialist Search & Filtering**  
  *"As a patient, I want to search doctors by name, symptom keyword, medical specialty, and open availability so that I can quickly find the right specialist."*  
  - **Acceptance Criteria:**
    - Selecting a specialty updates displayed doctors cleanly.
    - Typing a name or keyword filters matching specialists across bilingual labels.
    - Enabling "Open Slots Only" hides doctors without free 20-minute slots on the selected date.

- **`US-002` 20-Minute Slot Booking & Pass Confirmation**  
  *"As a patient, I want to select an open 20-minute appointment time and receive an immediate confirmation code so that my clinic consultation is reserved without phone calls."*  
  - **Acceptance Criteria:**
    - Slots display clearly in 12-hour `AM`/`PM` (`Asia/Yangon`) 20-minute windows (e.g., `9:00 AM`).
    - Submitting reserves the slot atomically and returns unique `RCC-XXXX` + assigned `PT-XXXX`.
    - Competing simultaneous click on the same slot fails cleanly with conflict notice rather than double booking.

- **`US-003` Visual Appointment Calendar & Visit History**  
  *"As a patient, I want to inspect my upcoming and past visits on a clean visual calendar so that I can check upcoming consultation dates at a glance."*  
  - **Acceptance Criteria:**
    - Monthly/weekly calendar highlights dates containing appointments.
    - Clicking a date shows visit details (doctor, specialty, time window, status, booking code).
    - Separate Upcoming and Past/Cancelled summaries remain clearly accessible.

- **`US-004` Per-Date Notification Reminder On/Off Toggle**  
  *"As a patient, I want an easy Notification tab where I can turn reminders ON or OFF for my appointment dates so that I stay informed without unwanted clutter."*  
  - **Acceptance Criteria:**
    - Users see booked/active dates inside the Notifications tab with a clear `ON`/`OFF` toggle per date.
    - Toggling saves immediately on the backend and survives page reload.
    - Relevant in-app alerts (booking confirmation, cancellation, clinic schedule changes) appear cleanly.

- **`US-005` Eligible Self-Cancellation & Rescheduling**  
  *"As a patient, I want to cancel or reschedule an eligible upcoming appointment online so that another patient can take the slot if my plans change."*  
  - **Acceptance Criteria:**
    - Cancellation respects clinic cutoff rule and releases the 20-min slot immediately.
    - Past or already-completed appointments cannot be cancelled.

- **`US-006` Privacy Assurance & Natural Bilingual UI**  
  *"As a patient, I want to switch freely between natural Myanmar (`မြန်မာ`) and English and trust that my personal name is never exposed publicly so that I feel safe booking online."*  
  - **Acceptance Criteria:**
    - Language toggle switches every patient label/button smoothly with readable Myanmar spacing.
    - Public schedule lists show zero patient identities; staff views display only `PT-XXXX`.

---

## 2. Doctor User Stories (`US-D`)

- **`US-007` Daily & Upcoming Assigned Schedule**  
  *"As a doctor, I want to view my today's queue and upcoming assigned appointments by Patient ID so that I stay prepared for every consultation without seeing other doctors' lists."*  
  - **Acceptance Criteria:**
    - Login opens Doctor view locked to `self.doctor_id`.
    - Cross-doctor URL or parameter tampering returns `403`.
    - Queue rows show `Patient #PT-XXXX`, time slot (`AM`/`PM`), visit reason, and status—no unnecessary patient PII.

- **`US-008` Doctor Visual Calendar & Break/Holiday Setup**  
  *"As a doctor, I want to view my appointment calendar and configure permitted working hours, daily breaks, and leave dates so that patients cannot book when I am unavailable."*  
  - **Acceptance Criteria:**
    - Setting break `12:00–13:00` or marking a leave day removes overlapping 20-min slots from public search immediately.
    - Existing booked appointments trigger conflict warnings rather than silent deletion.

- **`US-009` Consultation Status & Note Completion**  
  *"As a doctor, I want to mark an assigned patient as Checked In, Completed (with a short follow-up note), or No-Show so that clinic queue status stays accurate."*  
  - **Acceptance Criteria:**
    - Status transitions update the timeline KPIs and append an audit trail record (`PT-XXXX` only).
    - Completed slot stays locked/historical and never reverts to bookable.

- **`US-010` Doctor Schedule Notifications & Language Switch**  
  *"As a doctor, I want to receive in-app notifications when appointments are booked or cancelled on my calendar and read controls in English or Myanmar so that I never miss schedule updates."*  
  - **Acceptance Criteria:**
    - Doctor Notification tab logs new bookings/cancellations for assigned dates and respects language switching.

---

## 3. Staff / Receptionist User Stories (`US-S`)

- **`US-011` Front-Desk Daily, Weekly & Monthly Queue Control**  
  *"As a receptionist, I want to inspect daily, weekly, and monthly schedules filtered by doctor, specialty, date, and status so that I can coordinate clinic flow cleanly."*  
  - **Acceptance Criteria:**
    - Staff desk switches between day view and calendar/week/month filtering smoothly.
    - Searching by booking code (`RCC-XXXX`) or patient ID (`PT-XXXX`) filters accurately.

- **`US-012` Walk-In Registration & Phone-In Booking**  
  *"As a receptionist, I want to register walk-in patients directly into any open 20-minute slot so that desk and online schedules share one source of truth."*  
  - **Acceptance Criteria:**
    - Walk-in creates a valid `PT-XXXX` and atomic slot lock (`is_walk_in=true`).
    - Slot disappears from online patient availability instantly.

- **`US-013` Check-In, Documented Cancellation & Emergency Callback**  
  *"As a receptionist, I want to check patients in, cancel visits with documented reasons, and unlock emergency phone contact only when needed so that operations remain smooth and compliant."*  
  - **Acceptance Criteria:**
    - Staff cannot cancel without selecting/typing a reason.
    - Phone reveal appends a mandatory `PHONE_REVEALED` audit record (`STAFF` only).

- **`US-014` Patient Portal Access Revocation**  
  *"As a receptionist, I want to deactivate/delete a patient portal access upon verified request so that unwanted accounts are closed safely."*  
  - **Acceptance Criteria:**
    - Revoked `PT-XXXX` loses API access immediately (`401`) and active open locks are cleared cleanly.

---

## 4. Administrator / Clinic Owner User Stories (`US-A`)

- **`US-015` Executive Admin Dashboard & Statistics**  
  *"As an administrator, I want to view total doctors, total patients, appointment statistics, and cancellation rates so that I understand clinic utilization and bottlenecks."*  
  - **Acceptance Criteria:**
    - Admin KPI panel accurately reflects live database aggregates across dates, departments, and doctors.

- **`US-016` Doctor & Staff Onboarding & Role Governance**  
  *"As an administrator, I want to add or deactivate doctor and staff accounts and manage medical specialties so that clinic rosters reflect active personnel securely."*  
  - **Acceptance Criteria:**
    - Admin can add a new specialist (with fee, specialty, working hours) or staff member.
    - Deactivating a doctor/staff account immediately blocks their future logins and removes future slots.

- **`US-017` Clinic Operating Policies & Schedule Governance**  
  *"As an administrator, I want to configure clinic opening hours, appointment duration, timezone, and cancellation cutoffs so that all doctors follow uniform clinic rules."*  
  - **Acceptance Criteria:**
    - Updating opening hours or holiday calendar recalculates generated 20-min availability cleanly.
    - All settings updates generate audit entries (`SETTINGS_UPDATED`).

- **`US-018` Audit & Compliance Oversight**  
  *"As an administrator, I want to filter and inspect administrative and reception audit logs so that I can verify accountability across all roles."*  
  - **Acceptance Criteria:**
    - Audit log table shows actor role, timestamp (`MMT`), action type, target reference, and anonymized details; entries cannot be edited or deleted via API.
