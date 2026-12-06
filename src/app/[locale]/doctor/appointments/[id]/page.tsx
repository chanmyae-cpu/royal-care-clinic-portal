import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppointmentById } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { formatClinicDateTime } from "@/lib/date-time/yangon";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";

export default async function DoctorAppointmentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const [t, appointment, settings] = await Promise.all([
    getTranslations(),
    getAppointmentById(id),
    getClinicSettings(),
  ]);

  // Strict server-side ownership enforcement: doctor cannot view another doctor's appointment
  if (!appointment || appointment.doctor_id !== session.doctorId) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#17324D]">
          {t("patientPortal.appointmentDetailsTitle")}
        </h1>
        <Button asChild variant="outline" size="sm">
          <Link href="/doctor/appointments">{t("common.back")}</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <p className="font-mono text-xs text-[#64748B]">{appointment.booking_reference}</p>
            <CardTitle className="mt-1">{appointment.patient?.full_name}</CardTitle>
            <p className="text-xs text-[#64748B]">{appointment.patient?.patient_reference}</p>
          </div>
          <StatusBadge status={appointment.status} />
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <span className="font-semibold text-[#17324D]">{t("booking.selectDate")}: </span>
            {formatClinicDateTime(appointment.starts_at, typedLocale, settings.clinic_timezone)} (
            {settings.clinic_timezone})
          </p>
          {appointment.patient?.phone && (
            <p>
              <span className="font-semibold text-[#17324D]">{t("auth.phoneLabel")}: </span>
              {appointment.patient.phone}
            </p>
          )}
          {appointment.reason && (
            <p>
              <span className="font-semibold text-[#17324D]">{t("booking.reasonLabel")}: </span>
              {appointment.reason}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
