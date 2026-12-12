"use server";

import { revalidatePath } from "next/cache";
import { getOptionalSession } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { doctorProfileUpdateSchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/types/domain";

export async function updateDoctorOwnProfileAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || session.profile.role !== "doctor" || !session.doctorId) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = doctorProfileUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
    })
    .eq("id", session.userId);

  if (profileError) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  const { error: doctorError } = await supabase
    .from("doctors")
    .update({
      qualification_en: parsed.data.qualificationEn,
      qualification_my: parsed.data.qualificationMy,
      bio_en: parsed.data.bioEn,
      bio_my: parsed.data.bioMy,
      consultation_info_en: parsed.data.consultationInfoEn,
      consultation_info_my: parsed.data.consultationInfoMy,
      is_available: parsed.data.isAvailable,
    })
    .eq("id", session.doctorId);

  if (doctorError) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
