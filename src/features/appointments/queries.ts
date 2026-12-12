import {
  getClinicSettings,
  getScheduleExceptionsForRange,
} from "@/features/clinic/queries";
import { generateAvailableSlots } from "@/lib/date-time/slots";
import { addDaysToYmd, zonedDateTimeToUtc } from "@/lib/date-time/yangon";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validations/schemas";
import type {
  AppointmentRow,
  AppointmentStatus,
  DoctorScheduleRow,
} from "@/types/database";
import type { AppointmentSlot, EnrichedAppointment } from "@/types/domain";

interface RawAppointmentJoin extends AppointmentRow {
  doctor?:
    | {
        id: string;
        slug: string;
        profiles: { full_name: string } | Array<{ full_name: string }> | null;
        specialties:
          | { name_en: string; name_my: string }
          | Array<{ name_en: string; name_my: string }>
          | null;
      }
    | Array<{
        id: string;
        slug: string;
        profiles: { full_name: string } | Array<{ full_name: string }> | null;
        specialties:
          | { name_en: string; name_my: string }
          | Array<{ name_en: string; name_my: string }>
          | null;
      }>
    | null;
  patient?:
    | {
        id: string;
        patient_reference: string;
        profiles:
          | { full_name: string; phone: string | null; email: string }
          | Array<{ full_name: string; phone: string | null; email: string }>
          | null;
      }
    | Array<{
        id: string;
        patient_reference: string;
        profiles:
          | { full_name: string; phone: string | null; email: string }
          | Array<{ full_name: string; phone: string | null; email: string }>
          | null;
      }>
    | null;
}

function mapRawAppointment(row: RawAppointmentJoin): EnrichedAppointment {
  const docRaw = Array.isArray(row.doctor) ? row.doctor[0] : row.doctor;
  const docProfile = docRaw?.profiles
    ? Array.isArray(docRaw.profiles)
      ? docRaw.profiles[0]
      : docRaw.profiles
    : null;
  const docSpec = docRaw?.specialties
    ? Array.isArray(docRaw.specialties)
      ? docRaw.specialties[0]
      : docRaw.specialties
    : null;

  const patRaw = Array.isArray(row.patient) ? row.patient[0] : row.patient;
  const patProfile = patRaw?.profiles
    ? Array.isArray(patRaw.profiles)
      ? patRaw.profiles[0]
      : patRaw.profiles
    : null;

  return {
    id: row.id,
    booking_reference: row.booking_reference,
    patient_id: row.patient_id,
    doctor_id: row.doctor_id,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    booking_source: row.booking_source,
    reason: row.reason,
    cancellation_reason: row.cancellation_reason,
    cancelled_by: row.cancelled_by,
    cancelled_at: row.cancelled_at,
    checked_in_at: row.checked_in_at,
    completed_at: row.completed_at,
    rescheduled_from_id: row.rescheduled_from_id,
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
    doctor: docRaw
      ? {
          id: docRaw.id,
          slug: docRaw.slug,
          full_name: docProfile?.full_name ?? "Doctor",
          specialty_name_en: docSpec?.name_en ?? "",
          specialty_name_my: docSpec?.name_my ?? "",
        }
      : undefined,
    patient: patRaw
      ? {
          id: patRaw.id,
          patient_reference: patRaw.patient_reference,
          full_name: patProfile?.full_name ?? "Patient",
          phone: patProfile?.phone ?? null,
          email: patProfile?.email ?? "",
        }
      : undefined,
  };
}

const APPOINTMENT_SELECT = `
  *,
  doctor:doctors(
    id,
    slug,
    profiles(full_name),
    specialties(name_en, name_my)
  ),
  patient:patients(
    id,
    patient_reference,
    profiles(full_name, phone, email)
  )
`;

export async function getAvailableSlotsForDoctorDate(
  doctorId: string,
  targetDateYmd: string
): Promise<AppointmentSlot[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const settings = await getClinicSettings();

  const { data: doctorData } = await supabase
    .from("doctors")
    .select("id, is_available, profiles!inner(is_active), doctor_schedules(*)")
    .eq("id", doctorId)
    .maybeSingle();

  if (!doctorData) return [];
  const docProfile = Array.isArray(doctorData.profiles)
    ? doctorData.profiles[0]
    : doctorData.profiles;
  if (!doctorData.is_available || !docProfile?.is_active) return [];

  const schedules = (doctorData.doctor_schedules as DoctorScheduleRow[] | null) ?? [];
  const exceptions = await getScheduleExceptionsForRange(targetDateYmd, targetDateYmd, doctorId);

  const dayStartUtc = zonedDateTimeToUtc(targetDateYmd, "00:00", settings.clinic_timezone);
  const nextDayYmd = addDaysToYmd(targetDateYmd, 1);
  const dayEndUtc = zonedDateTimeToUtc(nextDayYmd, "00:00", settings.clinic_timezone);

  const { data: bookedIntervals } = await supabase.rpc("get_doctor_booked_intervals", {
    p_doctor_id: doctorId,
    p_start_at: dayStartUtc.toISOString(),
    p_end_at: dayEndUtc.toISOString(),
  });

  const existingAppointments = (
    (bookedIntervals as Array<{ starts_at: string; ends_at: string }> | null) ?? []
  ).map((b) => ({
    starts_at: b.starts_at,
    ends_at: b.ends_at,
    status: "confirmed" as AppointmentStatus,
  }));

  return generateAvailableSlots({
    targetDateYmd,
    doctorIsAvailable: doctorData.is_available as boolean,
    schedules,
    exceptions,
    existingAppointments,
    durationMinutes: settings.appointment_duration_minutes,
    advanceDays: settings.booking_advance_days,
    timeZone: settings.clinic_timezone,
  });
}

export async function getPatientAppointments(
  patientId: string
): Promise<EnrichedAppointment[]> {
  if (!isValidUuid(patientId)) return [];
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("appointments")
    .select(APPOINTMENT_SELECT)
    .eq("patient_id", patientId)
    .order("starts_at", { ascending: false });

  if (!data) return [];
  return (data as unknown as RawAppointmentJoin[]).map(mapRawAppointment);
}

export async function getAppointmentById(
  appointmentId: string
): Promise<EnrichedAppointment | null> {
  if (!isValidUuid(appointmentId)) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("appointments")
    .select(APPOINTMENT_SELECT)
    .eq("id", appointmentId)
    .maybeSingle();

  if (!data) return null;
  return mapRawAppointment(data as unknown as RawAppointmentJoin);
}

export async function getDoctorAppointments(
  doctorId: string
): Promise<EnrichedAppointment[]> {
  if (!isValidUuid(doctorId)) return [];
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("appointments")
    .select(APPOINTMENT_SELECT)
    .eq("doctor_id", doctorId)
    .order("starts_at", { ascending: true });

  if (!data) return [];
  return (data as unknown as RawAppointmentJoin[]).map(mapRawAppointment);
}

export async function getAllClinicAppointments(filters?: {
  doctorId?: string;
  status?: AppointmentStatus;
  dateYmd?: string;
  timeZone?: string;
}): Promise<EnrichedAppointment[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("appointments")
    .select(APPOINTMENT_SELECT)
    .order("starts_at", { ascending: true })
    .limit(300);

  if (filters?.doctorId) {
    query = query.eq("doctor_id", filters.doctorId);
  }
  if (filters?.status) {
    query = query.eq("status", filters.status);
  }
  if (filters?.dateYmd) {
    const tz = filters.timeZone || "Asia/Yangon";
    const startUtc = zonedDateTimeToUtc(filters.dateYmd, "00:00", tz);
    const endUtc = zonedDateTimeToUtc(addDaysToYmd(filters.dateYmd, 1), "00:00", tz);
    query = query.gte("starts_at", startUtc.toISOString()).lt("starts_at", endUtc.toISOString());
  }

  const { data } = await query;
  if (!data) return [];
  return (data as unknown as RawAppointmentJoin[]).map(mapRawAppointment);
}
