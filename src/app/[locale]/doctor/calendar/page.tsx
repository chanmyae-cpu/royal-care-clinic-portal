import { getTranslations, setRequestLocale } from "next-intl/server";
import { AppointmentCalendarView } from "@/components/shared/AppointmentCalendarView";
import { getDoctorAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function DoctorCalendarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const [t, settings, appointments] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    session.doctorId ? getDoctorAppointments(session.doctorId) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("doctorPortal.calendarTitle")}</h1>
      <AppointmentCalendarView
        appointments={appointments}
        timeZone={settings.clinic_timezone}
        showDoctorColumn={false}
      />
    </div>
  );
}
