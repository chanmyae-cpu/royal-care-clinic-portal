import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarPlus, UserPlus } from "lucide-react";
import { StaffAppointmentsClient } from "@/components/staff/StaffAppointmentsClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAllClinicAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";

export default async function StaffDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["staff", "admin"]);
  const settings = await getClinicSettings();
  const todayYmd = getTodayYmdInTimeZone(new Date(), settings.clinic_timezone);

  const [t, todayAppts] = await Promise.all([
    getTranslations(),
    getAllClinicAppointments({
      dateYmd: todayYmd,
      timeZone: settings.clinic_timezone,
    }),
  ]);

  const confirmedCount = todayAppts.filter((a) => a.status === "confirmed").length;
  const completedCount = todayAppts.filter((a) => a.status === "completed").length;
  const cancelledCount = todayAppts.filter((a) => a.status === "cancelled").length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#17324D]">{t("staffPortal.dashboardTitle")}</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {todayYmd} · {settings.clinic_timezone}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline">
            <Link href="/staff/walk-in">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t("nav.staff.walkIn")}</span>
            </Link>
          </Button>
          <Button asChild variant="teal">
            <Link href="/staff/appointments/new">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t("nav.staff.createAppointment")}</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">{t("staffPortal.totalToday")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#17324D]">{todayAppts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("staffPortal.confirmedCount")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-[#159A91]">{confirmedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("staffPortal.completedCount")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-emerald-700">{completedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#64748B]">
              {t("staffPortal.cancelledCount")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-red-700">{cancelledCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#17324D]">
          {t("staffPortal.dailyScheduleTitle")}
        </h2>
        <StaffAppointmentsClient
          appointments={todayAppts}
          timeZone={settings.clinic_timezone}
        />
      </div>
    </div>
  );
}
