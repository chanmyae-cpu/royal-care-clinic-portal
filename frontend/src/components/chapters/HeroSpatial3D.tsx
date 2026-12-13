import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Calendar, CheckCircle2, Lock, ShieldCheck, Stethoscope, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip } from '../../lib/api';
import { DaypartIcon, formatTime12h } from '../../lib/timeFormat';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import {
  FloatingStage,
  MagneticButton,
  MaskedTextReveal,
  SPRING_CALM,
  SpatialTiltCard,
} from '../motion/Primitives';
import { AnimatedSelect } from '../ui/AnimatedSelect';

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
  const shouldReduceMotion = false;
  const { lang, t, tSpecialty, tDaypart } = useAppSettings();
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 160, damping: 28, mass: 0.4 });
  const textParallaxY = useTransform(smoothScroll, [0, 1], [0, -28]);
  const cardParallaxY = useTransform(smoothScroll, [0, 1], [0, -52]);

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
      ref={heroRef}
      className="relative w-full overflow-x-clip"
    >
      <div className="relative z-10 mx-auto flex min-h-0 max-w-7xl items-center px-4 pb-10 pt-24 sm:min-h-[80vh] sm:px-6 sm:pb-14 sm:pt-32 lg:px-10 lg:pb-20 lg:pt-36">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left: Calm Editorial Headline + Single Clean Filter Bar (Antigravity Parallax Plane 1) */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: textParallaxY }}
          className="relative z-20 lg:col-span-7"
        >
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
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ delay: 0.28, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mint-glass-panel relative z-30 mt-8 rounded-3xl border border-white/80 p-3 transition-colors focus-within:border-[#00d4a4] dark:border-white/15 sm:rounded-full sm:p-2"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <AnimatedSelect
                  ariaLabel="Filter by department"
                  value={draftSpecialty}
                  onChange={setDraftSpecialty}
                  variant="embedded"
                  kicker={t('heroDepartment')}
                  icon={<Stethoscope className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />}
                  options={SPECIALTY_OPTIONS.map((spec) => ({
                    value: spec,
                    label: spec === 'All' ? t('heroAllSpecialties') : tSpecialty(spec),
                  }))}
                />
              </div>

              <div className="hidden h-8 w-px bg-clinic-ink/10 dark:bg-white/10 sm:block" />

              <div className="min-w-0 flex-1">
                <AnimatedSelect
                  ariaLabel="Select visit date in Mandalay time"
                  value={draftDate}
                  onChange={setDraftDate}
                  variant="embedded"
                  kicker={t('heroVisitDate')}
                  icon={<Calendar className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />}
                  options={dateOptions.map((d) => {
                    const chip = formatMmtDateChip(d, meta?.current_date_mmt);
                    return {
                      value: d,
                      label: chip.isToday ? `${t('heroToday')} · ${chip.fullLabel}` : chip.fullLabel,
                    };
                  })}
                />
              </div>

              <MagneticButton
                type="submit"
                variant="obsidian"
                className="w-full shrink-0 sm:w-auto"
              >
                {t('heroFindSlots')}
              </MagneticButton>
            </div>
          </motion.form>

          {/* Calm Confidence Strip (Staggered 0.08s Antigravity Buoyancy) */}
          <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs font-medium text-clinic-ink/80 dark:text-[#C5D8D0]">
            {[
              {
                key: 'steps',
                icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />,
                label:
                  lang === 'my'
                    ? 'အဆင့် ၃ ဆင့်ဖြင့် မြန်ဆန်လုံခြုံစွာ ရက်ချိန်းယူနိုင်ပါသည်'
                    : 'Ready in 3 calm steps · 20-min guaranteed slot',
                extraClass: 'inline-flex',
              },
              {
                key: 'privacy',
                icon: <Lock className="h-3.5 w-3.5 shrink-0 text-[#0f766e] dark:text-[#00d4a4]" />,
                label: lang === 'my' ? 'လူနာနံပါတ် PT-XXXX လုံခြုံမှု' : 'Private PT-XXXX ID',
                extraClass: 'inline-flex',
              },
              {
                key: 'mmt',
                icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />,
                label: lang === 'my' ? 'မန္တလေး MMT စံတော်ချိန်' : 'Live Mandalay MMT',
                extraClass: 'hidden sm:inline-flex',
              },
            ].map((pill, idx) => (
              <motion.span
                key={pill.key}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.02 }}
                transition={{ ...SPRING_CALM, delay: 0.34 + idx * 0.08 }}
                className={`${pill.extraClass} items-center gap-1.5 rounded-full border border-white/80 bg-white/78 px-3 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#12211C]/75`}
              >
                {pill.icon}
                {pill.label}
              </motion.span>
            ))}
          </div>
        </motion.div>

        {/* Right: Floating Mintlify Featured Card with Antigravity 3D Tilt & Deeper Scroll Parallax */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING_CALM, delay: 0.16 }}
          style={shouldReduceMotion ? undefined : { y: cardParallaxY }}
          className="relative z-10 lg:col-span-5"
        >
          <FloatingStage amplitude={6} duration={6.0}>
            <SpatialTiltCard maxTilt={7} lift={5} className="w-full rounded-3xl">
              <div className="mint-glass-panel spatial-preserve-3d rounded-3xl border-2 border-[#00d4a4]/55 p-5 shadow-mockup transition-colors hover:border-[#00d4a4]/85 dark:border-[#00d4a4]/40 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-clinic-teal dark:bg-emerald-400" />
                  </span>
                  {t('heroEarliestAvailable')}
                </span>
                {nextDoctor && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                    {formatMmk(nextDoctor.doctor.fee_mmk)}
                  </span>
                )}
              </div>

              {nextDoctor && nextFmt && nextDateChip ? (
                <div className="mt-5 sm:mt-6">
                  <div className="flex items-center gap-3.5 sm:gap-4">
                    <motion.div
                      whileHover={shouldReduceMotion ? undefined : { scale: 1.06, rotate: -2 }}
                      transition={SPRING_CALM}
                      className="shrink-0"
                    >
                      <DoctorAvatar
                        doctorId={nextDoctor.doctor.id}
                        name={nextDoctor.doctor.name}
                        specialty={nextDoctor.doctor.specialty}
                        size="lg"
                      />
                    </motion.div>
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words font-display text-xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-2xl">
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

                  <motion.div
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRING_CALM, delay: 0.24 }}
                    className="spatial-pop-sm mt-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-hairline bg-white/85 px-3.5 py-3 backdrop-blur-md dark:border-white/10 dark:bg-[#0B1411]/85 sm:mt-6 sm:px-4 sm:py-4"
                  >
                    <div className="min-w-0">
                      <span className="block text-[11px] font-medium text-clinic-slate dark:text-[#9BB2A9]">
                        {t('heroNextOpenTime')} ·{' '}
                        {nextDateChip.isToday ? t('heroToday') : nextDateChip.weekday}{' '}
                        {nextDateChip.dayNum} {nextDateChip.month}
                      </span>
                      <div className="mt-1 flex items-center gap-2 font-mono text-xl font-bold tabular-nums text-clinic-ink dark:text-[#EEF4F1] sm:text-2xl">
                        <DaypartIcon daypart={nextFmt.daypart} className="h-5 w-5 shrink-0" />
                        <span>{nextFmt.full}</span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                      {tDaypart(nextFmt.daypart)}
                    </span>
                  </motion.div>

                  <MagneticButton
                    variant="mint"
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
          </FloatingStage>
        </motion.div>
        </div>
      </div>
    </section>
  );
};
