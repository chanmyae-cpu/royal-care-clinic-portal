"use client";

import { useState, useTransition } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  ClipboardCheck,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Stethoscope,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { RoyalCareLogo } from "@/components/shared/RoyalCareLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ROLE_NAV_ITEMS } from "@/config/navigation";
import { logoutAction } from "@/features/authentication/actions";
import { useRealtimeUserUpdates } from "@/hooks/use-realtime-updates";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import type { RoleNavItem } from "@/types/domain";
import type { LocaleCode, UserRole } from "@/types/database";

const ICON_MAP: Record<RoleNavItem["icon"], React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  calendar: Calendar,
  "calendar-plus": CalendarPlus,
  clock: Clock,
  history: History,
  bell: Bell,
  user: User,
  settings: Settings,
  stethoscope: Stethoscope,
  users: Users,
  "user-plus": UserPlus,
  "clipboard-check": ClipboardCheck,
  "bar-chart": BarChart3,
  "shield-check": ShieldCheck,
  "building-2": Building2,
};

interface PortalShellProps {
  role: UserRole;
  userId: string;
  fullName: string;
  unreadNotificationsCount?: number;
  children: React.ReactNode;
}

export function PortalShell({
  role,
  userId,
  fullName,
  unreadNotificationsCount = 0,
  children,
}: PortalShellProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useRealtimeUserUpdates(userId);

  const navItems = ROLE_NAV_ITEMS[role];
  const portalTitleKey = `nav.${role}.portalTitle`;
  const mobileBottomHrefs: Record<UserRole, string[]> = {
    patient: ["/patient", "/patient/book", "/patient/appointments", "/patient/notifications"],
    doctor: ["/doctor", "/doctor/appointments", "/doctor/calendar", "/doctor/schedule"],
    staff: ["/staff", "/staff/calendar", "/staff/check-in", "/staff/walk-in"],
    admin: ["/admin", "/admin/doctors", "/admin/appointments", "/admin/settings"],
  };
  const mobileBottomItems = mobileBottomHrefs[role]
    .map((href) => navItems.find((item) => item.href === href))
    .filter((item): item is RoleNavItem => Boolean(item));

  function handleLogout() {
    startTransition(async () => {
      await logoutAction();
      // Full browser navigation clears Next.js Client Router Cache across role sessions
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/${locale}/login`);
    });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link href="/" className="block">
            <RoyalCareLogo compact subtitle={t(portalTitleKey)} />
          </Link>
        </div>

        <nav className="space-y-1" aria-label={t(portalTitleKey)}>
          {navItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const isActive =
              item.href === `/${role}`
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const showUnreadBadge =
              item.href === "/patient/notifications" && unreadNotificationsCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#17324D] text-white"
                    : "text-[#64748B] hover:bg-slate-100 hover:text-[#17324D]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                </span>
                {showUnreadBadge && (
                  <span className="rounded-full bg-[#159A91] px-2 py-0.5 text-xs font-semibold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-[#17324D]">{fullName}</p>
          <Badge variant="gold" className="mt-1">
            {t(`roles.${role}`)}
          </Badge>
        </div>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={handleLogout}
          disabled={isPending}
          data-testid="logout-button"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t("common.logout")}</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label={t("nav.closeMenu")}
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-[#17324D] lg:hidden"
              aria-label={t("nav.openMenu")}
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-[#17324D]">{t(portalTitleKey)}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitcher persistToProfile />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={isPending}
              data-testid="header-logout-button"
              className="inline-flex"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("common.logout")}</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-20 sm:p-6 sm:pb-20 lg:p-8 lg:pb-8">
          {children}
        </main>

        <nav
          aria-label={t(portalTitleKey)}
          data-testid="mobile-bottom-nav"
          className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-sm lg:hidden"
        >
          {mobileBottomItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const isActive =
              item.href === `/${role}`
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const showUnreadBadge =
              item.href === "/patient/notifications" && unreadNotificationsCount > 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium transition-colors",
                  isActive ? "text-[#159A91]" : "text-[#64748B] hover:text-[#17324D]"
                )}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {showUnreadBadge && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#159A91] px-1 text-[10px] font-bold text-white">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
