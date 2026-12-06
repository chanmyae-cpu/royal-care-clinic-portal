-- Royal Care Clinic — Initial Relational Schema
-- Timezone default: Asia/Yangon (UTC+06:30)

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('patient', 'doctor', 'staff', 'admin');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'locale_code') THEN
    CREATE TYPE public.locale_code AS ENUM ('en', 'my');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'appointment_status') THEN
    CREATE TYPE public.appointment_status AS ENUM ('confirmed', 'cancelled', 'completed', 'no_show');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'exception_type') THEN
    CREATE TYPE public.exception_type AS ENUM ('holiday', 'time_off', 'clinic_closure', 'custom_hours');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invitation_status') THEN
    CREATE TYPE public.invitation_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');
  END IF;
END
$$;

CREATE SEQUENCE IF NOT EXISTS public.patient_ref_seq START WITH 1001 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.booking_ref_seq START WITH 10001 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email text NOT NULL UNIQUE,
  phone text,
  role public.user_role NOT NULL DEFAULT 'patient',
  preferred_language public.locale_code NOT NULL DEFAULT 'en',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  patient_reference text NOT NULL UNIQUE DEFAULT ('RCC-PT-' || lpad(nextval('public.patient_ref_seq')::text, 6, '0')),
  date_of_birth date,
  emergency_contact_name text,
  emergency_contact_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.specialties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_my text NOT NULL,
  description_en text NOT NULL DEFAULT '',
  description_my text NOT NULL DEFAULT '',
  icon_name text NOT NULL DEFAULT 'stethoscope',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.doctors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  specialty_id uuid NOT NULL REFERENCES public.specialties(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE,
  qualification_en text NOT NULL DEFAULT '',
  qualification_my text NOT NULL DEFAULT '',
  bio_en text NOT NULL DEFAULT '',
  bio_my text NOT NULL DEFAULT '',
  consultation_info_en text NOT NULL DEFAULT '',
  consultation_info_my text NOT NULL DEFAULT '',
  languages_spoken text[] NOT NULL DEFAULT ARRAY['en', 'my']::text[],
  avatar_url text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.doctor_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  break_start time,
  break_end time,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT doctor_schedules_unique_day UNIQUE (doctor_id, day_of_week),
  CONSTRAINT doctor_schedules_valid_hours CHECK (end_time > start_time),
  CONSTRAINT doctor_schedules_valid_break CHECK (
    (break_start IS NULL AND break_end IS NULL)
    OR (
      break_start IS NOT NULL
      AND break_end IS NOT NULL
      AND break_end > break_start
      AND break_start >= start_time
      AND break_end <= end_time
    )
  )
);

CREATE TABLE IF NOT EXISTS public.schedule_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid REFERENCES public.doctors(id) ON DELETE CASCADE,
  exception_date date NOT NULL,
  start_time time,
  end_time time,
  exception_type public.exception_type NOT NULL,
  reason text NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT schedule_exceptions_valid_window CHECK (
    (start_time IS NULL AND end_time IS NULL)
    OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
  ),
  CONSTRAINT schedule_exceptions_closure_rule CHECK (
    (exception_type = 'clinic_closure' AND doctor_id IS NULL)
    OR (exception_type <> 'clinic_closure' AND doctor_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference text NOT NULL UNIQUE DEFAULT ('RCC-APT-' || lpad(nextval('public.booking_ref_seq')::text, 6, '0')),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE RESTRICT,
  doctor_id uuid NOT NULL REFERENCES public.doctors(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status public.appointment_status NOT NULL DEFAULT 'confirmed',
  booking_source text NOT NULL DEFAULT 'online' CHECK (booking_source IN ('online', 'staff', 'walk_in')),
  reason text,
  cancellation_reason text,
  cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  checked_in_at timestamptz,
  completed_at timestamptz,
  rescheduled_from_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointments_valid_range CHECK (ends_at > starts_at),
  CONSTRAINT no_overlapping_doctor_appointments EXCLUDE USING gist (
    doctor_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'completed', 'no_show')),
  CONSTRAINT no_overlapping_patient_appointments EXCLUDE USING gist (
    patient_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status = 'confirmed')
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'appointment',
  title_en text NOT NULL,
  title_my text NOT NULL,
  message_en text NOT NULL,
  message_my text NOT NULL,
  related_appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clinic_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL UNIQUE DEFAULT true CHECK (singleton_key = true),
  clinic_name_en text NOT NULL DEFAULT 'Royal Care Clinic',
  clinic_name_my text NOT NULL DEFAULT 'Royal Care ဆေးခန်း',
  clinic_timezone text NOT NULL DEFAULT 'Asia/Yangon',
  appointment_duration_minutes integer NOT NULL DEFAULT 20 CHECK (appointment_duration_minutes BETWEEN 10 AND 120),
  cancellation_deadline_hours integer NOT NULL DEFAULT 2 CHECK (cancellation_deadline_hours BETWEEN 0 AND 168),
  booking_advance_days integer NOT NULL DEFAULT 30 CHECK (booking_advance_days BETWEEN 1 AND 180),
  clinic_opening_hours jsonb NOT NULL DEFAULT '{
    "monday": {"open": "08:30", "close": "18:00", "closed": false},
    "tuesday": {"open": "08:30", "close": "18:00", "closed": false},
    "wednesday": {"open": "08:30", "close": "18:00", "closed": false},
    "thursday": {"open": "08:30", "close": "18:00", "closed": false},
    "friday": {"open": "08:30", "close": "18:00", "closed": false},
    "saturday": {"open": "09:00", "close": "16:00", "closed": false},
    "sunday": {"open": null, "close": null, "closed": true}
  }'::jsonb,
  contact_address_en text NOT NULL DEFAULT 'Configure clinic address in Admin Settings',
  contact_address_my text NOT NULL DEFAULT 'စီမံခန့်ခွဲသူ ဆက်တင်တွင် ဆေးခန်းလိပ်စာ ထည့်သွင်းပါ',
  contact_phone text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  notifications_enabled boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  invited_role public.user_role NOT NULL CHECK (invited_role IN ('doctor', 'staff', 'admin')),
  specialty_id uuid REFERENCES public.specialties(id) ON DELETE SET NULL,
  token_hash text NOT NULL UNIQUE,
  status public.invitation_status NOT NULL DEFAULT 'pending',
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role public.user_role,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for core queries
CREATE INDEX IF NOT EXISTS idx_profiles_role_active ON public.profiles(role, is_active);
CREATE INDEX IF NOT EXISTS idx_doctors_specialty_available ON public.doctors(specialty_id, is_available);
CREATE INDEX IF NOT EXISTS idx_doctor_schedules_doc_day ON public.doctor_schedules(doctor_id, day_of_week) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_schedule_exceptions_date_doc ON public.schedule_exceptions(exception_date, doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_starts ON public.appointments(doctor_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_starts ON public.appointments(patient_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_status_starts ON public.appointments(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Updated_at triggers
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_patients_updated_at ON public.patients;
CREATE TRIGGER trg_patients_updated_at BEFORE UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_specialties_updated_at ON public.specialties;
CREATE TRIGGER trg_specialties_updated_at BEFORE UPDATE ON public.specialties FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_doctors_updated_at ON public.doctors;
CREATE TRIGGER trg_doctors_updated_at BEFORE UPDATE ON public.doctors FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_doctor_schedules_updated_at ON public.doctor_schedules;
CREATE TRIGGER trg_doctor_schedules_updated_at BEFORE UPDATE ON public.doctor_schedules FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_clinic_settings_updated_at ON public.clinic_settings;
CREATE TRIGGER trg_clinic_settings_updated_at BEFORE UPDATE ON public.clinic_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ensure singleton clinic settings row always exists
INSERT INTO public.clinic_settings (singleton_key)
VALUES (true)
ON CONFLICT (singleton_key) DO NOTHING;

-- Signup trigger: ALWAYS creates 'patient' role (prevents privilege escalation via client metadata)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_lang public.locale_code;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  IF char_length(v_full_name) < 2 THEN
    v_full_name := 'Clinic Patient';
  END IF;

  v_lang := CASE
    WHEN (NEW.raw_user_meta_data ->> 'preferred_language') = 'my' THEN 'my'::public.locale_code
    ELSE 'en'::public.locale_code
  END;

  INSERT INTO public.profiles (id, full_name, email, phone, role, preferred_language, is_active)
  VALUES (
    NEW.id,
    v_full_name,
    lower(NEW.email),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), ''),
    'patient',
    v_lang,
    true
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.patients (profile_id)
  VALUES (NEW.id)
  ON CONFLICT (profile_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
