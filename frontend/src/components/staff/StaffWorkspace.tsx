import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Ban,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  LayoutList,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  UserPlus,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatSlotRange12h, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type {
  AppointmentOut,
  ClinicMeta,
  DoctorHolidayOut,
  DoctorOut,
  StaffScheduleResponse,
  StaffScheduleRow,
  UserProfile,
} from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import {
  AnimatedCounter,
  MagneticButton,
  SPRING_CALM,
  SpotlightBorderCard,
} from '../motion/Primitives';
import { AuditLogDrawer } from './AuditLogDrawer';
import { PatientAccessDrawer } from './PatientAccessDrawer';
import { PrivacyShieldSurface } from '../security/PrivacyShieldSurface';
import { WalkInModal } from './WalkInModal';

interface StaffWorkspaceProps {
  user: UserProfile;
  meta: ClinicMeta | null;
  doctors: DoctorOut[];
  onDirectoryMutated: () => void;
  onOpenManual: () => void;
}

type QueueFilter = 'ALL' | 'ACTION' | 'COMPLETED' | 'OPEN' | 'BLOCKED';
type ViewDensity = 'cards' | 'table';

const BLOCK_PRESETS = ['Ward rounds', 'Department meeting', 'Procedure hold'];

export const StaffWorkspace: React.FC<StaffWorkspaceProps> = ({
  user,
  meta,
  doctors,
  onDirectoryMutated,
  onOpenManual,
}) => {
  const dates = meta?.available_dates ?? [];
  const [selectedDate, setSelectedDate] = useState<string>(dates[0] ?? '');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    user.role === 'DOCTOR' && user.doctor_id ? user.doctor_id : 'ALL'
  );
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('ALL');
  const [viewMode, setViewMode] = useState<ViewDensity>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [schedule, setSchedule] = useState<StaffScheduleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);

  const [revealedPhones, setRevealedPhones] = useState<Record<number, string>>({});
  const [completingApptId, setCompletingApptId] = useState<number | null>(null);
  const [clinicalNoteDraft, setClinicalNoteDraft] = useState('');
  const [blockingSlotKey, setBlockingSlotKey] = useState<string | null>(null);
  const [blockReasonDraft, setBlockReasonDraft] = useState('Ward rounds');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInPrefill, setWalkInPrefill] = useState<{
    doctorId?: string;
    slotTime?: string;
  }>({});
  const [editingAppt, setEditingAppt] = useState<AppointmentOut | null>(null);
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [cancelReasonDraft, setCancelReasonDraft] = useState('Patient requested cancellation');
  const [auditOpen, setAuditOpen] = useState(false);
  const [patientAccessOpen, setPatientAccessOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [holidays, setHolidays] = useState<DoctorHolidayOut[]>([]);
  const [holDate, setHolDate] = useState('');
  const [holReason, setHolReason] = useState('');
  const [workStart, setWorkStart] = useState('09:00');
  const [workEnd, setWorkEnd] = useState('19:00');
  const [breakStart, setBreakStart] = useState('12:00');
  const [breakEnd, setBreakEnd] = useState('13:20');
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState<string | null>(null);
  const { t, tSpecialty, tDaypart } = useAppSettings();

  const isStaffOrAdmin = user.role === 'STAFF' || user.role === 'ADMIN';

  useEffect(() => {
    if (user.role !== 'DOCTOR' || !user.doctor_id) return;
    const own = doctors.find((d) => d.id === user.doctor_id);
    if (own) {
      if (own.work_start) setWorkStart(own.work_start);
      if (own.work_end) setWorkEnd(own.work_end);
      setBreakStart(own.break_start || '');
      setBreakEnd(own.break_end || '');
    }
    void clinicApi.getDoctorHolidays(user.doctor_id).then(setHolidays).catch(() => undefined);
  }, [user.role, user.doctor_id, doctors]);

  const handleSaveDoctorHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.doctor_id) return;
    setAlertError(null);
    try {
      await clinicApi.updateDoctorScheduleConfig({
        doctor_id: user.doctor_id,
        work_start: workStart,
        work_end: workEnd,
        break_start: breakStart || null,
        break_end: breakEnd || null,
        working_days: [0, 1, 2, 3, 4, 5, 6],
      });
      setScheduleSavedMsg('Working hours & break window updated (20-min slots regenerated).');
      window.setTimeout(() => setScheduleSavedMsg(null), 3500);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to save schedule config.');
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.doctor_id || !holDate) return;
    setAlertError(null);
    try {
      await clinicApi.createDoctorHoliday({
        doctor_id: user.doctor_id,
        holiday_date: holDate,
        reason: holReason || 'Doctor Leave',
      });
      setHolDate('');
      setHolReason('');
      const refreshed = await clinicApi.getDoctorHolidays(user.doctor_id);
      setHolidays(refreshed);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to save leave date.');
    }
  };

  const handleDeleteHoliday = async (id: number) => {
    if (!user.doctor_id) return;
    try {
      await clinicApi.deleteDoctorHoliday(id);
      const refreshed = await clinicApi.getDoctorHolidays(user.doctor_id);
      setHolidays(refreshed);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to remove leave date.');
    }
  };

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
      const data = await clinicApi.getStaffSchedule(
        selectedDate,
        user.role === 'DOCTOR' ? user.doctor_id || undefined : selectedDoctorId,
        searchQuery
      );
      setSchedule(data);
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to fetch schedule.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedDoctorId, searchQuery, user.role, user.doctor_id]);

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
      setAlertError(err instanceof ApiError ? err.message : 'Failed to mark no-show.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStaffCancel = async (bookingCode: string, reasonText?: string) => {
    setAlertError(null);
    setBusyKey(`cancel-${bookingCode}`);
    try {
      await clinicApi.cancelAppointment(
        bookingCode,
        (reasonText || cancelReasonDraft).trim() || 'Cancelled by clinic desk'
      );
      setCancellingCode(null);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Cancellation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteAppointment = async (appointmentId: number) => {
    setAlertError(null);
    setBusyKey(`delete-${appointmentId}`);
    try {
      await clinicApi.deleteStaffAppointment(appointmentId);
      await fetchSchedule();
      onDirectoryMutated();
    } catch (err) {
      setAlertError(err instanceof ApiError ? err.message : 'Unable to remove appointment.');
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
      setAlertError(err instanceof ApiError ? err.message : 'Unable to block slot.');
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

  const filteredRows = useMemo(() => {
    if (queueFilter === 'ACTION') {
      return rows.filter((r) => r.state === 'BOOKED' || r.state === 'CHECKED_IN');
    }
    if (queueFilter === 'COMPLETED') {
      return rows.filter((r) => r.state === 'COMPLETED' || r.state === 'NO_SHOW');
    }
    if (queueFilter === 'OPEN') {
      return rows.filter((r) => r.state === 'AVAILABLE');
    }
    if (queueFilter === 'BLOCKED') {
      return rows.filter((r) => r.state === 'BLOCKED');
    }
    return rows;
  }, [rows, queueFilter]);

  const tabCounts = useMemo(
    () => ({
      ALL: rows.length,
      ACTION: rows.filter((r) => r.state === 'BOOKED' || r.state === 'CHECKED_IN').length,
      COMPLETED: rows.filter((r) => r.state === 'COMPLETED' || r.state === 'NO_SHOW').length,
      OPEN: rows.filter((r) => r.state === 'AVAILABLE').length,
      BLOCKED: rows.filter((r) => r.state === 'BLOCKED').length,
    }),
    [rows]
  );

  const visibleDoctors =
    user.role === 'DOCTOR' && user.doctor_id
      ? doctors.filter((d) => d.id === user.doctor_id)
      : doctors;

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-28 sm:px-6 lg:px-10 lg:pt-32">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
              {user.role === 'DOCTOR' ? t('staffConsoleTag') : t('staffDeskTag')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1 text-xs font-medium text-clinic-slate dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9]">
              <Activity className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
              {t('staffSyncBadge')}
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            {user.role === 'DOCTOR'
              ? `${user.full_name} — Patient Queue`
              : t('staffHeadingStaff')}
          </h1>
          <p className="mt-1.5 text-sm text-clinic-slate dark:text-[#9BB2A9]">
            <strong className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">
              {user.full_name}
            </strong>{' '}
            · {t('staffSubHint')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenManual}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink shadow-atelier transition-colors hover:bg-clinic-sage/40 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
          >
            <BookOpen className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            {t('staffManualBtn')}
          </button>

          {user.role === 'DOCTOR' && (
            <button
              type="button"
              onClick={() => setHoursOpen((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink shadow-atelier transition-colors hover:bg-clinic-sage/40 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <CalendarClock className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              Hours &amp; Leave
            </button>
          )}

          {isStaffOrAdmin && (
            <button
              type="button"
              onClick={() => setPatientAccessOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink shadow-atelier transition-colors hover:bg-clinic-sage/40 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
            >
              <Users className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              {t('staffAccessBtn')}
            </button>
          )}

          <button
            type="button"
            onClick={() => setAuditOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink shadow-atelier transition-colors hover:bg-clinic-sage/40 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:hover:bg-[#192D26]"
          >
            <ShieldCheck className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            {t('staffSecBtn')}
          </button>

          <MagneticButton
            onClick={() => {
              setEditingAppt(null);
              setWalkInPrefill({});
              setWalkInOpen(true);
            }}
          >
            {t('staffWalkInBtn')}
          </MagneticButton>
        </div>
      </div>

      {/* Clean 3-Stat Queue Overview */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:gap-5">
        <SpotlightBorderCard className="bg-white/90 p-5 backdrop-blur-md dark:bg-[#12211C]/90 sm:p-6">
          <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
            {t('staffKpiWaiting')}
          </span>
          <div className="mt-2">
            <AnimatedCounter
              value={kpis.remaining_queue}
              className="text-3xl font-bold text-clinic-teal dark:text-emerald-400 sm:text-4xl"
            />
          </div>
        </SpotlightBorderCard>

        <SpotlightBorderCard className="bg-white/90 p-5 backdrop-blur-md dark:bg-[#12211C]/90 sm:p-6">
          <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
            {t('staffKpiCompleted')}
          </span>
          <div className="mt-2">
            <AnimatedCounter
              value={kpis.completed_visits}
              className="text-3xl font-bold text-clinic-sage-ink dark:text-emerald-300 sm:text-4xl"
            />
          </div>
        </SpotlightBorderCard>

        <SpotlightBorderCard className="bg-white/90 p-5 backdrop-blur-md dark:bg-[#12211C]/90 sm:p-6">
          <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
            {t('staffKpiOpen')}
          </span>
          <div className="mt-2">
            <AnimatedCounter
              value={kpis.open_slots}
              className="text-3xl font-bold text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl"
            />
          </div>
        </SpotlightBorderCard>
      </div>

      {/* Doctor Working Hours, Breaks & Holiday Configuration Panel */}
      {user.role === 'DOCTOR' && hoursOpen && (
        <div className="mt-6 grid grid-cols-1 gap-5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:grid-cols-2">
          <form onSubmit={handleSaveDoctorHours} className="space-y-3">
            <h2 className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
              Working Hours &amp; Daily Break (20-Min Slots)
            </h2>
            {scheduleSavedMsg && (
              <p className="rounded-xl bg-clinic-sage px-3 py-2 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/60 dark:text-emerald-300">
                {scheduleSavedMsg}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Start
                <input
                  type="time"
                  value={workStart}
                  onChange={(e) => setWorkStart(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-2.5 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                End
                <input
                  type="time"
                  value={workEnd}
                  onChange={(e) => setWorkEnd(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-2.5 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Break Start
                <input
                  type="time"
                  value={breakStart}
                  onChange={(e) => setBreakStart(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-2.5 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
              <label className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                Break End
                <input
                  type="time"
                  value={breakEnd}
                  onChange={(e) => setBreakEnd(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-clinic-canvas px-2.5 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
                />
              </label>
            </div>
            <button
              type="submit"
              className="min-h-[40px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
            >
              Update Hours
            </button>
          </form>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
              Holidays &amp; Leave Dates
            </h2>
            <form onSubmit={handleAddHoliday} className="flex flex-wrap gap-2">
              <input
                type="date"
                required
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-hairline bg-clinic-canvas px-3 font-mono text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
              <input
                type="text"
                required
                value={holReason}
                onChange={(e) => setHolReason(e.target.value)}
                placeholder="Reason (e.g. Conference)"
                className="min-h-[40px] flex-1 rounded-xl border border-hairline bg-clinic-canvas px-3 text-xs dark:border-white/15 dark:bg-[#0B1411]"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-clinic-ink px-4 text-xs font-semibold text-white dark:bg-clinic-teal"
              >
                Add Leave
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {holidays.map((h) => (
                <span
                  key={h.id}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline bg-clinic-canvas px-3 py-1 text-xs dark:border-white/15 dark:bg-[#0B1411]"
                >
                  <span className="font-mono font-semibold">{h.holiday_date}</span>
                  <span>{h.reason}</span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteHoliday(h.id)}
                    className="font-bold text-clinic-terracotta hover:opacity-75"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="mt-7 space-y-4 rounded-3xl border border-hairline bg-white/90 p-5 shadow-atelier backdrop-blur-xl dark:border-white/10 dark:bg-[#12211C]/90">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {/* Search by Patient Name or RCC Code */}
            <div className="relative min-w-[230px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-clinic-slate dark:text-[#9BB2A9]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('staffSearchPlaceholder')}
                aria-label="Search patient name or booking code"
                className="min-h-[44px] w-full rounded-full border border-hairline bg-clinic-canvas pl-10 pr-4 text-xs font-medium text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/10 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:placeholder:text-[#7A9188] dark:focus:bg-[#0B1411]"
              />
            </div>

            {isStaffOrAdmin && (
              <label className="flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-clinic-canvas px-4 dark:border-white/10 dark:bg-[#0B1411]">
                <span className="text-xs font-semibold leading-none text-clinic-slate dark:text-[#9BB2A9]">
                  {t('staffDoctorLabel')}
                </span>
                <select
                  aria-label="Filter schedule by doctor"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  className="cursor-pointer bg-transparent py-1 text-xs font-semibold leading-none text-clinic-ink outline-none dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                >
                  <option value="ALL" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                    {t('staffAllDoctors')} ({doctors.length})
                  </option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                      {d.name} · {tSpecialty(d.specialty)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => void fetchSchedule()}
              aria-label="Refresh schedule"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-clinic-canvas px-4 text-xs font-semibold text-clinic-ink hover:border-clinic-teal/35 dark:border-white/10 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('staffRefresh')}
            </button>
          </div>

          <div className="atelier-scroll relative isolate flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {dates.map((dateIso) => {
              const chip = formatMmtDateChip(dateIso, meta?.current_date_mmt);
              const active = selectedDate === dateIso;
              return (
                <button
                  key={dateIso}
                  type="button"
                  onClick={() => setSelectedDate(dateIso)}
                  className={`relative flex min-h-[44px] min-w-[68px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 transition-colors ${
                    active
                      ? 'border-transparent text-white'
                      : 'border-hairline bg-clinic-canvas/60 text-clinic-ink hover:border-clinic-teal/35 dark:border-white/10 dark:bg-[#0B1411] dark:text-[#EEF4F1]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="staff-date-pill"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-2xl bg-clinic-ink dark:bg-clinic-teal"
                    />
                  )}
                  <span
                    className={`relative z-10 text-[11px] font-medium ${
                      active ? 'text-clinic-sage dark:text-white/85' : 'text-clinic-slate dark:text-[#9BB2A9]'
                    }`}
                  >
                    {chip.isToday ? t('heroToday') : chip.weekday}
                  </span>
                  <span className="relative z-10 font-mono text-xs font-semibold tabular-nums">
                    {chip.dayNum} {chip.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Queue Filter Tabs + View Density Switch */}
        <div className="flex flex-col justify-between gap-3 border-t border-hairline pt-4 dark:border-white/10 sm:flex-row sm:items-center">
          <div className="atelier-scroll relative isolate flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                { key: 'ALL', label: `${t('staffTabAll')} (${tabCounts.ALL})` },
                { key: 'ACTION', label: `${t('staffTabAction')} (${tabCounts.ACTION})` },
                { key: 'COMPLETED', label: `${t('staffTabCompleted')} (${tabCounts.COMPLETED})` },
                { key: 'OPEN', label: `${t('staffTabOpen')} (${tabCounts.OPEN})` },
                { key: 'BLOCKED', label: `${t('staffTabBlocked')} (${tabCounts.BLOCKED})` },
              ] as const
            ).map((tab) => {
              const active = queueFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setQueueFilter(tab.key)}
                  className={`relative min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]'
                  }`}
                >
                  {!active && (
                    <span className="absolute inset-0 z-0 rounded-full border border-hairline bg-clinic-canvas/70 dark:border-white/10 dark:bg-[#0B1411]" />
                  )}
                  {active && (
                    <motion.span
                      layoutId="staff-queue-tab"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex shrink-0 items-center gap-1 self-start rounded-full border border-hairline bg-clinic-canvas p-1 dark:border-white/10 dark:bg-[#0B1411] sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                viewMode === 'cards'
                  ? 'bg-white text-clinic-ink shadow-sm dark:bg-[#192D26] dark:text-[#EEF4F1]'
                  : 'text-clinic-slate dark:text-[#9BB2A9]'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              {t('staffViewCards')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-clinic-ink shadow-sm dark:bg-[#192D26] dark:text-[#EEF4F1]'
                  : 'text-clinic-slate dark:text-[#9BB2A9]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              {t('staffViewTable')}
            </button>
          </div>
        </div>
      </div>

      {/* Conflict / Error Alert */}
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
                <p className="font-semibold">Action Blocked for Safety</p>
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

      {/* Schedule Content (Protected against Copy / Clone / Unfocused Capture) */}
      <PrivacyShieldSurface
        watermarkText={`ROYAL CARE CLINIC · CONFIDENTIAL`}
        className="mt-6 rounded-3xl"
      >
      <div className="overflow-hidden rounded-3xl border border-hairline bg-white/95 shadow-atelier backdrop-blur-md dark:border-white/10 dark:bg-[#12211C]/95">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4 dark:border-white/10">
          <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
            Showing {filteredRows.length} slot{filteredRows.length === 1 ? '' : 's'} · Patient names redacted (PT-ID only)
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums text-clinic-teal dark:text-emerald-400">
            {selectedDate ? formatMmtDateChip(selectedDate, meta?.current_date_mmt).fullLabel : ''}
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-clinic-slate dark:text-[#9BB2A9]">
            No slots match this view. Clear search or switch to <strong>{t('staffTabAll')}</strong>.
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-hairline bg-clinic-canvas/60 text-xs font-semibold text-clinic-slate dark:border-white/10 dark:bg-[#0B1411] dark:text-[#9BB2A9]">
                <tr>
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-5 py-3.5">Specialist</th>
                  <th className="px-5 py-3.5">Patient ID / Status</th>
                  <th className="px-5 py-3.5">Privacy / Contact</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline dark:divide-white/10">
                {filteredRows.map((row) => {
                  const appt = row.appointment;
                  const revealedPhone = appt ? revealedPhones[appt.id] : undefined;
                  const timeFmt = formatTime12h(row.slot_time);
                  return (
                    <tr
                      key={row.slot_key}
                      className={
                        row.state === 'BLOCKED'
                          ? 'bg-clinic-canvas/55 dark:bg-[#0B1411]/55'
                          : row.state === 'COMPLETED'
                            ? 'bg-clinic-sage/15 dark:bg-emerald-950/20'
                            : 'hover:bg-clinic-canvas/40 dark:hover:bg-[#192D26]/60'
                      }
                    >
                      <td className="px-5 py-4 font-mono text-sm font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <DaypartIcon daypart={timeFmt.daypart} className="h-3.5 w-3.5" />
                          {timeFmt.full}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                          {row.doctor_name}
                        </div>
                        <div className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                          {tSpecialty(row.doctor_specialty)}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {appt ? (
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-clinic-ink dark:text-[#EEF4F1]">
                                Patient #{appt.patient_number}
                              </span>
                              <span className="font-mono text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                                {appt.booking_code}
                              </span>
                              <span className="rounded-full bg-clinic-canvas px-2 py-0.5 text-[11px] font-semibold text-clinic-ink dark:bg-[#192D26] dark:text-[#EEF4F1]">
                                {appt.status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="mt-0.5 max-w-xs truncate text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              {appt.reason}
                            </p>
                          </div>
                        ) : row.state === 'BLOCKED' ? (
                          <span className="text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                            Held: {row.block_reason}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-hairline px-2.5 py-0.5 text-xs font-medium text-clinic-slate dark:border-white/15 dark:text-[#9BB2A9]">
                            Open Slot
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {appt ? (
                          isStaffOrAdmin ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleRevealPhone(appt.id)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-hairline bg-white px-3 font-mono text-xs tabular-nums text-clinic-ink hover:border-clinic-teal/40 dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                            >
                              {revealedPhone ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                  {revealedPhone}
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5 text-clinic-slate dark:text-[#9BB2A9]" />
                                  {appt.patient_phone}
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-2.5 py-1 text-[11px] font-medium text-clinic-slate dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]">
                              <Lock className="h-3 w-3 text-clinic-teal dark:text-emerald-400" />
                              ID Only
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-clinic-slate dark:text-[#9BB2A9]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {row.state === 'AVAILABLE' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAppt(null);
                                setWalkInPrefill({
                                  doctorId: row.doctor_id,
                                  slotTime: row.slot_time,
                                });
                                setWalkInOpen(true);
                              }}
                              className="min-h-[36px] rounded-full bg-clinic-teal px-3.5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                            >
                              {t('staffWalkInRow')}
                            </button>
                          )}
                          {row.state === 'BLOCKED' && (
                            <button
                              type="button"
                              onClick={() => void handleUnblockSlot(row)}
                              className="min-h-[36px] rounded-full border border-clinic-teal/40 px-3.5 text-xs font-semibold text-clinic-teal hover:bg-clinic-sage dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                            >
                              {t('staffReopenSlot')}
                            </button>
                          )}
                          {appt && appt.status === 'BOOKED' && (
                            <button
                              type="button"
                              onClick={() => void handleCheckIn(appt.id)}
                              className="min-h-[36px] rounded-full bg-clinic-ink px-3.5 text-xs font-semibold text-white dark:bg-[#234338]"
                            >
                              {t('staffCheckIn')}
                            </button>
                          )}
                          {appt && appt.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAppt(appt);
                                setWalkInOpen(true);
                              }}
                              className="min-h-[36px] rounded-full border border-hairline bg-white px-3 text-xs font-semibold text-clinic-ink hover:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                            >
                              {t('staffEdit')}
                            </button>
                          )}
                          {appt && (appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setViewMode('cards');
                                  setCompletingApptId(appt.id);
                                  setClinicalNoteDraft(appt.clinical_note || '');
                                }}
                                className="min-h-[36px] rounded-full bg-clinic-teal px-3.5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                              >
                                {t('staffCompleteNote')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setViewMode('cards');
                                  setCancellingCode(appt.booking_code);
                                  setCancelReasonDraft('Patient requested cancellation');
                                }}
                                className="min-h-[36px] rounded-full border border-clinic-terracotta/30 px-3 text-xs font-semibold text-clinic-terracotta hover:bg-clinic-terracotta/10"
                              >
                                {t('staffCancel')}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="divide-y divide-hairline dark:divide-white/10">
            <AnimatePresence initial={false}>
              {filteredRows.map((row) => {
                const appt = row.appointment;
                const revealedPhone = appt ? revealedPhones[appt.id] : undefined;
                const isCompleting = appt && completingApptId === appt.id;
                const isBlocking = blockingSlotKey === row.slot_key;
                const timeFmt = formatTime12h(row.slot_time);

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
                        ? 'bg-clinic-canvas/55 dark:bg-[#0B1411]/60'
                        : row.state === 'COMPLETED'
                          ? 'bg-clinic-sage/20 dark:bg-emerald-950/20'
                          : 'bg-white dark:bg-[#12211C]'
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                      <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                        <div className="w-36 shrink-0">
                          <span className="font-mono text-sm font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                            {formatSlotRange12h(row.slot_time, appt?.duration_minutes ?? 20)}
                          </span>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                            <DaypartIcon daypart={timeFmt.daypart} className="h-3 w-3" />
                            {tDaypart(timeFmt.daypart)} · MMT
                          </span>
                        </div>

                        <div className="flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <DoctorAvatar
                              doctorId={row.doctor_id}
                              name={row.doctor_name}
                              specialty={row.doctor_specialty}
                              size="sm"
                            />
                            <span className="font-display text-lg font-bold text-clinic-ink dark:text-[#EEF4F1]">
                              {row.doctor_name}
                            </span>
                            <span className="rounded-full border border-hairline bg-clinic-canvas px-2.5 py-0.5 text-xs font-medium text-clinic-slate dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]">
                              {tSpecialty(row.doctor_specialty)}
                            </span>

                            <span
                              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                                row.state === 'AVAILABLE'
                                  ? 'border border-hairline-strong bg-white text-clinic-ink dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]'
                                  : row.state === 'BOOKED'
                                    ? 'bg-clinic-ink text-white dark:bg-[#234338]'
                                    : row.state === 'CHECKED_IN'
                                      ? 'bg-clinic-teal text-white'
                                      : row.state === 'COMPLETED'
                                        ? 'bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300'
                                        : row.state === 'NO_SHOW'
                                          ? 'bg-clinic-terracotta/15 text-clinic-terracotta'
                                          : 'border border-hairline bg-clinic-stone text-clinic-slate dark:border-white/15 dark:bg-white/5 dark:text-[#9BB2A9]'
                              }`}
                            >
                              {row.state === 'AVAILABLE'
                                ? 'Open Slot'
                                : row.state === 'CHECKED_IN'
                                  ? 'Checked In'
                                  : row.state === 'NO_SHOW'
                                    ? 'No-Show'
                                    : row.state.charAt(0) + row.state.slice(1).toLowerCase()}
                            </span>
                          </div>

                          {appt && (
                            <div className="space-y-2 pt-1">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-clinic-ink dark:text-[#EEF4F1]">
                                  <Lock className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                  Patient #{appt.patient_number}
                                </span>

                                {isStaffOrAdmin && (
                                  <button
                                    type="button"
                                    disabled={busyKey === `phone-${appt.id}`}
                                    onClick={() => void handleToggleRevealPhone(appt.id)}
                                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 font-mono text-xs tabular-nums text-clinic-ink transition-colors hover:border-clinic-teal/40 dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                                  >
                                    {revealedPhone ? (
                                      <>
                                        <EyeOff className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                        <span>{revealedPhone}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="h-3.5 w-3.5 text-clinic-slate dark:text-[#9BB2A9]" />
                                        <span>Emergency Callback</span>
                                      </>
                                    )}
                                  </button>
                                )}

                                <span className="font-mono text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                                  {appt.booking_code}
                                </span>

                                <span className="inline-flex items-center gap-1 text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                                  {appt.visit_mode === 'VIDEO' ? (
                                    <>
                                      <Video className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                      Video
                                    </>
                                  ) : (
                                    <>
                                      <MapPin className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                                      In-Clinic
                                    </>
                                  )}
                                </span>

                                {appt.is_walk_in && (
                                  <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                                    Walk-In
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                                <strong className="font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                                  Reason:
                                </strong>{' '}
                                {appt.reason}
                              </p>

                              {appt.clinical_note && (
                                <div className="rounded-2xl bg-clinic-sage/70 px-4 py-2.5 text-xs text-clinic-sage-ink dark:bg-emerald-950/60 dark:text-emerald-200">
                                  <strong className="font-semibold">Doctor Note:</strong>{' '}
                                  {appt.clinical_note}
                                </div>
                              )}
                            </div>
                          )}

                          {row.state === 'BLOCKED' && (
                            <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                              Hold reason: {row.block_reason || 'Administrative hold'}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {row.state === 'AVAILABLE' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAppt(null);
                                setWalkInPrefill({
                                  doctorId: row.doctor_id,
                                  slotTime: row.slot_time,
                                });
                                setWalkInOpen(true);
                              }}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-teal px-4 text-xs font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              {t('staffWalkInRow')}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setBlockingSlotKey(isBlocking ? null : row.slot_key);
                                setBlockReasonDraft('Ward rounds');
                              }}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline-strong bg-white px-4 text-xs font-semibold text-clinic-ink transition-colors hover:bg-clinic-canvas dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1] dark:hover:bg-[#223C33]"
                            >
                              <Ban className="h-3.5 w-3.5 text-clinic-slate dark:text-[#9BB2A9]" />
                              {t('staffHoldSlot')}
                            </button>
                          </>
                        )}

                        {row.state === 'BLOCKED' && (
                          <button
                            type="button"
                            disabled={busyKey === `unblock-${row.slot_key}`}
                            onClick={() => void handleUnblockSlot(row)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-teal/40 bg-white px-4 text-xs font-semibold text-clinic-teal transition-colors hover:bg-clinic-sage dark:border-emerald-400/30 dark:bg-[#192D26] dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                          >
                            <LockOpen className="h-3.5 w-3.5" />
                            {t('staffReopenSlot')}
                          </button>
                        )}

                        {appt && appt.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAppt(appt);
                              setWalkInOpen(true);
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline-strong bg-white px-3.5 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                          >
                            <Pencil className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                            {t('staffEdit')}
                          </button>
                        )}

                        {appt && (appt.status === 'BOOKED' || appt.status === 'CHECKED_IN') && (
                          <>
                            {appt.status === 'BOOKED' && (
                              <button
                                type="button"
                                disabled={busyKey === `checkin-${appt.id}`}
                                onClick={() => void handleCheckIn(appt.id)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-clinic-ink px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#234338]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {t('staffCheckIn')}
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
                              {t('staffCompleteNote')}
                            </button>

                            <button
                              type="button"
                              disabled={busyKey === `noshow-${appt.id}`}
                              onClick={() => void handleNoShow(appt.id)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline-strong bg-white px-3.5 text-xs font-semibold text-clinic-slate transition-colors hover:text-clinic-terracotta dark:border-white/15 dark:bg-[#192D26] dark:text-[#9BB2A9]"
                            >
                              {t('staffNoShow')}
                            </button>

                            <button
                              type="button"
                              disabled={busyKey === `cancel-${appt.booking_code}`}
                              onClick={() => {
                                setCancellingCode(
                                  cancellingCode === appt.booking_code ? null : appt.booking_code
                                );
                                setCancelReasonDraft('Patient requested cancellation');
                              }}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-terracotta/30 bg-white px-3.5 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta/10 dark:bg-[#192D26]"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              {t('staffCancel')}
                            </button>

                            {isStaffOrAdmin && (
                              <button
                                type="button"
                                disabled={busyKey === `delete-${appt.id}`}
                                onClick={() => void handleDeleteAppointment(appt.id)}
                                title="Delete record & free slot"
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-clinic-terracotta/30 bg-white px-3.5 text-xs font-semibold text-clinic-terracotta transition-colors hover:bg-clinic-terracotta hover:text-white dark:bg-[#192D26]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <AnimatePresence>
                      {isBlocking && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-hairline bg-clinic-canvas p-4 dark:border-white/10 dark:bg-[#0B1411] sm:flex-row sm:items-center">
                            <div className="flex flex-wrap gap-1.5">
                              {BLOCK_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setBlockReasonDraft(preset)}
                                  className={`min-h-[34px] rounded-full px-3 text-xs font-medium ${
                                    blockReasonDraft === preset
                                      ? 'bg-clinic-ink text-white dark:bg-clinic-teal'
                                      : 'border border-hairline bg-white text-clinic-slate dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              aria-label="Reason for holding slot"
                              value={blockReasonDraft}
                              onChange={(e) => setBlockReasonDraft(e.target.value)}
                              placeholder="Reason for holding this time..."
                              className="min-h-[40px] flex-1 rounded-xl border border-hairline bg-white px-3 text-xs text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setBlockingSlotKey(null)}
                                className="min-h-[40px] px-3 text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!blockReasonDraft.trim() || busyKey === `block-${row.slot_key}`}
                                onClick={() => void handleBlockSlot(row, blockReasonDraft)}
                                className="min-h-[40px] rounded-full bg-clinic-ink px-4 text-xs font-semibold text-white dark:bg-clinic-teal"
                              >
                                Confirm Hold
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {appt && cancellingCode === appt.booking_code && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-clinic-terracotta/30 bg-clinic-terracotta/10 p-4 sm:flex-row sm:items-center">
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                'Patient requested cancellation',
                                'Doctor schedule changed',
                                'Patient rescheduled',
                              ].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setCancelReasonDraft(preset)}
                                  className={`min-h-[34px] rounded-full px-3 text-xs font-medium ${
                                    cancelReasonDraft === preset
                                      ? 'bg-clinic-terracotta text-white'
                                      : 'border border-hairline bg-white text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-[#EEF4F1]'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              aria-label="Cancellation reason"
                              value={cancelReasonDraft}
                              onChange={(e) => setCancelReasonDraft(e.target.value)}
                              placeholder="Enter cancellation reason..."
                              className="min-h-[40px] flex-1 rounded-xl border border-hairline bg-white px-3 text-xs text-clinic-ink outline-none focus:border-clinic-terracotta dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setCancellingCode(null)}
                                className="min-h-[40px] px-3 text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]"
                              >
                                Back
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !cancelReasonDraft.trim() ||
                                  busyKey === `cancel-${appt.booking_code}`
                                }
                                onClick={() =>
                                  void handleStaffCancel(appt.booking_code, cancelReasonDraft)
                                }
                                className="min-h-[40px] rounded-full bg-clinic-terracotta px-4 text-xs font-semibold text-white"
                              >
                                Confirm Cancel
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence>
                      {isCompleting && appt && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-4 rounded-2xl border border-clinic-teal/25 bg-clinic-sage/40 p-4 dark:border-emerald-400/25 dark:bg-emerald-950/40">
                            <label
                              htmlFor={`complete-note-${appt.id}`}
                              className="block text-xs font-semibold text-clinic-sage-ink dark:text-emerald-300"
                            >
                              Consultation / Follow-up Note for Patient #{appt.patient_number}
                            </label>
                            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                              <input
                                id={`complete-note-${appt.id}`}
                                type="text"
                                value={clinicalNoteDraft}
                                onChange={(e) => setClinicalNoteDraft(e.target.value)}
                                placeholder="e.g. ECG normal. Continue current dosage; return in 4 weeks."
                                className="min-h-[44px] flex-1 rounded-xl border border-hairline bg-white px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setCompletingApptId(null)}
                                  className="min-h-[44px] px-4 text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]"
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
        )}
      </div>
      </PrivacyShieldSurface>

      <WalkInModal
        open={walkInOpen}
        doctors={visibleDoctors}
        openRows={rows}
        selectedDate={selectedDate}
        availableDates={dates}
        todayIso={meta?.current_date_mmt}
        canSwitchDoctor={isStaffOrAdmin}
        initialDoctorId={walkInPrefill.doctorId}
        initialSlotTime={walkInPrefill.slotTime}
        editingAppointment={editingAppt}
        onClose={() => {
          setWalkInOpen(false);
          setEditingAppt(null);
        }}
        onSuccess={() => {
          void fetchSchedule();
          onDirectoryMutated();
        }}
      />

      <AuditLogDrawer open={auditOpen} onClose={() => setAuditOpen(false)} />

      {isStaffOrAdmin && (
        <PatientAccessDrawer
          open={patientAccessOpen}
          onClose={() => setPatientAccessOpen(false)}
          onMutated={() => {
            void fetchSchedule();
            onDirectoryMutated();
          }}
        />
      )}
    </main>
  );
};
