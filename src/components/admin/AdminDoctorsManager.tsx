"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  adminCreateDoctorAction,
  adminToggleDoctorAvailabilityAction,
} from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type { LocaleCode, SpecialtyRow } from "@/types/database";
import { pickLocalizedText, type PublicDoctor } from "@/types/domain";

export function AdminDoctorsManager({
  doctors,
  specialties,
}: {
  doctors: PublicDoctor[];
  specialties: SpecialtyRow[];
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    specialtyId: specialties[0]?.id ?? "",
    qualificationEn: "",
    qualificationMy: "",
    bioEn: "",
    bioMy: "",
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminCreateDoctorAction(form);
      if (!res.ok) {
        const key = res.errorMessage ?? "common.unexpectedError";
        setErrorMsg(t.has(key) ? t(key) : key);
        return;
      }
      setSuccessMsg(t("common.active"));
      setForm({
        ...form,
        fullName: "",
        email: "",
        phone: "",
        password: "",
        qualificationEn: "",
        qualificationMy: "",
        bioEn: "",
        bioMy: "",
      });
      router.refresh();
    });
  }

  function handleToggle(doc: PublicDoctor) {
    startTransition(async () => {
      await adminToggleDoctorAvailabilityAction(doc.id, doc.profile_id, !doc.is_available);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.addDoctorTitle")}</CardTitle>
        </CardHeader>
        <form onSubmit={handleCreate}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t("auth.fullNameLabel")}</Label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.emailLabel")}</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.phoneLabel")}</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.passwordLabel")}</Label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("booking.selectSpecialty")}</Label>
                <Select
                  value={form.specialtyId}
                  onChange={(e) => setForm({ ...form, specialtyId: e.target.value })}
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLocalizedText(locale, s.name_en, s.name_my)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationEnLabel")}</Label>
                <Input
                  required
                  value={form.qualificationEn}
                  onChange={(e) => setForm({ ...form, qualificationEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationMyLabel")}</Label>
                <Input
                  required
                  value={form.qualificationMy}
                  onChange={(e) => setForm({ ...form, qualificationMy: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioEnLabel")}</Label>
                <Textarea
                  required
                  value={form.bioEn}
                  onChange={(e) => setForm({ ...form, bioEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioMyLabel")}</Label>
                <Textarea
                  required
                  value={form.bioMy}
                  onChange={(e) => setForm({ ...form, bioMy: e.target.value })}
                />
              </div>
            </div>

            {errorMsg && <p className="text-sm text-[#B91C1C]">{errorMsg}</p>}
            {successMsg && <p className="text-sm text-[#15803D]">{successMsg}</p>}

            <div className="flex justify-end">
              <Button type="submit" variant="teal" disabled={isPending}>
                {t("common.create")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {doctors.map((doc) => (
          <Card key={doc.id}>
            <CardContent className="flex items-center justify-between gap-4 p-5">
              <div>
                <p className="font-semibold text-[#17324D]">{doc.full_name}</p>
                <p className="text-xs text-[#64748B]">
                  {pickLocalizedText(locale, doc.specialty.name_en, doc.specialty.name_my)}
                </p>
                <Badge variant={doc.is_available ? "success" : "default"} className="mt-2">
                  {doc.is_available ? t("common.active") : t("common.inactive")}
                </Badge>
              </div>
              <Button
                type="button"
                variant={doc.is_available ? "outline" : "teal"}
                size="sm"
                disabled={isPending}
                onClick={() => handleToggle(doc)}
              >
                {doc.is_available
                  ? t("adminPortal.deactivateDoctor")
                  : t("adminPortal.activateDoctor")}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
