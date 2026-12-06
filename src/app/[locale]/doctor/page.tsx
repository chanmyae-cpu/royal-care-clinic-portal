import { getTranslations, setRequestLocale } from "next-intl/server";
import { DoctorAppointmentsClient } from "@/components/doctor/DoctorAppointmentsClient";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDoctorAppointments } from "@/features/appointments/queries";
import { getClinicSettings, getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { getDateYmdInTimeZone, getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export default async function DoctorDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const [t, settings, appointments, allDoctors] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    session.doctorId ? getDoctorAppointments(session.doctorId) : Promise.resolve([]),
    getPublicDoctors({ includeUnavailable: true }),
  ]);

  const ownDoctor = allDoctors.find((d) => d.id === session.doctorId);
  const todayYmd = getTodayYmdInTimeZone(new Date(), settings.clinic_timezone);
  const todayAppts = appointments.filter(
    (a) => getDateYmdInTimeZone(a.starts_at, settings.clinic_timezone) === todayYmd
  );
  const nowIso = new Date().toISOString();
  const upcomingAppts = appointments.filter(
    (a) => a.status === "confirmed" && a.starts_at >= nowIso
  );
  const completedCount = appointments.filter((a) => a.status === "completed").length;
  const activeScheduleDays = ownDoctor?.schedules.filter((s) => s.is_active).length ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#17324D]">{t("doctorPortal.dashboardTitle")}</h1>
          <p className="mt-1 text-sm text-[#64748B]">{session.profile.full_name}</p>
        </div>
        <Badge variant={ownDoctor?.is_available ? "success" : "default"}>
          {ownDoctor?.is_available ? t("common.available") : t("common.unavailable")}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("doctorPortal.todayCountLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#17324D]">{todayAppts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("doctorPortal.upcomingCountLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#159A91]">{upcomingAppts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("doctorPortal.completedCountLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#17324D]">{completedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("doctorPortal.scheduleDaysLabel")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#17324D]">{activeScheduleDays}</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#17324D]">
          {t("doctorPortal.upcomingAppointmentsTitle")}
        </h2>
        <DoctorAppointmentsClient
          appointments={appointments}
          timeZone={settings.clinic_timezone}
        />
      </div>
    </div>
  );
}
