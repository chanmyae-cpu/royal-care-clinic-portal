import { getTranslations, setRequestLocale } from "next-intl/server";
import { DoctorDirectoryClient } from "@/components/shared/DoctorDirectoryClient";
import { getPublicDoctors, getSpecialties } from "@/features/clinic/queries";

export default async function DoctorsDirectoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ specialty?: string }>;
}) {
  const { locale } = await params;
  const { specialty } = await searchParams;
  setRequestLocale(locale);

  const [t, doctors, specialties] = await Promise.all([
    getTranslations("public"),
    getPublicDoctors({ includeUnavailable: true }),
    getSpecialties(),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold text-[#17324D]">{t("doctorsTitle")}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{t("doctorsSubtitle")}</p>
      </div>

      <DoctorDirectoryClient
        doctors={doctors}
        specialties={specialties}
        initialSpecialtyId={specialty ?? ""}
      />
    </div>
  );
}
