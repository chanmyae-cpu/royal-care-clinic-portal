import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminDoctorsManager } from "@/components/admin/AdminDoctorsManager";
import { getPublicDoctors, getSpecialties } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function AdminDoctorsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const [t, doctors, specialties] = await Promise.all([
    getTranslations(),
    getPublicDoctors({ includeUnavailable: true, includeInactiveProfiles: true }),
    getSpecialties(true),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.doctorsTitle")}</h1>
      <AdminDoctorsManager doctors={doctors} specialties={specialties} />
    </div>
  );
}
