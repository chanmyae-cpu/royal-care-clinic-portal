import { getTranslations, setRequestLocale } from "next-intl/server";
import { TimeOffManager } from "@/components/doctor/TimeOffManager";
import { getScheduleExceptionsForRange } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { addDaysToYmd, getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export default async function AdminSchedulesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const today = getTodayYmdInTimeZone();
  const [t, exceptions] = await Promise.all([
    getTranslations(),
    getScheduleExceptionsForRange(today, addDaysToYmd(today, 365)),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.schedulesTitle")}</h1>
      <TimeOffManager
        doctorId={null}
        exceptions={exceptions}
        allowClinicClosure
      />
    </div>
  );
}
