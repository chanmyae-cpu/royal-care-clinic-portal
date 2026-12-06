"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { updateDoctorOwnProfileAction } from "@/features/doctors/actions";
import { useRouter } from "@/i18n/navigation";

export function DoctorProfileForm({
  initial,
}: {
  initial: {
    fullName: string;
    phone: string;
    qualificationEn: string;
    qualificationMy: string;
    bioEn: string;
    bioMy: string;
    consultationInfoEn: string;
    consultationInfoMy: string;
    isAvailable: boolean;
  };
}) {
  const t = useTranslations();
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateDoctorOwnProfileAction(form);
      if (!res.ok) {
        setErrorMsg(t("common.unexpectedError"));
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("doctorPortal.profileTitle")}</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("auth.fullNameLabel")}</Label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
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
              <Label>{t("doctorPortal.qualificationEnLabel")}</Label>
              <Input
                value={form.qualificationEn}
                onChange={(e) => setForm({ ...form, qualificationEn: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.qualificationMyLabel")}</Label>
              <Input
                value={form.qualificationMy}
                onChange={(e) => setForm({ ...form, qualificationMy: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.bioEnLabel")}</Label>
              <Textarea
                value={form.bioEn}
                onChange={(e) => setForm({ ...form, bioEn: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.bioMyLabel")}</Label>
              <Textarea
                value={form.bioMy}
                onChange={(e) => setForm({ ...form, bioMy: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.consultationInfoEnLabel")}</Label>
              <Textarea
                value={form.consultationInfoEn}
                onChange={(e) => setForm({ ...form, consultationInfoEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.consultationInfoMyLabel")}</Label>
              <Textarea
                value={form.consultationInfoMy}
                onChange={(e) => setForm({ ...form, consultationInfoMy: e.target.value })}
              />
            </div>
          </div>

          {saved && (
            <p className="text-sm font-medium text-[#15803D]">
              {t("patientPortal.profileUpdated")}
            </p>
          )}
          {errorMsg && <p className="text-sm font-medium text-[#B91C1C]">{errorMsg}</p>}

          <div className="flex justify-end">
            <Button type="submit" variant="teal" disabled={isPending}>
              {isPending ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}
