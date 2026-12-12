"use server";

import { headers } from "next/headers";
import { getDefaultPortalPath } from "@/lib/permissions/rbac";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hashInviteToken } from "@/lib/security/tokens";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  acceptInvitationSchema,
  loginSchema,
  registerPatientSchema,
} from "@/lib/validations/schemas";
import type { LocaleCode, ProfileRow, StaffInvitationRow } from "@/types/database";
import type { ActionResult, RolePortalPrefix } from "@/types/domain";

async function getClientKey(prefix: string): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${prefix}:${forwarded}`;
}

export async function loginAction(
  rawInput: unknown
): Promise<ActionResult<{ redirectTo: RolePortalPrefix; preferredLanguage: LocaleCode }>> {
  const rl = checkRateLimit(await getClientKey("auth:login"), 12, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const pathKey = String(issue.path[0] ?? "form");
      fieldErrors[pathKey] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const emailLower = parsed.data.email.toLowerCase();
  const emailRl = checkRateLimit(`auth:login:email:${emailLower}`, 10, 60_000);
  if (!emailRl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      errorCode: "SUPABASE_NOT_CONFIGURED",
      errorMessage: "common.setupNoticeDescription",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailLower,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      errorCode: "INVALID_CREDENTIALS",
      errorMessage: "auth.invalidCredentials",
    };
  }

  const { data: profileData, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();

  if (profileError || !profileData) {
    await supabase.auth.signOut();
    return {
      ok: false,
      errorCode: "INVALID_CREDENTIALS",
      errorMessage: "auth.invalidCredentials",
    };
  }

  const profile = profileData as ProfileRow;
  if (!profile.is_active) {
    await supabase.auth.signOut();
    return {
      ok: false,
      errorCode: "ACCOUNT_INACTIVE",
      errorMessage: "auth.accountInactive",
    };
  }

  return {
    ok: true,
    data: {
      redirectTo: getDefaultPortalPath(profile.role),
      preferredLanguage: profile.preferred_language,
    },
  };
}

export async function registerPatientAction(
  rawInput: unknown
): Promise<ActionResult<{ redirectTo: RolePortalPrefix; needsEmailConfirmation: boolean }>> {
  const rl = checkRateLimit(await getClientKey("auth:register"), 8, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = registerPatientSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const pathKey = String(issue.path[0] ?? "form");
      fieldErrors[pathKey] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      errorCode: "SUPABASE_NOT_CONFIGURED",
      errorMessage: "common.setupNoticeDescription",
    };
  }

  // SECURITY: Public registration never accepts a role; database trigger also locks to 'patient'.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_language: parsed.data.preferredLanguage,
      },
    },
  });

  if (error || !data.user) {
    return {
      ok: false,
      errorCode: "REGISTRATION_FAILED",
      errorMessage: "common.unexpectedError",
    };
  }

  // When email confirmation is off, session is created immediately.
  if (data.session) {
    await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_language: parsed.data.preferredLanguage,
      })
      .eq("id", data.user.id);
  }

  return {
    ok: true,
    data: {
      redirectTo: "/patient",
      needsEmailConfirmation: !data.session,
    },
  };
}

export async function logoutAction(): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return { ok: true };
}

export async function updatePreferredLanguageAction(
  nextLocale: LocaleCode
): Promise<ActionResult> {
  if (nextLocale !== "en" && nextLocale !== "my") {
    return { ok: false, errorCode: "INVALID_LOCALE" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ok: true };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: true };

  await supabase
    .from("profiles")
    .update({ preferred_language: nextLocale })
    .eq("id", user.id);

  return { ok: true };
}

export async function acceptInvitationAction(
  rawInput: unknown
): Promise<ActionResult<{ email: string; role: string }>> {
  const rl = checkRateLimit(await getClientKey("auth:invite"), 8, 60_000);
  if (!rl.allowed) {
    return { ok: false, errorCode: "RATE_LIMITED", errorMessage: "auth.rateLimited" };
  }

  const parsed = acceptInvitationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "form")] = issue.message;
    }
    return { ok: false, errorCode: "VALIDATION_ERROR", fieldErrors };
  }

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return {
      ok: false,
      errorCode: "SUPABASE_NOT_CONFIGURED",
      errorMessage: "common.setupNoticeDescription",
    };
  }

  const tokenHash = hashInviteToken(parsed.data.token);
  const { data: inviteData } = await adminClient
    .from("staff_invitations")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  const invite = inviteData as StaffInvitationRow | null;
  if (
    !invite ||
    invite.status !== "pending" ||
    new Date(invite.expires_at).getTime() <= Date.now()
  ) {
    return { ok: false, errorCode: "INVITE_INVALID", errorMessage: "auth.inviteInvalid" };
  }

  // Atomically claim the invitation before provisioning Auth user to prevent TOCTOU double redemption
  const { data: claimedInvite, error: claimError } = await adminClient
    .from("staff_invitations")
    .update({ status: "accepted", accepted_at: new Date().toISOString() })
    .eq("id", invite.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError || !claimedInvite) {
    return { ok: false, errorCode: "INVITE_INVALID", errorMessage: "auth.inviteInvalid" };
  }

  const { data: createdAuth, error: createError } = await adminClient.auth.admin.createUser({
    email: invite.email.toLowerCase(),
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: {
      full_name: invite.full_name,
      phone: parsed.data.phone,
      preferred_language: parsed.data.preferredLanguage,
    },
  });

  if (createError || !createdAuth.user) {
    await adminClient
      .from("staff_invitations")
      .update({ status: "pending", accepted_at: null })
      .eq("id", invite.id);
    return {
      ok: false,
      errorCode: "INVITE_ACCEPT_FAILED",
      errorMessage: "auth.inviteInvalid",
    };
  }

  const userId = createdAuth.user.id;

  // Elevate role safely via service_role and remove auto-created patient shell if non-patient
  await adminClient
    .from("profiles")
    .update({
      role: invite.invited_role,
      full_name: invite.full_name,
      phone: parsed.data.phone,
      preferred_language: parsed.data.preferredLanguage,
      is_active: true,
    })
    .eq("id", userId);

  await adminClient.from("patients").delete().eq("profile_id", userId);

  if (invite.invited_role === "doctor") {
    let specialtyId = invite.specialty_id;
    if (!specialtyId) {
      const { data: firstSpec } = await adminClient
        .from("specialties")
        .select("id")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();
      specialtyId = (firstSpec?.id as string | undefined) ?? null;
    }

    if (specialtyId) {
      const slugBase = invite.full_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const slug = `${slugBase || "doctor"}-${userId.slice(0, 6)}`;
      await adminClient.from("doctors").insert({
        profile_id: userId,
        specialty_id: specialtyId,
        slug,
        qualification_en: "Attending Physician",
        qualification_my: "ကုသရေး ဆရာဝန်",
        bio_en: "Specialist clinician at Royal Care Clinic.",
        bio_my: "Royal Care ဆေးခန်းမှ အထူးကုဆရာဝန်။",
        consultation_info_en: "20-minute scheduled outpatient consultations.",
        consultation_info_my: "မိနစ် ၂၀ ကြိုတင်ရက်ချိန်းဖြင့် တိုင်ပင်ကုသပေးပါသည်။",
        is_available: true,
      });
    }
  }

  await adminClient.from("audit_logs").insert({
    actor_id: userId,
    actor_role: invite.invited_role,
    action: "staff_invitation.accepted",
    entity_type: "staff_invitation",
    entity_id: invite.id,
    details: { email: invite.email, role: invite.invited_role },
  });

  return {
    ok: true,
    data: { email: invite.email, role: invite.invited_role },
  };
}
