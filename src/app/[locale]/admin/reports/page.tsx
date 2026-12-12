import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  AppointmentTrendsSection,
  SpecialtyBreakdownSection,
} from "@/components/admin/AppointmentTrendsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminDashboardStats } from "@/features/administration/queries";
import { getAllClinicAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function AdminReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const settings = await getClinicSettings();
  const [t, stats, appointments] = await Promise.all([
    getTranslations(),
    getAdminDashboardStats(settings.clinic_timezone),
    getAllClinicAppointments(),
  ]);

  const byDoctor = new Map<
    string,
    { name: string; total: number; completed: number; cancelled: number }
  >();
  for (const appt of appointments) {
    const key = appt.doctor_id;
    const entry = byDoctor.get(key) ?? {
      name: appt.doctor?.full_name ?? "Doctor",
      total: 0,
      completed: 0,
      cancelled: 0,
    };
    entry.total += 1;
    if (appt.status === "completed") entry.completed += 1;
    if (appt.status === "cancelled") entry.cancelled += 1;
    byDoctor.set(key, entry);
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.reportsTitle")}</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">{t("statuses.confirmed")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#159A91]">{stats.confirmedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">{t("statuses.completed")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700">{stats.completedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">{t("statuses.cancelled")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-700">{stats.cancelledCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">{t("statuses.no_show")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">{stats.noShowCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.doctorOverviewTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("roles.doctor")}</TableHead>
                <TableHead>{t("adminPortal.totalAppointments")}</TableHead>
                <TableHead>{t("statuses.completed")}</TableHead>
                <TableHead>{t("statuses.cancelled")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from(byDoctor.values()).map((row) => (
                <TableRow key={row.name}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell>{row.total}</TableCell>
                  <TableCell>{row.completed}</TableCell>
                  <TableCell>{row.cancelled}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <AppointmentTrendsSection />
      <SpecialtyBreakdownSection />
    </div>
  );
}
