import { getTranslations, setRequestLocale } from "next-intl/server";
import { NotificationsListClient } from "@/components/patient/NotificationsListClient";
import { getClinicSettings } from "@/features/clinic/queries";
import { getUserNotifications } from "@/features/notifications/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function PatientNotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["patient"]);
  const [t, notifications, settings] = await Promise.all([
    getTranslations(),
    getUserNotifications(session.userId),
    getClinicSettings(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("patientPortal.notificationsTitle")}</h1>
      <NotificationsListClient
        notifications={notifications}
        timeZone={settings.clinic_timezone}
      />
    </div>
  );
}
