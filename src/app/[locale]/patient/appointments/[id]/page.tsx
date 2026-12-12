import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PatientAppointmentCard } from "@/components/patient/PatientAppointmentCard";
import { PrintableAppointmentSlip } from "@/components/shared/PrintableAppointmentSlip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppointmentById } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function PatientAppointmentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["patient"]);
  const [t, appointment, settings] = await Promise.all([
    getTranslations(),
    getAppointmentById(id),
    getClinicSettings(),
  ]);

  if (!appointment || appointment.patient_id !== session.patientId) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#17324D]">
          {t("patientPortal.appointmentDetailsTitle")}
        </h1>
        <Button asChild variant="outline" size="sm">
          <Link href="/patient/appointments">{t("common.back")}</Link>
        </Button>
      </div>

      <PatientAppointmentCard
        appointment={appointment}
        timeZone={settings.clinic_timezone}
        cancellationDeadlineHours={settings.cancellation_deadline_hours}
        advanceDays={settings.booking_advance_days}
      />

      <PrintableAppointmentSlip
        bookingReference={appointment.booking_reference}
        startsAt={appointment.starts_at}
        endsAt={appointment.ends_at}
        status={appointment.status}
        timeZone={settings.clinic_timezone}
        doctorName={appointment.doctor?.full_name}
        specialtyName={
          appointment.doctor
            ? pickLocalizedText(
                typedLocale,
                appointment.doctor.specialty_name_en,
                appointment.doctor.specialty_name_my
              )
            : undefined
        }
        patientName={appointment.patient?.full_name ?? session.profile.full_name}
        patientReference={appointment.patient?.patient_reference ?? session.patientReference ?? undefined}
        clinicAddress={pickLocalizedText(
          typedLocale,
          settings.contact_address_en,
          settings.contact_address_my
        )}
        clinicPhone={settings.contact_phone || undefined}
      />

      {(appointment.reason || appointment.cancellation_reason) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("booking.reasonLabel")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[#64748B]">
            {appointment.reason && <p>{appointment.reason}</p>}
            {appointment.cancellation_reason && (
              <p className="text-[#B91C1C]">
                {t("booking.cancelReasonLabel")}: {appointment.cancellation_reason}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
