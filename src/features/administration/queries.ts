import {
  addDaysToYmd,
  getDateYmdInTimeZone,
  getTodayYmdInTimeZone,
  zonedDateTimeToUtc,
} from "@/lib/date-time/yangon";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AuditLogRow, ProfileRow, StaffInvitationRow } from "@/types/database";

export interface AdminDashboardStats {
  totalDoctors: number;
  activeDoctors: number;
  totalPatients: number;
  totalAppointments: number;
  todayAppointments: number;
  upcomingAppointments: number;
  cancelledCount: number;
  completedCount: number;
  noShowCount: number;
  confirmedCount: number;
  cancellationRatePercent: number;
}

export async function getAdminDashboardStats(timeZone = "Asia/Yangon"): Promise<AdminDashboardStats> {
  const empty: AdminDashboardStats = {
    totalDoctors: 0,
    activeDoctors: 0,
    totalPatients: 0,
    totalAppointments: 0,
    todayAppointments: 0,
    upcomingAppointments: 0,
    cancelledCount: 0,
    completedCount: 0,
    noShowCount: 0,
    confirmedCount: 0,
    cancellationRatePercent: 0,
  };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return empty;

  const todayYmd = getTodayYmdInTimeZone(new Date(), timeZone);
  const todayStartIso = zonedDateTimeToUtc(todayYmd, "00:00", timeZone).toISOString();
  const tomorrowStartIso = zonedDateTimeToUtc(addDaysToYmd(todayYmd, 1), "00:00", timeZone).toISOString();
  const nowIso = new Date().toISOString();

  const [doctorsRes, patientsRes, appointmentsRes] = await Promise.all([
    supabase.from("doctors").select("id, is_available"),
    supabase.from("patients").select("id", { count: "exact", head: true }),
    supabase.from("appointments").select("id, status, starts_at"),
  ]);

  const doctors = (doctorsRes.data as Array<{ id: string; is_available: boolean }> | null) ?? [];
  const appts =
    (appointmentsRes.data as Array<{ id: string; status: string; starts_at: string }> | null) ?? [];

  const totalAppointments = appts.length;
  const cancelledCount = appts.filter((a) => a.status === "cancelled").length;
  const completedCount = appts.filter((a) => a.status === "completed").length;
  const noShowCount = appts.filter((a) => a.status === "no_show").length;
  const confirmedCount = appts.filter((a) => a.status === "confirmed").length;
  const todayAppointments = appts.filter(
    (a) => a.starts_at >= todayStartIso && a.starts_at < tomorrowStartIso
  ).length;
  const upcomingAppointments = appts.filter(
    (a) => a.status === "confirmed" && a.starts_at >= nowIso
  ).length;

  return {
    totalDoctors: doctors.length,
    activeDoctors: doctors.filter((d) => d.is_available).length,
    totalPatients: patientsRes.count ?? 0,
    totalAppointments,
    todayAppointments,
    upcomingAppointments,
    cancelledCount,
    completedCount,
    noShowCount,
    confirmedCount,
    cancellationRatePercent:
      totalAppointments > 0 ? Math.round((cancelledCount / totalAppointments) * 100) : 0,
  };
}

export async function getAdminAuditLogs(limit = 60): Promise<AuditLogRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data as AuditLogRow[] | null) ?? [];
}

export async function getStaffInvitations(): Promise<StaffInvitationRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("staff_invitations")
    .select("*")
    .order("created_at", { ascending: false });

  return (data as StaffInvitationRow[] | null) ?? [];
}

export async function getAllStaffAndAdminProfiles(): Promise<ProfileRow[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .in("role", ["staff", "admin", "doctor"])
    .order("created_at", { ascending: false });

  return (data as ProfileRow[] | null) ?? [];
}

export interface DailyAppointmentTrend {
  dateYmd: string;
  total: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export async function getAppointmentDailyTrends(
  timeZone = "Asia/Yangon",
  limit = 10
): Promise<DailyAppointmentTrend[]> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("appointments")
    .select("status, starts_at")
    .order("starts_at", { ascending: true });

  const appts = (data as Array<{ status: string; starts_at: string }> | null) ?? [];
  const buckets = new Map<string, DailyAppointmentTrend>();

  for (const appt of appts) {
    const dateYmd = getDateYmdInTimeZone(appt.starts_at, timeZone);
    const existing = buckets.get(dateYmd) ?? {
      dateYmd,
      total: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
    };
    existing.total += 1;
    if (appt.status === "confirmed") existing.confirmed += 1;
    else if (appt.status === "completed") existing.completed += 1;
    else if (appt.status === "cancelled") existing.cancelled += 1;
    else if (appt.status === "no_show") existing.noShow += 1;
    buckets.set(dateYmd, existing);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.dateYmd.localeCompare(b.dateYmd))
    .slice(-limit);
}
