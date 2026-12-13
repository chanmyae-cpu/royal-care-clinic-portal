import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  Bell,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import {
  MagneticButton,
  MaskedTextReveal,
  SPRING_CALM,
  SpatialTiltCard,
} from '../motion/Primitives';

interface ClinicMotionReelProps {
  onJumpToBooking?: () => void;
  onOpenCalendar?: () => void;
}

interface ReelScene {
  id: number;
  tagEn: string;
  tagMy: string;
  shortEn: string;
  shortMy: string;
  titleEn: string;
  titleMy: string;
  descEn: string;
  descMy: string;
  metricEn: string;
  metricMy: string;
  icon: React.FC<{ className?: string }>;
}

const SCENES: ReelScene[] = [
  {
    id: 0,
    tagEn: 'Scene 1 · Specialist Discovery',
    tagMy: 'အဆင့် ၁ · အထူးကု ရှာဖွေခြင်း',
    shortEn: 'Discover',
    shortMy: 'ရှာဖွေ',
    titleEn: 'Match the right specialist in seconds',
    titleMy: 'သင့်တော်သော အထူးကုဆရာဝန်ကို ချက်ချင်းရှာပါ',
    descEn:
      'Filter Mandalay specialists by department, symptom, consultation fee in MMK, and In-Clinic or Video availability without cluttered forms.',
    descMy:
      'ဌာန၊ ရောဂါလက္ခဏာ၊ စမ်းသပ်ခ (MMK) နှင့် ဆေးခန်းပြ / Video ရွေးချယ်မှုများဖြင့် လွယ်ကူမြန်ဆန်စွာ ရှာဖွေနိုင်ပါသည်။',
    metricEn: '8 Specialists · 6 Departments',
    metricMy: 'အထူးကု ၈ ဦး · ဌာန ၆ ခု',
    icon: Stethoscope,
  },
  {
    id: 1,
    tagEn: 'Scene 2 · Atomic 20-Min Engine',
    tagMy: 'အဆင့် ၂ · မိနစ် ၂၀ အချိန်ဇယား',
    shortEn: 'Schedule',
    shortMy: 'အချိန်',
    titleEn: 'Guaranteed 20-minute slot lock',
    titleMy: 'ထပ်မံမတိုက်ဆိုင်စေသော မိနစ် ၂၀ အချိန်သတ်မှတ်မှု',
    descEn:
      'Every slot computes live from doctor hours, breaks, and clinic holidays — serialized atomically in Myanmar Time (MMT) so double-booking never happens.',
    descMy:
      'ဆရာဝန်အလုပ်ချိန်၊ နားချိန်နှင့် အားလပ်ရက်များအတိုင်း မြန်မာစံတော်ချိန် (MMT) ဖြင့် တိကျစွာ သတ်မှတ်ပေးပါသည်။',
    metricEn: '20-Min Slot · Zero Overlap',
    metricMy: 'မိနစ် ၂၀ · အချိန်မထပ်စေပါ',
    icon: Clock,
  },
  {
    id: 2,
    tagEn: 'Scene 3 · Confidentiality Shield',
    tagMy: 'အဆင့် ၃ · ကိုယ်ရေးလုံခြုံမှု',
    shortEn: 'Privacy',
    shortMy: 'လုံခြုံမှု',
    titleEn: 'Strict PT-XXXX identity protection',
    titleMy: 'PT-XXXX လူနာနံပါတ်ဖြင့် အမည်လျှို့ဝှက်ကာကွယ်ခြင်း',
    descEn:
      'Your real name stays private on your personal digital pass. Doctor screens, reception queues, and audit logs coordinate strictly by Patient ID.',
    descMy:
      'သင့်အမည်အရင်းကို သင်တစ်ဦးတည်းသာ မြင်ရပြီး ဆေးခန်းစာရင်းများတွင် PT-XXXX နံပါတ်ဖြင့်သာ မှတ်တမ်းတင်ပါသည်။',
    metricEn: 'PT-XXXX Anonymized Queue',
    metricMy: 'PT-XXXX လုံခြုံရေးစနစ်',
    icon: ShieldCheck,
  },
  {
    id: 3,
    tagEn: 'Scene 4 · Visual Continuity',
    tagMy: 'အဆင့် ၄ · ပြက္ခဒိန် နှင့် သတိပေးချက်',
    shortEn: 'Calendar',
    shortMy: 'ပြက္ခဒိန်',
    titleEn: 'Visual calendar & per-date reminders',
    titleMy: 'လစဉ်ပြက္ခဒိန် နှင့် ရက်စွဲအလိုက် သတိပေးချက်',
    descEn:
      'Inspect booked dates at a glance, toggle reminders ON or OFF for individual days, and reschedule or cancel online up to 2 hours before your visit.',
    descMy:
      'ရက်ချိန်းနေ့စွဲများကို ပြက္ခဒိန်တွင် ကြည့်ရှုပြီး သတိပေးချက် အဖွင့်/အပိတ်နှင့် ၂ နာရီအလိုအထိ အချိန်ပြောင်းလဲနိုင်ပါသည်။',
    metricEn: 'Instant Sync · 2h Flexible Cutoff',
    metricMy: 'ချက်ချင်းပြသ · ၂ နာရီအလို ပြောင်းလဲနိုင်',
    icon: Calendar,
  },
];

export const ClinicMotionReel: React.FC<ClinicMotionReelProps> = ({
  onJumpToBooking,
  onOpenCalendar,
}) => {
  const { lang, spatialFx } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const fxActive = spatialFx && !shouldReduceMotion;

  const sectionRef = useRef<HTMLElement | null>(null);
  const inView = useInView(sectionRef, { amount: 0.2 });

  const [activeScene, setActiveScene] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [demoReminderOn, setDemoReminderOn] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 26,
    mass: 0.45,
  });

  // Subtle 3D spatial depth driven by scroll progress on desktop
  const stageScale = useTransform(smoothProgress, [0, 0.5, 1], [0.985, 1, 0.99]);
  const stageY = useTransform(smoothProgress, [0, 1], [8, -8]);

  // Scrub active scene smoothly from vertical scroll on desktop when pinned
  useEffect(() => {
    if (!isDesktop) return;
    const unsub = scrollYProgress.on('change', (v) => {
      if (v > 0.01 && v < 0.99) {
        const nextIdx = Math.min(SCENES.length - 1, Math.max(0, Math.floor(v * SCENES.length)));
        setActiveScene((prev) => (prev === nextIdx ? prev : nextIdx));
      }
    });
    return () => unsub();
  }, [isDesktop, scrollYProgress]);

  // Auto-Play chapter loop when active & visible
  useEffect(() => {
    if (!autoPlay || !inView || shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      setActiveScene((prev) => (prev + 1) % SCENES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoPlay, inView, shouldReduceMotion]);

  const handleSelectScene = (idx: number) => {
    setAutoPlay(false);
    setActiveScene(idx);
    if (isDesktop && sectionRef.current) {
      const rect = sectionRef.current.getBoundingClientRect();
      const absTop = window.scrollY + rect.top;
      const scrollable = Math.max(0, sectionRef.current.offsetHeight - window.innerHeight);
      if (scrollable > 60) {
        const targetRatio = (idx + 0.15) / SCENES.length;
        window.scrollTo({
          top: absTop + scrollable * Math.min(0.95, targetRatio),
          behavior: 'smooth',
        });
      }
    }
  };

  const scene = SCENES[activeScene] ?? SCENES[0];
  const SceneIcon = scene.icon;

  const renderSceneVisual = () => {
    if (activeScene === 0) {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Sparkles className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'အထူးကု ဌာနများ' : 'Live Specialist Directory'}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-clinic-slate dark:text-[#9BB2A9]">
              45,000 MMK
            </span>
          </div>

          <div className="rounded-2xl border border-hairline bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-[#0b1713]">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0f766e] to-[#00d4a4] font-display text-base font-bold text-white shadow-mint-glow">
                KZ
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold text-clinic-ink dark:text-white">
                  Dr. Kyaw Zin Htet
                </p>
                <p className="truncate text-xs text-clinic-slate dark:text-[#9BB2A9]">
                  Cardiology · 14 yrs · Room 201
                </p>
              </div>
            </div>
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {['Cardiology', 'Pediatrics', 'Dermatology', 'Neurology'].map((dept, idx) => (
                <span
                  key={dept}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    idx === 0
                      ? 'bg-[#0a0a0a] text-white dark:bg-[#00d4a4] dark:text-[#0a0a0a]'
                      : 'border border-hairline bg-clinic-canvas text-clinic-slate dark:border-white/10 dark:bg-[#13241e] dark:text-[#9BB2A9]'
                  }`}
                >
                  {dept}
                </span>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (activeScene === 1) {
      const slots = ['9:00 AM', '9:20 AM', '9:40 AM', '10:00 AM', '10:20 AM', '10:40 AM'];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Clock className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'မိနစ် ၂၀ အချိန်ဇယား' : '20-Min Atomic Slot Grid'}
            </span>
            <span className="font-mono text-xs font-semibold text-[#00b48a] dark:text-[#00d4a4]">
              MMT (UTC+6:30)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {slots.map((time, idx) => {
              const selected = idx === 1;
              const booked = idx === 0;
              return (
                <div
                  key={time}
                  className={`flex min-h-[44px] items-center justify-center rounded-xl border px-2 font-mono text-xs font-semibold tabular-nums transition-all ${
                    selected
                      ? 'border-[#00b48a] bg-[#00d4a4] text-[#0a0a0a] shadow-mint-glow'
                      : booked
                        ? 'border-transparent bg-clinic-stone/70 text-clinic-slate/50 line-through dark:bg-white/5 dark:text-white/30'
                        : 'border-hairline bg-white/90 text-clinic-ink dark:border-white/10 dark:bg-[#0b1713] dark:text-white'
                  }`}
                >
                  {time}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#00d4a4]/35 bg-[#00d4a4]/10 px-3.5 py-2.5 text-xs font-semibold text-[#0b5d57] dark:text-[#7cebcb]">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />
              9:20 AM – 9:40 AM MMT
            </span>
            <span className="font-mono text-[11px] opacity-85">LOCKED</span>
          </div>
        </div>
      );
    }

    if (activeScene === 2) {
      return (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Lock className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'PT-XXXX လုံခြုံရေး' : 'Dual-Layer Privacy Projection'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#00d4a4]/40 bg-white/95 p-3.5 dark:bg-[#0b1713]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00b48a] dark:text-[#00d4a4]">
                Patient Pass (Private)
              </span>
              <p className="mt-1.5 font-display text-sm font-bold text-clinic-ink dark:text-white">
                Su Myat Noe
              </p>
              <p className="mt-0.5 font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                Pass RCC-4821 · PT-1042
              </p>
            </div>

            <div className="rounded-2xl border border-hairline bg-[#0a0a0a] p-3.5 text-white dark:border-white/15">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00d4a4]">
                Reception & Doctor Queue
              </span>
              <p className="mt-1.5 font-mono text-sm font-bold text-white">Patient #PT-1042</p>
              <p className="mt-0.5 text-xs text-white/65">Name Redacted · Phone Masked</p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
            <Calendar className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
            {lang === 'my' ? 'ပြက္ခဒိန် နှင့် သတိပေးချက်' : 'Interactive Calendar Sync'}
          </span>
          <button
            type="button"
            onClick={() => setDemoReminderOn((v) => !v)}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
              demoReminderOn
                ? 'border-[#00b48a] bg-[#00d4a4]/15 text-[#0b5d57] dark:text-[#7cebcb]'
                : 'border-hairline bg-white/80 text-clinic-slate dark:border-white/15 dark:bg-[#13241e] dark:text-[#9BB2A9]'
            }`}
          >
            <Bell className="h-3 w-3" />
            <span>{demoReminderOn ? 'Reminder ON' : 'Reminder OFF'}</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 rounded-2xl border border-hairline bg-white/90 p-3 dark:border-white/10 dark:bg-[#0b1713]">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <span
              key={`${d}-${i}`}
              className="text-center text-[10px] font-semibold text-clinic-slate dark:text-[#9BB2A9]"
            >
              {d}
            </span>
          ))}
          {[7, 8, 9, 10, 11, 12, 13].map((dayNum) => {
            const highlighted = dayNum === 9;
            return (
              <div
                key={dayNum}
                className={`flex h-9 items-center justify-center rounded-xl font-mono text-xs font-bold tabular-nums ${
                  highlighted
                    ? 'bg-[#00d4a4] text-[#0a0a0a] shadow-mint-glow'
                    : 'bg-clinic-canvas text-clinic-ink dark:bg-[#13241e] dark:text-white'
                }`}
              >
                {dayNum}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section
      id="chapter-journey"
      ref={sectionRef}
      aria-label="How Royal Care Clinic works — 4-scene interactive motion reel"
      className="relative scroll-mt-24 py-14 lg:h-[260vh] lg:py-0"
    >
      <div className="lg:sticky lg:top-20 lg:flex lg:min-h-[calc(100vh-5.5rem)] lg:items-center">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          {/* Header + Chapter HUD Bar */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-[#00d4a4]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00d4a4]" />
                {lang === 'my' ? 'ဆေးခန်း စနစ် လမ်းညွှန် · အပိုင်း ၄ ခု' : 'Interactive Motion Reel · 4 Chapters'}
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
                <MaskedTextReveal
                  lines={[
                    lang === 'my'
                      ? 'လုံခြုံမြန်ဆန်သော ဆေးခန်းဝန်ဆောင်မှု အဆင့် ၄ ဆင့်'
                      : 'Four calm stages from search to care',
                  ]}
                />
              </h2>
            </div>

            {/* Chapter HUD Controls: Scene Counter + Auto-Play + Prev/Next */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-[38px] items-center rounded-full border border-hairline bg-white/85 px-3.5 font-mono text-xs font-bold tabular-nums text-clinic-ink shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-[#12211C]/85 dark:text-[#EEF4F1]">
                {activeScene + 1} / {SCENES.length}
              </span>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING_CALM}
                onClick={() => setAutoPlay((v) => !v)}
                aria-pressed={autoPlay}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors ${
                  autoPlay
                    ? 'border-[#00b48a] bg-[#00d4a4] text-[#0a0a0a]'
                    : 'border-hairline bg-white/85 text-clinic-ink hover:border-clinic-teal dark:border-white/15 dark:bg-[#12211C]/85 dark:text-[#EEF4F1]'
                }`}
              >
                {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{autoPlay ? 'Auto-Play' : 'Paused'}</span>
              </motion.button>

              <div className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/85 p-1 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-[#12211C]/85">
                <button
                  type="button"
                  aria-label="Previous chapter"
                  onClick={() =>
                    handleSelectScene((activeScene - 1 + SCENES.length) % SCENES.length)
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#1a2f28]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next chapter"
                  onClick={() => handleSelectScene((activeScene + 1) % SCENES.length)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#1a2f28]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Chapter HUD Pills (Responsive 2x2 on 375px, 4-col bar on sm+) */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SCENES.map((item, idx) => {
              const isActive = activeScene === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectScene(idx)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`relative overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? 'border-[#00b48a]/70 bg-white/95 shadow-sm dark:border-[#00d4a4]/60 dark:bg-[#12241e]/95'
                      : 'border-hairline bg-white/65 text-clinic-slate hover:bg-white/90 dark:border-white/10 dark:bg-[#0e1b16]/70 dark:text-[#9BB2A9]'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                          isActive
                            ? 'bg-[#0a0a0a] text-[#00d4a4] dark:bg-[#00d4a4] dark:text-[#0a0a0a]'
                            : 'bg-clinic-canvas text-clinic-slate dark:bg-[#192d26] dark:text-[#9BB2A9]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className={`truncate text-xs font-semibold ${
                          isActive ? 'text-clinic-ink dark:text-white' : ''
                        }`}
                      >
                        {lang === 'my' ? item.shortMy : item.shortEn}
                      </span>
                    </span>
                  </div>

                  {/* Animated Chapter Progress Bar */}
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-clinic-ink/10 dark:bg-white/10">
                    {isActive && (
                      <motion.div
                        key={`prog-${activeScene}-${autoPlay ? 'play' : 'manual'}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={
                          autoPlay && fxActive
                            ? { duration: 4.5, ease: 'linear' }
                            : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
                        }
                        style={{ transformOrigin: '0% 50%' }}
                        className="h-full w-full rounded-full bg-gradient-to-r from-[#0f766e] to-[#00d4a4]"
                      />
                    )}
                    {idx < activeScene && (
                      <div className="h-full w-full rounded-full bg-[#00d4a4]/70" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main Pinned 2-Column Spatial Stage */}
          <motion.div
            style={fxActive && isDesktop ? { scale: stageScale, y: stageY } : undefined}
            className="mt-5 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
          >
            {/* Left Narrative Panel */}
            <div className="mint-glass-panel flex flex-col justify-between rounded-3xl border border-white/80 p-5 dark:border-white/10 sm:p-8 lg:col-span-6">
              <motion.div
                key={`story-${activeScene}`}
                initial={fxActive ? { opacity: 0, y: 12 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/75 dark:text-[#7cebcb]">
                    <SceneIcon className="h-3.5 w-3.5" />
                    {lang === 'my' ? scene.tagMy : scene.tagEn}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-white sm:text-3xl">
                  {lang === 'my' ? scene.titleMy : scene.titleEn}
                </h3>

                <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-base">
                  {lang === 'my' ? scene.descMy : scene.descEn}
                </p>
              </motion.div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5 dark:border-white/10">
                <span className="font-mono text-xs font-semibold text-clinic-teal dark:text-[#00d4a4]">
                  {lang === 'my' ? scene.metricMy : scene.metricEn}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {activeScene === 3 && onOpenCalendar ? (
                    <MagneticButton variant="mint" onClick={onOpenCalendar}>
                      {lang === 'my' ? 'ပြက္ခဒိန် ဖွင့်မည်' : 'Open Calendar'}
                    </MagneticButton>
                  ) : onJumpToBooking ? (
                    <MagneticButton variant="obsidian" onClick={onJumpToBooking}>
                      {lang === 'my' ? 'ဆရာဝန် ရှာမည်' : 'Find Doctors'}
                    </MagneticButton>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Right Interactive 3D Tilted Visual Showcase Card */}
            <div className="lg:col-span-6">
              <SpatialTiltCard maxTilt={5} className="h-full w-full">
                <div className="mint-glass-panel flex h-full flex-col justify-center rounded-3xl border border-[#00d4a4]/40 p-5 shadow-mockup dark:border-[#00d4a4]/30 sm:p-8">
                  <motion.div
                    key={`visual-${activeScene}`}
                    initial={fxActive ? { opacity: 0, scale: 0.96, y: 10 } : false}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {renderSceneVisual()}
                  </motion.div>
                </div>
              </SpatialTiltCard>
            </div>
          </motion.div>

          {/* Subtle Continuous Scroll Rail (Desktop Pinned Indicator) */}
          <div className="mt-4 hidden items-center gap-3 lg:flex">
            <span className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              {lang === 'my' ? 'Scroll ဖြင့် ပြောင်းလဲကြည့်ရှုနိုင်သည်' : 'Scroll or tap chapters to scrub'}
            </span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-clinic-ink/10 dark:bg-white/10">
              <motion.div
                style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
