import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import { CalendarX2, CheckCircle2, Lock, Search, ShieldCheck } from 'lucide-react';
import { MaskedTextReveal, SPRING_CALM } from '../motion/Primitives';

interface StoryBeat {
  index: string;
  tag: string;
  title: string;
  description: string;
  detail: string;
}

const STORY_BEATS: StoryBeat[] = [
  {
    index: '01',
    tag: 'Step 1 · Discover',
    title: 'Find the right Mandalay specialist by department or symptom.',
    description:
      'See verified doctor credentials, suite locations, consultation fees in MMK, and open clinic times across the next 7 days.',
    detail: 'Always synced live every 10 seconds',
  },
  {
    index: '02',
    tag: 'Step 2 · Lock',
    title: 'Atomic slot locking keeps your appointment strictly yours.',
    description:
      'When you confirm a visit, our server locks that exact slot in the database before issuing your RCC digital pass—preventing double-bookings.',
    detail: 'Instant RCC digital pass · In-Clinic & Video',
  },
  {
    index: '03',
    tag: 'Step 3 · Manage',
    title: 'Reschedule or cancel online with one confirmation.',
    description:
      'Cancel online anytime up to 2 hours prior to release your slot immediately, or call our reception desk for last-minute changes.',
    detail: '2-hour clinical safeguard · Instant slot release',
  },
];

const StageVignette: React.FC<{ beatIndex: number }> = ({ beatIndex }) => {
  if (beatIndex === 0) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-clinic-teal">Step 1 · Search &amp; Filter</span>
          <span className="rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink">
            8 Specialists
          </span>
        </div>

        <div className="my-6 space-y-4">
          <div className="flex items-center gap-3 rounded-full border border-hairline bg-clinic-canvas px-4 py-3">
            <Search className="h-4 w-4 text-clinic-teal" />
            <span className="text-sm font-medium text-clinic-ink">
              &ldquo;chest pain&rdquo; or &ldquo;Cardiology&rdquo;
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {['Cardiology', 'Pediatrics', 'Dermatology', 'Neurology'].map((pill, i) => (
              <span
                key={pill}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  i === 0
                    ? 'bg-clinic-teal text-white'
                    : 'border border-hairline bg-white text-clinic-slate'
                }`}
              >
                {pill}
              </span>
            ))}
          </div>

          <div className="rounded-2xl border border-hairline bg-white p-5 shadow-atelier">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-xl font-bold text-clinic-ink">
                  Dr. Kyaw Zin Htet
                </p>
                <p className="text-xs text-clinic-slate">Suite 201 · Wing A · Burmese, English</p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-clinic-ink">
                45,000 MMK
              </span>
            </div>
            <div className="mt-4 flex gap-2 font-mono text-xs tabular-nums">
              <span className="rounded-lg border border-clinic-teal bg-clinic-sage px-3 py-1.5 font-semibold text-clinic-sage-ink">
                15:00
              </span>
              <span className="rounded-lg border border-hairline px-3 py-1.5 text-clinic-ink">
                16:30
              </span>
              <span className="rounded-lg border border-hairline px-3 py-1.5 text-clinic-ink">
                17:30
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-clinic-slate">
          Public schedule never exposes any patient personal information.
        </p>
      </div>
    );
  }

  if (beatIndex === 1) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-clinic-teal">Step 2 · Atomic Slot Lock</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink">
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
                  RCC-8421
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
                  15:00 · In-Clinic
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs">
            <span className="text-clinic-slate">Concurrent duplicate booking:</span>
            <span className="font-semibold text-clinic-terracotta">Blocked automatically (409)</span>
          </div>
        </div>

        <p className="text-xs text-clinic-slate">
          Single-writer transaction guarantees zero overlapping visits.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-7">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-clinic-teal">Step 3 · Easy Control</span>
        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1 text-xs font-semibold text-clinic-ink">
          <ShieldCheck className="h-3.5 w-3.5 text-clinic-teal" />
          2h Cutoff Guard
        </span>
      </div>

      <div className="my-6 space-y-4">
        <div className="rounded-2xl border border-hairline bg-white p-5 shadow-atelier">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-xs font-semibold text-clinic-slate">RCC-9031</span>
              <p className="mt-1 font-display text-xl font-bold text-clinic-ink">
                Tomorrow · 10:00 MMT
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-terracotta/10 px-3 py-1 text-xs font-semibold text-clinic-terracotta">
              <CalendarX2 className="h-3.5 w-3.5" />
              Cancelled Online
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-clinic-sage/75 px-4 py-3 text-xs font-semibold text-clinic-sage-ink">
            <span>10:00 MMT returned to live directory</span>
            <span>Available</span>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs text-clinic-slate">
          Within 2 hours of visit time, online cancel safely guides you to Reception Desk{' '}
          <span className="font-mono font-semibold tabular-nums text-clinic-ink">
            +95 9 788 410 200
          </span>
          .
        </div>
      </div>

      <p className="text-xs text-clinic-slate">
        Every update is stored cleanly in the clinic audit ledger.
      </p>
    </div>
  );
};

export const CareJourneyStory: React.FC = () => {
  const containerRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [activeBeat, setActiveBeat] = useState(0);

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
      className="relative scroll-mt-24 border-t border-hairline bg-white/65 py-20 lg:min-h-[210vh] lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-14 max-w-2xl">
          <span className="text-xs font-semibold text-clinic-teal">How Royal Care Works</span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-clinic-ink sm:text-4xl">
            <MaskedTextReveal
              lines={['Simple from search to consultation room.']}
            />
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="hidden lg:sticky lg:top-28 lg:col-span-6 lg:block">
            <div className="h-[430px] overflow-hidden rounded-[2rem] border border-hairline bg-white shadow-atelier-lg">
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
            {STORY_BEATS.map((beat, idx) => {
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
                        className="absolute bottom-1 left-0 top-1 w-1 rounded-full bg-clinic-teal"
                      />
                    )}
                    <span className="text-xs font-semibold text-clinic-teal">{beat.tag}</span>
                    <h3 className="mt-2 font-display text-2xl font-bold leading-snug text-clinic-ink sm:text-3xl">
                      {beat.title}
                    </h3>
                    <p className="mt-3 text-base leading-relaxed text-clinic-slate">
                      {beat.description}
                    </p>
                    <p className="mt-4 text-xs font-semibold text-clinic-ink">{beat.detail}</p>
                  </motion.div>

                  <div className="overflow-hidden rounded-3xl border border-hairline bg-white shadow-atelier lg:hidden">
                    <div className="p-6">
                      <span className="text-xs font-semibold text-clinic-teal">{beat.tag}</span>
                      <h3 className="mt-2 font-display text-2xl font-bold leading-snug text-clinic-ink">
                        {beat.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-clinic-slate">
                        {beat.description}
                      </p>
                    </div>
                    <div className="border-t border-hairline bg-clinic-canvas/50">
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
