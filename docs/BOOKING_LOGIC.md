# Appointment Booking & Slot Engine Logic — Royal Care Clinic

## 1. Timezone & Slot Fundamentals
- **Default Clinic Timezone**: `Asia/Yangon` (UTC+06:30, configurable via `clinic_settings.clinic_timezone`).
- **Default Slot Duration**: `20` minutes (`clinic_settings.appointment_duration_minutes`).
- **Advance Booking Window**: Default `30` days (`clinic_settings.booking_advance_days`).
- All dates selected by users (e.g. `2026-12-10`) represent calendar dates in `Asia/Yangon`.
- All timestamps stored in PostgreSQL use `timestamptz` (UTC internally) and are formatted back into `Asia/Yangon` for display and slot arithmetic.

## 2. Deterministic 20-Minute Slot Generation Algorithm
Given `(doctorId, targetDateYmd, now)`:
1. Reject dates outside `[todayInClinicTz, todayInClinicTz + booking_advance_days]`.
2. Check doctor is active (`profiles.is_active = true` and `doctors.is_available = true`). If not, return `[]`.
3. Check clinic-wide closures in `schedule_exceptions` where `doctor_id IS NULL` and `exception_date = targetDateYmd`:
   - Full-day closure (`start_time IS NULL`) -> return `[]`.
4. Check doctor-specific `schedule_exceptions` on `targetDateYmd`:
   - Full-day `holiday` or `time_off` (`start_time IS NULL`) -> return `[]`.
   - `custom_hours` overrides the base `doctor_schedules` window for that date.
5. Otherwise load `doctor_schedules` for `dayOfWeek(targetDateYmd)` where `is_active = true`. If none, return `[]`.
6. Generate contiguous `[slotStart, slotEnd)` intervals of length `appointment_duration_minutes` (default 20 min) starting at `start_time` while `slotEnd <= end_time`:
   - Example: `09:00–11:00` generates `09:00–09:20`, `09:20–09:40`, `09:40–10:00`, `10:00–10:20`, `10:20–10:40`, `10:40–11:00`.
7. Exclude any candidate slot where:
   - `[slotStart, slotEnd)` overlaps the configured break window `[break_start, break_end)`.
   - `[slotStart, slotEnd)` overlaps a partial-day `time_off`, `holiday`, or `clinic_closure` exception window.
   - `slotStart <= now` (past slots on the current clinic day are never bookable).
   - `[slotStart, slotEnd)` overlaps any active appointment (`status IN ('confirmed', 'completed', 'no_show')`) for that doctor.
8. Cancelled appointments (`status = 'cancelled'`) do **not** block slots—releasing the interval immediately.

## 3. Atomic Booking & Double-Booking Prevention
1. Client selects a slot and submits booking form.
2. Server Action / Route Handler validates session, role, Zod input, and calls PostgreSQL RPC `book_appointment_atomic`.
3. Inside `book_appointment_atomic`:
   - Acquires `pg_advisory_xact_lock` on `(doctor_id, clinic_slot_key)`.
   - Re-verifies doctor availability, schedule, breaks, exceptions, future timestamp, and slot boundary alignment.
   - Inserts `appointments` row with `status = 'confirmed'`.
   - PostgreSQL's `no_overlapping_doctor_appointments` GiST exclusion constraint guarantees **physical impossibility** of concurrent overlapping bookings even across parallel connections.
   - On conflict (`23P01` or `SLOT_UNAVAILABLE`), returns a structured `SLOT_TAKEN` error; UI surfaces the translated error and refreshes available slots immediately.

## 4. Cancellation & Rescheduling Rules
- **Patient cancellation**: Allowed only for own `confirmed` appointments where `starts_at - now() >= cancellation_deadline_hours` (default `2` hours).
- **Staff / Admin cancellation**: Allowed for any active appointment with mandatory cancellation reason recorded to `appointments.cancellation_reason` and `audit_logs`.
- **Rescheduling**: Executed atomically in `reschedule_appointment_atomic`—if booking the new slot fails (e.g. concurrent race), the cancellation of the original slot rolls back automatically.
