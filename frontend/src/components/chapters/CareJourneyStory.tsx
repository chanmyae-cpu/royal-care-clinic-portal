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
    tag: '01 / DISCOVER',
    title: 'Find the right Mandalay specialist by symptom, language, or hour.',
    description:
      'Skip vague reception calls. Inspect verified credentials, suite locations, consultation fees in MMK, and live slot availability across a rolling 7-day Mandalay schedule.',
    detail: 'Zero stale calendars · 10-second background sync',
  },
  {
    index: '02',
    tag: '02 / LOCK',
    title: 'Atomic slot locking guarantees your appointment is yours alone.',
    description:
      'When you tap Reserve, our clinic engine places a single-writer database lock on that exact specialist and minute—preventing double-bookings before issuing your RCC digital pass.',
    detail: 'Instant RCC-XXXX pass · In-Clinic & Video modes',
  },
  {
    index: '03',
    tag: '03 / CONTROL',
    title: 'Plans shift. Release or manage your reservation in two taps.',
    description:
      'Cancel online anytime up to 2 hours before your consultation—immediately returning your slot to other Mandalay patients, or contact our front desk for urgent same-hour swaps.',
    detail: '2-hour clinical buffer · Instant slot release',
  },
];

const StageVignette: React.FC<{ beatIndex: number }> = ({ beatIndex }) => {
  if (beatIndex === 0) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
            01 / DISCOVER · LIVE FILTER
          </span>
          <span className="rounded-full bg-clinic-sage px-3 py-1 font-mono text-[10px] font-semibold text-clinic-sage-ink">
            8 SPECIALISTS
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
                <p className="font-serif text-2xl text-clinic-ink">Dr. Kyaw Zin Htet</p>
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

        <p className="font-mono text-[11px] text-clinic-slate">
          Asia/Yangon (MMT) · Public directory exposes zero patient PII
        </p>
      </div>
    );
  }

  if (beatIndex === 1) {
    return (
      <div className="flex h-full flex-col justify-between p-7">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
            02 / LOCK · ATOMIC RESERVATION
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-clinic-sage px-3 py-1 font-mono text-[10px] font-semibold text-clinic-sage-ink">
            <Lock className="h-3 w-3" />
            SLOT LOCKED
          </span>
        </div>

        <div className="my-6 space-y-4">
          <div className="rounded-2xl border border-clinic-teal/30 bg-clinic-obsidian p-6 text-clinic-canvas shadow-atelier-lg">
            <div className="flex items-center justify-between border-b border-obsidian-hairline pb-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-clinic-sage">
                  Verified Pass
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-wider text-white">
                  RCC-8421
                </p>
              </div>
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 font-mono text-xs">
              <div>
                <span className="block text-[10px] uppercase text-white/50">Specialist</span>
                <span className="mt-0.5 block text-white">Dr. Kyaw Zin Htet</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-white/50">Time (MMT)</span>
                <span className="mt-0.5 block tabular-nums text-clinic-sage">15:00 · In-Clinic</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 font-mono text-xs">
            <span className="text-clinic-slate">Concurrent duplicate attempt:</span>
            <span className="font-semibold text-clinic-terracotta">HTTP 409 Protected</span>
          </div>
        </div>

        <p className="font-mono text-[11px] text-clinic-slate">
          Single-writer transaction ensures zero overlapping patients
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-7">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
          03 / CONTROL · INSTANT RELEASE
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-3 py-1 font-mono text-[10px] font-semibold text-clinic-ink">
          <ShieldCheck className="h-3 w-3 text-clinic-teal" />
          2H CUTOFF GUARD
        </span>
      </div>

      <div className="my-6 space-y-4">
        <div className="rounded-2xl border border-hairline bg-white p-5 shadow-atelier">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-xs font-semibold text-clinic-slate">RCC-9031</span>
              <p className="mt-1 font-serif text-2xl text-clinic-ink">Tomorrow · 10:00 MMT</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-terracotta/10 px-3 py-1 font-mono text-[11px] font-semibold text-clinic-terracotta">
              <CalendarX2 className="h-3.5 w-3.5" />
              Cancelled Online
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-clinic-sage/75 px-4 py-3 text-xs font-medium text-clinic-sage-ink">
            <span>10:00 MMT returned to live directory</span>
            <span className="font-mono font-semibold">AVAILABLE</span>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs text-clinic-slate">
          Within 2 hours of consultation, self-cancel gracefully routes you to Reception Desk{' '}
          <span className="font-mono font-semibold tabular-nums text-clinic-ink">
            +95 9 788 410 200
          </span>
          .
        </div>
      </div>

      <p className="font-mono text-[11px] text-clinic-slate">
        Every status change is recorded in the clinic audit ledger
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
      className="relative scroll-mt-24 border-t border-hairline bg-white/55 py-20 lg:min-h-[220vh] lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="mb-14 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
            Chapter 03 · Care Journey Architecture
          </span>
          <h2 className="mt-2 font-serif text-4xl tracking-editorial text-clinic-ink sm:text-5xl">
            <MaskedTextReveal
              lines={[
                <>
                  Designed for <em className="italic text-clinic-teal">clarity</em>,
                </>,
                'from search to suite door.',
              ]}
            />
          </h2>
        </div>

        {/* Desktop sticky split + Mobile clean stacked cards */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Sticky Stage (Desktop) */}
          <div className="hidden lg:sticky lg:top-28 lg:col-span-6 lg:block">
            <div className="h-[440px] overflow-hidden rounded-[2rem] border border-hairline bg-white shadow-atelier-lg">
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

          {/* Right Narrative Beats */}
          <div className="space-y-8 lg:col-span-6 lg:space-y-44 lg:py-10">
            {STORY_BEATS.map((beat, idx) => {
              const isActive = activeBeat === idx;
              return (
                <div key={beat.index}>
                  {/* Desktop editorial beat */}
                  <motion.div
                    onClick={() => setActiveBeat(idx)}
                    animate={{ opacity: isActive ? 1 : 0.3 }}
                    transition={{ duration: 0.35 }}
                    className="hidden cursor-pointer pl-6 lg:block relative"
                  >
                    {isActive && (
                      <motion.span
                        layoutId="story-beat-bar"
                        transition={SPRING_CALM}
                        className="absolute bottom-1 left-0 top-1 w-1 rounded-full bg-clinic-teal"
                      />
                    )}
                    <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
                      {beat.tag}
                    </span>
                    <h3 className="mt-3 font-serif text-4xl leading-tight tracking-tight text-clinic-ink">
                      {beat.title}
                    </h3>
                    <p className="mt-4 text-base leading-relaxed text-clinic-slate">
                      {beat.description}
                    </p>
                    <p className="mt-5 font-mono text-xs text-clinic-ink">{beat.detail}</p>
                  </motion.div>

                  {/* Mobile / Tablet cleanly stacked card with inline vignette */}
                  <div className="overflow-hidden rounded-3xl border border-hairline bg-white shadow-atelier lg:hidden">
                    <div className="p-6">
                      <span className="font-mono text-xs uppercase tracking-widest text-clinic-teal">
                        {beat.tag}
                      </span>
                      <h3 className="mt-2 font-serif text-3xl leading-tight text-clinic-ink">
                        {beat.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-clinic-slate">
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
