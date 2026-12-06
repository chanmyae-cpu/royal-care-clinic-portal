import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminSpecialtiesManager } from "@/components/admin/AdminSpecialtiesManager";
import { getSpecialties } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function AdminSpecialtiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const [t, specialties] = await Promise.all([getTranslations(), getSpecialties(true)]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.specialtiesTitle")}</h1>
      <AdminSpecialtiesManager specialties={specialties} />
    </div>
  );
}
