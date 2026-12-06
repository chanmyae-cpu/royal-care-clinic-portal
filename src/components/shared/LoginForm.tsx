"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { loginAction } from "@/features/authentication/actions";
import { Link, useRouter } from "@/i18n/navigation";
import { loginSchema } from "@/lib/validations/schemas";

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const t = useTranslations();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  function onSubmit(values: LoginValues) {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction(values);
      if (!result.ok || !result.data) {
        const key = result.errorMessage ?? "auth.invalidCredentials";
        setServerError(t.has(key) ? t(key) : key);
        return;
      }

      router.replace(result.data.redirectTo, { locale: result.data.preferredLanguage });
      router.refresh();
    });
  }

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{t("auth.loginTitle")}</CardTitle>
        <CardDescription>{t("auth.loginSubtitle")}</CardDescription>
      </CardHeader>
      <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">{t("auth.emailLabel")}</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder={t("auth.emailPlaceholder")}
              data-testid="login-email-input"
              {...register("email")}
            />
            {errors.email?.message && (
              <p className="text-xs text-[#B91C1C]">
                {t.has(errors.email.message) ? t(errors.email.message) : errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">{t("auth.passwordLabel")}</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder={t("auth.passwordPlaceholder")}
              data-testid="login-password-input"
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

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              data-testid="login-error-alert"
            >
              {serverError}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <Button
            type="submit"
            variant="teal"
            className="w-full"
            disabled={isPending}
            data-testid="login-submit-button"
          >
            {isPending ? t("auth.signingIn") : t("auth.signInButton")}
          </Button>
          <p className="text-center text-sm text-[#64748B]">
            {t("auth.noAccountPrompt")}{" "}
            <Link href="/register" className="font-semibold text-[#159A91] hover:underline">
              {t("auth.registerLink")}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
