import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, CalendarCheck2, Clock, Globe, ShieldCheck, Stethoscope } from "lucide-react";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { getClinicSettings, getPublicDoctors, getSpecialties } from "@/features/clinic/queries";
import { getOptionalSession } from "@/lib/auth/session";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const [t, settings, specialties, doctors, session] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    getSpecialties(),
    getPublicDoctors(),
    getOptionalSession(),
  ]);

  const featuredDoctors = doctors.slice(0, 3);
  const clinicName = pickLocalizedText(
    typedLocale,
    settings.clinic_name_en,
    settings.clinic_name_my
  );
  const bookHref = session?.profile.role === "patient" ? "/patient/book" : "/doctors";

  const openingRows = [
    ["monday", settings.clinic_opening_hours.monday],
    ["tuesday", settings.clinic_opening_hours.tuesday],
    ["wednesday", settings.clinic_opening_hours.wednesday],
    ["thursday", settings.clinic_opening_hours.thursday],
    ["friday", settings.clinic_opening_hours.friday],
    ["saturday", settings.clinic_opening_hours.saturday],
    ["sunday", settings.clinic_opening_hours.sunday],
  ] as const;

  const dayKeyMap: Record<string, string> = {
    sunday: "days.0",
    monday: "days.1",
    tuesday: "days.2",
    wednesday: "days.3",
    thursday: "days.4",
    friday: "days.5",
    saturday: "days.6",
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="gold" className="gap-1.5 px-3 py-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("public.heroBadge")}</span>
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-[#17324D] sm:text-4xl lg:text-5xl">
              {t("public.heroTitle")}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#64748B] sm:text-lg">
              {t("public.heroSubtitle")}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild variant="teal" size="lg" data-testid="hero-book-cta">
                <Link href={bookHref}>
                  {t("public.bookCta")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/doctors">{t("public.browseDoctorsCta")}</Link>
              </Button>
            </div>

            <div className="grid gap-3 pt-3 sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#17324D]">
                <Clock className="h-4 w-4 shrink-0 text-[#159A91]" aria-hidden="true" />
                <span>{t("public.heroFeatureSlots")}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#17324D]">
                <Globe className="h-4 w-4 shrink-0 text-[#159A91]" aria-hidden="true" />
                <span>{t("public.heroFeatureBilingual")}</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#17324D]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#C7A45D]" aria-hidden="true" />
                <span>{t("public.heroFeatureSecure")}</span>
              </div>
            </div>

            {specialties.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  {t("public.quickSpecialtiesLabel")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {specialties.slice(0, 5).map((spec) => (
                    <Link
                      key={spec.id}
                      href={`/doctors?specialty=${spec.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-[#17324D] transition-colors hover:border-[#159A91] hover:bg-[#159A91]/5 hover:text-[#159A91]"
                    >
                      <Stethoscope className="h-3 w-3 text-[#159A91]" aria-hidden="true" />
                      <span>{pickLocalizedText(typedLocale, spec.name_en, spec.name_my)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <Card className="border-[#17324D]/15 bg-[#17324D] text-white shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C7A45D]">
                    {clinicName}
                  </span>
                  <ShieldCheck className="h-5 w-5 text-[#159A91]" aria-hidden="true" />
                </div>
                <CardTitle className="text-xl text-white">{t("public.howItWorksTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg bg-white/10 p-3.5">
                  <p className="text-sm font-semibold text-white">1. {t("public.step1Title")}</p>
                  <p className="mt-1 text-xs text-slate-200">{t("public.step1Desc")}</p>
                </div>
                <div className="rounded-lg bg-white/10 p-3.5">
                  <p className="text-sm font-semibold text-white">2. {t("public.step2Title")}</p>
                  <p className="mt-1 text-xs text-slate-200">{t("public.step2Desc")}</p>
                </div>
                <div className="rounded-lg bg-white/10 p-3.5">
                  <p className="text-sm font-semibold text-white">3. {t("public.step3Title")}</p>
                  <p className="mt-1 text-xs text-slate-200">{t("public.step3Desc")}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Medical Specialties */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#17324D]">{t("public.specialtiesTitle")}</h2>
            <p className="mt-1 text-sm text-[#64748B]">{t("public.specialtiesSubtitle")}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/specialties">{t("nav.specialties")}</Link>
          </Button>
        </div>

        {specialties.length === 0 ? (
          <EmptyState title={t("public.noSpecialtiesFound")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {specialties.map((spec) => (
              <Link key={spec.id} href={`/doctors?specialty=${spec.id}`} className="group">
                <Card className="h-full transition-all group-hover:border-[#159A91] group-hover:shadow-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Stethoscope className="h-4 w-4 text-[#159A91]" aria-hidden="true" />
                      <span>{pickLocalizedText(typedLocale, spec.name_en, spec.name_my)}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-[#64748B]">
                      {pickLocalizedText(typedLocale, spec.description_en, spec.description_my)}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Doctors */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#17324D]">{t("public.doctorsTitle")}</h2>
            <p className="mt-1 text-sm text-[#64748B]">{t("public.doctorsSubtitle")}</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/doctors">{t("public.browseDoctorsCta")}</Link>
          </Button>
        </div>

        {featuredDoctors.length === 0 ? (
          <EmptyState title={t("public.noDoctorsFound")} />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {featuredDoctors.map((doc) => {
              const activeDays = doc.schedules.filter((s) => s.is_active);
              return (
                <Card
                  key={doc.id}
                  className="flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <CardHeader>
                    <div className="flex items-start gap-3.5">
                      <DoctorAvatar fullName={doc.full_name} isAvailable={doc.is_available} />
                      <div className="min-w-0 flex-1">
                        <Badge variant="teal" className="w-fit">
                          {pickLocalizedText(
                            typedLocale,
                            doc.specialty.name_en,
                            doc.specialty.name_my
                          )}
                        </Badge>
                        <CardTitle className="mt-1.5 truncate text-lg">{doc.full_name}</CardTitle>
                        <p className="text-xs font-medium text-[#C7A45D]">
                          {pickLocalizedText(typedLocale, doc.qualification_en, doc.qualification_my)}
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="line-clamp-3 text-sm text-[#64748B]">
                      {pickLocalizedText(typedLocale, doc.bio_en, doc.bio_my)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {doc.languages_spoken.map((lang) => (
                        <span
                          key={lang}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-[#17324D]"
                        >
                          {lang === "my" ? t("common.myanmar") : t("common.english")}
                        </span>
                      ))}
                      {activeDays.length > 0 && (
                        <span className="rounded-md bg-[#159A91]/10 px-2 py-0.5 font-medium text-[#159A91]">
                          {activeDays.length} {t("common.daysUnit")}
                        </span>
                      )}
                    </div>
                    <Button asChild variant="default" className="w-full">
                      <Link href={`/doctors/${doc.slug}`}>{t("public.viewProfile")}</Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Clinic Information & Opening Hours */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck2 className="h-5 w-5 text-[#159A91]" aria-hidden="true" />
              <span>{t("public.clinicInfoTitle")}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#17324D]">
                {t("public.openingHoursLabel")} ({settings.clinic_timezone})
              </h3>
              <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50">
                {openingRows.map(([day, entry]) => (
                  <div key={day} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <dt className="font-medium text-[#1E293B]">{t(dayKeyMap[day]!)}</dt>
                    <dd className="text-[#64748B]">
                      {entry.closed || !entry.open || !entry.close
                        ? t("public.closedLabel")
                        : `${entry.open} – ${entry.close}`}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                <p className="text-xs font-semibold uppercase text-[#64748B]">
                  {t("public.addressLabel")}
                </p>
                <p className="mt-1 text-sm text-[#17324D]">
                  {pickLocalizedText(
                    typedLocale,
                    settings.contact_address_en,
                    settings.contact_address_my
                  ) || t("public.contactConfigurableHint")}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    {t("public.phoneLabel")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#17324D]">
                    {settings.contact_phone || "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                  <p className="text-xs font-semibold uppercase text-[#64748B]">
                    {t("public.emailLabel")}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#17324D]">
                    {settings.contact_email || "—"}
                  </p>
                </div>
              </div>
              <Button asChild variant="teal" className="w-full sm:w-auto">
                <Link href="/contact">{t("nav.contact")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
