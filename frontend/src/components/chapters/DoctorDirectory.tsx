import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  Clock,
  Languages,
  RefreshCw,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget, SlotOut } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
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

function groupSlotsByPeriod(slots: SlotOut[]): { label: string; items: SlotOut[] }[] {
  const morning = slots.filter((s) => s.slot_time < '12:00');
  const afternoon = slots.filter((s) => s.slot_time >= '12:00' && s.slot_time < '17:00');
  const evening = slots.filter((s) => s.slot_time >= '17:00');
  return [
    { label: 'Morning', items: morning },
    { label: 'Afternoon', items: afternoon },
    { label: 'Evening', items: evening },
  ].filter((g) => g.items.length > 0);
}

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
            isFillingFast ? ' (Almost full)' : ''
          }`}
          className="group relative inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-clinic-teal/25 bg-white/95 px-3 font-mono text-xs font-semibold tabular-nums text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal hover:bg-clinic-teal hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal"
        >
          <span>{slot.slot_time}</span>
          {isFillingFast && (
            <span
              title="Almost full"
              className="h-2 w-2 rounded-full bg-clinic-terracotta transition-colors group-hover:bg-white"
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
          className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-xl border border-transparent bg-clinic-stone/80 px-3 font-mono text-xs tabular-nums text-clinic-slate/55 line-through"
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
          aria-label={`${slot.slot_time} MMT — Unavailable (${slot.block_reason || 'Blocked'})`}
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
      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="text-xs font-semibold text-clinic-teal">Live Doctor Directory</span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-clinic-ink sm:text-4xl">
              <MaskedTextReveal lines={['Choose your specialist and time slot']} />
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-clinic-slate">
            <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white/90 px-3.5 py-1.5 shadow-sm backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Auto-syncs every 10s · <span className="font-mono tabular-nums">{lastSyncedLabel}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Glass Filter Bar */}
      <div className="sticky top-[84px] z-30 border-y border-hairline bg-white/75 py-4 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-10">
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
                Open Slots Only
              </button>
            </div>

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
                    className={`relative flex min-h-[44px] min-w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 text-center transition-colors ${
                      isActive
                        ? 'border-transparent text-white'
                        : 'border-hairline bg-white text-clinic-ink hover:border-clinic-teal/35'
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
                      className={`relative z-10 text-[11px] font-medium ${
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

          <div className="atelier-scroll relative isolate flex items-center gap-2 overflow-x-auto pb-1">
            {SPECIALTIES.map((spec) => {
              const active = selectedSpecialty === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  onClick={() => onSpecialtyChange(spec)}
                  className={`relative min-h-[42px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'text-clinic-slate hover:text-clinic-ink'
                  }`}
                >
                  {!active && (
                    <span className="absolute inset-0 z-0 rounded-full border border-hairline bg-white" />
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

      {/* Directory Grid */}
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

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-xs text-clinic-slate">
          <span className="font-medium">
            Showing <strong className="tabular-nums text-clinic-ink">{doctors.length}</strong>{' '}
            specialist{doctors.length === 1 ? '' : 's'}
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-clinic-teal/40 bg-white" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-clinic-terracotta" />
              Almost Full
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-clinic-stone" />
              Booked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="slot-hatch h-3 w-3 rounded border border-hairline" />
              Unavailable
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
          <div className="rounded-3xl border border-hairline bg-white/90 p-10 text-center shadow-atelier backdrop-blur-md">
            <Sparkles className="mx-auto h-7 w-7 text-clinic-teal" />
            <h3 className="mt-3 font-display text-2xl font-bold text-clinic-ink">
              No doctors match your current filter
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-clinic-slate">
              Try clearing your search term or selecting another date from the 7-day Mandalay
              schedule.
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
              Show All Doctors
            </button>
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {doctors.map((doctor, cardIndex) => {
                const slotGroups = groupSlotsByPeriod(doctor.slots);
                const firstOpenOnDay = doctor.slots.find(
                  (s) => s.status === 'AVAILABLE' || s.status === 'FILLING_FAST'
                );

                return (
                  <motion.div
                    key={doctor.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{
                      ...SPRING_CALM,
                      delay: Math.min(cardIndex * 0.06, 0.24),
                    }}
                  >
                    <SpotlightBorderCard className="h-full bg-white/90 p-7 backdrop-blur-md">
                      <div className="flex h-full flex-col justify-between">
                        <div>
                          {/* Header with Doctor Avatar Crest + Fee */}
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-4">
                              <DoctorAvatar
                                name={doctor.name}
                                specialty={doctor.specialty}
                                size="lg"
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-xs font-semibold text-clinic-sage-ink">
                                    {doctor.specialty}
                                  </span>
                                  <span className="text-xs font-medium text-clinic-slate">
                                    {doctor.experience_years} yrs exp
                                  </span>
                                </div>
                                <h3 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-clinic-ink">
                                  {doctor.name}
                                </h3>
                                <p className="mt-0.5 text-xs font-medium text-clinic-slate">
                                  {doctor.credentials}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              <span className="block text-[11px] font-medium text-clinic-slate">
                                Fee
                              </span>
                              <span className="font-mono text-base font-semibold tabular-nums text-clinic-ink">
                                {formatMmk(doctor.fee_mmk)}
                              </span>
                            </div>
                          </div>

                          <p className="mt-4 text-sm leading-relaxed text-clinic-slate">
                            {doctor.bio}
                          </p>

                          {/* Clean Metadata & Next Available Chip */}
                          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-clinic-slate">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 py-1 font-medium">
                              <Building2 className="h-3.5 w-3.5 text-clinic-teal" />
                              {doctor.room_number}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3 py-1 font-medium">
                              <Languages className="h-3.5 w-3.5 text-clinic-teal" />
                              {doctor.languages.join(', ')}
                            </span>
                            {doctor.supports_video && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-clinic-teal/25 bg-clinic-sage px-3 py-1 font-medium text-clinic-sage-ink">
                                <Video className="h-3.5 w-3.5" />
                                Video Ready
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Grouped Morning / Afternoon / Evening Slots */}
                        <div className="mt-6 border-t border-hairline pt-5">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-clinic-ink">
                              Available Times (MMT)
                            </span>
                            {firstOpenOnDay ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectSlot({
                                    doctor,
                                    slotDate: selectedDate,
                                    slotTime: firstOpenOnDay.slot_time,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink transition-colors hover:bg-clinic-teal hover:text-white"
                              >
                                <Clock className="h-3 w-3" />
                                Next: {firstOpenOnDay.slot_time} · {doctor.open_slots_count} open
                              </button>
                            ) : (
                              <span className="text-xs font-medium text-clinic-slate">
                                No open slots on this date
                              </span>
                            )}
                          </div>

                          <div className="space-y-3">
                            {slotGroups.map((group) => (
                              <div key={group.label}>
                                <span className="mb-1.5 block text-[11px] font-semibold text-clinic-slate">
                                  {group.label}
                                </span>
                                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                                  {group.items.map((slot) => renderSlotButton(doctor, slot))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </SpotlightBorderCard>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </section>
  );
};
