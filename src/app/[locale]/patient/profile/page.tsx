import { setRequestLocale } from "next-intl/server";
import { PatientProfileForm } from "@/components/patient/PatientProfileForm";
import { getOwnPatientRecord } from "@/features/patients/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function PatientProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["patient"]);
  const patient = await getOwnPatientRecord(session.userId);

  if (!patient) return null;

  return <PatientProfileForm patient={patient} />;
}
