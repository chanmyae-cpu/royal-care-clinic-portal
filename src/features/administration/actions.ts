"use server";

import { revalidatePath } from "next/cache";
import { getOptionalSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { generateInviteToken, hashInviteToken } from "@/lib/security/tokens";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  adminCreateDoctorSchema,
  adminDoctorUpdateSchema,
  adminToggleDoctorSchema,
  adminUpdateUserRoleOrStatusSchema,
  clinicSettingsSchema,
  specialtySchema,
  staffInviteSchema,
  uuidSchema,
} from "@/lib/validations/schemas";
import type { ClinicOpeningHours, UserRole } from "@/types/database";
import type { ActionResult } from "@/types/domain";

export async function createStaffInvitationAction(
  rawInput: unknown
): Promise<ActionResult<{ invitePath: string; expiresAt: string }>> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_staff")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = staffInviteSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

  const { data, error } = await supabase
    .from("staff_invitations")
    .insert({
      email: parsed.data.email.toLowerCase(),
      full_name: parsed.data.fullName,
      invited_role: parsed.data.invitedRole,
      specialty_id:
        parsed.data.invitedRole === "doctor" ? (parsed.data.specialtyId ?? null) : null,
      token_hash: tokenHash,
      status: "pending",
      invited_by: session.userId,
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, errorCode: "INVITE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "staff_invitation.created",
    entity_type: "staff_invitation",
    entity_id: data.id as string,
    details: { email: parsed.data.email.toLowerCase(), role: parsed.data.invitedRole },
  });

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      invitePath: `/invite?token=${rawToken}`,
      expiresAt,
    },
  };
}

export async function revokeStaffInvitationAction(inviteId: string): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_staff")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const idParsed = uuidSchema.safeParse(inviteId);
  if (!idParsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.required" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const { error } = await supabase
    .from("staff_invitations")
    .update({ status: "revoked" })
    .eq("id", idParsed.data);

  if (error) {
    return { ok: false, errorCode: "REVOKE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "staff_invitation.revoked",
    entity_type: "staff_invitation",
    entity_id: idParsed.data,
    details: {},
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminUpdateUserRoleOrStatusAction(
  profileId: string,
  updates: { role?: UserRole; isActive?: boolean }
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_staff")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = adminUpdateUserRoleOrStatusSchema.safeParse({
    profileId,
    role: updates?.role,
    isActive: updates?.isActive,
  });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.required" };
  }

  if (
    parsed.data.profileId === session.userId &&
    (parsed.data.isActive === false ||
      (parsed.data.role !== undefined && parsed.data.role !== "admin"))
  ) {
    return {
      ok: false,
      errorCode: "SELF_MODIFICATION_BLOCKED",
      errorMessage: "common.unexpectedError",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const payload: Record<string, unknown> = {};
  if (parsed.data.role !== undefined) payload.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) payload.is_active = parsed.data.isActive;

  const { error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", parsed.data.profileId);
  if (error) {
    return { ok: false, errorCode: "UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "profile.admin_updated",
    entity_type: "profile",
    entity_id: parsed.data.profileId,
    details: payload,
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminCreateDoctorAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_doctors")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = adminCreateDoctorSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const input = parsed.data;
  const adminClient = createAdminSupabaseClient();
  const supabase = await createServerSupabaseClient();
  if (!adminClient || !supabase) {
    return {
      ok: false,
      errorCode: "SUPABASE_NOT_CONFIGURED",
      errorMessage: "common.setupNoticeDescription",
    };
  }

  const { data: createdAuth, error: authErr } = await adminClient.auth.admin.createUser({
    email: input.email.toLowerCase(),
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.fullName,
      phone: input.phone,
      preferred_language: "en",
    },
  });

  if (authErr || !createdAuth.user) {
    return {
      ok: false,
      errorCode: "DOCTOR_CREATE_FAILED",
      errorMessage: "common.unexpectedError",
    };
  }

  const userId = createdAuth.user.id;
  await adminClient
    .from("profiles")
    .update({ role: "doctor", full_name: input.fullName, phone: input.phone || null })
    .eq("id", userId);
  await adminClient.from("patients").delete().eq("profile_id", userId);

  const slugBase = input.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${slugBase || "doctor"}-${userId.slice(0, 6)}`;

  const { data: doctorRow, error: docErr } = await adminClient
    .from("doctors")
    .insert({
      profile_id: userId,
      specialty_id: input.specialtyId,
      slug,
      qualification_en: input.qualificationEn,
      qualification_my: input.qualificationMy,
      bio_en: input.bioEn,
      bio_my: input.bioMy,
      consultation_info_en: "20-minute outpatient consultations",
      consultation_info_my: "မိနစ် ၂၀ ကြိုတင်ရက်ချိန်းဖြင့် တိုင်ပင်ကုသမှု",
      is_available: true,
    })
    .select("id")
    .single();

  if (docErr || !doctorRow) {
    return {
      ok: false,
      errorCode: "DOCTOR_PROFILE_FAILED",
      errorMessage: "common.unexpectedError",
    };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "doctor.created",
    entity_type: "doctor",
    entity_id: doctorRow.id as string,
    details: { email: input.email.toLowerCase(), specialty_id: input.specialtyId },
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminToggleDoctorAvailabilityAction(
  doctorId: string,
  _clientProfileId: string,
  isActive: boolean
): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_doctors")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = adminToggleDoctorSchema.safeParse({ doctorId, isActive });
  if (!parsed.success) {
    return { ok: false, errorCode: "VALIDATION_ERROR", errorMessage: "validation.doctorRequired" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  // Never trust client-supplied profileId; resolve authoritative profile_id from doctors table
  const { data: doctorRecord } = await supabase
    .from("doctors")
    .select("profile_id")
    .eq("id", parsed.data.doctorId)
    .maybeSingle();

  const resolvedProfileId = doctorRecord?.profile_id as string | undefined;
  if (!resolvedProfileId) {
    return { ok: false, errorCode: "DOCTOR_NOT_FOUND", errorMessage: "common.noData" };
  }

  if (resolvedProfileId === session.userId && !parsed.data.isActive) {
    return {
      ok: false,
      errorCode: "SELF_DEACTIVATION_BLOCKED",
      errorMessage: "common.unexpectedError",
    };
  }

  await supabase
    .from("doctors")
    .update({ is_available: parsed.data.isActive })
    .eq("id", parsed.data.doctorId);
  await supabase
    .from("profiles")
    .update({ is_active: parsed.data.isActive })
    .eq("id", resolvedProfileId);

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: parsed.data.isActive ? "doctor.activated" : "doctor.deactivated",
    entity_type: "doctor",
    entity_id: parsed.data.doctorId,
    details: { is_active: parsed.data.isActive },
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function adminUpdateDoctorAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_doctors")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = adminDoctorUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  // Resolve authoritative profile_id from doctors table instead of trusting client profileId
  const { data: doctorRecord } = await supabase
    .from("doctors")
    .select("profile_id")
    .eq("id", parsed.data.doctorId)
    .maybeSingle();

  const resolvedProfileId = doctorRecord?.profile_id as string | undefined;
  if (!resolvedProfileId) {
    return { ok: false, errorCode: "DOCTOR_NOT_FOUND", errorMessage: "common.noData" };
  }

  const { error: profileErr } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", resolvedProfileId);

  if (profileErr) {
    return { ok: false, errorCode: "DOCTOR_UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  const { error: doctorErr } = await supabase
    .from("doctors")
    .update({
      specialty_id: parsed.data.specialtyId,
      qualification_en: parsed.data.qualificationEn,
      qualification_my: parsed.data.qualificationMy,
      bio_en: parsed.data.bioEn,
      bio_my: parsed.data.bioMy,
      consultation_info_en: parsed.data.consultationInfoEn,
      consultation_info_my: parsed.data.consultationInfoMy,
      is_available: parsed.data.isAvailable,
    })
    .eq("id", parsed.data.doctorId);

  if (doctorErr) {
    return { ok: false, errorCode: "DOCTOR_UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "doctor.updated",
    entity_type: "doctor",
    entity_id: parsed.data.doctorId,
    details: {
      full_name: parsed.data.fullName,
      specialty_id: parsed.data.specialtyId,
      is_available: parsed.data.isAvailable,
    },
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function upsertSpecialtyAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_specialties")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = specialtySchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const payload = {
    slug: parsed.data.slug,
    name_en: parsed.data.nameEn,
    name_my: parsed.data.nameMy,
    description_en: parsed.data.descriptionEn,
    description_my: parsed.data.descriptionMy,
    icon_name: parsed.data.iconName,
    is_active: parsed.data.isActive,
    sort_order: parsed.data.sortOrder,
  };

  const { error } = parsed.data.id
    ? await supabase.from("specialties").update(payload).eq("id", parsed.data.id)
    : await supabase.from("specialties").upsert(payload, { onConflict: "slug" });

  if (error) {
    return { ok: false, errorCode: "SPECIALTY_SAVE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: parsed.data.id ? "specialty.updated" : "specialty.created",
    entity_type: "specialty",
    entity_id: parsed.data.id ?? parsed.data.slug,
    details: payload,
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateClinicSettingsAction(rawInput: unknown): Promise<ActionResult> {
  const session = await getOptionalSession();
  if (!session || !hasPermission(session.profile.role, "admin:manage_settings")) {
    return { ok: false, errorCode: "FORBIDDEN" };
  }

  const parsed = clinicSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.clinicTimezone });
  } catch {
    return {
      ok: false,
      errorCode: "INVALID_TIMEZONE",
      fieldErrors: { clinicTimezone: "validation.required" },
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: false, errorCode: "SUPABASE_NOT_CONFIGURED" };

  const normalizedOpeningHours: ClinicOpeningHours | undefined = parsed.data.clinicOpeningHours
    ? {
        monday: {
          open: parsed.data.clinicOpeningHours.monday.closed
            ? null
            : parsed.data.clinicOpeningHours.monday.open,
          close: parsed.data.clinicOpeningHours.monday.closed
            ? null
            : parsed.data.clinicOpeningHours.monday.close,
          closed: parsed.data.clinicOpeningHours.monday.closed,
        },
        tuesday: {
          open: parsed.data.clinicOpeningHours.tuesday.closed
            ? null
            : parsed.data.clinicOpeningHours.tuesday.open,
          close: parsed.data.clinicOpeningHours.tuesday.closed
            ? null
            : parsed.data.clinicOpeningHours.tuesday.close,
          closed: parsed.data.clinicOpeningHours.tuesday.closed,
        },
        wednesday: {
          open: parsed.data.clinicOpeningHours.wednesday.closed
            ? null
            : parsed.data.clinicOpeningHours.wednesday.open,
          close: parsed.data.clinicOpeningHours.wednesday.closed
            ? null
            : parsed.data.clinicOpeningHours.wednesday.close,
          closed: parsed.data.clinicOpeningHours.wednesday.closed,
        },
        thursday: {
          open: parsed.data.clinicOpeningHours.thursday.closed
            ? null
            : parsed.data.clinicOpeningHours.thursday.open,
          close: parsed.data.clinicOpeningHours.thursday.closed
            ? null
            : parsed.data.clinicOpeningHours.thursday.close,
          closed: parsed.data.clinicOpeningHours.thursday.closed,
        },
        friday: {
          open: parsed.data.clinicOpeningHours.friday.closed
            ? null
            : parsed.data.clinicOpeningHours.friday.open,
          close: parsed.data.clinicOpeningHours.friday.closed
            ? null
            : parsed.data.clinicOpeningHours.friday.close,
          closed: parsed.data.clinicOpeningHours.friday.closed,
        },
        saturday: {
          open: parsed.data.clinicOpeningHours.saturday.closed
            ? null
            : parsed.data.clinicOpeningHours.saturday.open,
          close: parsed.data.clinicOpeningHours.saturday.closed
            ? null
            : parsed.data.clinicOpeningHours.saturday.close,
          closed: parsed.data.clinicOpeningHours.saturday.closed,
        },
        sunday: {
          open: parsed.data.clinicOpeningHours.sunday.closed
            ? null
            : parsed.data.clinicOpeningHours.sunday.open,
          close: parsed.data.clinicOpeningHours.sunday.closed
            ? null
            : parsed.data.clinicOpeningHours.sunday.close,
          closed: parsed.data.clinicOpeningHours.sunday.closed,
        },
      }
    : undefined;

  const payload = {
    clinic_name_en: parsed.data.clinicNameEn,
    clinic_name_my: parsed.data.clinicNameMy,
    clinic_timezone: parsed.data.clinicTimezone,
    appointment_duration_minutes: parsed.data.appointmentDurationMinutes,
    cancellation_deadline_hours: parsed.data.cancellationDeadlineHours,
    booking_advance_days: parsed.data.bookingAdvanceDays,
    contact_address_en: parsed.data.contactAddressEn,
    contact_address_my: parsed.data.contactAddressMy,
    contact_phone: parsed.data.contactPhone,
    contact_email: parsed.data.contactEmail,
    notifications_enabled: parsed.data.notificationsEnabled,
    ...(normalizedOpeningHours ? { clinic_opening_hours: normalizedOpeningHours } : {}),
    updated_by: session.userId,
  };

  const { error } = await supabase
    .from("clinic_settings")
    .update(payload)
    .eq("singleton_key", true);

  if (error) {
    return { ok: false, errorCode: "SETTINGS_UPDATE_FAILED", errorMessage: "common.unexpectedError" };
  }

  await supabase.from("audit_logs").insert({
    actor_id: session.userId,
    actor_role: session.profile.role,
    action: "clinic_settings.updated",
    entity_type: "clinic_settings",
    entity_id: "singleton",
    details: payload,
  });

  revalidatePath("/", "layout");
  return { ok: true };
}
