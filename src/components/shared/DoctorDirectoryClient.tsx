"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search, Stethoscope } from "lucide-react";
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

            return (
              <Card key={doc.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Badge variant="teal">{specName}</Badge>
                    <Badge variant={doc.is_available ? "success" : "default"}>
                      {doc.is_available ? t("common.available") : t("common.unavailable")}
                    </Badge>
                  </div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Stethoscope className="h-4 w-4 text-[#159A91]" aria-hidden="true" />
                    <span>{doc.full_name}</span>
                  </CardTitle>
                  {qualification && (
                    <p className="text-xs font-medium text-[#C7A45D]">{qualification}</p>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="line-clamp-3 text-sm text-[#64748B]">{bio}</p>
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
