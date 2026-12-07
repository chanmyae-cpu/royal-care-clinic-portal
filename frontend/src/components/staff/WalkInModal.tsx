import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CalendarClock, Pencil, UserPlus, X } from 'lucide-react';
import { ApiError, clinicApi, formatMmtDateChip } from '../../lib/api';
import { formatTime12h } from '../../lib/timeFormat';
import type {
  AppointmentOut,
  AppointmentStatus,
  DoctorOut,
  StaffScheduleRow,
  VisitMode,
} from '../../types/clinic';
import { MagneticButton, SPRING_CALM } from '../motion/Primitives';

interface WalkInModalProps {
  open: boolean;
  doctors: DoctorOut[];
  openRows: StaffScheduleRow[];
  selectedDate: string;
  availableDates?: string[];
  todayIso?: string;
  canSwitchDoctor?: boolean;
  initialDoctorId?: string;
  initialSlotTime?: string;
  editingAppointment?: AppointmentOut | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  open,
  doctors,
  openRows,
  selectedDate,
  availableDates = [],
  todayIso,
  canSwitchDoctor = true,
  initialDoctorId,
  initialSlotTime,
  editingAppointment = null,
  onClose,
  onSuccess,
}) => {
  const isEditMode = Boolean(editingAppointment);

  const [formDate, setFormDate] = useState(selectedDate);
  const [dateDoctors, setDateDoctors] = useState<DoctorOut[]>(doctors);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [doctorId, setDoctorId] = useState('');
  const [slotTime, setSlotTime] = useState('');
  const [visitMode, setVisitMode] = useState<VisitMode>('IN_CLINIC');
  const [isWalkIn, setIsWalkIn] = useState(true);
  const [statusValue, setStatusValue] =
    useState<Exclude<AppointmentStatus, 'CANCELLED'>>('BOOKED');

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [reason, setReason] = useState('');
  const [clinicalNote, setClinicalNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dateChoices = useMemo(() => {
    const base = new Set<string>(availableDates);
    if (selectedDate) base.add(selectedDate);
    if (editingAppointment?.slot_date) base.add(editingAppointment.slot_date);
    return Array.from(base).sort();
  }, [availableDates, selectedDate, editingAppointment]);

  // Initialize fields whenever the modal opens
  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingAppointment) {
      setFormDate(editingAppointment.slot_date);
      setDoctorId(editingAppointment.doctor_id);
      setSlotTime(editingAppointment.slot_time);
      setVisitMode(editingAppointment.visit_mode);
      setIsWalkIn(editingAppointment.is_walk_in);
      setStatusValue(
        editingAppointment.status === 'CANCELLED' ? 'BOOKED' : editingAppointment.status
      );
      setReason(editingAppointment.reason || '');
      setClinicalNote(editingAppointment.clinical_note || '');
      setPatientName('');
      setPatientPhone('');
      setPatientEmail('');
      return;
    }

    setFormDate(selectedDate);
    setPatientName('');
    setPatientPhone('');
    setPatientEmail('walkin@royalcare.mm');
    setReason('');
    setClinicalNote('');
    setVisitMode('IN_CLINIC');
    setIsWalkIn(!todayIso || selectedDate === todayIso);

    const rowsOpenMap = new Map<string, string[]>();
    for (const row of openRows) {
      if (row.state !== 'AVAILABLE') continue;
      const list = rowsOpenMap.get(row.doctor_id) ?? [];
      list.push(row.slot_time);
      rowsOpenMap.set(row.doctor_id, list);
    }

    const firstOpenDoc =
      initialDoctorId && (rowsOpenMap.get(initialDoctorId)?.length ?? 0) > 0
        ? initialDoctorId
        : openRows.find((r) => r.state === 'AVAILABLE')?.doctor_id || doctors[0]?.id || '';
    setDoctorId(firstOpenDoc);

    const slots = rowsOpenMap.get(firstOpenDoc) ?? [];
    setSlotTime(
      initialSlotTime && slots.includes(initialSlotTime) ? initialSlotTime : slots[0] || ''
    );
  }, [
    open,
    editingAppointment,
    selectedDate,
    todayIso,
    initialDoctorId,
    initialSlotTime,
    openRows,
    doctors,
  ]);

  // Fetch open slots dynamically whenever the chosen appointment date changes
  useEffect(() => {
    if (!open || !formDate) return;
    let cancelled = false;
    setSlotsLoading(true);
    clinicApi
      .getDoctors({ date: formDate })
      .then((res) => {
        if (!cancelled) {
          setDateDoctors(res.doctors);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDateDoctors(doctors);
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, formDate, doctors]);

  const activeDoctorsList = useMemo(() => {
    if (canSwitchDoctor) return dateDoctors.length > 0 ? dateDoctors : doctors;
    const lockedId = editingAppointment?.doctor_id || doctorId;
    const subset = (dateDoctors.length > 0 ? dateDoctors : doctors).filter(
      (d) => d.id === lockedId
    );
    return subset.length > 0 ? subset : doctors;
  }, [canSwitchDoctor, dateDoctors, doctors, editingAppointment, doctorId]);

  const availableTimesByDoctor = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!isEditMode && formDate === selectedDate) {
      for (const row of openRows) {
        if (row.state !== 'AVAILABLE') continue;
        const list = map.get(row.doctor_id) ?? [];
        list.push(row.slot_time);
        map.set(row.doctor_id, list);
      }
      if (map.size > 0) return map;
    }

    for (const doc of activeDoctorsList) {
      const openSlots = doc.slots
        .filter((s) => s.status === 'AVAILABLE' || s.status === 'FILLING_FAST')
        .map((s) => s.slot_time);
      if (
        editingAppointment &&
        editingAppointment.doctor_id === doc.id &&
        editingAppointment.slot_date === formDate &&
        !openSlots.includes(editingAppointment.slot_time)
      ) {
        openSlots.unshift(editingAppointment.slot_time);
      }
      map.set(doc.id, openSlots);
    }
    return map;
  }, [isEditMode, formDate, selectedDate, openRows, activeDoctorsList, editingAppointment]);

  // Keep selected slot valid if doctor/date switches away from an incompatible time
  useEffect(() => {
    if (!open || !doctorId) return;
    const slots = availableTimesByDoctor.get(doctorId) ?? [];
    if (slots.length > 0 && !slots.includes(slotTime)) {
      setSlotTime(slots[0]);
    } else if (slots.length === 0) {
      setSlotTime('');
    }
  }, [open, doctorId, availableTimesByDoctor, slotTime]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const currentDoctor = activeDoctorsList.find((d) => d.id === doctorId);
  const candidateSlots = availableTimesByDoctor.get(doctorId) ?? [];

  const handleDoctorChange = (nextDocId: string) => {
    setDoctorId(nextDocId);
    const slots = availableTimesByDoctor.get(nextDocId) ?? [];
    setSlotTime(slots[0] || '');
    const doc = activeDoctorsList.find((d) => d.id === nextDocId);
    if (doc && !doc.supports_video) setVisitMode('IN_CLINIC');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId || !slotTime || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const normalizedMode: VisitMode = currentDoctor?.supports_video ? visitMode : 'IN_CLINIC';
      if (editingAppointment) {
        await clinicApi.updateStaffAppointment(editingAppointment.id, {
          doctor_id: doctorId,
          slot_date: formDate,
          slot_time: slotTime,
          visit_mode: normalizedMode,
          reason,
          clinical_note: clinicalNote,
          status: statusValue,
        });
      } else {
        await clinicApi.createStaffAppointment({
          doctor_id: doctorId,
          slot_date: formDate,
          slot_time: slotTime,
          visit_mode: normalizedMode,
          patient_name: patientName,
          patient_phone: patientPhone,
          patient_email: patientEmail,
          reason,
          is_walk_in: isWalkIn,
        });
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : isEditMode
            ? 'Unable to update appointment.'
            : 'Unable to create appointment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="walkin-modal-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="walkin-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="atelier-scroll relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-hairline bg-white p-6 shadow-atelier-lg dark:border-white/10 dark:bg-[#12211C] sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  {isEditMode ? (
                    <>
                      <Pencil className="h-3.5 w-3.5" />
                      Update Appointment · {editingAppointment?.booking_code}
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5" />
                      Front Desk Booking
                    </>
                  )}
                </span>
                <h2
                  id="walkin-modal-title"
                  className="mt-1 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]"
                >
                  {isEditMode
                    ? `Edit Patient #${editingAppointment?.patient_number}`
                    : 'Create Patient Appointment'}
                </h2>
                <p className="mt-1 font-mono text-xs tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
                  {formatMmtDateChip(formDate, todayIso).fullLabel} · Mandalay Time
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close appointment modal"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/10 dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-clinic-terracotta/25 bg-clinic-terracotta/10 p-3.5 text-xs font-medium text-clinic-terracotta">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {!isEditMode && (
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-hairline bg-clinic-canvas p-1 dark:border-white/10 dark:bg-[#0B1411]">
                  <button
                    type="button"
                    onClick={() => setIsWalkIn(false)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                      !isWalkIn
                        ? 'bg-clinic-teal text-white shadow-sm'
                        : 'text-clinic-slate dark:text-[#9BB2A9]'
                    }`}
                  >
                    Scheduled Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsWalkIn(true)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                      isWalkIn
                        ? 'bg-clinic-teal text-white shadow-sm'
                        : 'text-clinic-slate dark:text-[#9BB2A9]'
                    }`}
                  >
                    Immediate Walk-In
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="staff-appt-date"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    <CalendarClock className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                    Visit Date (MMT)
                  </label>
                  {dateChoices.length > 0 ? (
                    <select
                      id="staff-appt-date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm font-medium text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                    >
                      {dateChoices.map((d) => {
                        const chip = formatMmtDateChip(d, todayIso);
                        return (
                          <option key={d} value={d} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                            {chip.isToday ? `Today · ${chip.fullLabel}` : chip.fullLabel}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <input
                      id="staff-appt-date"
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 font-mono text-sm text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                    />
                  )}
                </div>

                <div>
                  <label
                    htmlFor="walkin-doctor"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Doctor
                  </label>
                  <select
                    id="walkin-doctor"
                    value={doctorId}
                    disabled={!canSwitchDoctor}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm font-medium text-clinic-ink outline-none focus:border-clinic-teal disabled:opacity-70 dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    {activeDoctorsList.map((d) => (
                      <option key={d.id} value={d.id} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        {d.name} ({availableTimesByDoctor.get(d.id)?.length ?? 0} open)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="walkin-slot"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    {slotsLoading ? 'Loading slots...' : '20-Min Slot (MMT)'}
                  </label>
                  <select
                    id="walkin-slot"
                    required
                    value={slotTime}
                    onChange={(e) => setSlotTime(e.target.value)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 font-mono text-sm tabular-nums text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    {candidateSlots.length === 0 ? (
                      <option value="" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        No open slots
                      </option>
                    ) : (
                      candidateSlots.map((t) => (
                        <option key={t} value={t} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                          {formatTime12h(t).full} MMT
                          {editingAppointment &&
                          editingAppointment.slot_date === formDate &&
                          editingAppointment.slot_time === t
                            ? ' (Current)'
                            : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="walkin-mode"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Visit Mode
                  </label>
                  <select
                    id="walkin-mode"
                    value={visitMode}
                    onChange={(e) => setVisitMode(e.target.value as VisitMode)}
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    <option value="IN_CLINIC" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                      In-Clinic
                    </option>
                    {currentDoctor?.supports_video && (
                      <option value="VIDEO" className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        Video
                      </option>
                    )}
                  </select>
                </div>
              </div>

              {!isEditMode ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="walkin-name"
                        className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                      >
                        Patient Full Name
                      </label>
                      <input
                        id="walkin-name"
                        type="text"
                        required
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder=""
                        className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="walkin-phone"
                        className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                      >
                        Phone
                      </label>
                      <input
                        id="walkin-phone"
                        type="tel"
                        required
                        value={patientPhone}
                        onChange={(e) => setPatientPhone(e.target.value)}
                        placeholder="09123456789"
                        className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 font-mono text-sm tabular-nums text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="walkin-email"
                      className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                    >
                      Patient Email (links to patient portal account if registered)
                    </label>
                    <input
                      id="walkin-email"
                      type="email"
                      required
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label
                    htmlFor="staff-appt-status"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Queue Status
                  </label>
                  <select
                    id="staff-appt-status"
                    value={statusValue}
                    onChange={(e) =>
                      setStatusValue(e.target.value as Exclude<AppointmentStatus, 'CANCELLED'>)
                    }
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 text-sm text-clinic-ink outline-none focus:border-clinic-teal dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]"
                  >
                    <option value="BOOKED">Booked</option>
                    <option value="CHECKED_IN">Checked In</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="NO_SHOW">No-Show</option>
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="walkin-reason"
                  className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                >
                  Reason for Visit
                </label>
                <input
                  id="walkin-reason"
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Consultation reason..."
                  className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                />
              </div>

              {isEditMode && (
                <div>
                  <label
                    htmlFor="staff-appt-note"
                    className="mb-1.5 block text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]"
                  >
                    Reception / Clinical Note
                  </label>
                  <input
                    id="staff-appt-note"
                    type="text"
                    value={clinicalNote}
                    onChange={(e) => setClinicalNote(e.target.value)}
                    placeholder="Optional note visible on queue..."
                    className="min-h-[44px] w-full rounded-2xl border border-hairline-strong bg-clinic-canvas/40 px-4 text-sm text-clinic-ink outline-none focus:border-clinic-teal focus:bg-white dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1] dark:focus:bg-[#0B1411]"
                  />
                </div>
              )}

              <MagneticButton
                type="submit"
                disabled={submitting || candidateSlots.length === 0}
                className="w-full"
              >
                {submitting
                  ? isEditMode
                    ? 'Saving changes...'
                    : 'Creating appointment...'
                  : isEditMode
                    ? 'Save Appointment Changes'
                    : isWalkIn
                      ? 'Confirm Walk-In Slot'
                      : 'Confirm Scheduled Booking'}
              </MagneticButton>
              <p className="text-center text-xs text-clinic-slate dark:text-[#9BB2A9]">
                Saved in clinic schedule strictly under an anonymized Patient No. (PT-XXXX).
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
