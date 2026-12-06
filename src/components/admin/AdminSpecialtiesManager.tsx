"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { upsertSpecialtyAction } from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type { LocaleCode, SpecialtyRow } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export function AdminSpecialtiesManager({ specialties }: { specialties: SpecialtyRow[] }) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();

  const [form, setForm] = useState({
    slug: "",
    nameEn: "",
    nameMy: "",
    descriptionEn: "",
    descriptionMy: "",
    iconName: "stethoscope",
    isActive: true,
    sortOrder: 10,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await upsertSpecialtyAction(form);
      if (!res.ok) {
        const firstErr = Object.values(res.fieldErrors ?? {})[0] ?? res.errorMessage;
        setErrorMsg(firstErr && t.has(firstErr) ? t(firstErr) : t("common.unexpectedError"));
        return;
      }
      setForm({
        slug: "",
        nameEn: "",
        nameMy: "",
        descriptionEn: "",
        descriptionMy: "",
        iconName: "stethoscope",
        isActive: true,
        sortOrder: 10,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.addSpecialtyTitle")}</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t("adminPortal.slugLabel")}</Label>
                <Input
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="internal-medicine"
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("adminPortal.nameEnLabel")}</Label>
                <Input
                  required
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("adminPortal.nameMyLabel")}</Label>
                <Input
                  required
                  value={form.nameMy}
                  onChange={(e) => setForm({ ...form, nameMy: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("adminPortal.descEnLabel")}</Label>
                <Textarea
                  required
                  value={form.descriptionEn}
                  onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("adminPortal.descMyLabel")}</Label>
                <Textarea
                  required
                  value={form.descriptionMy}
                  onChange={(e) => setForm({ ...form, descriptionMy: e.target.value })}
                />
              </div>
            </div>
            {errorMsg && <p className="text-sm text-[#B91C1C]">{errorMsg}</p>}
            <div className="flex justify-end">
              <Button type="submit" variant="teal" disabled={isPending}>
                {t("common.save")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {specialties.map((s) => (
          <Card key={s.id}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {pickLocalizedText(locale, s.name_en, s.name_my)}
                </CardTitle>
                <Badge variant={s.is_active ? "success" : "default"}>
                  {s.is_active ? t("common.active") : t("common.inactive")}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-mono text-[#64748B]">{s.slug}</p>
              <p className="mt-2 text-sm text-[#64748B]">
                {pickLocalizedText(locale, s.description_en, s.description_my)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
