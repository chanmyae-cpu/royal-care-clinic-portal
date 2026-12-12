-- Royal Care Clinic — Security Hardening Migration (RLS, RPC Null-Safety & Column Privacy)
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
      'ရက်ချိန်း အခြေအနေ ပြောင်းလဲပါပြီ',
      format('Appointment %s status is now %s.', v_appt.booking_reference, p_new_status::text),
      format('ရက်ချိန်း (%s) ၏ အခြေအနေကို %s သို့ ပြောင်းလဲပြီးပါပြီ။', v_appt.booking_reference, p_new_status::text),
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
