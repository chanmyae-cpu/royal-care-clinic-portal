import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminSchedulesClient } from "@/components/admin/AdminSchedulesClient";
import { getPublicDoctors, getScheduleExceptionsForRange } from "@/features/clinic/queries";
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
  const [t, doctors, exceptions] = await Promise.all([
    getTranslations(),
    getPublicDoctors({ includeUnavailable: true, includeInactiveProfiles: true }),
    getScheduleExceptionsForRange(today, addDaysToYmd(today, 365)),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.schedulesTitle")}</h1>
      <AdminSchedulesClient doctors={doctors} exceptions={exceptions} />
    </div>
  );
}
