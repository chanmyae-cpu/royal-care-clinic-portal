import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Calendar, Clock, Languages, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SlotBookingWidget } from "@/components/shared/SlotBookingWidget";
import { getClinicSettings, getDoctorBySlug } from "@/features/clinic/queries";
import { getOptionalSession } from "@/lib/auth/session";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function DoctorProfilePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const [t, doctor, settings, session] = await Promise.all([
    getTranslations(),
    getDoctorBySlug(slug),
    getClinicSettings(),
    getOptionalSession(),
  ]);

  if (!doctor) {
    notFound();
  }

  const specName = pickLocalizedText(
    typedLocale,
    doctor.specialty.name_en,
    doctor.specialty.name_my
  );
  const qualification = pickLocalizedText(
    typedLocale,
    doctor.qualification_en,
    doctor.qualification_my
  );
  const bio = pickLocalizedText(typedLocale, doctor.bio_en, doctor.bio_my);
  const consultationInfo = pickLocalizedText(
    typedLocale,
    doctor.consultation_info_en,
    doctor.consultation_info_my
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal">{specName}</Badge>
            <Badge variant={doctor.is_available ? "success" : "default"}>
              {doctor.is_available ? t("common.available") : t("common.unavailable")}
            </Badge>
          </div>
          <CardTitle className="flex items-center gap-2.5 text-2xl sm:text-3xl">
            <Stethoscope className="h-6 w-6 text-[#159A91]" aria-hidden="true" />
            <span>{doctor.full_name}</span>
          </CardTitle>
          {qualification && (
            <p className="text-sm font-medium text-[#C7A45D]">{qualification}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm leading-relaxed text-[#1E293B] sm:text-base">{bio}</p>

          {consultationInfo && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-[#64748B]">
              {consultationInfo}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm text-[#64748B]">
            <Languages className="h-4 w-4 text-[#159A91]" aria-hidden="true" />
            <span className="font-medium text-[#17324D]">{t("public.languagesLabel")}:</span>
            <span>{doctor.languages_spoken.map((l) => l.toUpperCase()).join(", ")}</span>
          </div>

          <div>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-[#17324D]">
              <Calendar className="h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <span>{t("public.doctorScheduleTitle")}</span>
            </h2>
            {doctor.schedules.filter((s) => s.is_active).length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("common.noData")}</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {doctor.schedules
                  .filter((s) => s.is_active)
                  .map((s) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <p className="font-semibold text-[#17324D]">
                        {t(`days.${s.day_of_week}`)}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                        <Clock className="h-3.5 w-3.5 text-[#159A91]" aria-hidden="true" />
                        <span>
                          {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                        </span>
                      </p>
                      {s.break_start && s.break_end && (
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {t("public.breakLabel")}: {s.break_start.slice(0, 5)} –{" "}
                          {s.break_end.slice(0, 5)}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {session?.profile.role === "patient" ? (
        <SlotBookingWidget
          doctors={[doctor]}
          initialDoctorId={doctor.id}
          timeZone={settings.clinic_timezone}
          advanceDays={settings.booking_advance_days}
        />
      ) : (
        <Card className="border-[#159A91]/30 bg-white">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-semibold text-[#17324D]">{t("public.bookWithDoctor")}</p>
              <p className="text-sm text-[#64748B]">{t("auth.loginSubtitle")}</p>
            </div>
            <div className="flex gap-2.5">
              <Button asChild variant="outline">
                <Link href="/login">{t("common.login")}</Link>
              </Button>
              <Button asChild variant="teal">
                <Link href="/register">{t("common.register")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
