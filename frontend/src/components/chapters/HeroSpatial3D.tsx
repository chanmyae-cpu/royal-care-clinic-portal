import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, Stethoscope, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import {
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
  const shouldReduceMotion = useReducedMotion();
  const { t, tSpecialty, tDaypart } = useAppSettings();

  const [draftSpecialty, setDraftSpecialty] = useState(selectedSpecialty);
  const [draftDate, setDraftDate] = useState(selectedDate);

  useEffect(() => {
    setDraftSpecialty(selectedSpecialty);
  }, [selectedSpecialty]);

  useEffect(() => {
    if (selectedDate) setDraftDate(selectedDate);
  }, [selectedDate]);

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

  const nextFmt = nextDoctor ? formatTime12h(nextDoctor.time) : null;
  const nextDateChip = nextDoctor
    ? formatMmtDateChip(nextDoctor.date, meta?.current_date_mmt)
    : null;

  return (
    <section
      id="chapter-hero"
      className="relative mx-auto flex min-h-[78vh] max-w-7xl items-center px-4 pb-12 pt-28 sm:px-6 lg:px-10 lg:pb-16 lg:pt-32"
    >
      <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
        {/* Left: Calm Editorial Headline + Single Clean Filter Bar */}
        <div className="lg:col-span-7">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_CALM}
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-hairline bg-white/90 px-4 py-1.5 shadow-atelier dark:border-white/10 dark:bg-[#12211C]/90"
          >
            <span className="h-2 w-2 rounded-full bg-clinic-teal dark:bg-emerald-400" />
            <span className="text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              {t('heroLiveBadge')}
            </span>
          </motion.div>

          <h1 className="editorial-display text-clinic-ink dark:text-[#EEF4F1]">
            <MaskedTextReveal
              lines={[
                t('heroLine1'),
                <>
                  <span className="text-clinic-teal dark:text-emerald-400">
                    {t('heroLine2Prefix')}
                  </span>{' '}
                  {t('heroLine2Suffix')}
                </>,
                t('heroLine3'),
              ]}
            />
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 max-w-xl text-base leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-lg"
          >
            {t('heroSubtitle')}
          </motion.p>

          <motion.form
            onSubmit={handleSubmitQuickSearch}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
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
        </div>

        {/* Right: One Crisp Un-nested Next-Available Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_CALM, delay: 0.16 }}
          className="lg:col-span-5"
        >
          <SpatialTiltCard maxTilt={5} className="w-full">
            <div className="rounded-3xl border border-hairline bg-white/95 p-7 shadow-atelier-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#12211C]/95 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  {t('heroEarliestAvailable')}
                </span>
                {nextDoctor && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                    {formatMmk(nextDoctor.doctor.fee_mmk)}
                  </span>
                )}
              </div>

              {nextDoctor && nextFmt && nextDateChip ? (
                <div className="mt-6">
                  <div className="flex items-center gap-4">
                    <DoctorAvatar
                      doctorId={nextDoctor.doctor.id}
                      name={nextDoctor.doctor.name}
                      specialty={nextDoctor.doctor.specialty}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1]">
                        {nextDoctor.doctor.name}
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-clinic-slate dark:text-[#9BB2A9]">
                        {tSpecialty(nextDoctor.doctor.specialty)}
                      </p>
                      {nextDoctor.doctor.supports_video && (
                        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-2.5 py-0.5 text-[11px] font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                          <Video className="h-3 w-3" />
                          {t('dirVideoReady')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas px-4 py-4 dark:border-white/10 dark:bg-[#0B1411]">
                    <div>
                      <span className="block text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                        {t('heroNextOpenTime')} ·{' '}
                        {nextDateChip.isToday ? t('heroToday') : nextDateChip.weekday}{' '}
                        {nextDateChip.dayNum} {nextDateChip.month}
                      </span>
                      <div className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                        <DaypartIcon daypart={nextFmt.daypart} className="h-5 w-5" />
                        <span>{nextFmt.full}</span>
                      </div>
                    </div>
                    <span className="rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                      {tDaypart(nextFmt.daypart)}
                    </span>
                  </div>

                  <MagneticButton
                    onClick={() =>
                      onReserveSlot({
                        doctor: nextDoctor.doctor,
                        slotDate: nextDoctor.date,
                        slotTime: nextDoctor.time,
                      })
                    }
                    className="mt-6 w-full"
                  >
                    {t('heroBookThisSlot')}
                  </MagneticButton>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-hairline bg-clinic-canvas px-5 py-10 text-center text-sm text-clinic-slate dark:border-white/10 dark:bg-[#0B1411] dark:text-[#9BB2A9]">
                  {t('heroConnecting')}
                </div>
              )}
            </div>
          </SpatialTiltCard>
        </motion.div>
      </div>
    </section>
  );
};
