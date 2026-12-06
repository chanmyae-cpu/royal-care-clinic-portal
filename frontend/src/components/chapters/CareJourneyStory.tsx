import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import { CalendarX2, CheckCircle2, Lock, Search, ShieldCheck } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { MaskedTextReveal, SPRING_CALM } from '../motion/Primitives';

interface StoryBeat {
  index: string;
  tag: string;
  title: string;
  description: string;
  detail: string;
}

const StageVignette: React.FC<{ beatIndex: number }> = ({ beatIndex }) => {
  const { tSpecialty } = useAppSettings();

  if (beatIndex === 0) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            Step 1 · Search &amp; Filter
          </span>
          <span className="rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
            8 Specialists
          </span>
        </div>

        <div className="my-6 space-y-4">
          <div className="flex items-center gap-3 rounded-full border border-hairline bg-clinic-canvas px-4 py-3 dark:border-white/10 dark:bg-[#0B1411]">
            <Search className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
            <span className="text-sm font-medium text-clinic-ink dark:text-[#EEF4F1]">
              &ldquo;chest pain&rdquo; or &ldquo;{tSpecialty('Cardiology')}&rdquo;
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {['Cardiology', 'Pediatrics', 'Dermatology', 'Neurology'].map((pill, i) => (
              <span
                key={pill}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  i === 0
                    ? 'bg-clinic-teal text-white'
                    : 'border border-hairline bg-white text-clinic-slate dark:border-white/10 dark:bg-[#192D26] dark:text-[#9BB2A9]'
                }`}
              >
                {tSpecialty(pill)}
              </span>
            ))}
          </div>

          <div className="rounded-2xl border border-hairline bg-white p-5 shadow-atelier dark:border-white/10 dark:bg-[#192D26]">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                  Dr. Kyaw Zin Htet
                </p>
                <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
                  Cardiology Department · Burmese, English
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
                45,000 MMK
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-xs tabular-nums">
              <span className="rounded-lg border border-clinic-teal bg-clinic-sage px-3 py-1.5 font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                3:00 PM
              </span>
              <span className="rounded-lg border border-hairline px-3 py-1.5 text-clinic-ink dark:border-white/15 dark:text-[#EEF4F1]">
                4:30 PM
              </span>
              <span className="rounded-lg border border-hairline px-3 py-1.5 text-clinic-ink dark:border-white/15 dark:text-[#EEF4F1]">
                5:30 PM
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
          Public schedule never exposes any patient personal information.
        </p>
      </div>
    );
  }

  if (beatIndex === 1) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            Step 2 · Instant Slot Lock
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            Slot Locked
          </span>
        </div>

        <div className="my-6 space-y-4">
          <div className="rounded-2xl border border-clinic-teal/30 bg-clinic-obsidian p-6 text-clinic-canvas shadow-atelier-lg">
            <div className="flex items-center justify-between border-b border-obsidian-hairline pb-4">
              <div>
                <span className="text-xs font-medium text-clinic-sage">Verified Clinic Pass</span>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-wider text-white">
                  RCC-8421 · PT-1042
                </p>
              </div>
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="block text-white/60">Doctor</span>
                <span className="mt-0.5 block font-semibold text-white">Dr. Kyaw Zin Htet</span>
              </div>
              <div>
                <span className="block text-white/60">Time (MMT)</span>
                <span className="mt-0.5 block font-mono tabular-nums text-clinic-sage">
                  3:00 PM · In-Clinic
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs dark:border-white/10 dark:bg-[#0B1411]">
            <span className="text-clinic-slate dark:text-[#9BB2A9]">
              Concurrent duplicate booking:
            </span>
            <span className="font-semibold text-clinic-terracotta">Protected automatically</span>
          </div>
        </div>

        <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
          Guaranteed unique reservation prevents double-booked rooms.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-7">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
          Step 3 · Easy Control
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1 text-xs font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#192D26] dark:text-[#EEF4F1]">
          <ShieldCheck className="h-3.5 w-3.5 text-clinic-teal dark:text-emerald-400" />
          2h Cutoff Guard
        </span>
      </div>

      <div className="my-6 space-y-4">
        <div className="rounded-2xl border border-hairline bg-white p-5 shadow-atelier dark:border-white/10 dark:bg-[#192D26]">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-xs font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                RCC-9031
              </span>
              <p className="mt-1 font-display text-xl font-bold text-clinic-ink dark:text-[#EEF4F1]">
                Tomorrow · 10:00 AM MMT
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-terracotta/10 px-3 py-1 text-xs font-semibold text-clinic-terracotta">
              <CalendarX2 className="h-3.5 w-3.5" />
              Cancelled Online
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-clinic-sage/75 px-4 py-3 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
            <span>10:00 AM returned to live directory</span>
            <span>Available</span>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs text-clinic-slate dark:border-white/10 dark:bg-[#0B1411] dark:text-[#9BB2A9]">
          Within 2 hours of visit time, online cancel safely guides you to Clinic Front Desk{' '}
          <span className="font-mono font-semibold tabular-nums text-clinic-ink dark:text-[#EEF4F1]">
            +95 9 123 456 789
          </span>
          .
        </div>
      </div>

      <p className="text-xs text-clinic-slate dark:text-[#9BB2A9]">
        Every update is recorded cleanly in the clinic activity log.
      </p>
    </div>
  );
};

export const CareJourneyStory: React.FC = () => {
  const containerRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [activeBeat, setActiveBeat] = useState(0);
  const { t } = useAppSettings();

  const beats: StoryBeat[] = [
    {
      index: '01',
      tag: t('journeyStep1Tag'),
      title: t('journeyStep1Title'),
      description: t('journeyStep1Desc'),
      detail: t('journeyStep1Foot'),
    },
    {
      index: '02',
      tag: t('journeyStep2Tag'),
      title: t('journeyStep2Title'),
      description: t('journeyStep2Desc'),
      detail: t('journeyStep2Foot'),
    },
    {
      index: '03',
      tag: t('journeyStep3Tag'),
      title: t('journeyStep3Title'),
      description: t('journeyStep3Desc'),
      detail: t('journeyStep3Foot'),
    },
  ];

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start center', 'end center'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (latest < 0.33) {
      setActiveBeat(0);
    } else if (latest < 0.66) {
      setActiveBeat(1);
    } else {
      setActiveBeat(2);
    }
  });

  return (
    <section
      ref={containerRef}
      id="chapter-journey"
      className="relative scroll-mt-24 border-t border-hairline bg-white/65 py-20 dark:border-white/10 dark:bg-[#0D1814] lg:min-h-[210vh] lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-14 max-w-2xl">
          <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
            {t('journeyEyebrow')}
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
            <MaskedTextReveal lines={[t('journeyHeading')]} />
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="hidden lg:sticky lg:top-28 lg:col-span-6 lg:block">
            <div className="h-[430px] overflow-hidden rounded-[2rem] border border-hairline bg-white shadow-atelier-lg dark:border-white/10 dark:bg-[#12211C]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBeat}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
                  transition={SPRING_CALM}
                  className="h-full"
                >
                  <StageVignette beatIndex={activeBeat} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="space-y-8 lg:col-span-6 lg:space-y-40 lg:py-8">
            {beats.map((beat, idx) => {
              const isActive = activeBeat === idx;
              return (
                <div key={beat.index}>
                  <motion.div
                    onClick={() => setActiveBeat(idx)}
                    animate={{ opacity: isActive ? 1 : 0.35 }}
                    transition={{ duration: 0.35 }}
                    className="relative hidden cursor-pointer pl-6 lg:block"
                  >
                    {isActive && (
                      <motion.span
                        layoutId="story-beat-bar"
                        transition={SPRING_CALM}
                        className="absolute bottom-1 left-0 top-1 w-1 rounded-full bg-clinic-teal dark:bg-emerald-400"
                      />
                    )}
                    <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                      {beat.tag}
                    </span>
                    <h3 className="mt-2 font-display text-2xl font-bold leading-snug text-clinic-ink dark:text-[#EEF4F1] sm:text-3xl">
                      {beat.title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                      {beat.description}
                    </p>
                    <p className="mt-4 text-xs font-semibold text-clinic-ink dark:text-[#EEF4F1]">
                      {beat.detail}
                    </p>
                  </motion.div>

                  <div className="overflow-hidden rounded-3xl border border-hairline bg-white shadow-atelier dark:border-white/10 dark:bg-[#12211C] lg:hidden">
                    <div className="p-6">
                      <span className="text-xs font-semibold text-clinic-teal dark:text-emerald-400">
                        {beat.tag}
                      </span>
                      <h3 className="mt-2 font-display text-2xl font-bold leading-snug text-clinic-ink dark:text-[#EEF4F1]">
                        {beat.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-clinic-slate dark:text-[#9BB2A9]">
                        {beat.description}
                      </p>
                    </div>
                    <div className="border-t border-hairline bg-clinic-canvas/50 dark:border-white/10 dark:bg-[#0B1411]/60">
                      <StageVignette beatIndex={idx} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
