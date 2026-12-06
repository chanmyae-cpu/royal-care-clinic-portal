import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaffAppointmentsClient } from "@/components/staff/StaffAppointmentsClient";
import { getAllClinicAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export default async function StaffCheckInPage({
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
  const [t, appointments] = await Promise.all([
    getTranslations(),
    getAllClinicAppointments({
      dateYmd: todayYmd,
      status: "confirmed",
      timeZone: settings.clinic_timezone,
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("staffPortal.checkInTitle")}</h1>
      <StaffAppointmentsClient
        appointments={appointments}
        timeZone={settings.clinic_timezone}
      />
    </div>
  );
}
