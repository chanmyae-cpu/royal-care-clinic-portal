"use server";

import { revalidatePath } from "next/cache";
import { getOptionalSession } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validations/schemas";
import type { ActionResult } from "@/types/domain";

export async function markNotificationReadAction(notificationId: string): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const idParsed = uuidSchema.safeParse(notificationId);
  if (!idParsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.required" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("id", idParsed.data)
    .eq("user_id", session.userId);

  if (error) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", session.userId)
    .eq("is_read", false);

  if (error) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
