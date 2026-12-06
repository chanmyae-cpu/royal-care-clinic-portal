import { PortalShell } from "@/components/layout/PortalShell";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function DoctorPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  const session = await requireRole(typedLocale, ["doctor"]);

  return (
    <PortalShell
      role="doctor"
      userId={session.userId}
      fullName={session.profile.full_name}
    >
      {children}
    </PortalShell>
  );
}
