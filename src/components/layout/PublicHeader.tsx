"use client";

import { useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { RoyalCareLogo } from "@/components/shared/RoyalCareLogo";
import { Button } from "@/components/ui/button";
import { PUBLIC_NAV_ITEMS } from "@/config/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import type { RolePortalPrefix } from "@/types/domain";

interface PublicHeaderProps {
  clinicName: string;
  authenticatedPortalPath?: RolePortalPrefix | null;
}

export function PublicHeader({
  clinicName,
  authenticatedPortalPath,
}: PublicHeaderProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0" aria-label={clinicName}>
          <RoyalCareLogo subtitle={clinicName !== "Royal Care Clinic" ? clinicName : undefined} />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#159A91]/10 text-[#17324D]"
                    : "text-[#64748B] hover:bg-slate-100 hover:text-[#17324D]"
                )}
              >
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <LanguageSwitcher persistToProfile={Boolean(authenticatedPortalPath)} />
          <div className="hidden items-center gap-2 md:flex">
            {authenticatedPortalPath ? (
              <Button asChild variant="teal" size="sm">
                <Link href={authenticatedPortalPath}>
                  {t("common.goToDashboard")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/login">{t("common.login")}</Link>
                </Button>
                <Button asChild variant="teal" size="sm">
                  <Link href="/register">{t("common.register")}</Link>
                </Button>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-[#17324D] md:hidden"
            aria-label={mobileOpen ? t("nav.closeMenu") : t("nav.openMenu")}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E293B] hover:bg-slate-100"
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-4">
            {authenticatedPortalPath ? (
              <Button asChild variant="teal" className="w-full">
                <Link href={authenticatedPortalPath} onClick={() => setMobileOpen(false)}>
                  {t("common.goToDashboard")}
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    {t("common.login")}
                  </Link>
                </Button>
                <Button asChild variant="teal" className="w-full">
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    {t("common.register")}
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
