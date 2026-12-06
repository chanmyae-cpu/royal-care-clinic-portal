import { getTranslations, setRequestLocale } from "next-intl/server";
import { TimeOffManager } from "@/components/doctor/TimeOffManager";
import { getScheduleExceptionsForRange } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { addDaysToYmd, getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export default async function DoctorTimeOffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const today = getTodayYmdInTimeZone();
  const [t, exceptions] = await Promise.all([
    getTranslations(),
    session.doctorId
      ? getScheduleExceptionsForRange(today, addDaysToYmd(today, 180), session.doctorId)
      : Promise.resolve([]),
  ]);

  const ownExceptions = exceptions.filter((e) => e.doctor_id === session.doctorId);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("doctorPortal.timeOffTitle")}</h1>
      <TimeOffManager doctorId={session.doctorId} exceptions={ownExceptions} />
    </div>
  );
}
