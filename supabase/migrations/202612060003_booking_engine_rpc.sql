-- Royal Care Clinic — Atomic Booking, Cancellation, Rescheduling & Availability RPCs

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
        'ရက်ချိန်း အတည်ပြုပြီးပါပြီ',
        format('Your appointment (%s) with %s is confirmed for %s (%s).',
          v_created.booking_reference,
          v_doctor_name,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        format('%s နှင့် ချိန်းဆိုမှု (%s) ကို %s (%s) အတွက် အတည်ပြုပြီးပါပြီ။',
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
        'လူနာ ရက်ချိန်းအသစ်',
        format('Appointment %s with %s scheduled for %s (%s).',
          v_created.booking_reference,
          v_patient_name,
          to_char(v_local_start, 'YYYY-MM-DD HH24:MI'),
          v_settings.clinic_timezone
        ),
        format('လူနာ %s ၏ ရက်ချိန်း (%s) ကို %s (%s) အတွက် စာရင်းသွင်းပြီးပါပြီ။',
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
        'ရက်ချိန်း ပယ်ဖျက်ပြီးပါပြီ',
        format('Appointment %s scheduled for %s has been cancelled.', v_appt.booking_reference, to_char(v_local_start, 'YYYY-MM-DD HH24:MI')),
        format('%s အတွက် ရက်ချိန်း (%s) ကို ပယ်ဖျက်ပြီးပါပြီ။', to_char(v_local_start, 'YYYY-MM-DD HH24:MI'), v_appt.booking_reference),
        v_appt.id
      ),
      (
        v_doctor_profile_id,
        'appointment_cancelled',
        'Appointment Cancelled',
        'လူနာ ရက်ချိန်း ပယ်ဖျက်မှု',
        format('Appointment %s at %s was cancelled and the slot is now open.', v_appt.booking_reference, to_char(v_local_start, 'YYYY-MM-DD HH24:MI')),
        format('%s အချိန် ရက်ချိန်း (%s) ကို ပယ်ဖျက်လိုက်ပြီး အချိန်ကွက် ပြန်လည်လွတ်သွားပါပြီ။', to_char(v_local_start, 'YYYY-MM-DD HH24:MI'), v_appt.booking_reference),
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
