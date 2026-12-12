"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Globe, Search } from "lucide-react";
import { DoctorAvatar } from "@/components/shared/DoctorAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/EmptyState";
import { Link } from "@/i18n/navigation";
import type { LocaleCode, SpecialtyRow } from "@/types/database";
import { pickLocalizedText, type PublicDoctor } from "@/types/domain";

export function DoctorDirectoryClient({
  doctors,
  specialties,
  initialSpecialtyId = "",
}: {
  doctors: PublicDoctor[];
  specialties: SpecialtyRow[];
  initialSpecialtyId?: string;
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [specialtyId, setSpecialtyId] = useState(initialSpecialtyId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (specialtyId && doc.specialty_id !== specialtyId) return false;
      if (!q) return true;
      return (
        doc.full_name.toLowerCase().includes(q) ||
        doc.specialty.name_en.toLowerCase().includes(q) ||
        doc.specialty.name_my.toLowerCase().includes(q)
      );
    });
  }, [doctors, search, specialtyId]);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("public.searchDoctorsPlaceholder")}
            aria-label={t("public.searchDoctorsPlaceholder")}
            className="pl-9"
            data-testid="doctor-search-input"
          />
        </div>
        <Select
          value={specialtyId}
          onChange={(e) => setSpecialtyId(e.target.value)}
          aria-label={t("public.filterBySpecialty")}
          data-testid="specialty-filter-select"
        >
          <option value="">{t("public.allSpecialties")}</option>
          {specialties.map((spec) => (
            <option key={spec.id} value={spec.id}>
              {pickLocalizedText(locale, spec.name_en, spec.name_my)}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("public.noDoctorsFound")}
          action={
            (search || specialtyId) && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setSpecialtyId("");
                }}
              >
                {t("common.resetFilters")}
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => {
            const specName = pickLocalizedText(
              locale,
              doc.specialty.name_en,
              doc.specialty.name_my
            );
            const qualification = pickLocalizedText(
              locale,
              doc.qualification_en,
              doc.qualification_my
            );
            const bio = pickLocalizedText(locale, doc.bio_en, doc.bio_my);

            const activeDays = doc.schedules.filter((s) => s.is_active);

            return (
              <Card key={doc.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="teal">{specName}</Badge>
                    <Badge variant={doc.is_available ? "success" : "default"}>
                      {doc.is_available ? t("common.available") : t("common.unavailable")}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <DoctorAvatar fullName={doc.full_name} isAvailable={doc.is_available} />
                    <div className="min-w-0">
                      <CardTitle className="truncate text-lg">{doc.full_name}</CardTitle>
                      {qualification && (
                        <p className="truncate text-xs font-medium text-[#C7A45D]">
                          {qualification}
                        </p>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="line-clamp-3 text-sm text-[#64748B]">{bio}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-[#17324D]">
                      <Globe className="h-3 w-3 text-[#159A91]" aria-hidden="true" />
                      {doc.languages_spoken
                        .map((lang) => (lang === "my" ? t("common.myanmar") : t("common.english")))
                        .join(" · ")}
                    </span>
                    {activeDays.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#159A91]/10 px-2 py-0.5 font-medium text-[#159A91]">
                        <CalendarDays className="h-3 w-3" aria-hidden="true" />
                        {activeDays
                          .slice(0, 3)
                          .map((s) => t(`days.${s.day_of_week}`).slice(0, 3))
                          .join(", ")}
                        {activeDays.length > 3 ? ` +${activeDays.length - 3}` : ""}
                      </span>
                    )}
                  </div>
                </CardContent>
                <CardFooter>
                  <Button asChild variant="default" className="w-full">
                    <Link href={`/doctors/${doc.slug}`}>{t("public.viewProfile")}</Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
