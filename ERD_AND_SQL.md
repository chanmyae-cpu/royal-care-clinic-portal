# Royal Care Clinic — Database ERD & Complete SQL

Single self-contained reference file combining the **Entity Relationship Diagram (Mermaid ERD)** and the **Complete PostgreSQL / Supabase SQL Setup** (Schema, Indexes, Exclusion Constraints, Row Level Security, Atomic 20-Minute Booking RPCs, Security Hardening, and Synthetic Seed Data).

- Standalone runnable SQL copy: [supabase/setup_all.sql](supabase/setup_all.sql)
- Individual migrations: [supabase/migrations/](supabase/migrations/)

---

## 1. Entity Relationship Diagram (ERD)

# Entity Relationship Diagram â€” Royal Care Clinic

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 identity"
    PROFILES ||--o| PATIENTS : "patient profile"
    PROFILES ||--o| DOCTORS : "doctor profile"
    SPECIALTIES ||--o{ DOCTORS : "categorizes"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "weekly shifts"
    DOCTORS ||--o{ SCHEDULE_EXCEPTIONS : "holidays / time-off"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    PROFILES ||--o{ APPOINTMENTS : "created_by / cancelled_by"
    APPOINTMENTS ||--o| APPOINTMENTS : "rescheduled_from"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    APPOINTMENTS ||--o{ NOTIFICATIONS : "triggers"
    PROFILES ||--o{ STAFF_INVITATIONS : "invited_by"
    SPECIALTIES ||--o{ STAFF_INVITATIONS : "optional specialty"
    PROFILES ||--o{ AUDIT_LOGS : "actor"

    PROFILES {
        uuid id PK
        text full_name
        text email UK
        text phone
        user_role role
        locale_code preferred_language
        boolean is_active
    }
    PATIENTS {
        uuid id PK
        uuid profile_id FK
        text patient_reference UK
        date date_of_birth
    }
    SPECIALTIES {
        uuid id PK
        text slug UK
        text name_en
        text name_my
        boolean is_active
    }
    DOCTORS {
        uuid id PK
        uuid profile_id FK
        uuid specialty_id FK
        text slug UK
        boolean is_available
    }
    DOCTOR_SCHEDULES {
        uuid id PK
        uuid doctor_id FK
        smallint day_of_week
        time start_time
        time end_time
        time break_start
        time break_end
        boolean is_active
    }
    SCHEDULE_EXCEPTIONS {
        uuid id PK
        uuid doctor_id FK
        date exception_date
        time start_time
        time end_time
        exception_type exception_type
        text reason
    }
    APPOINTMENTS {
        uuid id PK
        text booking_reference UK
        uuid patient_id FK
        uuid doctor_id FK
        timestamptz starts_at
        timestamptz ends_at
        appointment_status status
        text booking_source
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text title_en
        text title_my
        boolean is_read
    }
    CLINIC_SETTINGS {
        uuid id PK
        text clinic_timezone
        integer appointment_duration_minutes
        integer cancellation_deadline_hours
    }
    STAFF_INVITATIONS {
        uuid id PK
        text email
        user_role invited_role
        text token_hash UK
        invitation_status status
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        text action
        text entity_type
        jsonb details
    }
```

---

## 2. Core Database Security & Integrity Guarantees

| Control | Implementation |
| --- | --- |
| **Double-Booking Prevention** | tree_gist exclusion constraints (
o_overlapping_doctor_appointments, 
o_overlapping_patient_appointments) + transactional advisory locks (pg_advisory_xact_lock) |
| **Direct Table Write Protection** | Patients and doctors cannot directly INSERT/UPDATE public.appointments via PostgREST; mutations execute exclusively via SECURITY DEFINER RPCs |
| **Anti-Privilege Escalation** | Signup trigger locks all self-registered users to patient; BEFORE UPDATE triggers block non-admin role, active-state, doctor specialty/slug, and patient reference tampering |
| **Audit Log Integrity** | Only active staff/admins may insert direct audit entries attributed strictly to their own uth.uid() and role; RPCs record system events safely |
| **Anonymous PII Privacy** | non role cannot select email or phone from public.profiles and cannot execute mutating booking RPCs |

---

## 3. Complete Runnable PostgreSQL / Supabase SQL

Copy and run the entire SQL block below inside **Supabase Dashboard -> SQL Editor -> New query**:

```sql
-- Royal Care Clinic — Complete Combined PostgreSQL / Supabase Setup SQL

-- Includes Migrations 0001-0004 (Schema, RLS, Atomic Booking RPCs, Security Hardening) + Seed Data

-- Safe and idempotent to run in Supabase Dashboard -> SQL Editor -> New query

-- Royal Care Clinic â€” Initial Relational Schema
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
  clinic_name_my text NOT NULL DEFAULT 'Royal Care á€†á€±á€¸á€á€”á€ºá€¸',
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
  contact_address_my text NOT NULL DEFAULT 'á€…á€®á€™á€¶á€á€”á€·á€ºá€á€½á€²á€žá€° á€†á€€á€ºá€á€„á€ºá€á€½á€„á€º á€†á€±á€¸á€á€”á€ºá€¸á€œá€­á€•á€ºá€…á€¬ á€‘á€Šá€·á€ºá€žá€½á€„á€ºá€¸á€•á€«',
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


-- Royal Care Clinic â€” Row Level Security Policies & Anti-Privilege-Escalation Guards

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('staff', 'admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.current_patient_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.patients WHERE profile_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_doctor_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.doctors WHERE profile_id = auth.uid() LIMIT 1;
$$;

-- Prevent non-admin users from altering role or is_active directly on profiles
CREATE OR REPLACE FUNCTION public.prevent_non_admin_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    IF current_setting('role', true) = 'service_role'
       OR (auth.uid() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
       OR public.is_admin() THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only clinic administrators may change user roles or account activation status';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_non_admin_role_escalation();

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select_policy ON public.profiles;
CREATE POLICY profiles_select_policy ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.is_staff_or_admin()
    OR (role = 'doctor' AND is_active = true)
    OR (
      public.current_user_role() = 'doctor'
      AND EXISTS (
        SELECT 1
        FROM public.patients pt
        JOIN public.appointments a ON a.patient_id = pt.id
        WHERE pt.profile_id = profiles.id
          AND a.doctor_id = public.current_doctor_id()
      )
    )
  );

DROP POLICY IF EXISTS profiles_update_self_or_admin ON public.profiles;
CREATE POLICY profiles_update_self_or_admin ON public.profiles
  FOR UPDATE USING (
    id = auth.uid() OR public.is_admin()
  )
  WITH CHECK (
    id = auth.uid() OR public.is_admin()
  );

-- PATIENTS
DROP POLICY IF EXISTS patients_select_policy ON public.patients;
CREATE POLICY patients_select_policy ON public.patients
  FOR SELECT USING (
    profile_id = auth.uid()
    OR public.is_staff_or_admin()
    OR (
      public.current_user_role() = 'doctor'
      AND EXISTS (
        SELECT 1
        FROM public.appointments a
        WHERE a.patient_id = patients.id
          AND a.doctor_id = public.current_doctor_id()
      )
    )
  );

DROP POLICY IF EXISTS patients_insert_policy ON public.patients;
CREATE POLICY patients_insert_policy ON public.patients
  FOR INSERT WITH CHECK (
    profile_id = auth.uid() OR public.is_staff_or_admin()
  );

DROP POLICY IF EXISTS patients_update_policy ON public.patients;
CREATE POLICY patients_update_policy ON public.patients
  FOR UPDATE USING (
    profile_id = auth.uid() OR public.is_staff_or_admin()
  )
  WITH CHECK (
    profile_id = auth.uid() OR public.is_staff_or_admin()
  );

-- SPECIALTIES (public directory read, admin write)
DROP POLICY IF EXISTS specialties_select_policy ON public.specialties;
CREATE POLICY specialties_select_policy ON public.specialties
  FOR SELECT USING (is_active = true OR public.is_staff_or_admin());

DROP POLICY IF EXISTS specialties_admin_write ON public.specialties;
CREATE POLICY specialties_admin_write ON public.specialties
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- DOCTORS (public directory read, owning doctor permitted profile update, admin full write)
DROP POLICY IF EXISTS doctors_select_policy ON public.doctors;
CREATE POLICY doctors_select_policy ON public.doctors
  FOR SELECT USING (true);

DROP POLICY IF EXISTS doctors_update_policy ON public.doctors;
CREATE POLICY doctors_update_policy ON public.doctors
  FOR UPDATE USING (
    profile_id = auth.uid() OR public.is_admin()
  )
  WITH CHECK (
    profile_id = auth.uid() OR public.is_admin()
  );

DROP POLICY IF EXISTS doctors_admin_insert_delete ON public.doctors;
CREATE POLICY doctors_admin_insert_delete ON public.doctors
  FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS doctors_admin_delete ON public.doctors;
CREATE POLICY doctors_admin_delete ON public.doctors
  FOR DELETE USING (public.is_admin());

-- DOCTOR SCHEDULES (public availability read, owning doctor or admin write)
DROP POLICY IF EXISTS doctor_schedules_select_policy ON public.doctor_schedules;
CREATE POLICY doctor_schedules_select_policy ON public.doctor_schedules
  FOR SELECT USING (true);

DROP POLICY IF EXISTS doctor_schedules_manage_policy ON public.doctor_schedules;
CREATE POLICY doctor_schedules_manage_policy ON public.doctor_schedules
  FOR ALL USING (
    doctor_id = public.current_doctor_id() OR public.is_admin()
  )
  WITH CHECK (
    doctor_id = public.current_doctor_id() OR public.is_admin()
  );

-- SCHEDULE EXCEPTIONS (public availability read, doctor own exceptions or admin all)
DROP POLICY IF EXISTS schedule_exceptions_select_policy ON public.schedule_exceptions;
CREATE POLICY schedule_exceptions_select_policy ON public.schedule_exceptions
  FOR SELECT USING (true);

DROP POLICY IF EXISTS schedule_exceptions_manage_policy ON public.schedule_exceptions;
CREATE POLICY schedule_exceptions_manage_policy ON public.schedule_exceptions
  FOR ALL USING (
    public.is_admin()
    OR (doctor_id IS NOT NULL AND doctor_id = public.current_doctor_id())
  )
  WITH CHECK (
    public.is_admin()
    OR (
      doctor_id IS NOT NULL
      AND doctor_id = public.current_doctor_id()
      AND exception_type IN ('time_off', 'holiday')
    )
  );

-- APPOINTMENTS (strict patient self-ownership, doctor assigned-only, staff/admin clinic-wide)
DROP POLICY IF EXISTS appointments_select_policy ON public.appointments;
CREATE POLICY appointments_select_policy ON public.appointments
  FOR SELECT USING (
    patient_id = public.current_patient_id()
    OR doctor_id = public.current_doctor_id()
    OR public.is_staff_or_admin()
  );

DROP POLICY IF EXISTS appointments_insert_policy ON public.appointments;
CREATE POLICY appointments_insert_policy ON public.appointments
  FOR INSERT WITH CHECK (
    patient_id = public.current_patient_id()
    OR public.is_staff_or_admin()
  );

DROP POLICY IF EXISTS appointments_update_policy ON public.appointments;
CREATE POLICY appointments_update_policy ON public.appointments
  FOR UPDATE USING (
    patient_id = public.current_patient_id()
    OR doctor_id = public.current_doctor_id()
    OR public.is_staff_or_admin()
  )
  WITH CHECK (
    patient_id = public.current_patient_id()
    OR doctor_id = public.current_doctor_id()
    OR public.is_staff_or_admin()
  );

-- NOTIFICATIONS (strict owner read/mark-read; staff/admin/system create via RPC)
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- CLINIC SETTINGS (public read for booking rules & hours, admin write)
DROP POLICY IF EXISTS clinic_settings_select_policy ON public.clinic_settings;
CREATE POLICY clinic_settings_select_policy ON public.clinic_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS clinic_settings_admin_update ON public.clinic_settings;
CREATE POLICY clinic_settings_admin_update ON public.clinic_settings
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- STAFF INVITATIONS (admin only)
DROP POLICY IF EXISTS staff_invitations_admin_policy ON public.staff_invitations;
CREATE POLICY staff_invitations_admin_policy ON public.staff_invitations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- AUDIT LOGS (admin read only; writes via RPC or admin)
DROP POLICY IF EXISTS audit_logs_admin_select ON public.audit_logs;
CREATE POLICY audit_logs_admin_select ON public.audit_logs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_staff_or_admin() OR auth.uid() IS NOT NULL);


-- Royal Care Clinic â€” Atomic Booking, Cancellation, Rescheduling & Availability RPCs

-- Safe availability summary (returns only booked intervals, zero patient PII)
CREATE OR REPLACE FUNCTION public.get_doctor_booked_intervals(
  p_doctor_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz
)
RETURNS TABLE (starts_at timestamptz, ends_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.starts_at, a.ends_at
  FROM public.appointments a
  WHERE a.doctor_id = p_doctor_id
    AND a.status IN ('confirmed', 'completed', 'no_show')
    AND a.starts_at < p_end_at
    AND a.ends_at > p_start_at
  ORDER BY a.starts_at ASC;
$$;

CREATE OR REPLACE FUNCTION public.book_appointment_atomic(
  p_patient_id uuid,
  p_doctor_id uuid,
  p_starts_at timestamptz,
  p_reason text DEFAULT NULL,
  p_booking_source text DEFAULT 'online',
  p_rescheduled_from_id uuid DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.user_role;
  v_own_patient_id uuid;
  v_settings public.clinic_settings%ROWTYPE;
  v_doctor_available boolean;
  v_doctor_active boolean;
  v_doctor_profile_id uuid;
  v_doctor_name text;
  v_patient_profile_id uuid;
  v_patient_name text;
  v_local_start timestamp;
  v_local_date date;
  v_local_time time;
  v_local_end_time time;
  v_dow smallint;
  v_ends_at timestamptz;
  v_schedule public.doctor_schedules%ROWTYPE;
  v_has_closure boolean;
  v_has_doctor_off boolean;
  v_slot_offset_minutes integer;
  v_created public.appointments%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required to book appointments';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = true;

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE: User account is inactive or missing';
  END IF;

  IF v_actor_role = 'patient' THEN
    SELECT id INTO v_own_patient_id FROM public.patients WHERE profile_id = v_actor_id;
    IF v_own_patient_id IS NULL OR v_own_patient_id <> p_patient_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Patients may only book appointments for themselves';
    END IF;
    IF p_booking_source <> 'online' THEN
      RAISE EXCEPTION 'FORBIDDEN: Patients may only create online bookings';
    END IF;
  ELSIF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Current role cannot create bookings';
  END IF;

  SELECT * INTO v_settings FROM public.clinic_settings WHERE singleton_key = true LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CONFIG_MISSING: Clinic settings not initialized';
  END IF;

  -- Serialize concurrent attempts for the exact same doctor + slot
  PERFORM pg_advisory_xact_lock(
    hashtext(p_doctor_id::text || '|' || to_char(p_starts_at AT TIME ZONE v_settings.clinic_timezone, 'YYYY-MM-DD"T"HH24:MI'))
  );

  SELECT d.is_available, p.is_active, d.profile_id, p.full_name
  INTO v_doctor_available, v_doctor_active, v_doctor_profile_id, v_doctor_name
  FROM public.doctors d
  JOIN public.profiles p ON p.id = d.profile_id
  WHERE d.id = p_doctor_id;

  IF NOT FOUND OR NOT v_doctor_active OR NOT v_doctor_available THEN
    RAISE EXCEPTION 'DOCTOR_UNAVAILABLE: Selected doctor is currently unavailable';
  END IF;

  SELECT pt.profile_id, p.full_name
  INTO v_patient_profile_id, v_patient_name
  FROM public.patients pt
  JOIN public.profiles p ON p.id = pt.profile_id
  WHERE pt.id = p_patient_id AND p.is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PATIENT_NOT_FOUND: Patient record not found or inactive';
  END IF;

  IF p_starts_at <= now() THEN
    RAISE EXCEPTION 'PAST_SLOT: Cannot book an appointment in the past';
  END IF;

  v_ends_at := p_starts_at + make_interval(mins => v_settings.appointment_duration_minutes);
  v_local_start := p_starts_at AT TIME ZONE v_settings.clinic_timezone;
  v_local_date := v_local_start::date;
  v_local_time := v_local_start::time;
  v_local_end_time := (v_ends_at AT TIME ZONE v_settings.clinic_timezone)::time;
  v_dow := EXTRACT(DOW FROM v_local_date)::smallint;

  IF v_local_date > ((now() AT TIME ZONE v_settings.clinic_timezone)::date + v_settings.booking_advance_days) THEN
    RAISE EXCEPTION 'OUTSIDE_BOOKING_WINDOW: Date exceeds clinic advance booking horizon';
  END IF;

  -- Verify clinic-wide closures
  SELECT EXISTS (
    SELECT 1
    FROM public.schedule_exceptions se
    WHERE se.doctor_id IS NULL
      AND se.exception_type = 'clinic_closure'
      AND se.exception_date = v_local_date
      AND (
        se.start_time IS NULL
        OR (v_local_time < se.end_time AND v_local_end_time > se.start_time)
      )
  ) INTO v_has_closure;

  IF v_has_closure THEN
    RAISE EXCEPTION 'CLINIC_CLOSED: Clinic is closed during the selected date or time';
  END IF;

  -- Verify doctor schedule for day of week
  SELECT * INTO v_schedule
  FROM public.doctor_schedules ds
  WHERE ds.doctor_id = p_doctor_id
    AND ds.day_of_week = v_dow
    AND ds.is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'OUTSIDE_SCHEDULE: Doctor does not work on the selected day';
  END IF;

  IF v_local_time < v_schedule.start_time OR v_local_end_time > v_schedule.end_time THEN
    RAISE EXCEPTION 'OUTSIDE_SCHEDULE: Slot is outside doctor working hours';
  END IF;

  -- Enforce slot step alignment with doctor's shift start
  v_slot_offset_minutes := floor(EXTRACT(EPOCH FROM (v_local_time - v_schedule.start_time)) / 60)::integer;
  IF (v_slot_offset_minutes % v_settings.appointment_duration_minutes) <> 0 THEN
    RAISE EXCEPTION 'INVALID_SLOT_BOUNDARY: Slot does not align with clinic 20-minute intervals';
  END IF;

  -- Respect break window
  IF v_schedule.break_start IS NOT NULL AND v_schedule.break_end IS NOT NULL THEN
    IF v_local_time < v_schedule.break_end AND v_local_end_time > v_schedule.break_start THEN
      RAISE EXCEPTION 'DURING_BREAK: Selected slot overlaps the doctor break time';
    END IF;
  END IF;

  -- Respect doctor time-off / holidays
  SELECT EXISTS (
    SELECT 1
    FROM public.schedule_exceptions se
    WHERE se.doctor_id = p_doctor_id
      AND se.exception_type IN ('holiday', 'time_off')
      AND se.exception_date = v_local_date
      AND (
        se.start_time IS NULL
        OR (v_local_time < se.end_time AND v_local_end_time > se.start_time)
      )
  ) INTO v_has_doctor_off;

  IF v_has_doctor_off THEN
    RAISE EXCEPTION 'DOCTOR_TIME_OFF: Doctor is on scheduled time off or holiday';
  END IF;

  -- Attempt atomic insert; exclusion constraints backstop concurrency
  BEGIN
    INSERT INTO public.appointments (
      patient_id,
      doctor_id,
      starts_at,
      ends_at,
      status,
      booking_source,
      reason,
      rescheduled_from_id,
      created_by
    )
    VALUES (
      p_patient_id,
      p_doctor_id,
      p_starts_at,
      v_ends_at,
      'confirmed',
      p_booking_source,
      NULLIF(trim(COALESCE(p_reason, '')), ''),
      p_rescheduled_from_id,
      v_actor_id
    )
    RETURNING * INTO v_created;
  EXCEPTION
    WHEN exclusion_violation THEN
      RAISE EXCEPTION 'SLOT_TAKEN: Selected appointment slot has already been booked';
  END;

  -- Bilingual notifications for patient & doctor
  IF v_settings.notifications_enabled THEN
    INSERT INTO public.notifications (user_id, type, title_en, title_my, message_en, message_my, related_appointment_id)
    VALUES
      (
        v_patient_profile_id,
        'appointment_confirmed',
        'Appointment Confirmed',
        'á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ á€¡á€á€Šá€ºá€•á€¼á€¯á€•á€¼á€®á€¸á€•á€«á€•á€¼á€®',
        format('Your appointment (%s) with %s is confirmed for %s (%s).',
          v_created.booking_reference,
          v_doctor_name,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        format('%s á€”á€¾á€„á€·á€º á€á€»á€­á€”á€ºá€¸á€†á€­á€¯á€™á€¾á€¯ (%s) á€€á€­á€¯ %s (%s) á€¡á€á€½á€€á€º á€¡á€á€Šá€ºá€•á€¼á€¯á€•á€¼á€®á€¸á€•á€«á€•á€¼á€®á‹',
          v_doctor_name,
          v_created.booking_reference,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        v_created.id
      ),
      (
        v_doctor_profile_id,
        'appointment_confirmed',
        'New Patient Appointment',
        'á€œá€°á€”á€¬ á€›á€€á€ºá€á€»á€­á€”á€ºá€¸á€¡á€žá€…á€º',
        format('Appointment %s with %s scheduled for %s (%s).',
          v_created.booking_reference,
          v_patient_name,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        format('á€œá€°á€”á€¬ %s á á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ (%s) á€€á€­á€¯ %s (%s) á€¡á€á€½á€€á€º á€…á€¬á€›á€„á€ºá€¸á€žá€½á€„á€ºá€¸á€•á€¼á€®á€¸á€•á€«á€•á€¼á€®á‹',
          v_patient_name,
          v_created.booking_reference,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        v_created.id
      );
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    v_actor_role,
    'appointment.created',
    'appointment',
    v_created.id::text,
    jsonb_build_object(
      'booking_reference', v_created.booking_reference,
      'doctor_id', p_doctor_id,
      'patient_id', p_patient_id,
      'starts_at', p_starts_at,
      'booking_source', p_booking_source
    )
  );

  RETURN v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_appointment_atomic(
  p_appointment_id uuid,
  p_cancellation_reason text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.user_role;
  v_own_patient_id uuid;
  v_settings public.clinic_settings%ROWTYPE;
  v_appt public.appointments%ROWTYPE;
  v_updated public.appointments%ROWTYPE;
  v_patient_profile_id uuid;
  v_doctor_profile_id uuid;
  v_local_start timestamp;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required';
  END IF;

  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id AND is_active = true;
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE: User account is inactive';
  END IF;

  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND: Appointment not found';
  END IF;

  IF v_appt.status <> 'confirmed' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Only confirmed appointments can be cancelled';
  END IF;

  SELECT * INTO v_settings FROM public.clinic_settings WHERE singleton_key = true LIMIT 1;

  IF v_actor_role = 'patient' THEN
    SELECT id INTO v_own_patient_id FROM public.patients WHERE profile_id = v_actor_id;
    IF v_own_patient_id IS NULL OR v_own_patient_id <> v_appt.patient_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Patients can only cancel their own appointments';
    END IF;
    IF v_appt.starts_at - now() < make_interval(hours => v_settings.cancellation_deadline_hours) THEN
      RAISE EXCEPTION 'CANCELLATION_WINDOW_PASSED: Appointments cannot be cancelled online within % hours of start time', v_settings.cancellation_deadline_hours;
    END IF;
  ELSIF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Current role cannot cancel appointments';
  END IF;

  UPDATE public.appointments
  SET
    status = 'cancelled',
    cancellation_reason = NULLIF(trim(COALESCE(p_cancellation_reason, '')), ''),
    cancelled_by = v_actor_id,
    cancelled_at = now()
  WHERE id = p_appointment_id
  RETURNING * INTO v_updated;

  SELECT profile_id INTO v_patient_profile_id FROM public.patients WHERE id = v_appt.patient_id;
  SELECT profile_id INTO v_doctor_profile_id FROM public.doctors WHERE id = v_appt.doctor_id;
  v_local_start := v_appt.starts_at AT TIME ZONE v_settings.clinic_timezone;

  IF v_settings.notifications_enabled THEN
    INSERT INTO public.notifications (user_id, type, title_en, title_my, message_en, message_my, related_appointment_id)
    VALUES
      (
        v_patient_profile_id,
        'appointment_cancelled',
        'Appointment Cancelled',
        'á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ á€•á€šá€ºá€–á€»á€€á€ºá€•á€¼á€®á€¸á€•á€«á€•á€¼á€®',
        format('Appointment %s scheduled for %s has been cancelled.', v_appt.booking_reference, to_char(v_local_start, 'YYYY-MM-DD HH24:MI')),
        format('%s á€¡á€á€½á€€á€º á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ (%s) á€€á€­á€¯ á€•á€šá€ºá€–á€»á€€á€ºá€•á€¼á€®á€¸á€•á€«á€•á€¼á€®á‹', to_char(v_local_start, 'YYYY-MM-DD HH24:MI'), v_appt.booking_reference),
        v_appt.id
      ),
      (
        v_doctor_profile_id,
        'appointment_cancelled',
        'Appointment Cancelled',
        'á€œá€°á€”á€¬ á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ á€•á€šá€ºá€–á€»á€€á€ºá€™á€¾á€¯',
        format('Appointment %s at %s was cancelled and the slot is now open.', v_appt.booking_reference, to_char(v_local_start, 'YYYY-MM-DD HH24:MI')),
        format('%s á€¡á€á€»á€­á€”á€º á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ (%s) á€€á€­á€¯ á€•á€šá€ºá€–á€»á€€á€ºá€œá€­á€¯á€€á€ºá€•á€¼á€®á€¸ á€¡á€á€»á€­á€”á€ºá€€á€½á€€á€º á€•á€¼á€”á€ºá€œá€Šá€ºá€œá€½á€á€ºá€žá€½á€¬á€¸á€•á€«á€•á€¼á€®á‹', to_char(v_local_start, 'YYYY-MM-DD HH24:MI'), v_appt.booking_reference),
        v_appt.id
      );
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    v_actor_role,
    'appointment.cancelled',
    'appointment',
    v_appt.id::text,
    jsonb_build_object(
      'booking_reference', v_appt.booking_reference,
      'reason', COALESCE(p_cancellation_reason, '')
    )
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.reschedule_appointment_atomic(
  p_appointment_id uuid,
  p_new_starts_at timestamptz,
  p_reason text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appt public.appointments%ROWTYPE;
  v_new_appt public.appointments%ROWTYPE;
BEGIN
  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND: Appointment not found';
  END IF;

  -- Cancel existing appointment first inside the same transaction (rolls back if new booking fails)
  PERFORM public.cancel_appointment_atomic(
    p_appointment_id,
    COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'Rescheduled to new slot')
  );

  v_new_appt := public.book_appointment_atomic(
    v_appt.patient_id,
    v_appt.doctor_id,
    p_new_starts_at,
    COALESCE(p_reason, v_appt.reason),
    CASE WHEN public.current_user_role() = 'patient' THEN 'online' ELSE 'staff' END,
    p_appointment_id
  );

  RETURN v_new_appt;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_appointment_status_atomic(
  p_appointment_id uuid,
  p_new_status public.appointment_status,
  p_note text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.user_role;
  v_own_doctor_id uuid;
  v_appt public.appointments%ROWTYPE;
  v_updated public.appointments%ROWTYPE;
  v_settings public.clinic_settings%ROWTYPE;
  v_patient_profile_id uuid;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required';
  END IF;

  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id AND is_active = true;
  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND: Appointment not found';
  END IF;

  IF v_actor_role = 'doctor' THEN
    SELECT id INTO v_own_doctor_id FROM public.doctors WHERE profile_id = v_actor_id;
    IF v_own_doctor_id IS NULL OR v_own_doctor_id <> v_appt.doctor_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Doctors may only update their own assigned appointments';
    END IF;
    IF p_new_status NOT IN ('completed', 'no_show') THEN
      RAISE EXCEPTION 'FORBIDDEN: Doctors may only mark assigned appointments completed or no-show';
    END IF;
  ELSIF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Role cannot update appointment status';
  END IF;

  UPDATE public.appointments
  SET
    status = p_new_status,
    completed_at = CASE WHEN p_new_status = 'completed' THEN now() ELSE completed_at END,
    cancellation_reason = CASE
      WHEN p_new_status = 'cancelled' THEN NULLIF(trim(COALESCE(p_note, '')), '')
      ELSE cancellation_reason
    END,
    cancelled_by = CASE WHEN p_new_status = 'cancelled' THEN v_actor_id ELSE cancelled_by END,
    cancelled_at = CASE WHEN p_new_status = 'cancelled' THEN now() ELSE cancelled_at END
  WHERE id = p_appointment_id
  RETURNING * INTO v_updated;

  SELECT * INTO v_settings FROM public.clinic_settings WHERE singleton_key = true LIMIT 1;
  SELECT profile_id INTO v_patient_profile_id FROM public.patients WHERE id = v_appt.patient_id;

  IF v_settings.notifications_enabled THEN
    INSERT INTO public.notifications (user_id, type, title_en, title_my, message_en, message_my, related_appointment_id)
    VALUES (
      v_patient_profile_id,
      'appointment_status_changed',
      'Appointment Status Updated',
      'á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ á€¡á€á€¼á€±á€¡á€”á€± á€•á€¼á€±á€¬á€„á€ºá€¸á€œá€²á€•á€«á€•á€¼á€®',
      format('Appointment %s status is now %s.', v_appt.booking_reference, p_new_status::text),
      format('á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ (%s) á á€¡á€á€¼á€±á€¡á€”á€±á€€á€­á€¯ %s á€žá€­á€¯á€· á€•á€¼á€±á€¬á€„á€ºá€¸á€œá€²á€•á€¼á€®á€¸á€•á€«á€•á€¼á€®á‹', v_appt.booking_reference, p_new_status::text),
      v_appt.id
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    v_actor_role,
    'appointment.status_updated',
    'appointment',
    v_appt.id::text,
    jsonb_build_object(
      'from_status', v_appt.status,
      'to_status', p_new_status,
      'note', COALESCE(p_note, '')
    )
  );

  RETURN v_updated;
END;
$$;


-- Royal Care Clinic â€” Security Hardening Migration (RLS, RPC Null-Safety & Column Privacy)
-- Safe and idempotent to run on top of migrations 0001-0003.

-- 1. Fix CRITICAL NULL three-valued logic authorization bypass in update_appointment_status_atomic
CREATE OR REPLACE FUNCTION public.update_appointment_status_atomic(
  p_appointment_id uuid,
  p_new_status public.appointment_status,
  p_note text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role public.user_role;
  v_own_doctor_id uuid;
  v_appt public.appointments%ROWTYPE;
  v_updated public.appointments%ROWTYPE;
  v_settings public.clinic_settings%ROWTYPE;
  v_patient_profile_id uuid;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = true;

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE: User account is inactive or missing';
  END IF;

  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND: Appointment not found';
  END IF;

  IF v_appt.status = 'cancelled' AND p_new_status <> 'cancelled' THEN
    RAISE EXCEPTION 'INVALID_STATUS: Cancelled appointments cannot be reopened';
  END IF;

  IF v_actor_role = 'doctor' THEN
    SELECT id INTO v_own_doctor_id FROM public.doctors WHERE profile_id = v_actor_id;
    IF v_own_doctor_id IS NULL OR v_own_doctor_id <> v_appt.doctor_id THEN
      RAISE EXCEPTION 'FORBIDDEN: Doctors may only update their own assigned appointments';
    END IF;
    IF p_new_status NOT IN ('completed', 'no_show') THEN
      RAISE EXCEPTION 'FORBIDDEN: Doctors may only mark assigned appointments completed or no-show';
    END IF;
  ELSIF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Role cannot update appointment status';
  END IF;

  UPDATE public.appointments
  SET
    status = p_new_status,
    completed_at = CASE WHEN p_new_status = 'completed' THEN now() ELSE completed_at END,
    cancellation_reason = CASE
      WHEN p_new_status = 'cancelled' THEN NULLIF(trim(COALESCE(p_note, '')), '')
      ELSE cancellation_reason
    END,
    cancelled_by = CASE WHEN p_new_status = 'cancelled' THEN v_actor_id ELSE cancelled_by END,
    cancelled_at = CASE WHEN p_new_status = 'cancelled' THEN now() ELSE cancelled_at END
  WHERE id = p_appointment_id
  RETURNING * INTO v_updated;

  SELECT * INTO v_settings FROM public.clinic_settings WHERE singleton_key = true LIMIT 1;
  SELECT profile_id INTO v_patient_profile_id FROM public.patients WHERE id = v_appt.patient_id;

  IF v_settings.notifications_enabled THEN
    INSERT INTO public.notifications (user_id, type, title_en, title_my, message_en, message_my, related_appointment_id)
    VALUES (
      v_patient_profile_id,
      'appointment_status_changed',
      'Appointment Status Updated',
      'á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ á€¡á€á€¼á€±á€¡á€”á€± á€•á€¼á€±á€¬á€„á€ºá€¸á€œá€²á€•á€«á€•á€¼á€®',
      format('Appointment %s status is now %s.', v_appt.booking_reference, p_new_status::text),
      format('á€›á€€á€ºá€á€»á€­á€”á€ºá€¸ (%s) á á€¡á€á€¼á€±á€¡á€”á€±á€€á€­á€¯ %s á€žá€­á€¯á€· á€•á€¼á€±á€¬á€„á€ºá€¸á€œá€²á€•á€¼á€®á€¸á€•á€«á€•á€¼á€®á‹', v_appt.booking_reference, p_new_status::text),
      v_appt.id
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (
    v_actor_id,
    v_actor_role,
    'appointment.status_updated',
    'appointment',
    v_appt.id::text,
    jsonb_build_object(
      'from_status', v_appt.status,
      'to_status', p_new_status,
      'note', COALESCE(p_note, '')
    )
  );

  RETURN v_updated;
END;
$$;

-- 2. Require authentication before UUID lookup in reschedule_appointment_atomic
CREATE OR REPLACE FUNCTION public.reschedule_appointment_atomic(
  p_appointment_id uuid,
  p_new_starts_at timestamptz,
  p_reason text DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appt public.appointments%ROWTYPE;
  v_new_appt public.appointments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication required';
  END IF;

  SELECT * INTO v_appt FROM public.appointments WHERE id = p_appointment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND: Appointment not found';
  END IF;

  -- Cancel existing appointment first inside the same transaction (rolls back if new booking fails)
  PERFORM public.cancel_appointment_atomic(
    p_appointment_id,
    COALESCE(NULLIF(trim(COALESCE(p_reason, '')), ''), 'Rescheduled to new slot')
  );

  v_new_appt := public.book_appointment_atomic(
    v_appt.patient_id,
    v_appt.doctor_id,
    p_new_starts_at,
    COALESCE(p_reason, v_appt.reason),
    CASE WHEN public.current_user_role() = 'patient' THEN 'online' ELSE 'staff' END,
    p_appointment_id
  );

  RETURN v_new_appt;
END;
$$;

-- 3. Prevent direct PostgREST INSERT/UPDATE bypass on appointments (force bookings through atomic RPCs)
DROP POLICY IF EXISTS appointments_insert_policy ON public.appointments;
CREATE POLICY appointments_insert_policy ON public.appointments
  FOR INSERT WITH CHECK (false);

DROP POLICY IF EXISTS appointments_update_policy ON public.appointments;
CREATE POLICY appointments_update_policy ON public.appointments
  FOR UPDATE USING (public.is_staff_or_admin())
  WITH CHECK (public.is_staff_or_admin());

-- 4. Prevent audit_logs spoofing by patients/doctors and enforce truthful actor attribution
DROP POLICY IF EXISTS audit_logs_admin_insert ON public.audit_logs;
CREATE POLICY audit_logs_admin_insert ON public.audit_logs
  FOR INSERT WITH CHECK (
    public.is_staff_or_admin()
    AND actor_id = auth.uid()
    AND actor_role = public.current_user_role()
  );

-- 5. Prevent patients from directly inserting arbitrary patient shells or tampering with patient_reference
DROP POLICY IF EXISTS patients_insert_policy ON public.patients;
CREATE POLICY patients_insert_policy ON public.patients
  FOR INSERT WITH CHECK (public.is_staff_or_admin());

CREATE OR REPLACE FUNCTION public.prevent_patient_immutable_field_tampering()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.profile_id IS DISTINCT FROM NEW.profile_id OR OLD.patient_reference IS DISTINCT FROM NEW.patient_reference) THEN
    IF current_setting('role', true) = 'service_role'
       OR (auth.uid() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
       OR public.is_staff_or_admin() THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only clinic staff or administrators may alter patient identity fields';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_patient_immutable_tampering ON public.patients;
CREATE TRIGGER trg_prevent_patient_immutable_tampering
  BEFORE UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.prevent_patient_immutable_field_tampering();

-- 6. Prevent doctors from tampering with admin-managed fields (profile_id, specialty_id, slug)
CREATE OR REPLACE FUNCTION public.prevent_doctor_admin_field_tampering()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    OLD.profile_id IS DISTINCT FROM NEW.profile_id
    OR OLD.specialty_id IS DISTINCT FROM NEW.specialty_id
    OR OLD.slug IS DISTINCT FROM NEW.slug
  ) THEN
    IF current_setting('role', true) = 'service_role'
       OR (auth.uid() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
       OR public.is_admin() THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Only clinic administrators may alter doctor identity, specialty, or slug';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_doctor_admin_field_tampering ON public.doctors;
CREATE TRIGGER trg_prevent_doctor_admin_field_tampering
  BEFORE UPDATE ON public.doctors
  FOR EACH ROW EXECUTE FUNCTION public.prevent_doctor_admin_field_tampering();

-- 7. Restrict anon column privileges on profiles (protect doctor email & phone from public scraping)
--    and revoke anonymous EXECUTE on mutating booking RPCs (when Supabase roles exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE SELECT ON public.profiles FROM anon;
    GRANT SELECT (id, full_name, role, preferred_language, is_active, created_at, updated_at)
      ON public.profiles TO anon;

    REVOKE EXECUTE ON FUNCTION public.book_appointment_atomic(uuid, uuid, timestamptz, text, text, uuid) FROM anon;
    REVOKE EXECUTE ON FUNCTION public.cancel_appointment_atomic(uuid, text) FROM anon;
    REVOKE EXECUTE ON FUNCTION public.reschedule_appointment_atomic(uuid, timestamptz, text) FROM anon;
    REVOKE EXECUTE ON FUNCTION public.update_appointment_status_atomic(uuid, public.appointment_status, text) FROM anon;
    GRANT EXECUTE ON FUNCTION public.get_doctor_booked_intervals(uuid, timestamptz, timestamptz) TO anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.get_doctor_booked_intervals(uuid, timestamptz, timestamptz) TO authenticated;
    GRANT EXECUTE ON FUNCTION public.book_appointment_atomic(uuid, uuid, timestamptz, text, text, uuid) TO authenticated;
    GRANT EXECUTE ON FUNCTION public.cancel_appointment_atomic(uuid, text) TO authenticated;
    GRANT EXECUTE ON FUNCTION public.reschedule_appointment_atomic(uuid, timestamptz, text) TO authenticated;
    GRANT EXECUTE ON FUNCTION public.update_appointment_status_atomic(uuid, public.appointment_status, text) TO authenticated;
  END IF;
END
$$;


-- Royal Care Clinic â€” Synthetic Development & Testing Seed Data
-- All names, emails, phones, and booking references below are 100% synthetic.
-- Safe to re-run (idempotent ON CONFLICT clauses).

-- 1. Clinic Settings (synthetic placeholder contact details; configure real clinic info in Admin Settings)
UPDATE public.clinic_settings
SET
  clinic_name_en = 'Royal Care Clinic',
  clinic_name_my = 'Royal Care á€†á€±á€¸á€á€”á€ºá€¸',
  clinic_timezone = 'Asia/Yangon',
  appointment_duration_minutes = 20,
  cancellation_deadline_hours = 2,
  booking_advance_days = 30,
  contact_address_en = 'Clinic Address Placeholder (Update in Admin Settings)',
  contact_address_my = 'á€†á€±á€¸á€á€”á€ºá€¸á€œá€­á€•á€ºá€…á€¬ á€”á€™á€°á€”á€¬ (Admin Settings á€á€½á€„á€º á€•á€¼á€„á€ºá€†á€„á€ºá€•á€«)',
  contact_phone = '+95-00-000-0000',
  contact_email = 'info@royalcare-demo.example'
WHERE singleton_key = true;

-- 2. Medical Specialties
INSERT INTO public.specialties (id, slug, name_en, name_my, description_en, description_my, icon_name, is_active, sort_order)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'general-medicine',
    'General Medicine',
    'á€¡á€‘á€½á€±á€‘á€½á€±á€›á€±á€¬á€‚á€«á€€á€¯',
    'Primary care consultations, preventive health checks, and acute symptom evaluation.',
    'á€¡á€‘á€½á€±á€‘á€½á€± á€€á€»á€”á€ºá€¸á€™á€¬á€›á€±á€¸ á€…á€…á€ºá€†á€±á€¸á€á€¼á€„á€ºá€¸áŠ á€€á€¬á€€á€½á€šá€ºá€€á€¯á€žá€á€¼á€„á€ºá€¸á€”á€¾á€„á€·á€º á€”á€±á€·á€…á€‰á€º á€€á€»á€”á€ºá€¸á€™á€¬á€›á€±á€¸ á€†á€½á€±á€¸á€”á€½á€±á€¸á€á€­á€¯á€„á€ºá€•á€„á€ºá€á€¼á€„á€ºá€¸á‹',
    'stethoscope',
    true,
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'cardiology',
    'Cardiology',
    'á€”á€¾á€œá€¯á€¶á€¸á€¡á€‘á€°á€¸á€€á€¯',
    'Heart health evaluations, blood pressure management, and cardiovascular follow-up care.',
    'á€”á€¾á€œá€¯á€¶á€¸á€€á€»á€”á€ºá€¸á€™á€¬á€›á€±á€¸ á€…á€…á€ºá€†á€±á€¸á€á€¼á€„á€ºá€¸áŠ á€žá€½á€±á€¸á€á€­á€¯á€¸á€›á€±á€¬á€‚á€« á€‘á€­á€”á€ºá€¸á€Šá€¾á€­á€á€¼á€„á€ºá€¸á€”á€¾á€„á€·á€º á€”á€¾á€œá€¯á€¶á€¸á€†á€­á€¯á€„á€ºá€›á€¬ á€”á€±á€¬á€€á€ºá€†á€€á€ºá€á€½á€² á€…á€±á€¬á€„á€·á€ºá€›á€¾á€±á€¬á€€á€ºá€™á€¾á€¯á‹',
    'heart-pulse',
    true,
    2
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'pediatrics',
    'Pediatrics',
    'á€€á€œá€±á€¸á€¡á€‘á€°á€¸á€€á€¯',
    'Child wellness visits, developmental monitoring, and family-friendly pediatric consultations.',
    'á€€á€œá€±á€¸á€„á€šá€ºá€™á€»á€¬á€¸ á€€á€»á€”á€ºá€¸á€™á€¬á€›á€±á€¸ á€…á€…á€ºá€†á€±á€¸á€á€¼á€„á€ºá€¸áŠ á€€á€¼á€®á€¸á€‘á€½á€¬á€¸á€–á€½á€¶á€·á€–á€¼á€­á€¯á€¸á€™á€¾á€¯ á€…á€±á€¬á€„á€·á€ºá€€á€¼á€Šá€·á€ºá€á€¼á€„á€ºá€¸á€”á€¾á€„á€·á€º á€™á€­á€žá€¬á€¸á€…á€¯á€”á€¾á€„á€·á€ºá€¡á€á€° á€†á€½á€±á€¸á€”á€½á€±á€¸á€á€­á€¯á€„á€ºá€•á€„á€ºá€á€¼á€„á€ºá€¸á‹',
    'baby',
    true,
    3
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'dermatology',
    'Dermatology',
    'á€¡á€›á€±á€•á€¼á€¬á€¸á€¡á€‘á€°á€¸á€€á€¯',
    'Skin, hair, and allergy consultations with clear care guidance.',
    'á€¡á€›á€±á€•á€¼á€¬á€¸áŠ á€†á€¶á€•á€„á€ºá€”á€¾á€„á€·á€º á€“á€¬á€á€ºá€™á€á€Šá€·á€ºá€™á€¾á€¯á€†á€­á€¯á€„á€ºá€›á€¬ á€•á€¼á€¿á€”á€¬á€™á€»á€¬á€¸á€€á€­á€¯ á€…á€”á€…á€ºá€á€€á€» á€†á€½á€±á€¸á€”á€½á€±á€¸á€€á€¯á€žá€á€¼á€„á€ºá€¸á‹',
    'sparkles',
    true,
    4
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'orthopedics',
    'Orthopedics',
    'á€¡á€›á€­á€¯á€¸á€¡á€€á€¼á€±á€¬á€¡á€†á€…á€ºá€¡á€‘á€°á€¸á€€á€¯',
    'Bone, joint, posture, and mobility assessment for everyday recovery.',
    'á€¡á€›á€­á€¯á€¸áŠ á€¡á€†á€…á€ºá€”á€¾á€„á€·á€º á€€á€¼á€½á€€á€ºá€žá€¬á€¸á€†á€­á€¯á€„á€ºá€›á€¬ á€”á€¬á€€á€»á€„á€ºá€™á€¾á€¯á€™á€»á€¬á€¸á€”á€¾á€„á€·á€º á€œá€¾á€¯á€•á€ºá€›á€¾á€¬á€¸á€”á€­á€¯á€„á€ºá€…á€½á€™á€ºá€¸ á€•á€¼á€”á€ºá€œá€Šá€ºá€€á€±á€¬á€„á€ºá€¸á€™á€½á€”á€ºá€›á€±á€¸ á€…á€…á€ºá€†á€±á€¸á€á€¼á€„á€ºá€¸á‹',
    'bone',
    true,
    5
  )
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_my = EXCLUDED.name_my,
  description_en = EXCLUDED.description_en,
  description_my = EXCLUDED.description_my,
  icon_name = EXCLUDED.icon_name,
  sort_order = EXCLUDED.sort_order;

-- Note: Synthetic users in auth.users (admin, staff, doctors, patients) are provisioned
-- via scripts/seed-supabase-auth.ts using the Supabase Auth Admin API so password hashes
-- and JWT auth identities remain 100% compatible with Supabase Auth.
```
