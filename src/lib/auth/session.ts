import { cache } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";
import type { AuthenticatedSession } from "@/types/domain";

export const getOptionalSession = cache(async (): Promise<AuthenticatedSession | null> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profileData) {
    return null;
  }

  const profile = profileData as ProfileRow;
  if (!profile.is_active) {
    return null;
  }

  let patientId: string | null = null;
  let patientReference: string | null = null;
  let doctorId: string | null = null;

  if (profile.role === "patient") {
    const { data: patient } = await supabase
      .from("patients")
      .select("id, patient_reference")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (patient) {
      patientId = patient.id as string;
      patientReference = patient.patient_reference as string;
    }
  } else if (profile.role === "doctor") {
    const { data: doctor } = await supabase
      .from("doctors")
      .select("id")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (doctor) {
      doctorId = doctor.id as string;
    }
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
    patientId,
    patientReference,
    doctorId,
  };
});
