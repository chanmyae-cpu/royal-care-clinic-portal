"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { updatePreferredLanguageAction } from "@/features/authentication/actions";
import { cn } from "@/lib/utils/cn";
import type { LocaleCode } from "@/types/database";

interface LanguageSwitcherProps {
  persistToProfile?: boolean;
  className?: string;
}

export function LanguageSwitcher({
  persistToProfile = false,
  className,
}: LanguageSwitcherProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSwitch(nextLocale: LocaleCode) {
    if (nextLocale === locale) return;

    startTransition(async () => {
      if (persistToProfile) {
        await updatePreferredLanguageAction(nextLocale).catch(() => undefined);
      }
      const search = typeof window !== "undefined" ? window.location.search : "";
      router.replace(`${pathname}${search}`, { locale: nextLocale });
    });
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-2xs",
        className
      )}
      role="group"
      aria-label={t("languageSwitcherLabel")}
    >
      <Globe className="ml-1.5 h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleSwitch("en")}
        data-testid="lang-switch-en"
        aria-pressed={locale === "en"}
        className={cn(
          "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
          locale === "en"
            ? "bg-[#17324D] text-white"
            : "text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B]"
        )}
      >
        {t("english")}
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => handleSwitch("my")}
        data-testid="lang-switch-my"
        aria-pressed={locale === "my"}
        className={cn(
          "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
          locale === "my"
            ? "bg-[#17324D] text-white"
            : "text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B]"
        )}
      >
        {t("myanmar")}
      </button>
    </div>
  );
}
