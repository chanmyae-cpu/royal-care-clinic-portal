import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/validations/schemas";
import type { PatientRow, ProfileRow } from "@/types/database";

export interface PatientWithProfile extends PatientRow {
  profile: Pick<ProfileRow, "id" | "full_name" | "email" | "phone" | "preferred_language" | "is_active">;
}

export async function getOwnPatientRecord(profileId: string): Promise<PatientWithProfile | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("patients")
    .select(
      `
      *,
      profile:profiles!inner(id, full_name, email, phone, preferred_language, is_active)
    `
    )
    .eq("profile_id", profileId)
    .maybeSingle();

  if (!data) return null;
  const row = data as unknown as PatientRow & {
    profile: PatientWithProfile["profile"] | PatientWithProfile["profile"][];
  };
  const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
  if (!profile) return null;

  return { ...row, profile };
}

export async function searchPatientsForOperations(searchTerm?: string): Promise<PatientWithProfile[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("patients")
    .select(
      `
      *,
      profile:profiles!inner(id, full_name, email, phone, preferred_language, is_active)
    `
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (!data) return [];

  const normalized = (data as unknown as Array<PatientRow & { profile: PatientWithProfile["profile"] | PatientWithProfile["profile"][] }>)
    .map((row) => {
      const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
      return profile ? { ...row, profile } : null;
    })
    .filter((item): item is PatientWithProfile => item !== null);

  if (!searchTerm?.trim()) return normalized;

  const q = searchTerm.trim().toLowerCase();
  return normalized.filter(
    (p) =>
      p.patient_reference.toLowerCase().includes(q) ||
      p.profile.full_name.toLowerCase().includes(q) ||
      p.profile.email.toLowerCase().includes(q) ||
      (p.profile.phone ?? "").toLowerCase().includes(q)
  );
}

export async function getPatientByIdForOperations(
  patientId: string
): Promise<PatientWithProfile | null> {
  if (!isValidUuid(patientId)) return null;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("patients")
    .select(
      `
      *,
      profile:profiles!inner(id, full_name, email, phone, preferred_language, is_active)
    `
    )
    .eq("id", patientId)
    .maybeSingle();

  if (!data) return null;
  const row = data as unknown as PatientRow & {
    profile: PatientWithProfile["profile"] | PatientWithProfile["profile"][];
  };
  const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
  return profile ? { ...row, profile } : null;
}
