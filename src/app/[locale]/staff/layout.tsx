import { PortalShell } from "@/components/layout/PortalShell";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function StaffPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  const session = await requireRole(typedLocale, ["staff", "admin"]);

  return (
    <PortalShell
      role={session.profile.role}
      userId={session.userId}
      fullName={session.profile.full_name}
    >
      {children}
    </PortalShell>
  );
}
