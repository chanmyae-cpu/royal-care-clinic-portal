import { setRequestLocale } from "next-intl/server";
import { AdminSettingsForm } from "@/components/admin/AdminSettingsForm";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const settings = await getClinicSettings();

  return <AdminSettingsForm settings={settings} />;
}
