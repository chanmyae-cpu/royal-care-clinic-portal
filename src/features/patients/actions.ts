"use server";

import { revalidatePath } from "next/cache";
import { getOptionalSession } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { updateProfileSchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/types/domain";

export async function updatePatientProfileAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const parsed = updateProfileSchema.safeParse(rawInput);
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
      preferred_language: parsed.data.preferredLanguage,
    })
    .eq("id", session.userId);

  if (profileError) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  if (session.patientId) {
    const { error: patientError } = await supabase
      .from("patients")
      .update({
        date_of_birth: parsed.data.dateOfBirth || null,
        emergency_contact_name: parsed.data.emergencyContactName || null,
        emergency_contact_phone: parsed.data.emergencyContactPhone || null,
      })
      .eq("id", session.patientId);

    if (patientError) {
      return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
    }
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
