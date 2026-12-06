import { getTranslations, setRequestLocale } from "next-intl/server";
import { DoctorScheduleEditor } from "@/components/doctor/DoctorScheduleEditor";
import { getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function DoctorAvailabilityPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const [t, doctors] = await Promise.all([
    getTranslations(),
    getPublicDoctors({ includeUnavailable: true }),
  ]);

  const ownDoctor = doctors.find((d) => d.id === session.doctorId);
  if (!ownDoctor) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("doctorPortal.availabilityTitle")}</h1>
      <DoctorScheduleEditor
        doctorId={ownDoctor.id}
        initialSchedules={ownDoctor.schedules}
        initialIsAvailable={ownDoctor.is_available}
      />
    </div>
  );
}
