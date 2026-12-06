-- Royal Care Clinic — Row Level Security Policies & Anti-Privilege-Escalation Guards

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
