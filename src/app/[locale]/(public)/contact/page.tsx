import { getTranslations, setRequestLocale } from "next-intl/server";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getClinicSettings } from "@/features/clinic/queries";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const [t, settings] = await Promise.all([getTranslations(), getClinicSettings()]);
  const address = pickLocalizedText(
    typedLocale,
    settings.contact_address_en,
    settings.contact_address_my
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold text-[#17324D]">{t("public.contactTitle")}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{t("public.contactSubtitle")}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("public.clinicInfoTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#17324D]">{t("public.addressLabel")}</p>
                <p className="text-[#64748B]">{address || t("public.contactConfigurableHint")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#17324D]">{t("public.phoneLabel")}</p>
                <p className="text-[#64748B]">{settings.contact_phone || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#17324D]">{t("public.emailLabel")}</p>
                <p className="text-[#64748B]">{settings.contact_email || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#17324D]">{t("common.timezoneLabel")}</p>
                <p className="text-[#64748B]">{settings.clinic_timezone}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("public.openingHoursLabel")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-slate-100">
              {(
                [
                  ["days.1", settings.clinic_opening_hours.monday],
                  ["days.2", settings.clinic_opening_hours.tuesday],
                  ["days.3", settings.clinic_opening_hours.wednesday],
                  ["days.4", settings.clinic_opening_hours.thursday],
                  ["days.5", settings.clinic_opening_hours.friday],
                  ["days.6", settings.clinic_opening_hours.saturday],
                  ["days.0", settings.clinic_opening_hours.sunday],
                ] as const
              ).map(([dayKey, entry]) => (
                <div key={dayKey} className="flex justify-between py-2.5 text-sm">
                  <dt className="font-medium text-[#1E293B]">{t(dayKey)}</dt>
                  <dd className="text-[#64748B]">
                    {entry.closed || !entry.open || !entry.close
                      ? t("public.closedLabel")
                      : `${entry.open} – ${entry.close}`}
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
