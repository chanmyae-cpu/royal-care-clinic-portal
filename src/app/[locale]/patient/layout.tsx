import { PortalShell } from "@/components/layout/PortalShell";
import { getUserNotifications } from "@/features/notifications/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function PatientPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  const session = await requireRole(typedLocale, ["patient"]);
  const notifications = await getUserNotifications(session.userId);
  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <PortalShell
      role="patient"
      userId={session.userId}
      fullName={session.profile.full_name}
      unreadNotificationsCount={unread}
    >
      {children}
    </PortalShell>
  );
}
