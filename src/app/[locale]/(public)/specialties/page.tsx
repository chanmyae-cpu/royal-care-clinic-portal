import { getTranslations, setRequestLocale } from "next-intl/server";
import { Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { getSpecialties } from "@/features/clinic/queries";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function SpecialtiesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const [t, specialties] = await Promise.all([getTranslations(), getSpecialties()]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold text-[#17324D]">{t("public.specialtiesTitle")}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{t("public.specialtiesSubtitle")}</p>
      </div>

      {specialties.length === 0 ? (
        <EmptyState title={t("public.noSpecialtiesFound")} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {specialties.map((spec) => (
            <Card key={spec.id} className="flex flex-col justify-between">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-[#159A91]" aria-hidden="true" />
                  <span>{pickLocalizedText(typedLocale, spec.name_en, spec.name_my)}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#64748B]">
                  {pickLocalizedText(typedLocale, spec.description_en, spec.description_my)}
                </p>
              </CardContent>
              <CardFooter>
                <Button asChild variant="outline" className="w-full">
                  <Link href={`/doctors?specialty=${spec.id}`}>
                    {t("public.browseDoctorsCta")}
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
