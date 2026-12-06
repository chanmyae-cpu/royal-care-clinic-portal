import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarCheck2,
  Languages,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import type { UserProfile } from '../types/clinic';
import { SPRING_CALM } from './motion/Primitives';

interface NavbarProps {
  user: UserProfile | null;
  activeView: 'patient' | 'staff';
  onSwitchView: (view: 'patient' | 'staff') => void;
  appointmentCount: number;
  onOpenAppointments: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onBookNow: () => void;
  onReplayIntro: () => void;
  onOpenTutorial: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeView,
  onSwitchView,
  appointmentCount,
  onOpenAppointments,
  onOpenAuth,
  onSignOut,
  onOpenTutorial,
  onNavigateSection,
}) => {
  const { theme, toggleTheme, lang, toggleLang, t } = useAppSettings();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const canAccessStaff = user?.role === 'DOCTOR' || user?.role === 'STAFF';

  const handleMobileAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 sm:top-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full border border-hairline bg-white/90 px-4 py-2 shadow-glass backdrop-blur-xl transition-colors dark:border-white/15 dark:bg-[#11201B]/90 sm:px-6"
      >
        {/* Left: Minimal Wordmark Only */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            if (activeView === 'staff') onSwitchView('patient');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-h-[38px] shrink-0 items-center whitespace-nowrap text-left focus-visible:outline-none"
        >
          <span className="font-display text-lg font-extrabold tracking-tight text-clinic-ink dark:text-white">
            {t('clinicName')}{' '}
            <span className="hidden font-semibold text-clinic-teal dark:text-emerald-400 sm:inline">
              {t('clinicSuffix')}
            </span>
          </span>
        </button>

        {/* Center: Clean Role Switch (only for Staff/Doctor) or 2 Minimal Anchors */}
        {canAccessStaff ? (
          <div className="relative isolate hidden shrink-0 items-center rounded-full border border-hairline bg-clinic-canvas p-1 dark:border-white/10 dark:bg-[#182B24] md:flex">
            <button
              type="button"
              onClick={() => onSwitchView('patient')}
              className={`relative min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors ${
                activeView === 'patient'
                  ? 'text-white'
                  : 'text-clinic-slate hover:text-clinic-ink dark:text-white/70 dark:hover:text-white'
              }`}
            >
              {activeView === 'patient' && (
                <motion.span
                  layoutId="workspace-view-pill"
                  transition={SPRING_CALM}
                  className="absolute inset-0 z-0 rounded-full bg-clinic-ink dark:bg-clinic-teal"
                />
              )}
              <span className="relative z-10">{t('navPatientView')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchView('staff')}
              className={`relative min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors ${
                activeView === 'staff'
                  ? 'text-white'
                  : 'text-clinic-slate hover:text-clinic-ink dark:text-white/70 dark:hover:text-white'
              }`}
            >
              {activeView === 'staff' && (
                <motion.span
                  layoutId="workspace-view-pill"
                  transition={SPRING_CALM}
                  className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                />
              )}
              <span className="relative z-10">{t('navStaffDesk')}</span>
            </button>
          </div>
        ) : (
          <div className="hidden items-center gap-1 lg:flex">
            <button
              type="button"
              onClick={() => onNavigateSection('chapter-directory')}
              className="min-h-[38px] rounded-full px-3.5 text-sm font-medium text-clinic-slate transition-colors hover:text-clinic-ink dark:text-white/75 dark:hover:text-white"
            >
              {t('navDoctors')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('chapter-journey')}
              className="min-h-[38px] rounded-full px-3.5 text-sm font-medium text-clinic-slate transition-colors hover:text-clinic-ink dark:text-white/75 dark:hover:text-white"
            >
              {t('navHowItWorks')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('chapter-trust')}
              className="min-h-[38px] rounded-full px-3.5 text-sm font-medium text-clinic-slate transition-colors hover:text-clinic-ink dark:text-white/75 dark:hover:text-white"
            >
              {t('navClinicInfo')}
            </button>
          </div>
        )}

        {/* Right (Desktop md+): Clean Essentials Only */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onOpenTutorial}
            title={t('navGuide')}
            aria-label={t('navGuide')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-slate transition-colors hover:text-clinic-teal dark:border-white/10 dark:bg-[#182B24] dark:text-white/75"
          >
            <BookOpen className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language between English and Myanmar"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-white"
          >
            <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span>{lang === 'en' ? 'EN' : 'MY'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAppointments}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white px-3.5 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/10 dark:bg-[#182B24] dark:text-white"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span>{t('navMyBookings')}</span>
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-clinic-sage px-1.5 font-mono text-[11px] font-bold text-clinic-sage-ink dark:bg-teal-900/70 dark:text-teal-200">
              {appointmentCount}
            </span>
          </button>

          {user ? (
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-white py-0.5 pl-3 pr-1 dark:border-white/10 dark:bg-[#182B24]">
              <span className="max-w-[120px] truncate text-xs font-semibold text-clinic-ink dark:text-white">
                {user.role === 'PATIENT' && user.patient_number ? user.patient_number : user.full_name}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-clinic-slate hover:text-clinic-terracotta dark:text-white/75"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
            >
              <UserRound className="h-3.5 w-3.5" />
              <span>{t('navSignIn')}</span>
            </button>
          )}
        </div>

        {/* Right (Mobile < md): Minimal Row (Theme, Bookings, Menu) */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleMobileAction(onOpenAppointments)}
            aria-label={t('navMyBookings')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white px-2.5 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span className="font-mono text-[11px] font-bold">{appointmentCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-clinic-ink text-white dark:bg-clinic-teal"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Clean Mobile Menu Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto mx-auto mt-2 max-w-sm rounded-3xl border border-hairline bg-white/95 p-4 shadow-atelier-lg backdrop-blur-xl dark:border-white/15 dark:bg-[#11201B]/95 md:hidden"
          >
            <div className="space-y-3">
              {canAccessStaff && (
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas p-1 dark:border-white/10 dark:bg-[#182B24]">
                  <button
                    type="button"
                    onClick={() => handleMobileAction(() => onSwitchView('patient'))}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold ${
                      activeView === 'patient'
                        ? 'bg-clinic-ink text-white dark:bg-clinic-teal'
                        : 'text-clinic-slate dark:text-white/75'
                    }`}
                  >
                    {t('navPatientView')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMobileAction(() => onSwitchView('staff'))}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold ${
                      activeView === 'staff'
                        ? 'bg-clinic-teal text-white'
                        : 'text-clinic-slate dark:text-white/75'
                    }`}
                  >
                    {t('navStaffDesk')}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleMobileAction(toggleLang)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-3 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                >
                  <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                  <span>{lang === 'en' ? 'မြန်မာ (MY)' : 'English (EN)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMobileAction(onOpenTutorial)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-3 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                >
                  <BookOpen className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                  <span>{t('navGuide')}</span>
                </button>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() => handleMobileAction(onSignOut)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-clinic-terracotta/30 text-xs font-semibold text-clinic-terracotta"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out ({user.role === 'PATIENT' ? user.patient_number : user.full_name})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMobileAction(onOpenAuth)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-clinic-teal text-xs font-semibold text-white"
                >
                  <UserRound className="h-4 w-4" />
                  <span>{t('navSignIn')}</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
