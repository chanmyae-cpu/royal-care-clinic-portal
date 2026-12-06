import { getTranslations, setRequestLocale } from "next-intl/server";
import { PatientAppointmentCard } from "@/components/patient/PatientAppointmentCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { getPatientAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function PatientHistoryPage({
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
  const past = appointments.filter(
    (a) => a.status !== "confirmed" || a.starts_at < nowIso
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("patientPortal.historyTitle")}</h1>
      {past.length === 0 ? (
        <EmptyState title={t("patientPortal.noHistory")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {past.map((appt) => (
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
