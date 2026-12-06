# 05 — Business Rules & Appointment Scheduling Specification

**Document ID:** `RCC-SRS-05`  
**Timezone Baseline:** `Asia/Yangon` (Myanmar Standard Time, MMT, UTC+06:30)

---

## 1. Core Business Rules Registry

| Rule ID | Category | Rule Statement | Enforcement / Status |
| --- | --- | --- | --- |
| `BR-001` | Duration | Default consultation slot duration is **20 minutes** (`appointment_duration_minutes = 20`). | Mandatory system default (`clinic_settings`); duration changes gated exclusively to `ADMIN`. |
| `BR-002` | Overlap Prevention | A specialist doctor cannot hold two active appointments (`BOOKED` or `CHECKED_IN`) with overlapping start/end intervals. | Enforced by unique lock index `(doctor_id, slot_date, slot_time, active_slot_lock)` inside serialized DB transactions. |
| `BR-003` | Unavailable Slot Blocking | Neither patients nor reception staff may book a slot marked `BOOKED`, `CHECKED_IN`, `COMPLETED`, `BLOCKED`, falling during a break, landing on a doctor holiday, or occurring in the past (`slot_start <= now_mmt()`). | Checked both during public slot listing and again atomically upon `POST /api/appointments` confirmation. |
| `BR-004` | Schedule-Driven Slot Grid | Available slots are derived deterministically from each active doctor's weekly working days, working start/end hours, daily break window, and registered holiday/leave calendar. | Server computes valid 20-min intervals `[t, t+20m)` falling strictly inside active working windows. |
| `BR-005` | Patient Ownership | Patients may inspect, toggle date reminders for, cancel, or reschedule **only their own** appointments. | Server validates `patient_user_id == current_user.id` or matching `patient_number` / valid HMAC proof. |
| `BR-006` | Doctor Queue Scoping | Doctors may access and update **only** appointments assigned to their own `doctor_id`. | Server forces `doctor_id = current_user.doctor_id` and rejects cross-doctor access (`HTTP 403`). |
| `BR-007` | Staff Permission Scope | Reception Staff (`STAFF`) operate within assigned desk workflows (daily/weekly/monthly schedule view, check-in, walk-in registration, policy-governed cancellation, patient access management) without access to Administrator system configuration. | Route-level RBAC distinguishes `STAFF` vs `ADMIN`. |
| `BR-008` | Privileged Account Gating | Public self-registration creates `PATIENT` accounts only. Only authenticated `ADMIN` users may create, invite, modify, or assign `ADMIN`, `DOCTOR`, or `STAFF` roles. | Hardcoded role filter on public signup (`role = 'PATIENT'`); `/api/admin/*` strictly `ADMIN`-only. |
| `BR-009` | Cancellation Lifecycle & Slot Release | An eligible cancelled appointment transitions immediately to `CANCELLED`, records `cancel_reason`, sets `active_slot_lock = NULL`, and releases the 20-minute slot back into public availability (unless the slot is in the past or held/blocked). | `[Open Business Decision]` Applies clinic cancellation deadline rule (`OQ-002`: currently 2 hours prior in baseline code pending formal clinic owner sign-off). |
| `BR-010` | Completed / Past Record Retention | Completed (`COMPLETED`) or `NO_SHOW` appointments remain permanently recorded under historical dates and can **never** be reopened as future available slots. | Enforced by timestamp check (`slot_start <= now_mmt()`) and `status` state machine. |
| `BR-011` | Patient Data Privacy (`PT-XXXX`) | Every patient record carries a unique non-sequential identifier (`PT-XXXX`). Staff and Doctor consoles display `Patient #PT-XXXX` by default rather than patient real names; reception staff may reveal contact numbers only via logged emergency callback action. | Server-side serializer redaction (`viewer_role in {'DOCTOR', 'STAFF'}`). |
| `BR-012` | Bilingual Consistency | All patient, doctor, staff, and administrator workflows must operate coherently in **English (`EN`)** and **Myanmar Unicode (`မြန်မာ`)**. | Shared frontend dictionary + server-localized error/status support. |
| `BR-013` | Timezone Authority | All slot dates, clinic operating hours, past-time checks, cancellation deadlines, and audit timestamps are evaluated in `Asia/Yangon`. | Server computes time solely via Python `ZoneInfo("Asia/Yangon")`, ignoring client OS timezone offsets. |
| `BR-014` | Notification Opt-In / Opt-Out | Date-based appointment reminder flags (`ON`/`OFF` per appointment date) govern reminder notifications for that user/date and can only be updated by the owning account (or Administrator override). | Stored per user/date; default behavior documented in `OQ-011`. |
| `BR-015` | Direct Rescheduling Policy | When policy permits rescheduling (`BOOKED` state prior to cutoff), moving an appointment to a new 20-min slot must lock the destination slot and unlock the source slot in one atomic DB commit. | `[Open Business Decision]` Whether patients can self-reschedule directly without staff review requires stakeholder sign-off (`OQ-003`). |
| `BR-016` | Non-Clinical Initial Scope Guard | Initial system version manages scheduling, queue flow, and concise operational visit reasons/notes—not clinical diagnoses, lab results, e-prescriptions, or online payments. | Architectural boundary enforced in schemas (`08_DATA_REQUIREMENTS.md`). |

---

## 2. Standard 20-Minute Appointment Slot Generation

### Slot Algorithm Rules
1. Given a doctor's schedule for a date `D` (in `Asia/Yangon`):
   - Check `doctor.is_active == True`.
   - Check if `D` is in `doctor_holidays` / approved time off -> if yes, yield **0 available slots**.
   - Determine day of week (`Mon..Sun`) and look up working shift (`work_start`, `work_end`, e.g., `09:00` to `17:00`) and optional break window (`break_start`, `break_end`, e.g., `12:00` to `13:00`).
2. Step cursor `t` from `work_start` in strict **20-minute increments** while `t + 20m <= work_end`:
   - Slot interval is `[t, t + 20m)`.
   - Exclude if `[t, t + 20m)` overlaps `[break_start, break_end)`.
   - Exclude past start times on today's date (`t <= now_mmt()`).
   - Mark status:
     - `BLOCKED` if present in `blocked_slots`
     - `BOOKED` if an active lock (`BOOKED` or `CHECKED_IN`) exists
     - `AVAILABLE` (or `FILLING_FAST` when remaining day slots `<= 2`) otherwise

### Worked Example (`09:00 AM – 11:00 AM`)
Assuming no break inside the morning session:

| Slot # | Start Time (`HH:MM`) | Display Range (12h MMT) | Status Eligibility |
| --- | --- | --- | --- |
| 1 | `09:00` | `9:00 AM – 9:20 AM` | Open if future & unbooked |
| 2 | `09:20` | `9:20 AM – 9:40 AM` | Open if future & unbooked |
| 3 | `09:40` | `9:40 AM – 10:00 AM` | Open if future & unbooked |
| 4 | `10:00` | `10:00 AM – 10:20 AM` | Open if future & unbooked |
| 5 | `10:20` | `10:20 AM – 10:40 AM` | Open if future & unbooked |
| 6 | `10:40` | `10:40 AM – 11:00 AM` | Open if future & unbooked |

*Note:* If `break_start = 12:00` and `break_end = 13:00`, then `12:00–12:20`, `12:20–12:40`, and `12:40–13:00` are automatically omitted before resuming at `1:00 PM` (`13:00–13:20`).

---

## 3. Expected Conflict Behavior (Already Booked Slot)

When Patient A and Patient B simultaneously attempt to book `Dr. Kyaw Zin Htet` at `09:20 AM` on the same date:
1. Both UIs may briefly show `09:20 AM` as open.
2. Backend wraps `POST /api/appointments` inside an exclusive database write lock (`SERIALIZABLE` on MySQL 8.0 / `BEGIN IMMEDIATE` on SQLite).
3. Patient A's request commits first (`INSERT` succeeds with `active_slot_lock = 1`), returning `201 Created` + unique `RCC-XXXX`.
4. Patient B's request reaches the DB check inside its transaction, hits an existing active lock/constraint violation (`uq_active_appointment_slot`), rolls back cleanly, and returns **`HTTP 409 Conflict`** with bilingual explanation:
   - `"That 20-minute time slot was just reserved. Please pick another open time."`
5. Frontend preserves Patient B's entered visit reason/details, immediately refreshes that doctor's 20-minute slot grid, marks `09:20 AM` as disabled/booked, and prompts selection of the next open slot (e.g., `09:40 AM`).

---

## 4. Open Business Decisions Summary
- **`[OBD-01]` Patient Cancellation Cutoff:** Baseline application code uses a 2-hour cutoff prior to slot start (`can_self_cancel`); exact clinic owner policy (`2h`, `12h`, `24h`, or free cancellation anytime) requires formal owner sign-off (`OQ-002`).
- **`[OBD-02]` Doctor Self-Schedule Autonomy:** Whether doctors can directly activate working hours changes or submit change/holiday requests requiring Admin approval (`OQ-004`).
- **`[OBD-03]` Guest Walk-In vs Mandatory Account:** Confirming exact circumstances where unauthenticated guests vs reception walk-ins are permitted (`OQ-005`).
- **`[OBD-04]` Video Consultation Mode:** Existing schema tracks `supports_video` and `visit_mode IN ('IN_CLINIC', 'VIDEO')`, while Section 12 excludes video consultations from initial scope unless approved (`OQ-009`).
