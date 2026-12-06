import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AppointmentTrendsCard } from "@/components/admin/AppointmentTrendsCard";
import {
  getAdminAuditLogs,
  getAdminDashboardStats,
  getAppointmentDailyTrends,
} from "@/features/administration/queries";
import { getClinicSettings, getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { formatClinicDateTime } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const settings = await getClinicSettings();
  const [t, stats, doctors, logs, trends] = await Promise.all([
    getTranslations(),
    getAdminDashboardStats(settings.clinic_timezone),
    getPublicDoctors({ includeUnavailable: true, includeInactiveProfiles: true }),
    getAdminAuditLogs(10),
    getAppointmentDailyTrends(settings.clinic_timezone),
  ]);

  const metricCards = [
    { label: t("adminPortal.totalDoctors"), value: stats.totalDoctors },
    { label: t("adminPortal.totalPatients"), value: stats.totalPatients },
    { label: t("adminPortal.totalAppointments"), value: stats.totalAppointments },
    { label: t("adminPortal.todayAppointments"), value: stats.todayAppointments },
    { label: t("adminPortal.upcomingAppointments"), value: stats.upcomingAppointments },
    {
      label: t("adminPortal.cancellationRate"),
      value: `${stats.cancellationRatePercent}%`,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.dashboardTitle")}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{settings.clinic_timezone}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metricCards.map((m) => (
          <Card key={m.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-[#64748B]">{m.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[#17324D]">{m.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("adminPortal.doctorOverviewTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("roles.doctor")}</TableHead>
                  <TableHead>{t("nav.specialties")}</TableHead>
                  <TableHead>{t("staffPortal.filterStatus")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doctors.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{doc.full_name}</TableCell>
                    <TableCell>
                      {pickLocalizedText(
                        typedLocale,
                        doc.specialty.name_en,
                        doc.specialty.name_my
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={doc.is_available ? "success" : "default"}>
                        {doc.is_available ? t("common.available") : t("common.unavailable")}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("adminPortal.recentActivityTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {logs.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("common.noData")}</p>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#17324D]">{log.action}</p>
                    <p className="text-xs text-[#64748B]">
                      {log.entity_type} · {log.actor_role ?? "system"}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-[#64748B]">
                    {formatClinicDateTime(log.created_at, typedLocale, settings.clinic_timezone)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <AppointmentTrendsCard
        trends={trends}
        locale={typedLocale}
        timeZone={settings.clinic_timezone}
      />
    </div>
  );
}
