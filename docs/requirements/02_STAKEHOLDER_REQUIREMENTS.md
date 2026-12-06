# 02 — Stakeholder Requirements & User Roles

**Document ID:** `RCC-SRS-02`  
**Scope:** Stakeholder Identification, Operational Needs, and Four-Role Definitions

---

## 1. Stakeholder Identification

| Stakeholder ID | Stakeholder | Category | Representation |
| --- | --- | --- | --- |
| `STK-01` | **Patients** | Primary End User | Outpatients booking consultations, inspecting upcoming/past visits, and managing reminders. |
| `STK-02` | **Doctors** | Primary Clinical User | Attending physicians managing consultation queues and permitted working availability. |
| `STK-03` | **Staff / Receptionists** | Primary Operational User | Front-desk coordinators handling walk-in patients, check-ins, cancellations, and schedule checks. |
| `STK-04` | **Administrator / Clinic Owner** | Governance & Oversight | Clinic leadership responsible for system configuration, privileged account creation, and operational reporting. |
| `STK-05` | **Operations & IT Maintainer** | Technical Stakeholder | Personnel ensuring database availability (MySQL/SQLite), backups, and security updates. |

---

## 2. Stakeholder Needs Analysis

### `STK-01` Patient Needs
- Discover trustworthy specialists cleanly without exposed personal health data or robotic jargon.
- Filter specialists by name, department/specialty, and real-time open **20-minute** time slots.
- See upcoming and past appointments clearly via both a list view and a **visual calendar**.
- Control date-specific reminder notifications (**On / Off** per appointment date) plus view in-app booking and schedule-change alerts.
- Cancel or reschedule eligible appointments online in compliance with clinic policy.
- Interact effortlessly in either **English** or **Myanmar (`မြန်မာ`)**.

### `STK-02` Doctor Needs
- Sign in securely to see **today's** and **upcoming** appointments exclusively assigned to them.
- Inspect their appointment calendar cleanly across dates without navigating clerical noise.
- Manage permitted working days, working hours, break windows, and time-off requests.
- View relevant patient visit identifiers (`PT-XXXX`) and stated visit reasons while respecting clinic privacy policy.
- Receive immediate in-app alerts when new bookings, cancellations, or admin schedule updates occur.

### `STK-03` Staff / Receptionist Needs
- Access a single front-desk console covering daily, weekly, and monthly clinic appointments.
- Filter rapidly across doctor, date, specialty, status, or booking/patient code.
- Book appointments on behalf of patients and register **walk-in patients** directly into open 20-minute slots.
- Check patients in upon arrival, record permitted status transitions (`No-Show`, cancellations with documented reasons), and manage patient portal access/removals if authorized.

### `STK-04` Administrator / Clinic Owner Needs
- Full operational command over privileged accounts (`DOCTOR`, `STAFF`, `ADMIN`)—ensuring public signup can **never** elevate into staff, doctor, or admin accounts.
- Create, edit, and deactivate doctor profiles, specialties, working schedules, holidays, and clinic-wide opening hours or policy settings.
- Review aggregate clinic metrics (total doctors, total patients, bookings, cancellations, completion rates) and audit logs of sensitive actions.

---

## 3. Detailed User Role Capabilities & Boundaries

### Role A: Patient (`PATIENT`)
- **Permitted Actions:**
  - Public self-registration (locked strictly to `PATIENT` role) and authentication.
  - Personal profile viewing and updating (display name, phone, preferred language).
  - Doctor search by name, specialty filter, and available 20-minute slot inspection.
  - Appointment booking (authenticated or policy-permitted flow), confirmation retrieval (`RCC-XXXX`), upcoming/past visit history inspection, visual calendar review, eligible cancellation/rescheduling, and per-date reminder notification toggle (`ON`/`OFF`).
  - Receiving in-app notifications and switching interface language (`EN` / `မြန်မာ`).
- **Strict Boundary:** May ONLY read or mutate their own profile, preferences, and appointments. Cannot view other patients' appointments, doctors' internal calendars, or staff/admin consoles.

### Role B: Doctor (`DOCTOR`)
- **Permitted Actions:**
  - Secure authenticated login/logout and personal workspace dashboard.
  - View today's queue, upcoming appointments, and visual doctor calendar scoped strictly to `doctor_id == self.doctor_id`.
  - View relevant patient identifiers (`PT-XXXX`) and reason for visit, update permitted profile details, and record consultation status transitions (`Check In`, `Complete`, `No-Show`).
  - Configure permitted working days, working hours, daily break periods, and submit/register time off (subject to clinic admin policy).
  - Receive notifications for assigned schedule changes and switch language (`EN` / `မြန်မာ`).
- **Strict Boundary:** Strictly isolated (`HTTP 403`) from other doctors' queues, all clinic-wide administrative settings, user provisioning, and unrestricted personal PII outside assigned clinical context.

### Role C: Staff / Receptionist (`STAFF`)
- **Permitted Actions:**
  - Secure authenticated login/logout to front-desk schedule workspace.
  - View daily, weekly, and monthly schedules across clinic doctors.
  - Filter appointments by doctor, date, specialty, and appointment status; search permitted patient identifiers.
  - Register walk-in appointments and create bookings on behalf of patients.
  - Check in arriving patients, update permitted appointment statuses, record cancellations with mandatory reasons, and hold/reopen non-booked slots within permitted desk rules.
  - Receive operational notifications and switch language (`EN` / `မြန်မာ`).
- **Strict Boundary:** Cannot create `ADMIN` accounts, modify global system policies/settings, or alter doctor base permissions unless granted by Administrator. Patient privacy redaction policies apply across routine schedule lists.

### Role D: Administrator / Clinic Owner (`ADMIN`)
- **Permitted Actions:**
  - Dedicated authenticated administration dashboard.
  - View clinic-wide statistics: total doctors, total patients, appointment volume, cancellation/no-show trends.
  - Full lifecycle management of doctor accounts (add, update, deactivate), staff accounts (create/invite, assign role, revoke), and patient accounts.
  - Configure medical specialties, master doctor working schedules/availability/holidays, clinic opening hours, appointment duration rules, cancellation policy deadlines, clinic timezone, and notification defaults.
  - View and manage all clinic appointments, statuses, clinic metadata, reports/analytics, and immutable audit logs.
- **Strict Boundary:** Privileged administration requires verified `ADMIN` credentials; public registration endpoints must reject any attempt to claim `ADMIN`, `DOCTOR`, or `STAFF`.
