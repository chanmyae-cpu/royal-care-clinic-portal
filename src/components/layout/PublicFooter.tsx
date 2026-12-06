import { useLocale, useTranslations } from "next-intl";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { RoyalCareLogo } from "@/components/shared/RoyalCareLogo";
import { Link } from "@/i18n/navigation";
import type { ClinicSettingsRow, LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export function PublicFooter({ settings }: { settings: ClinicSettingsRow }) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();

  const clinicName = pickLocalizedText(locale, settings.clinic_name_en, settings.clinic_name_my);
  const address = pickLocalizedText(
    locale,
    settings.contact_address_en,
    settings.contact_address_my
  );

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div className="space-y-3">
            <RoyalCareLogo subtitle={clinicName} />
            <p className="text-sm text-[#64748B]">{t("common.clinicTagline")}</p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#159A91]/25 bg-[#159A91]/10 px-3 py-1 text-xs font-medium text-[#17324D]">
              <Clock className="h-3.5 w-3.5 text-[#159A91]" aria-hidden="true" />
              <span>
                {t("common.timezoneLabel")}: {settings.clinic_timezone}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <h4 className="font-semibold text-[#17324D]">{t("public.clinicInfoTitle")}</h4>
            <div className="flex items-start gap-2 text-[#64748B]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#159A91]" aria-hidden="true" />
              <span>{address || t("public.contactConfigurableHint")}</span>
            </div>
            {settings.contact_phone && (
              <div className="flex items-center gap-2 text-[#64748B]">
                <Phone className="h-4 w-4 shrink-0 text-[#159A91]" aria-hidden="true" />
                <span>{settings.contact_phone}</span>
              </div>
            )}
            {settings.contact_email && (
              <div className="flex items-center gap-2 text-[#64748B]">
                <Mail className="h-4 w-4 shrink-0 text-[#159A91]" aria-hidden="true" />
                <span>{settings.contact_email}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <h4 className="font-semibold text-[#17324D]">{t("nav.home")}</h4>
              <ul className="space-y-1.5 text-[#64748B]">
                <li>
                  <Link href="/doctors" className="hover:text-[#17324D]">
                    {t("nav.doctors")}
                  </Link>
                </li>
                <li>
                  <Link href="/specialties" className="hover:text-[#17324D]">
                    {t("nav.specialties")}
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#17324D]">
                    {t("nav.about")}
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[#17324D]">
                    {t("nav.contact")}
                  </Link>
                </li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-[#17324D]">{t("common.login")}</h4>
              <ul className="space-y-1.5 text-[#64748B]">
                <li>
                  <Link href="/login" className="hover:text-[#17324D]">
                    {t("common.login")}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-[#17324D]">
                    {t("common.register")}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-[#17324D]">
                    {t("nav.privacy")}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-[#17324D]">
                    {t("nav.terms")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6 text-xs text-[#64748B]">
          © {new Date().getFullYear()} {clinicName}
        </div>
      </div>
    </footer>
  );
}
