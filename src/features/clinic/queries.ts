import { CLINIC_DEFAULTS } from "@/config/clinic";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validations/schemas";
import type {
  ClinicSettingsRow,
  DoctorScheduleRow,
  ScheduleExceptionRow,
  SpecialtyRow,
} from "@/types/database";
import type { PublicDoctor } from "@/types/domain";

const FALLBACK_CLINIC_SETTINGS: ClinicSettingsRow = {
  id: "unconfigured",
  singleton_key: true,
  clinic_name_en: CLINIC_DEFAULTS.NAME_EN,
  clinic_name_my: CLINIC_DEFAULTS.NAME_MY,
  clinic_timezone: CLINIC_DEFAULTS.TIMEZONE,
  appointment_duration_minutes: CLINIC_DEFAULTS.APPOINTMENT_DURATION_MINUTES,
  cancellation_deadline_hours: CLINIC_DEFAULTS.CANCELLATION_DEADLINE_HOURS,
  booking_advance_days: CLINIC_DEFAULTS.BOOKING_ADVANCE_DAYS,
  clinic_opening_hours: CLINIC_DEFAULTS.OPENING_HOURS,
  contact_address_en: "",
  contact_address_my: "",
  contact_phone: "",
  contact_email: "",
  notifications_enabled: true,
  updated_by: null,
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
};

export async function getClinicSettings(): Promise<ClinicSettingsRow> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return FALLBACK_CLINIC_SETTINGS;

  const { data } = await supabase
    .from("clinic_settings")
    .select("*")
    .eq("singleton_key", true)
    .maybeSingle();

  return (data as ClinicSettingsRow | null) ?? FALLBACK_CLINIC_SETTINGS;
}

export async function getSpecialties(includeInactive = false): Promise<SpecialtyRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("specialties")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name_en", { ascending: true });

  if (!includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data } = await query;
  return (data as SpecialtyRow[] | null) ?? [];
}

interface RawDoctorJoin {
  id: string;
  slug: string;
  profile_id: string;
  specialty_id: string;
  qualification_en: string;
  qualification_my: string;
  bio_en: string;
  bio_my: string;
  consultation_info_en: string;
  consultation_info_my: string;
  languages_spoken: string[] | null;
  avatar_url: string | null;
  is_available: boolean;
  profiles: { full_name: string; is_active: boolean } | Array<{ full_name: string; is_active: boolean }> | null;
  specialties:
    | Pick<SpecialtyRow, "id" | "slug" | "name_en" | "name_my" | "icon_name">
    | Array<Pick<SpecialtyRow, "id" | "slug" | "name_en" | "name_my" | "icon_name">>
    | null;
  doctor_schedules: DoctorScheduleRow[] | null;
}

function mapRawDoctor(
  row: RawDoctorJoin,
  options?: { includeInactiveProfiles?: boolean }
): PublicDoctor | null {
  const profileObj = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  const specialtyObj = Array.isArray(row.specialties) ? row.specialties[0] : row.specialties;
  if (
    !profileObj ||
    (!options?.includeInactiveProfiles && !profileObj.is_active) ||
    !specialtyObj
  ) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    profile_id: row.profile_id,
    full_name: profileObj.full_name,
    is_available: row.is_available,
    specialty_id: row.specialty_id,
    specialty: specialtyObj,
    qualification_en: row.qualification_en,
    qualification_my: row.qualification_my,
    bio_en: row.bio_en,
    bio_my: row.bio_my,
    consultation_info_en: row.consultation_info_en,
    consultation_info_my: row.consultation_info_my,
    languages_spoken: row.languages_spoken ?? ["en", "my"],
    avatar_url: row.avatar_url,
    schedules: [...(row.doctor_schedules ?? [])].sort((a, b) => a.day_of_week - b.day_of_week),
  };
}

export async function getPublicDoctors(filters?: {
  search?: string;
  specialtyId?: string;
  includeUnavailable?: boolean;
  includeInactiveProfiles?: boolean;
}): Promise<PublicDoctor[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("doctors")
    .select(
      `
      id,
      slug,
      profile_id,
      specialty_id,
      qualification_en,
      qualification_my,
      bio_en,
      bio_my,
      consultation_info_en,
      consultation_info_my,
      languages_spoken,
      avatar_url,
      is_available,
      profiles!inner(full_name, is_active),
      specialties!inner(id, slug, name_en, name_my, icon_name),
      doctor_schedules(*)
    `
    )
    .order("created_at", { ascending: true });

  if (filters?.specialtyId) {
    query = query.eq("specialty_id", filters.specialtyId);
  }
  if (!filters?.includeUnavailable) {
    query = query.eq("is_available", true);
  }

  const { data } = await query;
  if (!data) return [];

  const mapped = (data as unknown as RawDoctorJoin[])
    .map((row) =>
      mapRawDoctor(row, { includeInactiveProfiles: filters?.includeInactiveProfiles })
    )
    .filter((d): d is PublicDoctor => d !== null);

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    return mapped.filter(
      (doc) =>
        doc.full_name.toLowerCase().includes(q) ||
        doc.specialty.name_en.toLowerCase().includes(q) ||
        doc.specialty.name_my.toLowerCase().includes(q)
    );
  }

  return mapped;
}

export async function getDoctorBySlug(slug: string): Promise<PublicDoctor | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("doctors")
    .select(
      `
      id,
      slug,
      profile_id,
      specialty_id,
      qualification_en,
      qualification_my,
      bio_en,
      bio_my,
      consultation_info_en,
      consultation_info_my,
      languages_spoken,
      avatar_url,
      is_available,
      profiles!inner(full_name, is_active),
      specialties!inner(id, slug, name_en, name_my, icon_name),
      doctor_schedules(*)
    `
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!data) return null;
  return mapRawDoctor(data as unknown as RawDoctorJoin);
}

export async function getScheduleExceptionsForRange(
  fromDateYmd: string,
  toDateYmd: string,
  doctorId?: string
): Promise<ScheduleExceptionRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  let query = supabase
    .from("schedule_exceptions")
    .select("*")
    .gte("exception_date", fromDateYmd)
    .lte("exception_date", toDateYmd)
    .order("exception_date", { ascending: true });

  if (doctorId) {
    if (!isValidUuid(doctorId)) return [];
    query = query.or(`doctor_id.eq.${doctorId},doctor_id.is.null`);
  }

  const { data } = await query;
  return (data as ScheduleExceptionRow[] | null) ?? [];
}
