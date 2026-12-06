import { getTranslations, setRequestLocale } from "next-intl/server";
import { PatientAppointmentCard } from "@/components/patient/PatientAppointmentCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { getPatientAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";

export default async function PatientUpcomingAppointmentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["patient"]);
  const [t, settings, appointments] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    session.patientId ? getPatientAppointments(session.patientId) : Promise.resolve([]),
  ]);

  const nowIso = new Date().toISOString();
  const upcoming = appointments
    .filter((a) => a.status === "confirmed" && a.starts_at >= nowIso)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#17324D]">{t("patientPortal.upcomingTitle")}</h1>
        <Button asChild variant="teal">
          <Link href="/patient/book">{t("public.bookCta")}</Link>
        </Button>
      </div>

      {upcoming.length === 0 ? (
        <EmptyState
          title={t("patientPortal.noUpcoming")}
          action={
            <Button asChild variant="teal">
              <Link href="/patient/book">{t("public.bookCta")}</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {upcoming.map((appt) => (
            <PatientAppointmentCard
              key={appt.id}
              appointment={appt}
              timeZone={settings.clinic_timezone}
              cancellationDeadlineHours={settings.cancellation_deadline_hours}
              advanceDays={settings.booking_advance_days}
            />
          ))}
        </div>
      )}
    </div>
  );
}
