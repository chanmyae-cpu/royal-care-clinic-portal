import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/shared/EmptyState";
import { SlotBookingWidget } from "@/components/shared/SlotBookingWidget";
import { getClinicSettings, getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function PatientBookPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ doctorId?: string }>;
}) {
  const { locale } = await params;
  const { doctorId } = await searchParams;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["patient"]);
  const [t, doctors, settings] = await Promise.all([
    getTranslations(),
    getPublicDoctors(),
    getClinicSettings(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17324D]">{t("nav.patient.book")}</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {settings.appointment_duration_minutes} {t("common.minutesUnit")} · {settings.clinic_timezone}
        </p>
      </div>

      {doctors.length === 0 ? (
        <EmptyState title={t("public.noDoctorsFound")} />
      ) : (
        <SlotBookingWidget
          doctors={doctors}
          initialDoctorId={doctorId}
          timeZone={settings.clinic_timezone}
          advanceDays={settings.booking_advance_days}
        />
      )}
    </div>
  );
}
