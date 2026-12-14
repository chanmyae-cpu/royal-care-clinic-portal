import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Languages,
  LogOut,
  Menu,
  Moon,
  Scale,
  Shield,
  Stethoscope,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import type { UserProfile } from '../types/clinic';
import { SPRING_CALM } from './motion/Primitives';

export type AppViewMode = 'patient' | 'calendar' | 'notifications' | 'staff' | 'admin';

interface NavbarProps {
  user: UserProfile | null;
  activeView: AppViewMode;
  onSwitchView: (view: AppViewMode) => void;
  appointmentCount: number;
  unreadNotifications: number;
  onOpenAppointments: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onBookNow: () => void;
  onReplayIntro: () => void;
  onOpenTutorial: () => void;
  onOpenPolicy: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeView,
  onSwitchView,
  appointmentCount,
  unreadNotifications,
  onOpenAppointments,
  onOpenAuth,
  onSignOut,
  onOpenTutorial,
  onOpenPolicy,
}) => {
  const { theme, toggleTheme, lang, toggleLang, t } = useAppSettings();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);
  const canAccessStaff =
    user?.role === 'DOCTOR' || user?.role === 'STAFF' || user?.role === 'ADMIN';
  const canAccessAdmin = user?.role === 'ADMIN';

  const handleMobileAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  const navTabs: Array<{ key: AppViewMode; label: string; badge?: number }> = [
    { key: 'patient', label: t('navDoctors') },
    { key: 'calendar', label: t('navCalendar') },
    { key: 'notifications', label: t('navNotifications'), badge: unreadNotifications },
    ...(canAccessStaff ? [{ key: 'staff' as AppViewMode, label: t('navStaffDesk') }] : []),
    ...(canAccessAdmin ? [{ key: 'admin' as AppViewMode, label: t('navAdminDesk') }] : []),
  ];

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 [transform:translateZ(0)] sm:top-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary navigation"
        className={`pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-1.5 rounded-full border transition-colors duration-200 sm:gap-2 sm:px-5 sm:py-2 px-3 py-1.5 ${
          scrolled
            ? 'border-[#e5e5e5] bg-white shadow-[0_12px_32px_-10px_rgba(10,10,10,0.12)] dark:border-[#1f1f1f] dark:bg-[#0d1915]'
            : 'border-[#e5e5e5]/90 bg-white/95 shadow-glass dark:border-white/15 dark:bg-[#0d1915]/95'
        }`}
      >
        {/* Left: Clean Clinic Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_CALM}
          onClick={() => {
            setMobileMenuOpen(false);
            onSwitchView('patient');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-h-[38px] min-w-0 flex-1 items-center text-left focus-visible:outline-none sm:flex-initial sm:shrink-0"
        >
          <span className="truncate font-display text-sm font-extrabold tracking-tight text-clinic-ink dark:text-white sm:text-lg">
            {t('clinicName')}{' '}
            <span className="hidden font-semibold text-clinic-teal dark:text-emerald-400 sm:inline">
              {t('clinicSuffix')}
            </span>
          </span>
        </motion.button>

        {/* Center: Clean App View Tabs (Mintlify pill-tab + zero-distortion indicator) */}
        <div className="relative isolate hidden items-center rounded-full border border-[#e5e5e5] bg-[#f7f7f7] p-1 dark:border-[#1f1f1f] dark:bg-[#14241e] lg:flex">
          {navTabs.map((item) => {
            const active = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSwitchView(item.key)}
                className={`relative inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors duration-150 ${
                  active
                    ? 'text-white dark:text-[#0a0a0a]'
                    : 'text-[#5a5a5c] hover:text-[#0a0a0a] dark:text-white/75 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="primary-nav-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.6 }}
                    className="absolute inset-0 z-0 rounded-full bg-[#0a0a0a] dark:bg-[#00d4a4]"
                  />
                )}
                <span className="relative z-10 transition-transform duration-100 active:scale-95">
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`relative z-10 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold ${
                      active
                        ? 'bg-[#00d4a4] text-[#0a0a0a] dark:bg-[#0a0a0a] dark:text-[#00d4a4]'
                        : 'bg-clinic-teal text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right (Desktop): Manual, Theme, Language, Bookings, Auth */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={onOpenPolicy}
            title={t('navPolicy')}
            aria-label={t('navPolicy')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 hover:text-clinic-teal dark:border-white/10 dark:bg-[#182B24] dark:text-white dark:hover:text-emerald-300"
          >
            <Scale className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span className="hidden xl:inline">{t('navPolicy')}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={onOpenTutorial}
            title={t('navGuide')}
            aria-label={t('navGuide')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-slate transition-colors hover:text-clinic-teal dark:border-white/10 dark:bg-[#182B24] dark:text-white/75"
          >
            <BookOpen className="h-4 w-4" />
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={toggleLang}
            aria-label="Switch language between English and Myanmar"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-white"
          >
            <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span>{lang === 'en' ? 'EN' : 'MY'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_CALM}
            onClick={onOpenAppointments}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-white"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span>{t('navMyBookings')}</span>
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-clinic-sage px-1.5 font-mono text-[11px] font-bold text-clinic-sage-ink dark:bg-teal-900/70 dark:text-teal-200">
              {appointmentCount}
            </span>
          </motion.button>

          {user ? (
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-white py-0.5 pl-3 pr-1 dark:border-white/10 dark:bg-[#182B24]">
              <span className="max-w-[110px] truncate text-xs font-semibold text-clinic-ink dark:text-white">
                {user.role === 'PATIENT' && user.patient_number ? user.patient_number : user.full_name}
              </span>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                transition={SPRING_CALM}
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-clinic-slate hover:text-clinic-terracotta dark:text-white/75"
              >
                <LogOut className="h-4 w-4" />
              </motion.button>
            </div>
          ) : (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING_CALM}
              onClick={onOpenAuth}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
            >
              <UserRound className="h-3.5 w-3.5" />
              <span>{t('navSignIn')}</span>
            </motion.button>
          )}
        </div>

        {/* Right (Mobile < lg): Clean Quick Preferences & Slide-In Drawer Trigger */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-amber-300 sm:h-9 sm:w-9"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language between English and Myanmar"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-hairline bg-clinic-canvas px-2 text-[11px] font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white sm:h-9 sm:px-2.5"
          >
            <Languages className="h-3 w-3 text-clinic-teal dark:text-emerald-400" />
            <span>{lang === 'en' ? 'EN' : 'MY'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation drawer' : 'Open navigation drawer'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-clinic-ink text-white dark:bg-[#00d4a4] dark:text-[#0a0a0a] sm:h-9 sm:w-9"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>
    </header>

    {/* Android / Mobile Thumb-Zone Bottom Dock (< lg) — Mintlify DESIGN.md + Zero-Glitch GPU Sliding Pill */}
    {(() => {
      const dockColCount = canAccessStaff ? 5 : 4;
      const activeDockIdx =
        activeView === 'patient'
          ? 0
          : activeView === 'calendar'
            ? 1
            : activeView === 'notifications'
              ? 2
              : canAccessStaff && (activeView === 'staff' || activeView === 'admin')
                ? 4
                : 0;

      return (
        <nav
          aria-label="Mobile quick dock"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5e5e5] bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_28px_-8px_rgba(10,10,10,0.1)] [transform:translateZ(0)] dark:border-[#1f1f1f] dark:bg-[#0d1915] lg:hidden"
        >
          <div
            className={`relative mx-auto grid max-w-md items-center ${
              canAccessStaff ? 'grid-cols-5' : 'grid-cols-4'
            }`}
          >
            {/* Deterministic GPU-composited Mintlify sliding pill — zero layoutId/scale FLIP glitches */}
            <span
              aria-hidden="true"
              style={{
                width: `${100 / dockColCount}%`,
                transform: `translate3d(${activeDockIdx * 100}%, 0, 0)`,
              }}
              className="pointer-events-none absolute inset-y-0 left-0 z-0 px-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <span className="block h-full w-full rounded-2xl border border-[#00b48a]/30 bg-[#00d4a4]/15 shadow-[0_4px_14px_rgba(0,212,164,0.10)] dark:border-[#00d4a4]/35 dark:bg-[#00d4a4]/15" />
            </span>

            <button
              type="button"
              onClick={() => handleMobileAction(() => onSwitchView('patient'))}
              className={`relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors duration-200 focus-visible:outline-none ${
                activeView === 'patient'
                  ? 'text-[#0a0a0a] dark:text-[#00d4a4]'
                  : 'text-[#5a5a5c] hover:text-[#0a0a0a] dark:text-[#9BB2A9] dark:hover:text-white'
              }`}
            >
              <span className="flex flex-col items-center gap-0.5 transition-transform duration-150 active:scale-95">
                <Stethoscope
                  className={`h-4 w-4 transition-colors duration-200 ${
                    activeView === 'patient' ? 'text-[#00b48a] dark:text-[#00d4a4]' : ''
                  }`}
                />
                <span className="max-w-full truncate">{t('navDoctors')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleMobileAction(() => onSwitchView('calendar'))}
              className={`relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors duration-200 focus-visible:outline-none ${
                activeView === 'calendar'
                  ? 'text-[#0a0a0a] dark:text-[#00d4a4]'
                  : 'text-[#5a5a5c] hover:text-[#0a0a0a] dark:text-[#9BB2A9] dark:hover:text-white'
              }`}
            >
              <span className="flex flex-col items-center gap-0.5 transition-transform duration-150 active:scale-95">
                <Calendar
                  className={`h-4 w-4 transition-colors duration-200 ${
                    activeView === 'calendar' ? 'text-[#00b48a] dark:text-[#00d4a4]' : ''
                  }`}
                />
                <span className="max-w-full truncate">{t('navCalendar')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleMobileAction(() => onSwitchView('notifications'))}
              className={`relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors duration-200 focus-visible:outline-none ${
                activeView === 'notifications'
                  ? 'text-[#0a0a0a] dark:text-[#00d4a4]'
                  : 'text-[#5a5a5c] hover:text-[#0a0a0a] dark:text-[#9BB2A9] dark:hover:text-white'
              }`}
            >
              <span className="flex flex-col items-center gap-0.5 transition-transform duration-150 active:scale-95">
                <span className="relative">
                  <Bell
                    className={`h-4 w-4 transition-colors duration-200 ${
                      activeView === 'notifications' ? 'text-[#00b48a] dark:text-[#00d4a4]' : ''
                    }`}
                  />
                  {unreadNotifications > 0 && (
                    <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-clinic-terracotta" />
                  )}
                </span>
                <span className="max-w-full truncate">{t('navNotifications')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleMobileAction(onOpenAppointments)}
              className="relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold text-[#5a5a5c] transition-colors duration-200 hover:text-[#0a0a0a] focus-visible:outline-none dark:text-[#9BB2A9] dark:hover:text-white"
            >
              <span className="flex flex-col items-center gap-0.5 transition-transform duration-150 active:scale-95">
                <span className="relative flex items-center gap-0.5">
                  <CalendarCheck2 className="h-4 w-4 text-[#00b48a] dark:text-[#00d4a4]" />
                  {appointmentCount > 0 && (
                    <span className="rounded-full bg-[#0a0a0a] px-1 font-mono text-[9px] font-bold text-[#00d4a4] dark:bg-[#00d4a4] dark:text-[#0a0a0a]">
                      {appointmentCount}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{t('navMyBookings')}</span>
              </span>
            </button>

            {canAccessStaff && (
              <button
                type="button"
                onClick={() =>
                  handleMobileAction(() =>
                    onSwitchView(canAccessAdmin && activeView !== 'staff' ? 'admin' : 'staff')
                  )
                }
                className={`relative z-10 flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold transition-colors duration-200 focus-visible:outline-none ${
                  activeView === 'staff' || activeView === 'admin'
                    ? 'text-[#0a0a0a] dark:text-[#00d4a4]'
                    : 'text-[#5a5a5c] hover:text-[#0a0a0a] dark:text-[#9BB2A9] dark:hover:text-white'
                }`}
              >
                <span className="flex flex-col items-center gap-0.5 transition-transform duration-150 active:scale-95">
                  <span className="relative">
                    {canAccessAdmin ? (
                      <Shield
                        className={`h-4 w-4 ${
                          activeView === 'admin' ? 'text-[#00b48a] dark:text-[#00d4a4]' : ''
                        }`}
                      />
                    ) : (
                      <ClipboardList
                        className={`h-4 w-4 ${
                          activeView === 'staff' ? 'text-[#00b48a] dark:text-[#00d4a4]' : ''
                        }`}
                      />
                    )}
                  </span>
                  <span className="max-w-full truncate">
                    {canAccessAdmin ? t('navAdminDesk') : t('navStaffDesk')}
                  </span>
                </span>
              </button>
            )}
          </div>
        </nav>
      );
    })()}

    {/* Full-Height Mobile Slide-In Navigation Drawer (< lg, z-60 above top bar & bottom dock) */}
    <AnimatePresence>
      {mobileMenuOpen && (
        <>
          <motion.div
            key="mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-sm lg:hidden"
          />
          <motion.aside
            key="mobile-drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed inset-y-0 right-0 z-[60] flex w-[min(86vw,340px)] flex-col justify-between overflow-y-auto border-l border-hairline bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-[#0c1914]/95 lg:hidden"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-hairline pb-4 dark:border-white/10">
                <span className="font-display text-base font-extrabold tracking-tight text-clinic-ink dark:text-white">
                  {t('clinicName')}{' '}
                  <span className="font-semibold text-clinic-teal dark:text-[#00d4a4]">
                    {t('clinicSuffix')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close drawer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink dark:border-white/15 dark:bg-[#162821] dark:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-clinic-slate dark:text-[#9BB2A9]">
                  Navigation
                </p>
                <div className="space-y-1.5">
                  {navTabs.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleMobileAction(() => onSwitchView(item.key))}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-4 text-sm font-semibold transition-colors ${
                        activeView === item.key
                          ? 'bg-[#0a0a0a] text-white dark:bg-[#00d4a4] dark:text-[#0a0a0a]'
                          : 'border border-hairline bg-clinic-canvas/80 text-clinic-ink hover:border-clinic-teal dark:border-white/10 dark:bg-[#152620] dark:text-white/85'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#00d4a4] px-1.5 font-mono text-[11px] font-bold text-[#0a0a0a]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleMobileAction(onOpenAppointments)}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas/80 px-4 text-sm font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#152620] dark:text-white/85"
                  >
                    <span className="inline-flex items-center gap-2">
                      <CalendarCheck2 className="h-4 w-4 text-clinic-teal dark:text-[#00d4a4]" />
                      {t('navMyBookings')}
                    </span>
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-clinic-sage px-1.5 font-mono text-[11px] font-bold text-clinic-sage-ink dark:bg-teal-900/70 dark:text-teal-200">
                      {appointmentCount}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-clinic-slate dark:text-[#9BB2A9]">
                  Preferences
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#152620] dark:text-white"
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleLang}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#152620] dark:text-white"
                  >
                    <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-[#00d4a4]" />
                    <span>{lang === 'en' ? 'MY' : 'EN'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMobileAction(onOpenTutorial)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#152620] dark:text-white"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-clinic-teal dark:text-[#00d4a4]" />
                    <span>{t('navGuide')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMobileAction(onOpenPolicy)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#152620] dark:text-white"
                  >
                    <Scale className="h-3.5 w-3.5 text-clinic-teal dark:text-[#00d4a4]" />
                    <span>{t('navPolicy')}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-hairline pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-4 dark:border-white/10">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleMobileAction(onSignOut)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-clinic-terracotta/35 text-xs font-semibold text-clinic-terracotta"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="truncate">
                    Sign Out ({user.role === 'PATIENT' ? user.patient_number : user.full_name})
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMobileAction(onOpenAuth)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#00d4a4] text-xs font-bold text-[#0a0a0a] shadow-mint-glow"
                >
                  <UserRound className="h-4 w-4" />
                  <span>{t('navSignIn')}</span>
                </button>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
    </>
  );
};
