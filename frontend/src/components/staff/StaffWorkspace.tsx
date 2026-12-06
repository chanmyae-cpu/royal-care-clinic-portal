import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileClock,
  LockOpen,
  MapPin,
  RefreshCw,
  UserPlus,
  Video,
  XCircle,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip } from '../../lib/api';
import type {
  ClinicMeta,
  DoctorOut,
  StaffScheduleResponse,
  StaffScheduleRow,
  UserProfile,
} from '../../types/clinic';
import {
  AnimatedCounter,
  MagneticButton,
  SPRING_CALM,
  SpotlightBorderCard,
} from '../motion/Primitives';
import { AuditLogDrawer } from './AuditLogDrawer';
import { WalkInModal } from './WalkInModal';

interface StaffWorkspaceProps {
  user: UserProfile;
  meta: ClinicMeta | null;
  doctors: DoctorOut[];
  onDirectoryMutated: () => void;
}

const BLOCK_PRESETS = ['Ward rounds', 'Department briefing', 'Procedure block'];

export const StaffWorkspace: React.FC<StaffWorkspaceProps> = ({
  user,
  meta,
  doctors,
  onDirectoryMutated,
}) => {
  const dates = meta?.available_dates ?? [];
  const [selectedDate, setSelectedDate] = useState<string>(dates[0] ?? '');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    user.role === 'DOCTOR' && user.doctor_id ? user.doctor_id : 'ALL'
  );
  const [schedule, setSchedule] = useState<StaffScheduleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);

  // Per-row interactive states
  const [revealedPhones, setRevealedPhones] = useState<Record<number, string>>({});
  const [completingApptId, setCompletingApptId] = useState<number | null>(null);
  const [clinicalNoteDraft, setClinicalNoteDraft] = useState('');
  const [blockingSlotKey, setBlockingSlotKey] = useState<string | null>(null);
  const [blockReasonDraft, setBlockReasonDraft] = useState('Ward rounds');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Modals / Drawers
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInPrefill, setWalkInPrefill] = useState<{
    doctorId?: string;
    slotTime?: string;
  }>({});
  const [auditOpen, setAuditOpen] = useState(false);

  useEffect(() => {
    if (!selectedDate && dates.length > 0) {
      setSelectedDate(dates[0]);
    }
  }, [dates, selectedDate]);

  useEffect(() => {
    if (user.role === 'DOCTOR' && user.doctor_id) {
      setSelectedDoctorId(user.doctor_id);
    } else {
      setSelectedDoctorId('ALL');
    }
  }, [user.role, user.doctor_id]);

  const fetchSchedule = useCallback(async () => {
    if (!selectedDate) return;
    setLoading(true);
    try {
      const data = await clinicApi.getStaffSchedule(selectedDate, selectedDoctorId);
      setSchedule(data);
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to fetch schedule.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedDoctorId]);

  useEffect(() => {
    void fetchSchedule();
  }, [fetchSchedule]);

  const handleToggleRevealPhone = async (appointmentId: number) => {
    if (revealedPhones[appointmentId]) {
      setRevealedPhones((prev) => {
        const next = { ...prev };
        delete next[appointmentId];
        return next;
      });
      return;
    }
    setBusyKey(`phone-${appointmentId}`);
    try {
      const res = await clinicApi.revealPatientPhone(appointmentId);
      setRevealedPhones((prev) => ({ ...prev, [appointmentId]: res.patient_phone }));
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Failed to reveal contact.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCheckIn = async (appointmentId: number) => {
    setAlertError(null);
    setBusyKey(`checkin-${appointmentId}`);
    try {
      await clinicApi.checkInAppointment(appointmentId);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Check-in failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCompleteSubmit = async (appointmentId: number) => {
    setAlertError(null);
    setBusyKey(`complete-${appointmentId}`);
    try {
      await clinicApi.completeAppointment(appointmentId, clinicalNoteDraft);
      setCompletingApptId(null);
      setClinicalNoteDraft('');
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Could not complete visit.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleNoShow = async (appointmentId: number) => {
    setAlertError(null);
    setBusyKey(`noshow-${appointmentId}`);
    try {
      await clinicApi.markNoShow(appointmentId);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Failed to update no-show.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStaffCancel = async (bookingCode: string) => {
    setAlertError(null);
    setBusyKey(`cancel-${bookingCode}`);
    try {
      await clinicApi.cancelAppointment(bookingCode, 'Cancelled by clinic desk');
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Cancellation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleBlockSlot = async (row: StaffScheduleRow, reasonText: string) => {
    setAlertError(null);
    setBusyKey(`block-${row.slot_key}`);
    try {
      await clinicApi.blockSlot({
        doctor_id: row.doctor_id,
        slot_date: row.slot_date,
        slot_time: row.slot_time,
        reason: reasonText,
      });
      setBlockingSlotKey(null);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertError(err.message);
      } else {
        setAlertError('Unable to block slot.');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockSlot = async (row: StaffScheduleRow) => {
    setAlertError(null);
    setBusyKey(`unblock-${row.slot_key}`);
    try {
      await clinicApi.unblockSlot({
        doctor_id: row.doctor_id,
        slot_date: row.slot_date,
        slot_time: row.slot_time,
      });
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to unblock slot.');
    } finally {
      setBusyKey(null);
    }
  };

  const kpis = schedule?.kpis ?? {
    total_bookings: 0,
    remaining_queue: 0,
    completed_visits: 0,
    open_slots: 0,
  };

  const rows = schedule?.rows ?? [];

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-10 lg:pt-32">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
            {user.role === 'DOCTOR' ? 'Specialist Clinical Console' : 'Reception Operations Desk'} ·
            Asia/Yangon
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-editorial text-clinic-ink sm:text-5xl">
            Daily Schedule <em className="italic text-clinic-teal">Atelier</em>
          </h1>
          <p className="mt-2 text-sm text-clinic-slate">
            Signed in as <strong className="text-clinic-ink">{user.full_name}</strong> ({user.role}
            ). Masked contacts require explicit reveal and write to the audit ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-5 text-xs font-semibold text-clinic-ink shadow-atelier transition-colors hover:bg-clinic-sage/40"
          >
            <FileClock className="h-4 w-4 text-clinic-teal" />
            Audit Trail
          </button>

          <MagneticButton
            onClick={() => {
              setWalkInPrefill({});
              setWalkInOpen(true);
            }}
          >
            Walk-In Booking
          </MagneticButton>
        </div>
      </div>

      {/* Top Animated KPI Strip */}
      <div className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        <SpotlightBorderCard className="p-6">
          <span className="font-mono text-[11px] uppercase tracking-wider text-clinic-slate">
            Total Bookings
          </span>
          <div className="mt-3">
            <AnimatedCounter
              value={kpis.total_bookings}
              className="text-3xl font-semibold text-clinic-ink sm:text-4xl"
            />
          </div>
          <p className="mt-1 text-xs text-clinic-slate">Active reservations on date</p>
        </SpotlightBorderCard>

        <SpotlightBorderCard className="p-6">
          <span className="font-mono text-[11px] uppercase tracking-wider text-clinic-slate">
            Remaining Queue
          </span>
          <div className="mt-3">
            <AnimatedCounter
              value={kpis.remaining_queue}
              className="text-3xl font-semibold text-clinic-teal sm:text-4xl"
            />
          </div>
          <p className="mt-1 text-xs text-clinic-slate">Booked or checked in</p>
        </SpotlightBorderCard>

        <SpotlightBorderCard className="p-6">
          <span className="font-mono text-[11px] uppercase tracking-wider text-clinic-slate">
            Completed Visits
          </span>
          <div className="mt-3">
            <AnimatedCounter
              value={kpis.completed_visits}
              className="text-3xl font-semibold text-clinic-sage-ink sm:text-4xl"
            />
          </div>
          <p className="mt-1 text-xs text-clinic-slate">Concluded consultations</p>
        </SpotlightBorderCard>

        <SpotlightBorderCard className="p-6">
          <span className="font-mono text-[11px] uppercase tracking-wider text-clinic-slate">
            Open Slots
          </span>
          <div className="mt-3">
            <AnimatedCounter
              value={kpis.open_slots}
              className="text-3xl font-semibold text-clinic-ink sm:text-4xl"
            />
          </div>
          <p className="mt-1 text-xs text-clinic-slate">Available for walk-in or web</p>
        </SpotlightBorderCard>
      </div>

      {/* Refined Filter Header */}
      <div className="mt-8 flex flex-col gap-4 rounded-3xl border border-hairline bg-white/85 p-5 shadow-atelier backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 rounded-full border border-hairline bg-clinic-canvas px-4 py-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
              Specialist
            </span>
            <select
              aria-label="Filter schedule by specialist"
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
              className="min-h-[34px] bg-transparent text-xs font-semibold text-clinic-ink outline-none"
            >
              <option value="ALL">All Doctors ({doctors.length})</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.specialty}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void fetchSchedule()}
            aria-label="Refresh schedule"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-white px-4 text-xs font-semibold text-clinic-slate hover:text-clinic-ink"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>

        {/* 7-day MMT date strip */}
        <div className="atelier-scroll relative isolate flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {dates.map((dateIso) => {
            const chip = formatMmtDateChip(dateIso, meta?.current_date_mmt);
            const active = selectedDate === dateIso;
            return (
              <button
                key={dateIso}
                type="button"
                onClick={() => setSelectedDate(dateIso)}
                className={`relative flex min-h-[44px] min-w-[66px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 transition-colors ${
                  active
                    ? 'border-transparent text-white'
                    : 'border-hairline bg-clinic-canvas/60 text-clinic-ink hover:border-clinic-teal/35'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="staff-date-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 z-0 rounded-2xl bg-clinic-ink"
                  />
                )}
                <span
                  className={`relative z-10 font-mono text-[10px] uppercase tracking-wider ${
                    active ? 'text-clinic-sage' : 'text-clinic-slate'
                  }`}
                >
                  {chip.isToday ? 'Today' : chip.weekday}
                </span>
                <span className="relative z-10 font-mono text-xs font-semibold tabular-nums">
                  {chip.dayNum} {chip.month}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* HTTP 409 Collision / Error Banner */}
      <AnimatePresence>
        {alertError && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="alert"
            className="mt-6 flex items-start justify-between gap-4 rounded-3xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 p-5 text-sm text-clinic-terracotta"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Schedule Conflict Guard</p>
                <p className="mt-0.5 text-xs leading-relaxed">{alertError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAlertError(null)}
              className="min-h-[36px] rounded-full px-3 text-xs font-semibold hover:bg-clinic-terracotta/15"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chronological Daily Schedule Timeline */}
      <div className="mt-6 overflow-hidden rounded-3xl border border-hairline bg-white shadow-atelier">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-slate">
            Chronological Timeline · {rows.length} Slots
          </span>
          <span className="font-mono text-xs tabular-nums text-clinic-teal">
            {selectedDate ? formatMmtDateChip(selectedDate, meta?.current_date_mmt).fullLabel : ''}
          </span>
        </div>

        <div className="divide-y divide-hairline">
          <AnimatePresence initial={false}>
            {rows.map((row) => {
              const appt = row.appointment;
              const revealedPhone = appt ? revealedPhones[appt.id] : undefined;
              const isCompleting = appt && completingApptId === appt.id;
              const isBlocking = blockingSlotKey === row.slot_key;

              return (
                <motion.div
                  key={row.slot_key}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={SPRING_CALM}
                  className={`p-6 transition-colors ${
                    row.state === 'BLOCKED'
                      ? 'slot-hatch bg-clinic-canvas/40'
                      : row.state === 'COMPLETED'
                        ? 'bg-clinic-sage/25'
                        : 'bg-white'
                  }`}
                >
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    {/* Left: Time + Doctor + State */}
                    <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="w-28 shrink-0">
                        <span className="font-mono text-xl font-semibold tabular-nums text-clinic-ink">
                          {row.slot_time}
                        </span>
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                          MMT
                        </span>
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-2xl text-clinic-ink">
                            {row.doctor_name}
                          </span>
                          <span className="rounded-full border border-hairline bg-clinic-canvas px-2.5 py-0.5 font-mono text-[10px] text-clinic-slate">
                            {row.doctor_specialty} · {row.room_number}
                          </span>

                          {/* State Pill */}
                          <span
                            className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                              row.state === 'AVAILABLE'
                                ? 'border border-hairline-strong bg-white text-clinic-ink'
                                : row.state === 'BOOKED'
                                  ? 'bg-clinic-ink text-white'
                                  : row.state === 'CHECKED_IN'
                                    ? 'bg-clinic-teal text-white'
                                    : row.state === 'COMPLETED'
                                      ? 'bg-clinic-sage text-clinic-sage-ink'
                                      : row.state === 'NO_SHOW'
                                        ? 'bg-clinic-terracotta/15 text-clinic-terracotta'
                                        : 'border border-hairline bg-clinic-stone text-clinic-slate'
                            }`}
                          >
                            {row.state.replace('_', ' ')}
                          </span>
                        </div>

                        {appt && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                              <span className="font-semibold text-clinic-ink">
                                {appt.patient_name}
                              </span>

                              {/* Masked phone + Click-to-reveal eye toggle */}
                              <button
                                type="button"
                                disabled={busyKey === `phone-${appt.id}`}
                                onClick={() => void handleToggleRevealPhone(appt.id)}
                                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 font-mono text-xs tabular-nums text-clinic-ink transition-colors hover:border-clinic-teal/40"
                                title={
                                  revealedPhone
                                    ? 'Hide contact number'
                                    : 'Reveal contact number (logged)'
                                }
                              >
                                {revealedPhone ? (
                                  <>
                                    <EyeOff className="h-3.5 w-3.5 text-clinic-teal" />
                                    <span>{revealedPhone}</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="h-3.5 w-3.5 text-clinic-slate" />
                                    <span>{appt.patient_phone}</span>
                                  </>
                                )}
                              </button>

                              <span className="font-mono text-xs font-semibold text-clinic-teal">
                                {appt.booking_code}
                              </span>

                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-clinic-slate">
                                {appt.visit_mode === 'VIDEO' ? (
                                  <>
                                    <Video className="h-3.5 w-3.5 text-clinic-teal" />
                                    Video
                                  </>
                                ) : (
                                  <>
                                    <MapPin className="h-3.5 w-3.5 text-clinic-teal" />
                                    In-Clinic
                                  </>
                                )}
                              </span>

                              {appt.is_walk_in && (
                                <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 font-mono text-[10px] font-semibold text-clinic-sage-ink">
                                  WALK-IN
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-clinic-slate">Reason: {appt.reason}</p>

                            {appt.clinical_note && (
                              <div className="mt-2 rounded-2xl bg-clinic-sage/75 px-4 py-2.5 text-xs text-clinic-sage-ink">
                                <span className="font-mono text-[10px] uppercase tracking-wider">
                                  Consultation Note:{' '}
                                </span>
                                {appt.clinical_note}
                              </div>
                            )}
                          </div>
                        )}

                        {row.state === 'BLOCKED' && (
                          <p className="font-mono text-xs text-clinic-slate">
                            Blocked reason: {row.block_reason || 'Administrative hold'}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: One-click Lifecycle & Slot Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {row.state === 'AVAILABLE' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setWalkInPrefill({
                                doctorId: row.doctor_id,
                                slotTime: row.slot_time,
                              });
                              setWalkInOpen(true);
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Walk-In
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setBlockingSlotKey(isBlocking ? null : row.slot_key);
                              setBlockReasonDraft('Ward rounds');
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-canvas"
                          >
                            <Ban className="h-3.5 w-3.5 text-clinic-slate" />
                            Block Slot
                          </button>
                        </>
                      )}

                      {row.state === 'BLOCKED' && (
                        <button
                          type="button"
                          disabled={busyKey === `unblock-${row.slot_key}`}
                          onClick={() => void handleUnblockSlot(row)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-teal/40 bg-white px-4 text-xs font-semibold text-clinic-teal transition-colors hover:bg-clinic-sage"
                        >
                          <LockOpen className="h-3.5 w-3.5" />
                          Unblock
                        </button>
                      )}

                      {appt && (appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                        <>
                          {appt.status === 'BOOKED' && (
                            <button
                              type="button"
                              disabled={busyKey === `checkin-${appt.id}`}
                              onClick={() => void handleCheckIn(appt.id)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-ink px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Check In
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setCompletingApptId(isCompleting ? null : appt.id);
                              setClinicalNoteDraft(appt.clinical_note || '');
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Completed
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `noshow-${appt.id}`}
                            onClick={() => void handleNoShow(appt.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline-strong bg-white px-3.5 text-xs font-semibold text-clinic-slate transition-colors hover:text-clinic-terracotta"
                          >
                            No-Show
                          </button>

                          {appt.status === 'BOOKED' && (
                            <>
                              <button
                                type="button"
                                disabled={busyKey === `cancel-${appt.booking_code}`}
                                onClick={() => void handleStaffCancel(appt.booking_code)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-terracotta/30 bg-white px-3.5 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta/10"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>

                              {/* Allows testing/enforcing backend 409 collision safely */}
                              <button
                                type="button"
                                disabled={busyKey === `block-${row.slot_key}`}
                                onClick={() => void handleBlockSlot(row, 'Schedule hold check')}
                                title="Attempt block (triggers 409 conflict guard)"
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-hairline bg-clinic-canvas px-3 text-xs font-medium text-clinic-slate hover:text-clinic-ink"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Block Reason Input */}
                  <AnimatePresence>
                    {isBlocking && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-hairline bg-clinic-canvas p-4 sm:flex-row sm:items-center">
                          <div className="flex flex-wrap gap-1.5">
                            {BLOCK_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setBlockReasonDraft(preset)}
                                className={`min-h-[34px] rounded-full px-3 text-xs font-medium ${
                                  blockReasonDraft === preset
                                    ? 'bg-clinic-ink text-white'
                                    : 'border border-hairline bg-white text-clinic-slate'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={blockReasonDraft}
                            onChange={(e) => setBlockReasonDraft(e.target.value)}
                            placeholder="Reason for blocking slot..."
                            className="min-h-[40px] flex-1 rounded-xl border border-hairline bg-white px-3 text-xs text-clinic-ink outline-none focus:border-clinic-teal"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setBlockingSlotKey(null)}
                              className="min-h-[40px] px-3 text-xs font-semibold text-clinic-slate"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!blockReasonDraft.trim() || busyKey === `block-${row.slot_key}`}
                              onClick={() => void handleBlockSlot(row, blockReasonDraft)}
                              className="min-h-[40px] rounded-full bg-clinic-ink px-4 text-xs font-semibold text-white"
                            >
                              Confirm Block
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Inline Clinical Note Input for Mark Completed */}
                  <AnimatePresence>
                    {isCompleting && appt && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 rounded-2xl border border-clinic-teal/25 bg-clinic-sage/40 p-4">
                          <label className="block font-mono text-[10px] uppercase tracking-wider text-clinic-sage-ink">
                            Follow-up / Consultation Note for {appt.patient_name}
                          </label>
                          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              value={clinicalNoteDraft}
                              onChange={(e) => setClinicalNoteDraft(e.target.value)}
                              placeholder="e.g. ECG normal. Continue current dosage; return in 4 weeks."
                              className="min-h-[44px] flex-1 rounded-xl border border-hairline bg-white px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setCompletingApptId(null)}
                                className="min-h-[44px] px-4 text-xs font-semibold text-clinic-slate"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `complete-${appt.id}`}
                                onClick={() => void handleCompleteSubmit(appt.id)}
                                className="min-h-[44px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                              >
                                Save &amp; Complete
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      <WalkInModal
        open={walkInOpen}
        doctors={doctors}
        openRows={rows}
        selectedDate={selectedDate}
        todayIso={meta?.current_date_mmt}
        initialDoctorId={walkInPrefill.doctorId}
        initialSlotTime={walkInPrefill.slotTime}
        onClose={() => setWalkInOpen(false)}
        onSuccess={() => {
          void fetchSchedule();
          onDirectoryMutated();
        }}
      />

      <AuditLogDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />
    </main>
  );
};
