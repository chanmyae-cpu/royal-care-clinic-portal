import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthModal } from './components/AuthModal';
import { CareJourneyStory } from './components/chapters/CareJourneyStory';
import { DoctorDirectory } from './components/chapters/DoctorDirectory';
import { HeroSpatial3D } from './components/chapters/HeroSpatial3D';
import { TrustFooter } from './components/chapters/TrustFooter';
import { BookingDrawer } from './components/drawers/BookingDrawer';
import { MyAppointmentsDrawer } from './components/drawers/MyAppointmentsDrawer';
import { IntroScene } from './components/IntroScene';
import { Navbar } from './components/Navbar';
import { StaffWorkspace } from './components/staff/StaffWorkspace';
import {
  addStoredGuestBooking,
  clinicApi,
  getLiveMandalayClock,
  getStoredGuestBookings,
  getStoredToken,
  setStoredToken,
  type StoredGuestBooking,
} from './lib/api';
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
  const [activeView, setActiveView] = useState<'patient' | 'staff'>('patient');

  const [meta, setMeta] = useState<ClinicMeta | null>(null);
  const [allDoctors, setAllDoctors] = useState<DoctorOut[]>([]);
  const [doctors, setDoctors] = useState<DoctorOut[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState(() => getLiveMandalayClock());

  const [appointments, setAppointments] = useState<AppointmentOut[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [guestBookings, setGuestBookings] = useState<StoredGuestBooking[]>(() =>
    getStoredGuestBookings()
  );

  const [bookingTarget, setBookingTarget] = useState<SelectedSlotTarget | null>(null);
  const [appointmentsOpen, setAppointmentsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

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
        setLastSyncedLabel(getLiveMandalayClock());
        if (!selectedDate && res.meta.available_dates.length > 0) {
          setSelectedDate(res.meta.available_dates[0]);
        }
      } catch (err) {
        setDirectoryError(
          err instanceof Error
            ? err.message
            : 'Unable to synchronize live clinic availability.'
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
    const interval = window.setInterval(() => {
      void fetchDirectory(true);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [fetchDirectory]);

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

  const handleAuthenticated = (auth: AuthResponse) => {
    setStoredToken(auth.access_token);
    setUser(auth.user);
    if (auth.user.role === 'DOCTOR' || auth.user.role === 'STAFF') {
      setActiveView('staff');
    } else {
      setActiveView('patient');
    }
  };

  const handleSignOut = () => {
    if (getStoredToken()) {
      void clinicApi.logout().catch(() => undefined);
    }
    setStoredToken(null);
    setUser(null);
    setActiveView('patient');
  };

  const handleBookingCreated = (created: AppointmentOut) => {
    addStoredGuestBooking(created.booking_code, created.cancel_token);
    setGuestBookings(getStoredGuestBookings());
    void fetchMyAppointments();
    void fetchDirectory(true);
  };

  const upcomingCount = appointments.filter(
    (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
  ).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-clinic-canvas text-clinic-ink">
        {/* Soft daylight radial depth wash for glassmorphic surfaces */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'radial-gradient(circle at 15% 12%, rgba(15, 118, 110, 0.065) 0%, transparent 42%), radial-gradient(circle at 86% 24%, rgba(217, 93, 57, 0.04) 0%, transparent 38%)',
          }}
        />
        <div aria-hidden="true" className="atelier-noise-overlay" />

        <IntroScene
          open={introOpen}
          apiReady={!directoryLoading && meta !== null}
          dbEngine={meta?.db_engine}
          onEnter={() => setIntroOpen(false)}
        />

        <Navbar
          user={user}
          activeView={activeView}
          onSwitchView={setActiveView}
          appointmentCount={upcomingCount}
          onOpenAppointments={() => setAppointmentsOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          onSignOut={handleSignOut}
          onBookNow={() => scrollToSection('chapter-directory')}
          onReplayIntro={() => setIntroOpen(true)}
          onNavigateSection={scrollToSection}
        />

        {activeView === 'staff' && (user?.role === 'DOCTOR' || user?.role === 'STAFF') ? (
          <StaffWorkspace
            user={user}
            meta={meta}
            doctors={allDoctors.length > 0 ? allDoctors : doctors}
            onDirectoryMutated={() => {
              void fetchDirectory(true);
              void fetchMyAppointments();
            }}
          />
        ) : (
          <main>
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

            <CareJourneyStory />

            <TrustFooter
              meta={meta}
              onScrollToBooking={() => scrollToSection('chapter-directory')}
              onSelectSpecialty={(spec) => {
                setSelectedSpecialty(spec);
                scrollToSection('chapter-directory');
              }}
            />
          </main>
        )}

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
          }}
          onOpenSignIn={() => setAuthOpen(true)}
          isSignedIn={Boolean(user)}
        />

        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    </MotionConfig>
  );
};

export default App;
