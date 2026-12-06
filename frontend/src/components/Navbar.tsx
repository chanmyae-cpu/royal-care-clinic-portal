import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarCheck2,
  HelpCircle,
  Languages,
  LogOut,
  Menu,
  Moon,
  PlayCircle,
  Stethoscope,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import type { UserProfile } from '../types/clinic';
import { MagneticButton, SPRING_CALM } from './motion/Primitives';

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
  onBookNow,
  onReplayIntro,
  onOpenTutorial,
  onNavigateSection,
}) => {
  const { theme, toggleTheme, lang, toggleLang, t } = useAppSettings();
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const canAccessStaff = user?.role === 'DOCTOR' || user?.role === 'STAFF';

  const navLinks = [
    { id: 'chapter-directory', label: t('navDoctors') },
    { id: 'chapter-journey', label: t('navHowItWorks') },
    { id: 'chapter-trust', label: t('navClinicInfo') },
  ];

  const handleMobileAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-3 sm:top-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary clinic navigation"
        className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-full border border-hairline bg-white/85 px-3 py-1.5 shadow-glass backdrop-blur-xl transition-colors dark:border-obsidian-hairline dark:bg-[#11201B]/85 sm:px-5"
      >
        {/* Left: Brand Mark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            if (activeView === 'staff') onSwitchView('patient');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-clinic-teal text-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="whitespace-nowrap font-display text-base font-bold tracking-tight text-clinic-ink dark:text-white sm:text-lg xl:text-xl">
            {t('clinicName')}{' '}
            <span className="hidden font-semibold text-clinic-teal dark:text-teal-400 sm:inline">
              {t('clinicSuffix')}
            </span>
          </span>
        </button>

        {/* Center (Desktop): Section Links for Patients OR View Switcher for Signed-In Staff */}
        {canAccessStaff ? (
          <div className="relative isolate hidden shrink-0 items-center rounded-full border border-hairline bg-clinic-canvas p-1 dark:border-obsidian-hairline dark:bg-[#182B24] md:flex">
            <button
              type="button"
              onClick={() => onSwitchView('patient')}
              className={`relative min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors ${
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
              className={`relative min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors ${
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
          <div
            onMouseLeave={() => setHoveredLink(null)}
            className="hidden items-center gap-0.5 whitespace-nowrap lg:flex"
          >
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoveredLink(item.id)}
                onClick={() => onNavigateSection(item.id)}
                className="relative isolate min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-clinic-ink transition-colors hover:text-clinic-teal dark:text-white/90 dark:hover:text-teal-300 xl:text-sm"
              >
                {hoveredLink === item.id && (
                  <motion.span
                    layoutId="nav-hover-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 z-0 rounded-full bg-clinic-sage/85 dark:bg-teal-900/60"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Right (Desktop md+): Utilities + Bookings + Account + CTA */}
        <div className="hidden shrink-0 items-center gap-1.5 md:flex lg:gap-2">
          <button
            type="button"
            onClick={onReplayIntro}
            title={t('navIntro')}
            aria-label={t('navIntro')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-slate transition-colors hover:border-clinic-teal/40 hover:text-clinic-teal dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white/75 dark:hover:text-teal-300"
          >
            <PlayCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenTutorial}
            title={t('navGuide')}
            aria-label={t('navGuide')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-slate transition-colors hover:border-clinic-teal/40 hover:text-clinic-teal dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white/75 dark:hover:text-teal-300"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink transition-colors hover:border-clinic-teal/40 hover:text-clinic-teal dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            title="Switch language: English / မြန်မာ"
            aria-label="Switch language between English and Myanmar"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-clinic-canvas px-2.5 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white"
          >
            <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
            <span>{lang === 'en' ? 'EN' : 'MY'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAppointments}
            aria-label={t('navMyBookings')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 hover:bg-clinic-sage/40 dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-clinic-teal dark:text-teal-400" />
            <span>{t('navMyBookings')}</span>
            <motion.span
              key={appointmentCount}
              initial={{ scale: 0.75, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_CALM}
              className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-clinic-sage px-1.5 font-mono text-[11px] font-semibold tabular-nums text-clinic-sage-ink dark:bg-teal-900/70 dark:text-teal-200"
            >
              {appointmentCount}
            </motion.span>
          </button>

          {user ? (
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-hairline bg-white py-0.5 pl-2.5 pr-1 dark:border-obsidian-hairline dark:bg-[#182B24]">
              <div className="hidden max-w-[110px] flex-col text-right lg:flex">
                <span className="truncate whitespace-nowrap text-xs font-semibold leading-tight text-clinic-ink dark:text-white">
                  {user.full_name}
                </span>
                <span className="whitespace-nowrap text-[10px] font-medium text-clinic-slate dark:text-white/65">
                  {user.role === 'STAFF'
                    ? t('roleStaff')
                    : user.role === 'DOCTOR'
                      ? t('roleDoctor')
                      : t('rolePatient')}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-clinic-slate transition-colors hover:bg-clinic-terracotta/10 hover:text-clinic-terracotta dark:text-white/75"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-ink/25 hover:bg-clinic-canvas dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white"
            >
              <UserRound className="h-3.5 w-3.5 shrink-0 text-clinic-slate dark:text-white/70" />
              <span>{t('navSignIn')}</span>
            </button>
          )}

          {activeView === 'patient' && !canAccessStaff && (
            <div className="shrink-0">
              <MagneticButton onClick={onBookNow} className="min-h-[38px] whitespace-nowrap px-4 py-1.5 text-xs">
                {t('navBookVisit')}
              </MagneticButton>
            </div>
          )}
        </div>

        {/* Right (Mobile < md): Compact Single-Row Fit (Zero Overflow at 390px) */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-canvas text-clinic-ink dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => handleMobileAction(onOpenAppointments)}
            aria-label={t('navMyBookings')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white px-2.5 text-xs font-semibold text-clinic-ink dark:border-obsidian-hairline dark:bg-[#182B24] dark:text-white"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-clinic-teal dark:text-teal-400" />
            <span className="font-mono text-[11px] font-bold tabular-nums">{appointmentCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-clinic-ink text-white dark:border-obsidian-hairline dark:bg-clinic-teal"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto mx-auto mt-2 max-w-md rounded-3xl border border-hairline bg-white/95 p-4 shadow-atelier-lg backdrop-blur-xl dark:border-obsidian-hairline dark:bg-[#11201B]/95 md:hidden"
          >
            <div className="space-y-3">
              {canAccessStaff && (
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas p-1 dark:border-obsidian-hairline dark:bg-[#182B24]">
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

              {activeView === 'patient' ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {navLinks.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleMobileAction(() => onNavigateSection(item.id))}
                      className="min-h-[40px] rounded-2xl border border-hairline bg-clinic-canvas/70 px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-2xl border border-hairline bg-clinic-sage/60 px-3 py-2 text-xs font-semibold text-clinic-sage-ink dark:border-white/10 dark:bg-teal-950/60 dark:text-teal-200">
                  <Stethoscope className="h-4 w-4 shrink-0" />
                  <span>{user?.role === 'DOCTOR' ? t('staffConsoleTag') : t('staffDeskTag')}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleMobileAction(toggleLang)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                >
                  <Languages className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                  <span>{lang === 'en' ? 'MY' : 'EN'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMobileAction(onOpenTutorial)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                  <span>{t('navGuide')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleMobileAction(onReplayIntro)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas px-2 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                  <span>{t('navIntro')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {user ? (
                  <>
                    <div className="min-w-0 flex-1 rounded-2xl border border-hairline bg-clinic-canvas px-3 py-2 dark:border-white/10 dark:bg-[#182B24]">
                      <p className="truncate text-xs font-semibold text-clinic-ink dark:text-white">
                        {user.full_name}
                      </p>
                      <p className="text-[11px] text-clinic-slate dark:text-white/65">
                        {user.role === 'STAFF'
                          ? t('roleStaff')
                          : user.role === 'DOCTOR'
                            ? t('roleDoctor')
                            : t('rolePatient')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleMobileAction(onSignOut)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-clinic-terracotta/30 px-4 text-xs font-semibold text-clinic-terracotta"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleMobileAction(onOpenAuth)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-4 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#182B24] dark:text-white"
                    >
                      <UserRound className="h-4 w-4" />
                      <span>{t('navSignIn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMobileAction(onBookNow)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white"
                    >
                      {t('navBookVisit')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
