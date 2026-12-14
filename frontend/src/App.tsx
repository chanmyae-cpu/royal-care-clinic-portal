import React, { useCallback, useEffect, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { AdminWorkspace } from './components/admin/AdminWorkspace';
import { AuthModal } from './components/AuthModal';
import { ClinicMotionReel } from './components/chapters/ClinicMotionReel';
import { ClinicPolicyModal } from './components/ClinicPolicyModal';
import { DoctorDirectory } from './components/chapters/DoctorDirectory';
import { HeroSpatial3D } from './components/chapters/HeroSpatial3D';
import { TrustFooter } from './components/chapters/TrustFooter';
import { BookingDrawer } from './components/drawers/BookingDrawer';
import { MyAppointmentsDrawer } from './components/drawers/MyAppointmentsDrawer';
import { IntroScene } from './components/IntroScene';
import { LiveAmbientCanvas } from './components/motion/LiveAmbientCanvas';
import { ScrollProgressBar } from './components/motion/Primitives';
import { Navbar, type AppViewMode } from './components/Navbar';
import { NotificationsPanel } from './components/NotificationsPanel';
import { StaffWorkspace } from './components/staff/StaffWorkspace';
import { TutorialOverlay } from './components/TutorialOverlay';
import { VisualCalendarPanel } from './components/VisualCalendarPanel';
import {
  addStoredGuestBooking,
  clinicApi,
  getStoredGuestBookings,
  getStoredToken,
  setStoredToken,
  type StoredGuestBooking,
} from './lib/api';
import { getLiveMandalayClock12h } from './lib/timeFormat';
import type {
  AppointmentOut,
  AuthResponse,
  ClinicMeta,
  DoctorOut,
  SelectedSlotTarget,
  UserProfile,
} from './types/clinic';

export const App: React.FC = () => {
  const [introOpen, setIntroOpen] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<AppViewMode>('patient');

  const [meta, setMeta] = useState<ClinicMeta | null>(null);
  const [allDoctors, setAllDoctors] = useState<DoctorOut[]>([]);
  const [doctors, setDoctors] = useState<DoctorOut[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState(() => getLiveMandalayClock12h().full);

  const [appointments, setAppointments] = useState<AppointmentOut[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [guestBookings, setGuestBookings] = useState<StoredGuestBooking[]>(() =>
    getStoredGuestBookings()
  );
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [calendarRefreshSignal, setCalendarRefreshSignal] = useState(0);

  const [bookingTarget, setBookingTarget] = useState<SelectedSlotTarget | null>(null);
  const [appointmentsOpen, setAppointmentsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialMode, setTutorialMode] = useState<'patient' | 'staff'>('patient');
  const [policyOpen, setPolicyOpen] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    clinicApi
      .getMe()
      .then((profile) => {
        setUser(profile);
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      });
  }, []);

  const fetchUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await clinicApi.getNotifications();
      setUnreadNotifications(res.unread_count);
    } catch {
      // Ignore transient unread polling errors
    }
  }, [user]);

  useEffect(() => {
    void fetchUnreadCount();
  }, [fetchUnreadCount, calendarRefreshSignal]);

  const fetchDirectory = useCallback(
    async (silent = false) => {
      if (!silent) setDirectoryLoading(true);
      try {
        const res = await clinicApi.getDoctors({
          date: selectedDate || undefined,
          specialty: selectedSpecialty,
          q: searchQuery,
          availableOnly,
        });
        setMeta(res.meta);
        setDoctors(res.doctors);
        if (selectedSpecialty === 'All' && !searchQuery.trim() && !availableOnly) {
          setAllDoctors(res.doctors);
        } else {
          void clinicApi.getDoctors({ date: selectedDate || undefined }).then((full) => {
            setAllDoctors(full.doctors);
          });
        }
        setDirectoryError(null);
        setLastSyncedLabel(getLiveMandalayClock12h().full);
        if (!selectedDate && res.meta.available_dates.length > 0) {
          setSelectedDate(res.meta.available_dates[0]);
        }
      } catch (err) {
        setDirectoryError(
          err instanceof Error
            ? err.message
            : 'Unable to load current clinic schedule.'
        );
      } finally {
        if (!silent) setDirectoryLoading(false);
      }
    },
    [selectedDate, selectedSpecialty, searchQuery, availableOnly]
  );

  useEffect(() => {
    void fetchDirectory(false);
  }, [fetchDirectory]);

  useEffect(() => {
    if (introOpen) return;
    const interval = window.setInterval(() => {
      void fetchDirectory(true);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [fetchDirectory, introOpen]);

  const fetchMyAppointments = useCallback(async () => {
    if (!user && guestBookings.length === 0) {
      setAppointments([]);
      return;
    }
    setAppointmentsLoading(true);
    try {
      const list = await clinicApi.listMyAppointments(guestBookings);
      setAppointments(list);
    } catch {
      // Keep existing appointments on transient failure
    } finally {
      setAppointmentsLoading(false);
    }
  }, [user, guestBookings]);

  useEffect(() => {
    void fetchMyAppointments();
  }, [fetchMyAppointments]);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      if (activeView !== 'patient') {
        setActiveView('patient');
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
        return;
      }
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    },
    [activeView]
  );

  const handleQuickSearch = (specialty: string, date: string) => {
    setSelectedSpecialty(specialty);
    if (date) setSelectedDate(date);
    scrollToSection('chapter-directory');
  };

  const handleCloseTutorial = useCallback(() => {
    setTutorialOpen(false);
  }, []);

  const maybeShowStaffTutorial = () => {
    try {
      if (localStorage.getItem('rcc_staff_tutorial_seen_v1') !== '1') {
        localStorage.setItem('rcc_staff_tutorial_seen_v1', '1');
        setTutorialMode('staff');
        setTutorialOpen(true);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleExitIntro = useCallback(() => {
    setIntroOpen(false);
    window.dispatchEvent(new CustomEvent('rcc:view-shift', { detail: 'patient' }));
    try {
      if (localStorage.getItem('rcc_tutorial_seen_v1') !== '1') {
        localStorage.setItem('rcc_tutorial_seen_v1', '1');
        window.setTimeout(() => {
          setTutorialMode('patient');
          setTutorialOpen(true);
        }, 260);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSwitchView = (nextView: AppViewMode) => {
    setActiveView(nextView);
    window.dispatchEvent(new CustomEvent('rcc:view-shift', { detail: nextView }));
    if (nextView === 'calendar' || nextView === 'notifications') {
      setCalendarRefreshSignal((n) => n + 1);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (nextView === 'staff' || nextView === 'admin') {
      maybeShowStaffTutorial();
    }
  };

  const handleAuthenticated = (auth: AuthResponse) => {
    setStoredToken(auth.access_token);
    setUser(auth.user);
    if (auth.user.role === 'ADMIN') {
      setActiveView('admin');
      maybeShowStaffTutorial();
    } else if (auth.user.role === 'DOCTOR' || auth.user.role === 'STAFF') {
      setActiveView('staff');
      maybeShowStaffTutorial();
    } else {
      setActiveView('patient');
    }
    setCalendarRefreshSignal((n) => n + 1);
  };

  const handleSignOut = () => {
    if (getStoredToken()) {
      void clinicApi.logout().catch(() => undefined);
    }
    setStoredToken(null);
    setUser(null);
    setUnreadNotifications(0);
    setActiveView('patient');
  };

  const handleBookingCreated = (created: AppointmentOut) => {
    addStoredGuestBooking(created.booking_code, created.cancel_token);
    setGuestBookings(getStoredGuestBookings());
    void fetchMyAppointments();
    void fetchDirectory(true);
    setCalendarRefreshSignal((n) => n + 1);
  };

  const upcomingCount = appointments.filter(
    (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
  ).length;

  useEffect(() => {
    const modalLock =
      policyOpen || authOpen || tutorialOpen || appointmentsOpen || bookingTarget !== null;
    const html = document.documentElement;
    const body = document.body;
    if (modalLock) {
      const gap = Math.max(0, window.innerWidth - html.clientWidth);
      html.style.overflow = 'hidden';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      if (gap > 0) html.style.paddingRight = `${gap}px`;
    } else if (introOpen) {
      // Keep html scrollbar gutter stable (0px horizontal jump on exit); root wrapper already locks scroll at 100dvh
      html.style.overflow = '';
      html.style.paddingRight = '';
      body.style.overflow = '';
      body.style.overscrollBehavior = 'none';
    } else {
      html.style.overflow = '';
      html.style.paddingRight = '';
      body.style.overflow = '';
      body.style.overscrollBehavior = '';
    }
    return () => {
      html.style.overflow = '';
      html.style.paddingRight = '';
      body.style.overflow = '';
      body.style.overscrollBehavior = '';
    };
  }, [introOpen, policyOpen, authOpen, tutorialOpen, appointmentsOpen, bookingTarget]);

  return (
    <MotionConfig reducedMotion="never">
      <div
        className={`relative bg-[#f8faf9] mint-canvas-dots text-clinic-ink transition-colors duration-300 dark:bg-[#09110e] dark:text-[#EEF4F1] ${
          introOpen ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
        }`}
      >
        {/* Persistent 60fps Live Ambient Canvas — never unmounts across page transitions */}
        <LiveAmbientCanvas activeView={activeView} />

        {!introOpen && <ScrollProgressBar />}
        {!introOpen && (
          <motion.div
            key={`view-sweep-${activeView}`}
            aria-hidden="true"
            initial={{ x: '-100%', opacity: 0.95 }}
            animate={{ x: '100%', opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-transparent via-[#00d4a4] to-transparent"
          />
        )}

        {/* Calm surface grain */}
        <div aria-hidden="true" className="atelier-noise-overlay" />

        <IntroScene
          open={introOpen}
          onEnter={handleExitIntro}
        />

        <div
          aria-hidden={introOpen}
          className={
            introOpen
              ? 'pointer-events-none select-none invisible h-0 overflow-hidden'
              : 'relative z-10 transition-opacity duration-300'
          }
        >
          <Navbar
          user={user}
          activeView={activeView}
          onSwitchView={handleSwitchView}
          appointmentCount={upcomingCount}
          unreadNotifications={unreadNotifications}
          onOpenAppointments={() => setAppointmentsOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          onSignOut={handleSignOut}
          onBookNow={() => scrollToSection('chapter-directory')}
          onReplayIntro={() => setIntroOpen(true)}
          onOpenTutorial={() => {
            setTutorialMode(
              (activeView === 'staff' || activeView === 'admin') &&
                (user?.role === 'DOCTOR' || user?.role === 'STAFF' || user?.role === 'ADMIN')
                ? 'staff'
                : 'patient'
            );
            setTutorialOpen(true);
          }}
          onOpenPolicy={() => setPolicyOpen(true)}
          onNavigateSection={scrollToSection}
        />

          {activeView === 'admin' && user?.role === 'ADMIN' ? (
            <motion.div
              key="view-admin"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <AdminWorkspace
                user={user}
                onDirectoryMutated={() => {
                  void fetchDirectory(true);
                  void fetchMyAppointments();
                  setCalendarRefreshSignal((n) => n + 1);
                }}
                onOpenManual={() => {
                  setTutorialMode('staff');
                  setTutorialOpen(true);
                }}
              />
            </motion.div>
          ) : activeView === 'staff' &&
            (user?.role === 'DOCTOR' || user?.role === 'STAFF' || user?.role === 'ADMIN') ? (
            <motion.div
              key="view-staff"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <StaffWorkspace
                user={user}
                meta={meta}
                doctors={allDoctors.length > 0 ? allDoctors : doctors}
                onDirectoryMutated={() => {
                  void fetchDirectory(true);
                  void fetchMyAppointments();
                  setCalendarRefreshSignal((n) => n + 1);
                }}
                onOpenManual={() => {
                  setTutorialMode('staff');
                  setTutorialOpen(true);
                }}
              />
            </motion.div>
          ) : activeView === 'calendar' ? (
            <motion.main
              key="view-calendar"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="relative pt-24 sm:pt-28"
            >
              <VisualCalendarPanel
                user={user}
                doctors={allDoctors.length > 0 ? allDoctors : doctors}
                guestBookings={guestBookings}
                refreshSignal={calendarRefreshSignal}
                onOpenSignIn={() => setAuthOpen(true)}
                onNotificationMutated={() => setCalendarRefreshSignal((n) => n + 1)}
                onBookOnDate={(dateIso) => {
                  setSelectedDate(dateIso);
                  window.dispatchEvent(new CustomEvent('rcc:view-shift', { detail: 'patient' }));
                  setActiveView('patient');
                  window.setTimeout(() => {
                    document.getElementById('chapter-directory')?.scrollIntoView({ behavior: 'smooth' });
                  }, 80);
                }}
              />
            </motion.main>
          ) : activeView === 'notifications' ? (
            <motion.main
              key="view-notifications"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="relative pt-24 sm:pt-28"
            >
              <NotificationsPanel
                user={user}
                todayIso={meta?.current_date_mmt}
                refreshSignal={calendarRefreshSignal}
                onOpenSignIn={() => setAuthOpen(true)}
                onUnreadCountChange={setUnreadNotifications}
              />
            </motion.main>
          ) : (
            <motion.main
              key="view-patient"
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <HeroSpatial3D
                meta={meta}
                doctors={allDoctors.length > 0 ? allDoctors : doctors}
                selectedSpecialty={selectedSpecialty}
                selectedDate={selectedDate}
                onQuickSearch={handleQuickSearch}
                onReserveSlot={(target) => setBookingTarget(target)}
              />

              <DoctorDirectory
                meta={meta}
                doctors={doctors}
                loading={directoryLoading}
                error={directoryError}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                selectedSpecialty={selectedSpecialty}
                onSpecialtyChange={setSelectedSpecialty}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                availableOnly={availableOnly}
                onAvailableOnlyChange={setAvailableOnly}
                onSelectSlot={(target) => setBookingTarget(target)}
                onRetry={() => void fetchDirectory(false)}
                lastSyncedLabel={lastSyncedLabel}
              />

              <ClinicMotionReel
                doctors={allDoctors.length > 0 ? allDoctors : doctors}
                onJumpToBooking={() => scrollToSection('chapter-directory')}
                onOpenCalendar={() => handleSwitchView('calendar')}
              />

              <TrustFooter
                meta={meta}
                onScrollToBooking={() => scrollToSection('chapter-directory')}
                onSelectSpecialty={(spec) => {
                  setSelectedSpecialty(spec);
                  scrollToSection('chapter-directory');
                }}
                onOpenPolicy={() => setPolicyOpen(true)}
              />
            </motion.main>
          )}
        </div>

        <BookingDrawer
          target={bookingTarget}
          todayIso={meta?.current_date_mmt}
          user={user}
          onClose={() => setBookingTarget(null)}
          onBookingCreated={handleBookingCreated}
          onRefreshDirectory={() => void fetchDirectory(true)}
          onOpenMyAppointments={() => setAppointmentsOpen(true)}
        />

        <MyAppointmentsDrawer
          open={appointmentsOpen}
          appointments={appointments}
          loading={appointmentsLoading}
          todayIso={meta?.current_date_mmt}
          availableDates={meta?.available_dates ?? []}
          onClose={() => setAppointmentsOpen(false)}
          onAppointmentUpdated={() => {
            void fetchMyAppointments();
            void fetchDirectory(true);
            setCalendarRefreshSignal((n) => n + 1);
          }}
          onOpenSignIn={() => setAuthOpen(true)}
          isSignedIn={Boolean(user)}
        />

        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          onAuthenticated={handleAuthenticated}
          demoLoginEnabled={Boolean(meta?.demo_login_enabled)}
        />

        <TutorialOverlay
          open={tutorialOpen}
          mode={tutorialMode}
          onClose={handleCloseTutorial}
        />

        <ClinicPolicyModal
          open={policyOpen}
          onClose={() => setPolicyOpen(false)}
        />
      </div>
    </MotionConfig>
  );
};

export default App;
