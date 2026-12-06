import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { getClinicSettings } from "@/features/clinic/queries";
import { getOptionalSession } from "@/lib/auth/session";
import { getDefaultPortalPath } from "@/lib/permissions/rbac";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;

  const [settings, session] = await Promise.all([
    getClinicSettings(),
    getOptionalSession(),
  ]);

  const clinicName = pickLocalizedText(
    typedLocale,
    settings.clinic_name_en,
    settings.clinic_name_my
  );
  const portalPath = session ? getDefaultPortalPath(session.profile.role) : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <PublicHeader clinicName={clinicName} authenticatedPortalPath={portalPath} />
      <main className="flex-1">{children}</main>
      <PublicFooter settings={settings} />
    </div>
  );
}
