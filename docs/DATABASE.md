# Database Design — Royal Care Clinic

## 1. Engine & Extensions
- **Database**: PostgreSQL 15+ (Supabase managed)
- **Extensions**:
  - `pgcrypto`: UUID generation (`gen_random_uuid()`) and cryptographic digest helpers
  - `btree_gist`: Required for GiST multi-column exclusion constraints combining `uuid =` and `tstzrange &&`

## 2. Custom Enum Types
- `user_role`: `'patient' | 'doctor' | 'staff' | 'admin'`
- `locale_code`: `'en' | 'my'`
- `appointment_status`: `'confirmed' | 'cancelled' | 'completed' | 'no_show'`
- `exception_type`: `'holiday' | 'time_off' | 'clinic_closure' | 'custom_hours'`
- `invitation_status`: `'pending' | 'accepted' | 'revoked' | 'expired'`

## 3. Tables & Constraints
1. **`profiles`** (`id uuid PK FK auth.users`, `full_name`, `email UNIQUE`, `phone`, `role DEFAULT 'patient'`, `preferred_language DEFAULT 'en'`, `is_active DEFAULT true`, `created_at`, `updated_at`)
   - Protected by `prevent_non_admin_role_escalation` BEFORE UPDATE trigger.
2. **`patients`** (`id uuid PK`, `profile_id uuid UNIQUE FK profiles`, `patient_reference text UNIQUE` e.g. `RCC-PT-000101`, `date_of_birth date`, `emergency_contact_name`, `emergency_contact_phone`, `created_at`, `updated_at`)
3. **`specialties`** (`id uuid PK`, `slug text UNIQUE`, `name_en`, `name_my`, `description_en`, `description_my`, `icon_name`, `is_active`, `sort_order`, `created_at`, `updated_at`)
4. **`doctors`** (`id uuid PK`, `profile_id uuid UNIQUE FK profiles`, `specialty_id uuid FK specialties`, `slug text UNIQUE`, `qualification_en`, `qualification_my`, `bio_en`, `bio_my`, `consultation_info_en`, `consultation_info_my`, `languages_spoken text[]`, `avatar_url`, `is_available boolean`, `created_at`, `updated_at`)
5. **`doctor_schedules`** (`id uuid PK`, `doctor_id uuid FK doctors`, `day_of_week smallint CHECK (0..6)`, `start_time time`, `end_time time`, `break_start time`, `break_end time`, `is_active boolean`, `UNIQUE(doctor_id, day_of_week)`)
   - Check constraints ensure `end_time > start_time` and break window lies cleanly inside `[start_time, end_time]`.
6. **`schedule_exceptions`** (`id uuid PK`, `doctor_id uuid NULL FK doctors`, `exception_date date`, `start_time time`, `end_time time`, `exception_type`, `reason`, `created_by uuid FK profiles`, `created_at`)
   - `doctor_id IS NULL` represents a clinic-wide closure (`exception_type = 'clinic_closure'`).
7. **`appointments`** (`id uuid PK`, `booking_reference text UNIQUE`, `patient_id uuid FK patients`, `doctor_id uuid FK doctors`, `starts_at timestamptz`, `ends_at timestamptz`, `status appointment_status`, `booking_source`, `reason`, `cancellation_reason`, `cancelled_by uuid FK profiles`, `cancelled_at timestamptz`, `checked_in_at timestamptz`, `completed_at timestamptz`, `rescheduled_from_id uuid FK appointments`, `created_by uuid FK profiles`, `created_at`, `updated_at`)
   - **Doctor overlap exclusion**: `EXCLUDE USING gist (doctor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status IN ('confirmed', 'completed', 'no_show'))`
   - **Patient overlap exclusion**: `EXCLUDE USING gist (patient_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status = 'confirmed')`
8. **`notifications`** (`id uuid PK`, `user_id uuid FK profiles`, `type`, `title_en`, `title_my`, `message_en`, `message_my`, `related_appointment_id uuid FK appointments`, `is_read boolean`, `created_at`)
9. **`clinic_settings`** (singleton table enforcing `singleton_key = true`, storing `clinic_name_en`, `clinic_name_my`, `clinic_timezone DEFAULT 'Asia/Yangon'`, `appointment_duration_minutes DEFAULT 20`, `cancellation_deadline_hours DEFAULT 2`, `booking_advance_days DEFAULT 30`, `clinic_opening_hours jsonb`, `contact_address_en`, `contact_address_my`, `contact_phone`, `contact_email`, `notifications_enabled`)
10. **`staff_invitations`** (`id uuid PK`, `email`, `full_name`, `invited_role ('doctor'|'staff'|'admin')`, `specialty_id`, `token_hash UNIQUE`, `status`, `invited_by FK profiles`, `expires_at`, `accepted_at`, `created_at`)
11. **`audit_logs`** (`id uuid PK`, `actor_id FK profiles`, `actor_role`, `action`, `entity_type`, `entity_id`, `details jsonb`, `created_at`)

## 4. Key Indexes
- `idx_profiles_role_active` on `profiles(role, is_active)`
- `idx_doctors_specialty_available` on `doctors(specialty_id, is_available)`
- `idx_doctor_schedules_doc_day` on `doctor_schedules(doctor_id, day_of_week) WHERE is_active`
- `idx_schedule_exceptions_date_doc` on `schedule_exceptions(exception_date, doctor_id)`
- `idx_appointments_doctor_starts` on `appointments(doctor_id, starts_at)`
- `idx_appointments_patient_starts` on `appointments(patient_id, starts_at DESC)`
- `idx_appointments_status_starts` on `appointments(status, starts_at)`
- `idx_notifications_user_unread` on `notifications(user_id, is_read, created_at DESC)`
- `idx_audit_logs_created_at` on `audit_logs(created_at DESC)`
