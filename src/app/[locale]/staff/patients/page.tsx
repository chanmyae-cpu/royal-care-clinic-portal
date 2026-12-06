import { getTranslations, setRequestLocale } from "next-intl/server";
import { PatientSearchClient } from "@/components/staff/PatientSearchClient";
import { searchPatientsForOperations } from "@/features/patients/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function StaffPatientsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["staff", "admin"]);
  const [t, patients] = await Promise.all([
    getTranslations(),
    searchPatientsForOperations(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("staffPortal.patientSearchTitle")}</h1>
      <PatientSearchClient patients={patients} detailBasePath="/staff/patients" />
    </div>
  );
}
