import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaffCreateBookingForm } from "@/components/staff/StaffCreateBookingForm";
import { getClinicSettings, getPublicDoctors } from "@/features/clinic/queries";
import { searchPatientsForOperations } from "@/features/patients/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function StaffCreateAppointmentPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["staff", "admin"]);
  const [t, settings, doctors, patients] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    getPublicDoctors(),
    searchPatientsForOperations(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">
        {t("staffPortal.createAppointmentTitle")}
      </h1>
      <StaffCreateBookingForm
        mode="existing"
        doctors={doctors}
        patients={patients}
        timeZone={settings.clinic_timezone}
        advanceDays={settings.booking_advance_days}
      />
    </div>
  );
}
