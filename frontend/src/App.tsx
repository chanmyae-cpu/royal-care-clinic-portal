import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthModal } from './components/AuthModal';
import { CareJourneyStory } from './components/chapters/CareJourneyStory';
import { DoctorDirectory } from './components/chapters/DoctorDirectory';
import { HeroSpatial3D } from './components/chapters/HeroSpatial3D';
import { TrustFooter } from './components/chapters/TrustFooter';
import { BookingDrawer } from './components/drawers/BookingDrawer';
import { MyAppointmentsDrawer } from './components/drawers/MyAppointmentsDrawer';
import { Navbar } from './components/Navbar';
import { StaffWorkspace } from './components/staff/StaffWorkspace';
import {
  addStoredGuestCode,
  clinicApi,
  getLiveMandalayClock,
  getStoredGuestCodes,
  getStoredToken,
  setStoredToken,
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
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeView, setActiveView] = useState<'patient' | 'staff'>('patient');

  // Directory filters & data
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

  // Patient appointments
  const [appointments, setAppointments] = useState<AppointmentOut[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [guestCodes, setGuestCodes] = useState<string[]>(() => getStoredGuestCodes());

  // Modals & drawers
  const [bookingTarget, setBookingTarget] = useState<SelectedSlotTarget | null>(null);
  const [appointmentsOpen, setAppointmentsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  // Hydrate authenticated session if stored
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
          // Ensure StaffWorkspace & Hero always know the full specialist catalog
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

  // Background 10-second live sync
  useEffect(() => {
    const interval = window.setInterval(() => {
      void fetchDirectory(true);
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [fetchDirectory]);

  const fetchMyAppointments = useCallback(async () => {
    if (!user && guestCodes.length === 0) {
      setAppointments([]);
      return;
    }
    setAppointmentsLoading(true);
    try {
      const list = await clinicApi.listMyAppointments(guestCodes);
      setAppointments(list);
    } catch {
      // Keep existing appointments on transient failure
    } finally {
      setAppointmentsLoading(false);
    }
  }, [user, guestCodes]);

  useEffect(() => {
    void fetchMyAppointments();
  }, [fetchMyAppointments]);

  const scrollToSection = useCallback((sectionId: string) => {
    if (activeView !== 'patient') {
      setActiveView('patient');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  }, [activeView]);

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
    setStoredToken(null);
    setUser(null);
    setActiveView('patient');
  };

  const handleBookingCreated = (created: AppointmentOut) => {
    addStoredGuestCode(created.booking_code);
    setGuestCodes(getStoredGuestCodes());
    void fetchMyAppointments();
    void fetchDirectory(true);
  };

  const upcomingCount = appointments.filter(
    (a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'
  ).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-clinic-canvas text-clinic-ink">
        {/* Ultra-fine fixed SVG noise grain overlay */}
        <div aria-hidden="true" className="atelier-noise-overlay" />

        <Navbar
          user={user}
          activeView={activeView}
          onSwitchView={setActiveView}
          appointmentCount={upcomingCount}
          onOpenAppointments={() => setAppointmentsOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          onSignOut={handleSignOut}
          onBookNow={() => scrollToSection('chapter-directory')}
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
