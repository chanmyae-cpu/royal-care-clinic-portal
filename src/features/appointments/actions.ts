"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import crypto from "node:crypto";
import { getOptionalSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  bookAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  staffBookAppointmentSchema,
  updateAppointmentStatusSchema,
  uuidSchema,
  walkInRegistrationSchema,
} from "@/lib/validations/schemas";
import type { AppointmentRow } from "@/types/database";
import type { ActionResult } from "@/types/domain";

function mapBookingRpcError(rawMessage: string): { code: string; i18nKey: string } {
  if (rawMessage.includes("SLOT_TAKEN") || rawMessage.includes("23P01")) {
    return { code: "SLOT_TAKEN", i18nKey: "booking.slotTakenError" };
  }
  if (rawMessage.includes("PAST_SLOT")) {
    return { code: "PAST_SLOT", i18nKey: "booking.pastSlotError" };
  }
  if (rawMessage.includes("CLINIC_CLOSED")) {
    return { code: "CLINIC_CLOSED", i18nKey: "booking.clinicClosedError" };
  }
  if (
    rawMessage.includes("DOCTOR_TIME_OFF") ||
    rawMessage.includes("DOCTOR_UNAVAILABLE") ||
    rawMessage.includes("OUTSIDE_SCHEDULE") ||
    rawMessage.includes("DURING_BREAK")
  ) {
    return { code: "DOCTOR_OFF", i18nKey: "booking.doctorOffError" };
  }
  if (rawMessage.includes("CANCELLATION_WINDOW_PASSED")) {
    return { code: "CANCELLATION_WINDOW_PASSED", i18nKey: "booking.cancellationPolicyPassed" };
  }
  return { code: "BOOKING_ERROR", i18nKey: "common.unexpectedError" };
}

export async function bookPatientAppointmentAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };
  if (!hasPermission(session.profile.role, "patient:book_self") || !session.patientId) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || session.userId;
  const rl = checkRateLimit(`booking:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = bookAppointmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("book_appointment_atomic", {
    p_patient_id: session.patientId,
    p_doctor_id: parsed.data.doctorId,
    p_starts_at: parsed.data.startsAtIso,
    p_reason: parsed.data.reason || null,
    p_booking_source: "online",
    p_rescheduled_from_id: null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return { ok: false, errorCode: mapped.code, errorMessage: mapped.i18nKey };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}

export async function cancelAppointmentAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const rl = checkRateLimit(`cancel:${session.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = cancelAppointmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("cancel_appointment_atomic", {
    p_appointment_id: parsed.data.appointmentId,
    p_cancellation_reason: parsed.data.cancellationReason,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return { ok: false, errorCode: mapped.code, errorMessage: mapped.i18nKey };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}

export async function rescheduleAppointmentAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const rl = checkRateLimit(`reschedule:${session.userId}`, 15, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = rescheduleAppointmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("reschedule_appointment_atomic", {
    p_appointment_id: parsed.data.appointmentId,
    p_new_starts_at: parsed.data.newStartsAtIso,
    p_reason: parsed.data.reason || null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return { ok: false, errorCode: mapped.code, errorMessage: mapped.i18nKey };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}

export async function staffBookAppointmentAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };
  if (!hasPermission(session.profile.role, "staff:create_booking")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = staffBookAppointmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("book_appointment_atomic", {
    p_patient_id: parsed.data.patientId,
    p_doctor_id: parsed.data.doctorId,
    p_starts_at: parsed.data.startsAtIso,
    p_reason: parsed.data.reason || null,
    p_booking_source: parsed.data.bookingSource,
    p_rescheduled_from_id: null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return { ok: false, errorCode: mapped.code, errorMessage: mapped.i18nKey };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}

export async function walkInRegisterAndBookAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };
  if (!hasPermission(session.profile.role, "staff:walk_in")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const rl = checkRateLimit(`walkin:${session.userId}`, 20, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = walkInRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  const adminClient = createAdminSupabaseClient();
  if (!supabase || !adminClient) {
    return {
      ok: false,
      errorCode: "SUPABASE_NOT_CONFIGURED",
      errorMessage: "common.setupNoticeDescription",
    };
  }

  const emailLower = parsed.data.email.toLowerCase();
  const { data: existingProfile } = await adminClient
    .from("profiles")
    .select("id")
    .eq("email", emailLower)
    .maybeSingle();

  let profileId = existingProfile?.id as string | undefined;

  if (!profileId) {
    const tempPassword = crypto.randomBytes(18).toString("base64url");
    const { data: authCreated, error: authErr } = await adminClient.auth.admin.createUser({
      email: emailLower,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_language: "en",
      },
    });
    if (authErr || !authCreated.user) {
      return {
        ok: false,
        errorCode: "WALK_IN_CREATE_FAILED",
        errorMessage: "common.unexpectedError",
      };
    }
    profileId = authCreated.user.id;
  }

  const { data: patientRecord } = await adminClient
    .from("patients")
    .select("id")
    .eq("profile_id", profileId)
    .maybeSingle();

  if (!patientRecord?.id) {
    return { ok: false, errorCode: "PATIENT_CREATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  const { data, error } = await supabase.rpc("book_appointment_atomic", {
    p_patient_id: patientRecord.id,
    p_doctor_id: parsed.data.doctorId,
    p_starts_at: parsed.data.startsAtIso,
    p_reason: parsed.data.reason || "Walk-in consultation",
    p_booking_source: "walk_in",
    p_rescheduled_from_id: null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return { ok: false, errorCode: mapped.code, errorMessage: mapped.i18nKey };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}

export async function checkInAppointmentAction(
  appointmentId: string
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };
  if (!hasPermission(session.profile.role, "staff:check_in")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const idParsed = uuidSchema.safeParse(appointmentId);
  if (!idParsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.appointmentRequired" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase
    .from("appointments")
    .update({ checked_in_at: new Date().toISOString() })
    .eq("id", idParsed.data)
    .eq("status", "confirmed");

  if (error) {
    return { ok: false, errorCode: "CHECKIN_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "appointment.checked_in",
    entity_type: "appointment",
    entity_id: idParsed.data,
    details: {},
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateAppointmentStatusAction(
  rawInput: unknown
): Promise<ActionResult<AppointmentRow>> {
  const session = await getOptionalSession();
  if (!session) return { ok: false, errorCode: "UNAUTHENTICATED" };

  const parsed = updateAppointmentStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "common.unexpectedError" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("update_appointment_status_atomic", {
    p_appointment_id: parsed.data.appointmentId,
    p_new_status: parsed.data.status,
    p_note: parsed.data.note || null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error?.message ?? "");
    return {
      ok: false,
      errorCode: "STATUS_UPDATE_FAILED",
      errorMessage: mapped.i18nKey,
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as AppointmentRow };
}
