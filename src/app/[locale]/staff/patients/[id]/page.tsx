import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AppointmentCalendarView } from "@/components/shared/AppointmentCalendarView";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPatientAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { getPatientByIdForOperations } from "@/features/patients/queries";
import { requireRole } from "@/lib/auth/guards";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";

export default async function StaffPatientDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["staff", "admin"]);
  const [t, patient, appointments, settings] = await Promise.all([
    getTranslations(),
    getPatientByIdForOperations(id),
    getPatientAppointments(id),
    getClinicSettings(),
  ]);

  if (!patient) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#17324D]">
          {t("staffPortal.patientDetailsTitle")}
        </h1>
        <Button asChild variant="outline" size="sm">
          <Link href="/staff/patients">{t("common.back")}</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{patient.profile.full_name}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#64748B]">{t("patientPortal.patientRefLabel")}</p>
            <p className="font-mono font-semibold text-[#17324D]">{patient.patient_reference}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">{t("auth.phoneLabel")}</p>
            <p>{patient.profile.phone || "—"}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">{t("auth.emailLabel")}</p>
            <p>{patient.profile.email}</p>
          </div>
        </CardContent>
      </Card>

      <AppointmentCalendarView
        appointments={appointments}
        timeZone={settings.clinic_timezone}
        showPatientColumn={false}
      />
    </div>
  );
}
