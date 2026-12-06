# 06 — Role-Permission Matrix

**Document ID:** `RCC-SRS-06`  
**Permission Levels Used:**
- **`Full Access`** — Create, Read, Update, Delete / Manage across all clinic records.
- **`Own Data Only`** — Strictly scoped to records owned by `current_user.id` / `patient_number`.
- **`Assigned Data Only`** — Strictly scoped to appointments and schedules matching `doctor_id == current_user.doctor_id` (with `PT-XXXX` privacy redaction).
- **`Limited Access`** — Permitted operationally with specific field/policy restrictions (e.g., redacted patient names, audited actions, non-admin subset).
- **`No Access`** — Server rejects request with `HTTP 401` / `HTTP 403`.

---

## 1. Master Access Control Matrix

| System Capability / Permission | Patient (`PATIENT`) | Doctor (`DOCTOR`) | Staff / Receptionist (`STAFF`) | Administrator (`ADMIN`) | Policy Notes / Approval Dependency |
| --- | --- | --- | --- | --- | --- |
| **View Personal Profile** | `Own Data Only` | `Own Data Only` | `Own Data Only` | `Full Access` | Admin can view user profiles for account support; PII remains access-logged. |
| **Update Personal Profile** | `Own Data Only` | `Limited Access` | `Limited Access` | `Full Access` | Patients edit name/phone/language. Doctors/Staff edit display contact; clinical fee/role changes require `ADMIN`. |
| **Search Doctors & View Public Schedule** | `Full Access` | `Full Access` | `Full Access` | `Full Access` | Public/Patient view exposes open 20-min times only—zero booked patient identity. |
| **Book Appointments** | `Own Data Only` | `No Access` | `Limited Access` | `Full Access` | Staff books on behalf of walk-in/phone patients (`is_walk_in`); Patients book for themselves only. |
| **Cancel Appointments** | `Own Data Only` | `Limited Access` | `Limited Access` | `Full Access` | Patient limited by cutoff policy (`OQ-002`); Staff/Admin require documented reason; Doctor cancellation policy (`OQ-004`). |
| **Reschedule Appointments** | `Own Data Only` | `No Access` | `Limited Access` | `Full Access` | Self-reschedule subject to policy deadline approval (`OQ-003`). |
| **View Appointments (List & Visual Calendar)** | `Own Data Only` | `Assigned Data Only` | `Limited Access` | `Full Access` | Doctor sees assigned `PT-XXXX` queue; Staff sees all clinic schedules anonymized as `Patient #PT-XXXX`. |
| **Manage Appointment Statuses (Check-In / Complete / No-Show)** | `No Access` | `Assigned Data Only` | `Full Access` | `Full Access` | Doctor acts only on own `doctor_id`; Staff & Admin manage reception queue flow. |
| **Manage Doctor Working Schedules, Breaks & Holidays** | `No Access` | `Limited Access` | `Limited Access` | `Full Access` | Doctor manages permitted break/leave or requests changes (`OQ-004`); Staff can hold/reopen ad-hoc slots; Admin holds master authority. |
| **View & Manage Patient Information** | `Own Data Only` | `Assigned Data Only` | `Limited Access` | `Full Access` | Patient names redacted (`PT-XXXX`) in Doctor & routine Staff lists; emergency phone callback strictly audited; Staff/Admin may revoke portal access (`DELETE /access`). |
| **Manage Doctors (Add / Edit / Deactivate)** | `No Access` | `No Access` | `No Access` | `Full Access` | Strict Admin privilege. |
| **Manage Staff & Assign Roles** | `No Access` | `No Access` | `No Access` | `Full Access` | Public registration restricted to `PATIENT` only; Staff cannot create privileged roles. |
| **Manage Medical Specialties** | `No Access` | `No Access` | `No Access` | `Full Access` | Admin adds/edits bilingual specialty catalog. |
| **Manage Notification Date Reminders (`ON`/`OFF`)** | `Own Data Only` | `Own Data Only` | `Own Data Only` | `Full Access` | Each user toggles reminders for their own booked/active dates; Admin configures clinic defaults. |
| **View Reports & Analytics** | `No Access` | `Assigned Data Only` | `Limited Access` | `Full Access` | Doctor sees own queue counts; Staff sees daily desk KPIs; Admin views full multi-date analytics. |
| **Manage Clinic Settings (Hours, Duration, Timezone, Policy)** | `No Access` | `No Access` | `No Access` | `Full Access` | Strict Admin governance. |
| **View Audit & Activity Logs** | `No Access` | `No Access` | `Limited Access` | `Full Access` | Staff sees non-admin operational ledger (`PHONE_REVEALED`, walk-ins, holds); Admin inspects complete system security/governance log. |

---

## 2. Approvals & Escalation Safeguards

1. **Public Registration Hard Lock:** Registration payloads containing `"role": "ADMIN"`, `"DOCTOR"`, or `"STAFF"` must never elevate privileges; the server explicitly assigns `"PATIENT"` or rejects tampering (`FR-001`, `FR-007`).
2. **Cross-Doctor Isolation:** Even an authenticated `DOCTOR` attempting to fetch or modify another doctor's schedule row (`doc-2` while signed in as `doc-1`) receives `HTTP 403 Forbidden`.
3. **Reception vs Administrator Separation:** Receptionists (`STAFF`) oversee front-desk patient flow and urgent callbacks, whereas structural configuration (adding doctors, deactivating staff, changing 20-minute duration, altering cutoff hours, viewing all-system reports) requires `ADMIN` approval.
4. **Pending Stakeholder Sign-Offs:** Specific boundaries requiring clinic owner confirmation (doctor self-approval of holidays vs admin approval in `OQ-004`, doctor emergency cancellation privilege, and whether Staff may export summary reports) are cataloged in [10_OPEN_QUESTIONS.md](./10_OPEN_QUESTIONS.md).
