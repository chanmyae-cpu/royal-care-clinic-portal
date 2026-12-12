"use server";

import { revalidatePath } from "next/cache";
import { getOptionalSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  doctorScheduleSchema,
  scheduleExceptionSchema,
  toggleDoctorAvailabilitySchema,
  uuidSchema,
} from "@/lib/validations/schemas";
import type { ActionResult } from "@/types/domain";

export async function upsertDoctorScheduleAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const parsed = doctorScheduleSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const isOwnDoctor =
    session.profile.role === "doctor" && session.doctorId === parsed.data.doctorId;
  const isAdmin = hasPermission(session.profile.role, "admin:manage_doctors");

  if (!isOwnDoctor && !isAdmin) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase.from("doctor_schedules").upsert(
    {
      doctor_id: parsed.data.doctorId,
      day_of_week: parsed.data.dayOfWeek,
      start_time: parsed.data.startTime,
      end_time: parsed.data.endTime,
      break_start: parsed.data.breakStart || null,
      break_end: parsed.data.breakEnd || null,
      is_active: parsed.data.isActive,
    },
    { onConflict: "doctor_id,day_of_week" }
  );

  if (error) {
    return { ok: false, errorCode: "SCHEDULE_SAVE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleDoctorAvailabilityAction(
  doctorId: string,
  isAvailable: boolean
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const parsed = toggleDoctorAvailabilitySchema.safeParse({ doctorId, isAvailable });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.doctorRequired" };
  }

  const isOwnDoctor =
    session.profile.role === "doctor" && session.doctorId === parsed.data.doctorId;
  const isAdmin = hasPermission(session.profile.role, "admin:manage_doctors");

  if (!isOwnDoctor && !isAdmin) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase
    .from("doctors")
    .update({ is_available: parsed.data.isAvailable })
    .eq("id", parsed.data.doctorId);

  if (error) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createScheduleExceptionAction(
  rawInput: unknown
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const parsed = scheduleExceptionSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const isAdmin = hasPermission(session.profile.role, "admin:manage_closures");
  const isOwnDoctor =
    session.profile.role === "doctor" &&
    parsed.data.doctorId !== null &&
    parsed.data.doctorId === session.doctorId &&
    parsed.data.exceptionType !== "clinic_closure";

  if (!isAdmin && !isOwnDoctor) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase.from("schedule_exceptions").insert({
    doctor_id: parsed.data.exceptionType === "clinic_closure" ? null : parsed.data.doctorId,
    exception_date: parsed.data.exceptionDate,
    start_time: parsed.data.startTime || null,
    end_time: parsed.data.endTime || null,
    exception_type: parsed.data.exceptionType,
    reason: parsed.data.reason,
    created_by: session.userId,
  });

  if (error) {
    return { ok: false, errorCode: "EXCEPTION_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteScheduleExceptionAction(
  exceptionId: string
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const idParsed = uuidSchema.safeParse(exceptionId);
  if (!idParsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.required" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  let query = supabase.from("schedule_exceptions").delete().eq("id", idParsed.data);
  if (!hasPermission(session.profile.role, "admin:manage_closures")) {
    if (!session.doctorId) return { ok: false, errorCode: "FORBIDDEN" };
    query = query.eq("doctor_id", session.doctorId);
  }

  const { error } = await query;
  if (error) {
    return { ok: false, errorCode: "DELETE_FAILED", errorMessage: "common.unexpectedError" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
