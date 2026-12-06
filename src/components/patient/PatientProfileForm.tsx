"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { updatePatientProfileAction } from "@/features/patients/actions";
import type { PatientWithProfile } from "@/features/patients/queries";
import { useRouter } from "@/i18n/navigation";
import { updateProfileSchema } from "@/lib/validations/schemas";
import type { LocaleCode } from "@/types/database";

type ProfileValues = z.infer<typeof updateProfileSchema>;

export function PatientProfileForm({ patient }: { patient: PatientWithProfile }) {
  const t = useTranslations();
  const router = useRouter();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: patient.profile.full_name,
      phone: patient.profile.phone ?? "",
      preferredLanguage: patient.profile.preferred_language,
      dateOfBirth: patient.date_of_birth ?? "",
      emergencyContactName: patient.emergency_contact_name ?? "",
      emergencyContactPhone: patient.emergency_contact_phone ?? "",
    },
  });

  function onSubmit(values: ProfileValues) {
    setSavedMsg(null);
    setErrorMsg(null);
    startTransition(async () => {
      const result = await updatePatientProfileAction(values);
      if (!result.ok) {
        setErrorMsg(t("common.unexpectedError"));
        return;
      }
      setSavedMsg(t("patientPortal.profileUpdated"));
      router.replace("/patient/profile", {
        locale: values.preferredLanguage as LocaleCode,
      });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("patientPortal.profileTitle")}</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <span className="text-[#64748B]">{t("patientPortal.patientRefLabel")}: </span>
            <span className="font-mono font-semibold text-[#17324D]">
              {patient.patient_reference}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pat-fullname">{t("auth.fullNameLabel")}</Label>
              <Input id="pat-fullname" {...register("fullName")} />
              {errors.fullName?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.fullName.message)
                    ? t(errors.fullName.message)
                    : errors.fullName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pat-phone">{t("auth.phoneLabel")}</Label>
              <Input id="pat-phone" {...register("phone")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pat-dob">{t("patientPortal.dobLabel")}</Label>
              <Input id="pat-dob" type="date" {...register("dateOfBirth")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pat-lang">{t("auth.preferredLanguageLabel")}</Label>
              <Select id="pat-lang" {...register("preferredLanguage")}>
                <option value="en">English (EN)</option>
                <option value="my">မြန်မာ</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pat-em-name">{t("patientPortal.emergencyNameLabel")}</Label>
              <Input id="pat-em-name" {...register("emergencyContactName")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pat-em-phone">{t("patientPortal.emergencyPhoneLabel")}</Label>
              <Input id="pat-em-phone" {...register("emergencyContactPhone")} />
            </div>
          </div>

          {errorMsg && (
            <p className="text-sm font-medium text-[#B91C1C]">{errorMsg}</p>
          )}
          {savedMsg && (
            <p className="text-sm font-medium text-[#15803D]">{savedMsg}</p>
          )}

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
