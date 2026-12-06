"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { acceptInvitationAction } from "@/features/authentication/actions";
import { Link } from "@/i18n/navigation";
import { acceptInvitationSchema } from "@/lib/validations/schemas";
import type { LocaleCode } from "@/types/database";

type InviteInput = z.input<typeof acceptInvitationSchema>;

export function AcceptInviteForm({ token }: { token: string }) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const [serverError, setServerError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<InviteInput>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: {
      token,
      phone: "",
      password: "",
      confirmPassword: "",
      preferredLanguage: locale,
    },
  });

  function onSubmit(values: InviteInput) {
    setServerError(null);
    startTransition(async () => {
      const result = await acceptInvitationAction(values);
      if (!result.ok) {
        const key = result.errorMessage ?? "auth.inviteInvalid";
        setServerError(t.has(key) ? t(key) : key);
        return;
      }
      setActivated(true);
    });
  }

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{t("auth.inviteTitle")}</CardTitle>
        <CardDescription>{t("auth.inviteSubtitle")}</CardDescription>
      </CardHeader>
      {activated ? (
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {t("auth.inviteSuccess")}
          </div>
          <Button asChild variant="teal" className="w-full">
            <Link href="/login">{t("auth.signInButton")}</Link>
          </Button>
        </CardContent>
      ) : (
        <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-4">
            <input type="hidden" {...register("token")} />
            <div className="space-y-1.5">
              <Label htmlFor="invite-phone">{t("auth.phoneLabel")}</Label>
              <Input id="invite-phone" {...register("phone")} placeholder={t("auth.phonePlaceholder")} />
              {errors.phone?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.phone.message) ? t(errors.phone.message) : errors.phone.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-lang">{t("auth.preferredLanguageLabel")}</Label>
              <Select id="invite-lang" {...register("preferredLanguage")}>
                <option value="en">English (EN)</option>
                <option value="my">မြန်မာ (Myanmar Unicode)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-pass">{t("auth.passwordLabel")}</Label>
              <Input id="invite-pass" type="password" {...register("password")} />
              {errors.password?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.password.message) ? t(errors.password.message) : errors.password.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-confirm">{t("auth.confirmPasswordLabel")}</Label>
              <Input id="invite-confirm" type="password" {...register("confirmPassword")} />
              {errors.confirmPassword?.message && (
                <p className="text-xs text-[#B91C1C]">
                  {t.has(errors.confirmPassword.message)
                    ? t(errors.confirmPassword.message)
                    : errors.confirmPassword.message}
                </p>
              )}
            </div>
            {serverError && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {serverError}
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button type="submit" variant="teal" className="w-full" disabled={isPending}>
              {t("auth.activateInviteButton")}
            </Button>
          </CardFooter>
        </form>
      )}
    </Card>
  );
}
