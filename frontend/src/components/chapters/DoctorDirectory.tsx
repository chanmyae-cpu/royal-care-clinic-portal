import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  Languages,
  RefreshCw,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget, SlotOut } from '../../types/clinic';
import {
  MaskedTextReveal,
  SPRING_CALM,
  SpotlightBorderCard,
} from '../motion/Primitives';

interface DoctorDirectoryProps {
  meta: ClinicMeta | null;
  doctors: DoctorOut[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  selectedSpecialty: string;
  onSpecialtyChange: (spec: string) => void;
  selectedDate: string;
  onDateChange: (date: string) => void;
  availableOnly: boolean;
  onAvailableOnlyChange: (val: boolean) => void;
  onSelectSlot: (target: SelectedSlotTarget) => void;
  onRetry: () => void;
  lastSyncedLabel: string;
}

const SPECIALTIES = [
  'All',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'General Medicine',
];

export const DoctorDirectory: React.FC<DoctorDirectoryProps> = ({
  meta,
  doctors,
  loading,
  error,
  searchQuery,
  onSearchQueryChange,
  selectedSpecialty,
  onSpecialtyChange,
  selectedDate,
  onDateChange,
  availableOnly,
  onAvailableOnlyChange,
  onSelectSlot,
  onRetry,
  lastSyncedLabel,
}) => {
  const dates = meta?.available_dates ?? (selectedDate ? [selectedDate] : []);

  const renderSlotButton = (doctor: DoctorOut, slot: SlotOut) => {
    const isAvailable = slot.status === 'AVAILABLE';
    const isFillingFast = slot.status === 'FILLING_FAST';
    const isBooked = slot.status === 'BOOKED';
    const isBlocked = slot.status === 'BLOCKED';
    const isClickable = isAvailable || isFillingFast;

    if (isClickable) {
      return (
        <motion.button
          key={slot.slot_time}
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
          transition={SPRING_CALM}
          onClick={() =>
            onSelectSlot({
              doctor,
              slotDate: selectedDate,
              slotTime: slot.slot_time,
            })
          }
          aria-label={`Book ${doctor.name} at ${slot.slot_time} MMT${
            isFillingFast ? ' (Filling fast)' : ''
          }`}
          className="group relative inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-white px-3 font-mono text-xs font-medium tabular-nums text-clinic-ink transition-colors hover:border-clinic-teal hover:bg-clinic-teal hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal"
        >
          <span>{slot.slot_time}</span>
          {isFillingFast && (
            <span
              title="Filling fast"
              className="h-1.5 w-1.5 rounded-full bg-clinic-terracotta transition-colors group-hover:bg-white"
            />
          )}
        </motion.button>
      );
    }

    if (isBooked) {
      return (
        <button
          key={slot.slot_time}
          type="button"
          disabled
          aria-label={`${slot.slot_time} MMT — Booked`}
          className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-xl border border-transparent bg-clinic-stone/75 px-3 font-mono text-xs tabular-nums text-clinic-slate/55 line-through"
        >
          {slot.slot_time}
        </button>
      );
    }

    if (isBlocked) {
      return (
        <button
          key={slot.slot_time}
          type="button"
          disabled
          title={slot.block_reason || 'Unavailable'}
          aria-label={`${slot.slot_time} MMT — Blocked (${slot.block_reason || 'Unavailable'})`}
          className="slot-hatch inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-xl border border-hairline px-3 font-mono text-xs tabular-nums text-clinic-slate/50"
        >
          {slot.slot_time}
        </button>
      );
    }

    return null;
  };

  return (
    <section id="chapter-directory" className="relative scroll-mt-24 pb-24 pt-12">
      {/* Chapter Header */}
      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
              Chapter 02 · Live Availability Matrix
            </span>
            <h2 className="mt-2 font-serif text-4xl tracking-editorial text-clinic-ink sm:text-5xl">
              <MaskedTextReveal
                lines={[
                  <>
                    Choose your <em className="italic text-clinic-teal">specialist</em> &amp; time.
                  </>,
                ]}
              />
            </h2>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs text-clinic-slate">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Auto-sync 10s · {lastSyncedLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Frosted Filter Bar */}
      <div className="sticky top-[84px] z-30 border-y border-hairline bg-clinic-canvas/85 py-4 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-10">
          {/* Top Row: Search + Available Today + 7-day MMT Date Strip */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-md lg:min-w-[300px]">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-clinic-slate" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="Search doctor, specialty, or symptom..."
                  aria-label="Search specialists or symptoms"
                  className="min-h-[44px] w-full rounded-full border border-hairline bg-white pl-11 pr-4 text-sm text-clinic-ink shadow-atelier outline-none transition-colors placeholder:text-clinic-slate/70 focus:border-clinic-teal"
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={availableOnly}
                onClick={() => onAvailableOnlyChange(!availableOnly)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-colors ${
                  availableOnly
                    ? 'border-clinic-teal bg-clinic-sage text-clinic-sage-ink'
                    : 'border-hairline bg-white text-clinic-slate hover:text-clinic-ink'
                }`}
              >
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full transition-colors ${
                    availableOnly ? 'bg-clinic-teal' : 'bg-clinic-ink/20'
                  }`}
                />
                Available on Selected Day
              </button>
            </div>

            {/* 7-day MMT date strip */}
            <div
              role="tablist"
              aria-label="7-day Mandalay schedule dates"
              className="atelier-scroll relative isolate flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {dates.map((dateIso) => {
                const chip = formatMmtDateChip(dateIso, meta?.current_date_mmt);
                const isActive = selectedDate === dateIso;
                return (
                  <button
                    key={dateIso}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onDateChange(dateIso)}
                    className={`relative flex min-h-[44px] min-w-[68px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 text-center transition-colors ${
                      isActive
                        ? 'border-transparent text-white'
                        : 'border-hairline bg-white/85 text-clinic-ink hover:border-clinic-teal/35'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="date-active-pill"
                        transition={SPRING_CALM}
                        className="absolute inset-0 z-0 rounded-2xl bg-clinic-ink"
                      />
                    )}
                    <span
                      className={`relative z-10 font-mono text-[10px] uppercase tracking-wider ${
                        isActive ? 'text-clinic-sage' : 'text-clinic-slate'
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

          {/* Bottom Row: Morphing Specialty Pills */}
          <div className="atelier-scroll relative isolate flex items-center gap-2 overflow-x-auto pb-1">
            {SPECIALTIES.map((spec) => {
              const active = selectedSpecialty === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  onClick={() => onSpecialtyChange(spec)}
                  className={`relative min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'text-clinic-slate hover:text-clinic-ink'
                  }`}
                >
                  {!active && (
                    <span className="absolute inset-0 z-0 rounded-full border border-hairline bg-white/75" />
                  )}
                  {active && (
                    <motion.span
                      layoutId="specialty-active-pill"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                    />
                  )}
                  <span className="relative z-10">{spec}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-10">
        {error && (
          <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-3xl border border-clinic-terracotta/25 bg-clinic-terracotta/10 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-clinic-terracotta">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Live schedule connection paused</p>
                <p className="mt-0.5 text-xs">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-clinic-terracotta px-5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Sync
            </button>
          </div>
        )}

        {/* Slot Status Legend */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-xs text-clinic-slate">
          <span className="font-mono uppercase tracking-wider">
            Showing <strong className="tabular-nums text-clinic-ink">{doctors.length}</strong>{' '}
            specialist{doctors.length === 1 ? '' : 's'}
          </span>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-hairline-strong bg-white" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-clinic-terracotta" />
              Filling Fast
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-clinic-stone" />
              Booked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="slot-hatch h-3 w-3 rounded border border-hairline" />
              Blocked
            </span>
          </div>
        </div>

        {loading && doctors.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-3xl border border-hairline bg-white p-7"
              />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="rounded-3xl border border-hairline bg-white p-10 text-center shadow-atelier">
            <Sparkles className="mx-auto h-7 w-7 text-clinic-teal" />
            <h3 className="mt-3 font-serif text-3xl text-clinic-ink">
              No specialists match this filter
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-clinic-slate">
              Try clearing your keyword search or switching to another date in the 7-day MMT
              window.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                onSpecialtyChange('All');
                onAvailableOnlyChange(false);
              }}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-clinic-teal px-6 text-sm font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {doctors.map((doctor) => (
                <motion.div
                  key={doctor.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={SPRING_CALM}
                >
                  <SpotlightBorderCard className="h-full p-7">
                    <div className="flex h-full flex-col justify-between">
                      <div>
                        {/* Header row */}
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-clinic-sage px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-clinic-sage-ink">
                                {doctor.specialty}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-clinic-slate">
                                {doctor.experience_years} yrs exp
                              </span>
                            </div>
                            <h3 className="mt-3 font-serif text-3xl tracking-tight text-clinic-ink">
                              {doctor.name}
                            </h3>
                            <p className="mt-1 text-xs font-medium text-clinic-slate">
                              {doctor.credentials}
                            </p>
                          </div>

                          <div className="text-right">
                            <span className="block font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                              Consultation
                            </span>
                            <span className="font-mono text-lg font-semibold tabular-nums text-clinic-ink">
                              {formatMmk(doctor.fee_mmk)}
                            </span>
                          </div>
                        </div>

                        {/* Bio */}
                        <p className="mt-4 text-sm leading-relaxed text-clinic-slate">
                          {doctor.bio}
                        </p>

                        {/* Metadata badges */}
                        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-clinic-slate">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 py-1">
                            <Building2 className="h-3.5 w-3.5 text-clinic-teal" />
                            {doctor.room_number}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 py-1">
                            <Languages className="h-3.5 w-3.5 text-clinic-teal" />
                            {doctor.languages.join(', ')}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1 font-medium text-clinic-ink">
                            In-Clinic
                          </span>
                          {doctor.supports_video && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-clinic-teal/25 bg-clinic-sage/60 px-3 py-1 font-medium text-clinic-sage-ink">
                              <Video className="h-3 w-3" />
                              Video
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Time Slots Grid */}
                      <div className="mt-6 border-t border-hairline pt-5">
                        <div className="mb-3 flex items-center justify-between">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-clinic-slate">
                            Select Time Slot (MMT)
                          </span>
                          <span className="font-mono text-xs tabular-nums text-clinic-teal">
                            {doctor.open_slots_count} open
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                          {doctor.slots.map((slot) => renderSlotButton(doctor, slot))}
                        </div>
                      </div>
                    </div>
                  </SpotlightBorderCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </section>
  );
};
