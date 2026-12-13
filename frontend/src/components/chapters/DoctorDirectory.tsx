import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ChevronDown,
  Clock,
  RefreshCw,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, DaypartKey, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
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

function groupSlotsByPeriod(
  slots: SlotOut[]
): { daypart: DaypartKey; items: SlotOut[] }[] {
  const morning = slots.filter((s) => s.slot_time < '12:00');
  const afternoon = slots.filter((s) => s.slot_time >= '12:00' && s.slot_time < '17:00');
  const evening = slots.filter((s) => s.slot_time >= '17:00');
  return [
    { daypart: 'morning' as DaypartKey, items: morning },
    { daypart: 'afternoon' as DaypartKey, items: afternoon },
    { daypart: 'evening' as DaypartKey, items: evening },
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
  const { lang, t, tSpecialty, tDaypart } = useAppSettings();
  const [expandedDoctors, setExpandedDoctors] = useState<Record<string, boolean>>({});
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 768px)');
    setIsDesktop(mq.matches);
    const handler = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const shouldReduceMotion = useReducedMotion();

  const toggleDoctorSlots = (doctorId: string) => {
    setExpandedDoctors((prev) => ({ ...prev, [doctorId]: !prev[doctorId] }));
  };

  const renderSlotButton = (doctor: DoctorOut, slot: SlotOut, slotIdx = 0) => {
    const isAvailable = slot.status === 'AVAILABLE';
    const isFillingFast = slot.status === 'FILLING_FAST';
    const isBooked = slot.status === 'BOOKED';
    const isBlocked = slot.status === 'BLOCKED';
    const isClickable = isAvailable || isFillingFast;
    const fmt = formatTime12h(slot.slot_time);

    if (isClickable) {
      return (
        <motion.button
          key={slot.slot_time}
          type="button"
          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          transition={{ ...SPRING_CALM, delay: Math.min(slotIdx * 0.015, 0.16) }}
          onClick={() =>
            onSelectSlot({
              doctor,
              slotDate: selectedDate,
              slotTime: slot.slot_time,
            })
          }
          aria-label={`Book ${doctor.name} at ${fmt.full} MMT${
            isFillingFast ? ' (Almost full)' : ''
          }`}
          className="group relative inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-clinic-teal/25 bg-white/95 px-1.5 font-mono text-[11px] font-semibold tabular-nums text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal hover:bg-clinic-teal hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal dark:border-emerald-400/25 dark:bg-[#192D26] dark:text-[#EEF4F1] dark:hover:border-clinic-teal dark:hover:bg-clinic-teal sm:min-h-[44px] sm:px-2 sm:text-xs"
        >
          <span>{fmt.time12}</span>
          <span className="text-[10px] font-medium opacity-75">{fmt.period}</span>
          {isFillingFast && (
            <span
              title="Filling fast"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-clinic-terracotta transition-colors group-hover:bg-white"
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
          aria-label={`${fmt.full} MMT — Booked`}
          className="inline-flex min-h-[42px] min-w-0 cursor-not-allowed items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-transparent bg-clinic-stone/70 px-1.5 font-mono text-[11px] tabular-nums text-clinic-slate/50 line-through dark:bg-white/5 dark:text-[#6E857D] sm:min-h-[44px] sm:px-2 sm:text-xs"
        >
          <span>{fmt.time12}</span>
          <span className="text-[10px] opacity-75">{fmt.period}</span>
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
          aria-label={`${fmt.full} MMT — Unavailable (${slot.block_reason || 'Blocked'})`}
          className="inline-flex min-h-[42px] min-w-0 cursor-not-allowed items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-dashed border-hairline px-1.5 font-mono text-[11px] tabular-nums text-clinic-slate/45 dark:border-white/10 dark:text-[#6E857D] sm:min-h-[44px] sm:px-2 sm:text-xs"
        >
          <span>{fmt.time12}</span>
          <span className="text-[10px] opacity-75">{fmt.period}</span>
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
            <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
              {t('dirEyebrow')}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
              <MaskedTextReveal lines={[t('dirHeading')]} />
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
            <span className="inline-flex items-center gap-2 rounded-full border border-hairline bg-white/90 px-3.5 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#12211C]/90">
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              {t('dirAutoSync')} ·{' '}
              <span className="font-mono tabular-nums">{lastSyncedLabel}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Glass Filter Bar */}
      <div className="sticky top-[74px] z-30 border-y border-hairline bg-white/80 py-3.5 backdrop-blur-2xl dark:border-white/10 dark:bg-[#09110e]/85 sm:top-[84px] sm:py-4">
        <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-md lg:min-w-[300px]">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-clinic-slate dark:text-[#9BB2A9]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder={t('dirSearchPlaceholder')}
                  aria-label="Search specialists or symptoms"
                  className="min-h-[44px] w-full rounded-full border border-hairline bg-white pl-11 pr-4 text-sm text-clinic-ink shadow-atelier outline-none transition-colors placeholder:text-clinic-slate/70 focus:border-clinic-teal dark:border-white/10 dark:bg-[#12211C] dark:text-[#EEF4F1] dark:placeholder:text-[#7A9188]"
                />
              </div>

              <motion.button
                type="button"
                role="switch"
                aria-checked={availableOnly}
                whileTap={{ scale: 0.96 }}
                whileHover={{ y: -1 }}
                transition={SPRING_CALM}
                onClick={() => onAvailableOnlyChange(!availableOnly)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border pl-2.5 pr-4 text-xs font-semibold transition-colors ${
                  availableOnly
                    ? 'border-clinic-teal bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'border-hairline bg-white text-clinic-slate hover:text-clinic-ink dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]'
                }`}
              >
                <span
                  className={`relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                    availableOnly
                      ? 'justify-end bg-clinic-teal dark:bg-emerald-500'
                      : 'justify-start bg-clinic-ink/20 dark:bg-white/20'
                  }`}
                >
                  <motion.span
                    layout
                    transition={SPRING_CALM}
                    className="h-4 w-4 rounded-full bg-white shadow-sm"
                  />
                </span>
                {t('dirOpenOnly')}
              </motion.button>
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
                  <motion.button
                    key={dateIso}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_CALM}
                    onClick={() => onDateChange(dateIso)}
                    className={`relative flex min-h-[44px] min-w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border px-3 py-1.5 text-center transition-colors ${
                      isActive
                        ? 'border-transparent text-white'
                        : 'border-hairline bg-white text-clinic-ink hover:border-clinic-teal/35 dark:border-white/10 dark:bg-[#12211C] dark:text-[#EEF4F1]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="date-active-pill"
                        transition={SPRING_CALM}
                        className="absolute inset-0 z-0 rounded-2xl bg-clinic-ink dark:bg-clinic-teal"
                      />
                    )}
                    <span
                      className={`relative z-10 text-[11px] font-medium ${
                        isActive ? 'text-clinic-sage dark:text-white/85' : 'text-clinic-slate dark:text-[#9BB2A9]'
                      }`}
                    >
                      {chip.isToday ? t('heroToday') : chip.weekday}
                    </span>
                    <span className="relative z-10 font-mono text-xs font-semibold tabular-nums">
                      {chip.dayNum} {chip.month}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="atelier-scroll relative isolate flex items-center gap-2 overflow-x-auto pb-1">
            {SPECIALTIES.map((spec) => {
              const active = selectedSpecialty === spec;
              return (
                <motion.button
                  key={spec}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_CALM}
                  onClick={() => onSpecialtyChange(spec)}
                  className={`relative min-h-[42px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                    active
                      ? 'text-white'
                      : 'text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-[#EEF4F1]'
                  }`}
                >
                  {!active && (
                    <span className="absolute inset-0 z-0 rounded-full border border-hairline bg-white dark:border-white/10 dark:bg-[#12211C]" />
                  )}
                  {active && (
                    <motion.span
                      layoutId="specialty-active-pill"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-full bg-clinic-teal"
                    />
                  )}
                  <span className="relative z-10">{tSpecialty(spec)}</span>
                </motion.button>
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

        <div className="mb-6 flex items-center justify-between gap-4 text-xs text-clinic-slate dark:text-[#9BB2A9]">
          <span className="font-medium">
            {t('dirShowing')}{' '}
            <strong className="tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
              {doctors.length}
            </strong>{' '}
            {doctors.length === 1 ? t('dirSpecialistSingular') : t('dirSpecialistPlural')}
          </span>
        </div>

        {loading && doctors.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-3xl border border-hairline bg-white p-7 dark:border-white/10 dark:bg-[#12211C]"
              />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <div className="rounded-3xl border border-hairline bg-white/90 p-10 text-center shadow-atelier backdrop-blur-md dark:border-white/10 dark:bg-[#12211C]/90">
            <Sparkles className="mx-auto h-7 w-7 text-clinic-teal dark:text-emerald-400" />
            <h3 className="mt-3 font-display text-2xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
              {t('dirEmptyTitle')}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-clinic-slate dark:text-[#9BB2A9]">
              {t('dirEmptyDesc')}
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
              {t('dirResetAll')}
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
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                    transition={{
                      ...SPRING_CALM,
                      delay: Math.min(cardIndex * 0.06, 0.24),
                    }}
                    className="group/doc"
                  >
                    <SpotlightBorderCard className="h-full border-hairline bg-white/92 p-5 backdrop-blur-md transition-colors hover:border-[#00d4a4]/55 dark:bg-[#101F1A]/90 dark:hover:border-[#00d4a4]/45 sm:p-7">
                      <div className="flex h-full flex-col justify-between">
                        <div>
                          {/* Header with Doctor Avatar Crest + Fee */}
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                            <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:gap-4">
                              <div className="shrink-0 transition-transform duration-300 group-hover/doc:scale-105">
                                <DoctorAvatar
                                  doctorId={doctor.id}
                                  name={doctor.name}
                                  specialty={doctor.specialty}
                                  size="lg"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full bg-clinic-sage px-2.5 py-0.5 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                                    {tSpecialty(doctor.specialty)}
                                  </span>
                                  <span className="text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                                    {doctor.experience_years} {t('dirYrsExp')}
                                  </span>
                                </div>
                                <h3 className="mt-1.5 break-words font-display text-xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-2xl">
                                  {doctor.name}
                                </h3>
                                <p className="mt-0.5 break-words text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                                  {doctor.credentials}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-baseline gap-2 sm:block sm:text-right">
                              <span className="text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9] sm:block">
                                {t('dirFee')}
                              </span>
                              <span className="font-mono text-sm font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1] sm:text-base">
                                {formatMmk(doctor.fee_mmk)}
                              </span>
                            </div>
                          </div>

                          <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                            {doctor.bio}
                          </p>

                          {/* Clean Metadata Summary */}
                          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                            {doctor.supports_in_clinic && <span>{t('dirInClinic')}</span>}
                            <span>· {doctor.languages.join(', ')}</span>
                            {doctor.supports_video && (
                              <span className="inline-flex items-center gap-1 text-clinic-teal dark:text-emerald-300">
                                <Video className="h-3.5 w-3.5" />
                                {t('dirVideoReady')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Grouped Morning / Afternoon / Evening Slots */}
                        <div className="mt-6 border-t border-hairline pt-5 dark:border-white/10">
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                              {t('dirAvailableTimes')}
                            </span>
                            {firstOpenOnDay ? (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.95 }}
                                whileHover={{ y: -1 }}
                                transition={SPRING_CALM}
                                onClick={() =>
                                  onSelectSlot({
                                    doctor,
                                    slotDate: selectedDate,
                                    slotTime: firstOpenOnDay.slot_time,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1.5 text-xs font-semibold text-clinic-sage-ink transition-colors hover:bg-clinic-teal hover:text-white dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-clinic-teal dark:hover:text-white"
                              >
                                <Clock className="h-3 w-3" />
                                {t('dirNextChip')}: {formatTime12h(firstOpenOnDay.slot_time).full} ·{' '}
                                {doctor.open_slots_count} {t('dirOpenWord')}
                              </motion.button>
                            ) : (
                              <span className="text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                                {t('dirNoOpenOnDate')}
                              </span>
                            )}
                          </div>

                          <div className="mb-3 flex items-center justify-between md:hidden">
                            <span className="text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                              {lang === 'my'
                                ? 'အချိန်အားလုံး ကြည့်ရန်'
                                : 'Browse all daily slots'}
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.95 }}
                              transition={SPRING_CALM}
                              aria-expanded={Boolean(expandedDoctors[doctor.id])}
                              onClick={() => toggleDoctorSlots(doctor.id)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-hairline bg-clinic-canvas px-3.5 text-xs font-semibold text-clinic-ink transition-colors hover:border-clinic-teal dark:border-white/15 dark:bg-[#192D26] dark:text-[#EEF4F1]"
                            >
                              <span>
                                {expandedDoctors[doctor.id]
                                  ? lang === 'my'
                                    ? 'အချိန်များ ဖုံးထားမည်'
                                    : 'Hide Times'
                                  : lang === 'my'
                                    ? `အချိန်အားလုံး (${doctor.open_slots_count})`
                                    : `All Times (${doctor.open_slots_count})`}
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                  expandedDoctors[doctor.id] ? 'rotate-180' : ''
                                }`}
                              />
                            </motion.button>
                          </div>

                          <AnimatePresence initial={false}>
                            {(isDesktop || expandedDoctors[doctor.id]) && (
                              <motion.div
                                initial={isDesktop ? false : { height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={isDesktop ? undefined : { height: 0, opacity: 0 }}
                                transition={SPRING_CALM}
                                className="overflow-hidden"
                              >
                                <div className="space-y-3 pt-1">
                                  {slotGroups.map((group) => (
                                    <div key={group.daypart}>
                                      <span className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                                        <DaypartIcon daypart={group.daypart} className="h-3.5 w-3.5" />
                                        {tDaypart(group.daypart)}
                                      </span>
                                      <div className="grid grid-cols-2 gap-1.5 min-[360px]:grid-cols-3 sm:grid-cols-5 sm:gap-2">
                                        {group.items.map((slot, slotIdx) => renderSlotButton(doctor, slot, slotIdx))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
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
