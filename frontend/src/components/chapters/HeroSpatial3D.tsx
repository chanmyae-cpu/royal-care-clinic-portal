import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Calendar, Clock, ShieldCheck, Sparkles, Stethoscope, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatTime12h, getLiveMandalayClock12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import {
  AnimatedCounter,
  MagneticButton,
  MaskedTextReveal,
  SPRING_CALM,
  SpatialTiltCard,
} from '../motion/Primitives';

interface HeroSpatial3DProps {
  meta: ClinicMeta | null;
  doctors: DoctorOut[];
  selectedSpecialty: string;
  selectedDate: string;
  onQuickSearch: (specialty: string, date: string) => void;
  onReserveSlot: (target: SelectedSlotTarget) => void;
}

const SPECIALTY_OPTIONS = [
  'All',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'General Medicine',
];

export const HeroSpatial3D: React.FC<HeroSpatial3DProps> = ({
  meta,
  doctors,
  selectedSpecialty,
  selectedDate,
  onQuickSearch,
  onReserveSlot,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { t, tSpecialty } = useAppSettings();

  const [draftSpecialty, setDraftSpecialty] = useState(selectedSpecialty);
  const [draftDate, setDraftDate] = useState(selectedDate);
  const [mmtClock, setMmtClock] = useState(() => getLiveMandalayClock12h());

  useEffect(() => {
    setDraftSpecialty(selectedSpecialty);
  }, [selectedSpecialty]);

  useEffect(() => {
    if (selectedDate) setDraftDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMmtClock(getLiveMandalayClock12h());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const cardParallaxY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 40]);

  const nextDoctor = React.useMemo(() => {
    const withSlotToday = doctors.find((d) =>
      d.slots.some((s) => s.status === 'AVAILABLE' || s.status === 'FILLING_FAST')
    );
    if (withSlotToday) {
      const slot = withSlotToday.slots.find(
        (s) => s.status === 'AVAILABLE' || s.status === 'FILLING_FAST'
      );
      return {
        doctor: withSlotToday,
        date: selectedDate || meta?.current_date_mmt || '',
        time: slot?.slot_time || withSlotToday.next_available_time || '09:00',
      };
    }
    const fallback = doctors.find((d) => d.next_available_date && d.next_available_time);
    if (!fallback || !fallback.next_available_date || !fallback.next_available_time) return null;
    return {
      doctor: fallback,
      date: fallback.next_available_date,
      time: fallback.next_available_time,
    };
  }, [doctors, selectedDate, meta?.current_date_mmt]);

  const dateOptions = meta?.available_dates ?? (selectedDate ? [selectedDate] : []);

  const handleSubmitQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickSearch(draftSpecialty, draftDate || dateOptions[0] || '');
  };

  return (
    <section
      ref={sectionRef}
      id="chapter-hero"
      className="relative mx-auto flex min-h-[84vh] max-w-7xl items-center px-4 pb-14 pt-28 sm:px-6 lg:px-10 lg:pb-20 lg:pt-32"
    >
      <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left 7 Cols */}
        <div className="lg:col-span-7">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_CALM}
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-hairline bg-white px-4 py-1.5 shadow-atelier dark:border-white/10 dark:bg-[#12211C]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-clinic-teal opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-clinic-teal dark:bg-emerald-400" />
            </span>
            <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              {t('heroLiveBadge')}
            </span>
          </motion.div>

          <h1 className="editorial-display text-clinic-ink dark:text-[#EEF4F1]">
            <MaskedTextReveal
              lines={[
                t('heroLine1'),
                <>
                  <span className="text-clinic-teal dark:text-emerald-400">{t('heroLine2Prefix')}</span>{' '}
                  {t('heroLine2Suffix')}
                </>,
                t('heroLine3'),
              ]}
            />
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 max-w-xl text-base leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-lg"
          >
            {t('heroSubtitle')}
          </motion.p>

          {/* Clean Quick-Search Card */}
          <motion.form
            onSubmit={handleSubmitQuickSearch}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 rounded-3xl border border-hairline bg-white p-3 shadow-atelier-lg dark:border-white/10 dark:bg-[#12211C] sm:rounded-full sm:p-2"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="flex min-h-[50px] flex-1 items-center gap-3 rounded-2xl px-4 py-2 transition-colors hover:bg-clinic-canvas dark:hover:bg-[#192D26] sm:rounded-full">
                <Stethoscope className="h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                <div className="flex w-full flex-col">
                  <span className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                    {t('heroDepartment')}
                  </span>
                  <select
                    aria-label="Filter by department"
                    value={draftSpecialty}
                    onChange={(e) => setDraftSpecialty(e.target.value)}
                    className="w-full cursor-pointer bg-transparent text-sm font-semibold text-clinic-ink outline-none dark:bg-[#12211C] dark:text-[#EEF4F1]"
                  >
                    {SPECIALTY_OPTIONS.map((spec) => (
                      <option key={spec} value={spec} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                        {spec === 'All' ? t('heroAllSpecialties') : tSpecialty(spec)}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <div className="hidden h-8 w-px bg-clinic-ink/10 dark:bg-white/10 sm:block" />

              <label className="flex min-h-[50px] flex-1 items-center gap-3 rounded-2xl px-4 py-2 transition-colors hover:bg-clinic-canvas dark:hover:bg-[#192D26] sm:rounded-full">
                <Calendar className="h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                <div className="flex w-full flex-col">
                  <span className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                    {t('heroVisitDate')}
                  </span>
                  <select
                    aria-label="Select visit date in Mandalay time"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="w-full cursor-pointer bg-transparent text-sm font-semibold text-clinic-ink outline-none dark:bg-[#12211C] dark:text-[#EEF4F1]"
                  >
                    {dateOptions.map((d) => {
                      const chip = formatMmtDateChip(d, meta?.current_date_mmt);
                      return (
                        <option key={d} value={d} className="dark:bg-[#12211C] dark:text-[#EEF4F1]">
                          {chip.isToday ? `${t('heroToday')} · ${chip.fullLabel}` : chip.fullLabel}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </label>

              <MagneticButton type="submit" className="w-full shrink-0 sm:w-auto">
                {t('heroFindSlots')}
              </MagneticButton>
            </div>
          </motion.form>

          {/* Clean Trust Strip */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.42, duration: 0.6 }}
            className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
              <span className="tabular-nums">
                {meta?.total_specialists ?? 8} {t('heroVerifiedDoctors')}
              </span>
            </span>
            <span aria-hidden="true" className="text-clinic-ink/20 dark:text-white/20">
              ·
            </span>
            <span>{t('heroNoDoubleBook')}</span>
            <span aria-hidden="true" className="text-clinic-ink/20 dark:text-white/20">
              ·
            </span>
            <span>{t('heroFreeCancel')}</span>
            <span aria-hidden="true" className="text-clinic-ink/20 dark:text-white/20">
              ·
            </span>
            <span>Name Private (Patient ID Only)</span>
          </motion.div>
        </div>

        {/* Right 5 Cols: Weightless Glassmorphic Spatial Card */}
        <motion.div style={{ y: cardParallaxY }} className="lg:col-span-5">
          <SpatialTiltCard maxTilt={9} className="mx-auto max-w-md lg:max-w-none">
            <div className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-white/75 p-7 shadow-atelier-lg backdrop-blur-xl dark:border-white/10 dark:bg-[#12211C]/80">
              {/* Soft botanical radial glass wash */}
              <div
                style={{ transform: 'translateZ(0px)' }}
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <div
                  className="absolute -right-12 -top-12 h-56 w-56 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(15, 118, 110, 0.14) 0%, transparent 70%)',
                  }}
                />
                <svg
                  viewBox="0 0 420 460"
                  fill="none"
                  className="h-full w-full text-clinic-teal opacity-[0.14] dark:text-emerald-400"
                  aria-hidden="true"
                >
                  <circle cx="330" cy="88" r="145" stroke="currentColor" strokeWidth="1" />
                  <circle
                    cx="330"
                    cy="88"
                    r="102"
                    stroke="currentColor"
                    strokeWidth="0.75"
                    strokeDasharray="4 6"
                  />
                </svg>
              </div>

              {/* Mid layer: Telemetry Plate */}
              <div
                style={{ transform: 'translateZ(26px)' }}
                className="relative z-10 rounded-2xl border border-hairline bg-white/85 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#192D26]/90"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                      {t('heroTodayTitle')}
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <AnimatedCounter
                        value={meta?.total_open_slots_today ?? 0}
                        className="text-3xl font-bold text-clinic-ink dark:text-[#EEF4F1]"
                      />
                      <span className="text-xs font-medium text-clinic-slate dark:text-[#9BB2A9]">
                        {t('heroOpenSlotsToday')}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-hairline bg-clinic-canvas/85 px-3.5 py-2 text-right dark:border-white/10 dark:bg-[#0B1411]">
                    <span className="inline-flex items-center justify-end gap-1.5 text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                      <DaypartIcon daypart={mmtClock.daypart} className="h-3.5 w-3.5" />
                      {t('heroMandalayTime')}
                    </span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold tabular-nums text-clinic-teal dark:text-emerald-400">
                      {mmtClock.full} MMT
                    </span>
                  </div>
                </div>
              </div>

              {/* Front layer: Next Available Doctor Card */}
              <div
                style={{ transform: 'translateZ(54px)' }}
                className="relative z-20 mt-5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier dark:border-white/10 dark:bg-[#192D26]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('heroEarliestAvailable')}
                  </span>
                  {nextDoctor && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                      {formatMmk(nextDoctor.doctor.fee_mmk)}
                    </span>
                  )}
                </div>

                {nextDoctor ? (
                  <>
                    <div className="mt-4 flex items-center gap-3.5">
                      <DoctorAvatar
                        doctorId={nextDoctor.doctor.id}
                        name={nextDoctor.doctor.name}
                        specialty={nextDoctor.doctor.specialty}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-2xl">
                          {nextDoctor.doctor.name}
                        </h2>
                        <p className="mt-0.5 text-xs font-semibold text-clinic-teal dark:text-emerald-400 sm:text-sm">
                          {tSpecialty(nextDoctor.doctor.specialty)} · {nextDoctor.doctor.credentials}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-clinic-canvas/75 px-4 py-3 dark:border-white/10 dark:bg-[#0B1411]/70">
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                        <div>
                          <span className="block text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                            {t('heroNextOpenTime')}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                            <DaypartIcon
                              daypart={formatTime12h(nextDoctor.time).daypart}
                              className="h-3.5 w-3.5"
                            />
                            {formatMmtDateChip(nextDoctor.date, meta?.current_date_mmt).isToday
                              ? t('heroToday')
                              : formatMmtDateChip(nextDoctor.date, meta?.current_date_mmt)
                                  .fullLabel}{' '}
                            · {formatTime12h(nextDoctor.time).full}
                          </span>
                        </div>
                      </div>

                      {nextDoctor.doctor.supports_video && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-1 text-xs font-medium text-clinic-slate dark:border-white/10 dark:bg-[#12211C] dark:text-[#9BB2A9]">
                          <Video className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
                          Video
                        </span>
                      )}
                    </div>

                    <div className="mt-5">
                      <MagneticButton
                        onClick={() =>
                          onReserveSlot({
                            doctor: nextDoctor.doctor,
                            slotDate: nextDoctor.date,
                            slotTime: nextDoctor.time,
                          })
                        }
                        className="w-full"
                      >
                        {t('heroBookThisSlot')}
                      </MagneticButton>
                    </div>
                  </>
                ) : (
                  <div className="mt-5 rounded-2xl border border-hairline bg-clinic-canvas p-5 text-sm text-clinic-slate dark:border-white/10 dark:bg-[#0B1411] dark:text-[#9BB2A9]">
                    {t('introConnecting')}
                  </div>
                )}
              </div>
            </div>
          </SpatialTiltCard>
        </motion.div>
      </div>
    </section>
  );
};
