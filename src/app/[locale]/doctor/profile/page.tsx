import { setRequestLocale } from "next-intl/server";
import { DoctorProfileForm } from "@/components/doctor/DoctorProfileForm";
import { getPublicDoctors } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function DoctorProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["doctor"]);
  const doctors = await getPublicDoctors({ includeUnavailable: true });
  const ownDoctor = doctors.find((d) => d.id === session.doctorId);
  if (!ownDoctor) return null;

  return (
    <DoctorProfileForm
      initial={{
        fullName: session.profile.full_name,
        phone: session.profile.phone ?? "",
        qualificationEn: ownDoctor.qualification_en,
        qualificationMy: ownDoctor.qualification_my,
        bioEn: ownDoctor.bio_en,
        bioMy: ownDoctor.bio_my,
        consultationInfoEn: ownDoctor.consultation_info_en,
        consultationInfoMy: ownDoctor.consultation_info_my,
        isAvailable: ownDoctor.is_available,
      }}
    />
  );
}
