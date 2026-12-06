"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { registerPatientAction } from "@/features/authentication/actions";
import { Link, useRouter } from "@/i18n/navigation";
import { registerPatientSchema } from "@/lib/validations/schemas";
import type { LocaleCode } from "@/types/database";

type RegisterInput = z.input<typeof registerPatientSchema>;

export function RegisterForm() {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerPatientSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      preferredLanguage: locale,
    },
  });

  function onSubmit(values: RegisterInput) {
    setServerError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const result = await registerPatientAction(values);
      if (!result.ok || !result.data) {
        const key = result.errorMessage ?? "common.unexpectedError";
        setServerError(t.has(key) ? t(key) : key);
        return;
      }

      if (result.data.needsEmailConfirmation) {
        setSuccessMsg(t("auth.registrationSuccess"));
        return;
      }

      router.replace(result.data.redirectTo, {
        locale: (values.preferredLanguage ?? locale) as LocaleCode,
      });
      router.refresh();
    });
  }

  return (
    <Card className="w-full max-w-lg shadow-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{t("auth.registerTitle")}</CardTitle>
        <CardDescription>{t("auth.registerSubtitle")}</CardDescription>
      </CardHeader>
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-[#64748B]">
            {t("auth.patientOnlyNote")}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-fullname">{t("auth.fullNameLabel")}</Label>
            <Input
              id="reg-fullname"
              placeholder={t("auth.fullNamePlaceholder")}
              data-testid="register-fullname-input"
              {...register("fullName")}
            />
            {errors.fullName?.message && (
              <p className="text-xs text-[#B91C1C]">
                {t.has(errors.fullName.message)
                  ? t(errors.fullName.message)
                  : errors.fullName.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reg-email">{t("auth.emailLabel")}</Label>
              <Input
                id="reg-email"
                type="email"
                placeholder={t("auth.emailPlaceholder")}
                data-testid="register-email-input"
                {...register("email")}
              />
              {errors.email?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.email.message) ? t(errors.email.message) : errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-phone">{t("auth.phoneLabel")}</Label>
              <Input
                id="reg-phone"
                type="tel"
                placeholder={t("auth.phonePlaceholder")}
                data-testid="register-phone-input"
                {...register("phone")}
              />
              {errors.phone?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.phone.message) ? t(errors.phone.message) : errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-language">{t("auth.preferredLanguageLabel")}</Label>
            <Select id="reg-language" {...register("preferredLanguage")}>
              <option value="en">English (EN)</option>
              <option value="my">မြန်မာ (Myanmar Unicode)</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reg-password">{t("auth.passwordLabel")}</Label>
              <Input
                id="reg-password"
                type="password"
                placeholder={t("auth.passwordPlaceholder")}
                data-testid="register-password-input"
                {...register("password")}
              />
              {errors.password?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.password.message)
                    ? t(errors.password.message)
                    : errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm-password">{t("auth.confirmPasswordLabel")}</Label>
              <Input
                id="reg-confirm-password"
                type="password"
                data-testid="register-confirm-input"
                {...register("confirmPassword")}
              />
              {errors.confirmPassword?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.confirmPassword.message)
                    ? t(errors.confirmPassword.message)
                    : errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {serverError}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            >
              {successMsg}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <Button
            type="submit"
            variant="teal"
            className="w-full"
            disabled={isPending}
            data-testid="register-submit-button"
          >
            {isPending ? t("auth.creatingAccount") : t("auth.createAccountButton")}
          </Button>
          <p className="text-center text-sm text-[#64748B]">
            {t("auth.haveAccountPrompt")}{" "}
            <Link href="/login" className="font-semibold text-[#159A91] hover:underline">
              {t("auth.loginLink")}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
