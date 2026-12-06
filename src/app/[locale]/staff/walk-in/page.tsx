import { getTranslations, setRequestLocale } from "next-intl/server";
import { StaffCreateBookingForm } from "@/components/staff/StaffCreateBookingForm";
import { getClinicSettings, getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function StaffWalkInPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["staff", "admin"]);
  const [t, settings, doctors] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    getPublicDoctors(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("staffPortal.walkInTitle")}</h1>
      <StaffCreateBookingForm
        mode="walk_in"
        doctors={doctors}
        timeZone={settings.clinic_timezone}
        advanceDays={settings.booking_advance_days}
      />
    </div>
  );
}
