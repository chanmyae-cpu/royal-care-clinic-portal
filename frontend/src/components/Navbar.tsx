import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck2, LogOut, Stethoscope, UserRound } from 'lucide-react';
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
  onNavigateSection: (sectionId: string) => void;
}

const NAV_LINKS = [
  { id: 'chapter-directory', label: 'Find a Doctor' },
  { id: 'chapter-journey', label: 'Care Journey' },
  { id: 'chapter-trust', label: 'Specialties' },
];

export const Navbar: React.FC<NavbarProps> = ({
  user,
  activeView,
  onSwitchView,
  appointmentCount,
  onOpenAppointments,
  onOpenAuth,
  onSignOut,
  onBookNow,
  onNavigateSection,
}) => {
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const canAccessStaff = user?.role === 'DOCTOR' || user?.role === 'STAFF';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-40 px-4 sm:px-6 lg:px-8">
      <nav
        aria-label="Primary clinic navigation"
        className="pointer-events-auto mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-full border border-hairline bg-white/80 px-4 py-1.5 shadow-glass backdrop-blur-xl sm:px-5"
      >
        {/* Left: Wordmark */}
        <button
          type="button"
          onClick={() => {
            if (activeView === 'staff') onSwitchView('patient');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal focus-visible:ring-offset-2"
        >
          <span className="whitespace-nowrap font-serif text-xl tracking-tight text-clinic-ink sm:text-2xl">
            Royal Care <span className="italic text-clinic-teal">Clinic</span>
          </span>
          <span
            className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-hairline bg-clinic-canvas/85 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-clinic-slate ${
              canAccessStaff ? '2xl:inline-flex' : 'xl:inline-flex'
            }`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            </span>
            MANDALAY · MMT
          </span>
        </button>

        {/* Center: Navigation Links */}
        {activeView === 'patient' ? (
          <div
            onMouseLeave={() => setHoveredLink(null)}
            className={`hidden items-center gap-0.5 whitespace-nowrap ${
              canAccessStaff ? 'xl:flex' : 'lg:flex'
            }`}
          >
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoveredLink(item.id)}
                onClick={() => onNavigateSection(item.id)}
                className="relative isolate min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-medium text-clinic-ink transition-colors hover:text-clinic-teal xl:text-sm"
              >
                {hoveredLink === item.id && (
                  <motion.span
                    layoutId="nav-hover-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 z-0 rounded-full bg-clinic-sage/85"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-clinic-sage/75 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-clinic-sage-ink lg:inline-flex">
            <Stethoscope className="h-3.5 w-3.5 shrink-0" />
            <span>
              {user?.role === 'DOCTOR' ? 'Specialist Console' : 'Reception Desk'}
            </span>
          </div>
        )}

        {/* Right: Actions & Account */}
        <div className="flex shrink-0 items-center gap-2">
          {canAccessStaff && (
            <div className="relative isolate flex shrink-0 items-center rounded-full border border-hairline bg-clinic-canvas p-1">
              <button
                type="button"
                onClick={() => onSwitchView('patient')}
                className={`relative min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  activeView === 'patient' ? 'text-white' : 'text-clinic-slate hover:text-clinic-ink'
                }`}
              >
                {activeView === 'patient' && (
                  <motion.span
                    layoutId="workspace-view-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 z-0 rounded-full bg-clinic-ink"
                  />
                )}
                <span className="relative z-10">Portal</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchView('staff')}
                className={`relative min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  activeView === 'staff' ? 'text-white' : 'text-clinic-slate hover:text-clinic-ink'
                }`}
              >
                {activeView === 'staff' && (
                  <motion.span
                    layoutId="workspace-view-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                  />
                )}
                <span className="relative z-10">Workspace</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAppointments}
            aria-label="Open My Appointments"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-white/95 px-3.5 py-2 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal/40 hover:bg-clinic-sage/40 sm:px-4 sm:text-sm"
          >
            <CalendarCheck2 className="h-4 w-4 shrink-0 text-clinic-teal" />
            <span className="hidden sm:inline">My Appointments</span>
            <motion.span
              key={appointmentCount}
              initial={{ scale: 0.75, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_CALM}
              className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-clinic-sage px-1.5 font-mono text-[11px] font-semibold tabular-nums text-clinic-sage-ink"
            >
              {appointmentCount}
            </motion.span>
          </button>

          {user ? (
            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-white/95 py-1 pl-3 pr-1.5">
              <div className="hidden max-w-[116px] flex-col text-right md:flex">
                <span className="truncate whitespace-nowrap text-xs font-semibold leading-tight text-clinic-ink">
                  {user.full_name}
                </span>
                <span className="whitespace-nowrap font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-clinic-slate transition-colors hover:bg-clinic-terracotta/10 hover:text-clinic-terracotta"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-white/95 px-3.5 py-2 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-ink/25 hover:bg-clinic-canvas sm:px-4 sm:text-sm"
            >
              <UserRound className="h-4 w-4 shrink-0 text-clinic-slate" />
              <span>Sign In</span>
            </button>
          )}

          {activeView === 'patient' && (
            <div className="hidden shrink-0 sm:block">
              <MagneticButton onClick={onBookNow} className="whitespace-nowrap px-4 py-2 text-[13px] xl:px-5">
                Book Now
              </MagneticButton>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
};
