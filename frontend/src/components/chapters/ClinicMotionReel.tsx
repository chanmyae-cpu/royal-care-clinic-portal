import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useScroll,
  useSpring,
} from 'framer-motion';
import {
  Bell,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Video,
} from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { formatMmk } from '../../lib/api';
import type { DoctorOut } from '../../types/clinic';
import { DoctorAvatar } from '../DoctorAvatar';
import {
  MagneticButton,
  MaskedTextReveal,
  SPRING_CALM,
  SpatialTiltCard,
} from '../motion/Primitives';

interface ClinicMotionReelProps {
  doctors?: DoctorOut[];
  onJumpToBooking?: () => void;
  onOpenCalendar?: () => void;
}

interface FeaturedDocPreview {
  id: string;
  name: string;
  specialty: string;
  credentials: string;
  experience_years: number;
  room_number: string;
  fee_mmk: number;
  supports_video: boolean;
  tags: string[];
}

const FALLBACK_PREVIEW_DOCS: FeaturedDocPreview[] = [
  {
    id: 'doc-1',
    name: 'Dr. Kyaw Zin Htet',
    specialty: 'Cardiology',
    credentials: 'MBBS (Mdy), MMedSc, MRCP (UK)',
    experience_years: 14,
    room_number: 'Cardiology Department',
    fee_mmk: 45000,
    supports_video: true,
    tags: ['Heart', 'ECG', 'Hypertension'],
  },
  {
    id: 'doc-2',
    name: 'Dr. Su Myat Noe',
    specialty: 'Dermatology',
    credentials: 'MBBS (Ygn), MSc Dermatology (London)',
    experience_years: 10,
    room_number: 'Dermatology Department',
    fee_mmk: 35000,
    supports_video: true,
    tags: ['Skin', 'Eczema', 'Allergy'],
  },
  {
    id: 'doc-3',
    name: 'Dr. Thandar Win',
    specialty: 'Pediatrics',
    credentials: 'MBBS (Mdy), MMedSc (Paed), FRCPCH',
    experience_years: 12,
    room_number: 'Pediatrics Department',
    fee_mmk: 30000,
    supports_video: true,
    tags: ['Child Care', 'Fever', 'Vaccination'],
  },
  {
    id: 'doc-5',
    name: 'Dr. Hnin Wai Lwin',
    specialty: 'Neurology',
    credentials: 'MBBS (Mdy), DrMedSc (Neurology)',
    experience_years: 13,
    room_number: 'Neurology Department',
    fee_mmk: 50000,
    supports_video: true,
    tags: ['Migraine', 'Vertigo', 'Nerve Care'],
  },
];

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
    tagEn: 'Step 1 · Specialist Discovery',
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
    tagEn: 'Step 2 · 20-Min Appointments',
    tagMy: 'အဆင့် ၂ · မိနစ် ၂၀ အချိန်ဇယား',
    shortEn: 'Schedule',
    shortMy: 'အချိန်',
    titleEn: 'Guaranteed 20-minute slot lock',
    titleMy: 'ထပ်မံမတိုက်ဆိုင်စေသော မိနစ် ၂၀ အချိန်သတ်မှတ်မှု',
    descEn:
      'Every slot updates live with doctor hours, breaks, and clinic holidays in Myanmar Time (MMT) so your consultation starts smoothly on time.',
    descMy:
      'ဆရာဝန်အလုပ်ချိန်၊ နားချိန်နှင့် အားလပ်ရက်များအတိုင်း မြန်မာစံတော်ချိန် (MMT) ဖြင့် တိကျစွာ သတ်မှတ်ပေးပါသည်။',
    metricEn: '20-Min Slot · Zero Waiting Room Crowds',
    metricMy: 'မိနစ် ၂၀ · အချိန်မထပ်စေပါ',
    icon: Clock,
  },
  {
    id: 2,
    tagEn: 'Step 3 · Patient Confidentiality',
    tagMy: 'အဆင့် ၃ · ကိုယ်ရေးလုံခြုံမှု',
    shortEn: 'Privacy',
    shortMy: 'လုံခြုံမှု',
    titleEn: 'Strict PT-XXXX identity protection',
    titleMy: 'PT-XXXX လူနာနံပါတ်ဖြင့် အမည်လျှို့ဝှက်ကာကွယ်ခြင်း',
    descEn:
      'Your real name stays private on your personal digital pass. Doctor screens and reception queues coordinate strictly by your Patient ID.',
    descMy:
      'သင့်အမည်အရင်းကို သင်တစ်ဦးတည်းသာ မြင်ရပြီး ဆေးခန်းစာရင်းများတွင် PT-XXXX နံပါတ်ဖြင့်သာ မှတ်တမ်းတင်ပါသည်။',
    metricEn: 'Private Digital Pass · Protected Identity',
    metricMy: 'PT-XXXX · လုံခြုံရေး အပြည့်အဝ',
    icon: ShieldCheck,
  },
  {
    id: 3,
    tagEn: 'Step 4 · Calendar & Reminders',
    tagMy: 'အဆင့် ၄ · ပြက္ခဒိန် နှင့် သတိပေးချက်',
    shortEn: 'Calendar',
    shortMy: 'ပြက္ခဒိန်',
    titleEn: 'Visual calendar & per-date reminders',
    titleMy: 'လစဉ်ပြက္ခဒိန် နှင့် ရက်စွဲအလိုက် သတိပေးချက်',
    descEn:
      'Inspect booked dates at a glance, toggle reminders ON or OFF for individual days, and reschedule or cancel online up to 2 hours before your visit.',
    descMy:
      'ရက်ချိန်းနေ့စွဲများကို ပြက္ခဒိန်တွင် ကြည့်ရှုပြီး သတိပေးချက် အဖွင့်/အပိတ်နှင့် ၂ နာရီအလိုအထိ အချိန်ပြောင်းလဲနိုင်ပါသည်။',
    metricEn: 'Instant Calendar · Free 2h Reschedule',
    metricMy: 'ချက်ချင်းပြသ · ၂ နာရီအလို ပြောင်းလဲနိုင်',
    icon: Calendar,
  },
];

const DEMO_SLOTS = [
  { start: '9:00 AM', end: '9:20 AM', booked: true },
  { start: '9:20 AM', end: '9:40 AM', booked: false },
  { start: '9:40 AM', end: '10:00 AM', booked: false },
  { start: '10:00 AM', end: '10:20 AM', booked: false },
  { start: '10:20 AM', end: '10:40 AM', booked: false },
  { start: '10:40 AM', end: '11:00 AM', booked: false },
];

export const ClinicMotionReel: React.FC<ClinicMotionReelProps> = ({
  doctors = [],
  onJumpToBooking,
  onOpenCalendar,
}) => {
  const { lang, spatialFx, tSpecialty } = useAppSettings();
  const shouldReduceMotion = false;
  const fxActive = spatialFx && !shouldReduceMotion;

  const sectionRef = useRef<HTMLElement | null>(null);
  const programmaticLockUntilRef = useRef<number>(0);
  const lastScrollTsRef = useRef<number>(0);
  const inView = useInView(sectionRef, { amount: 0.2 });

  const [activeScene, setActiveScene] = useState(0);
  const [direction, setDirection] = useState(1);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState(1);
  const [selectedDemoDay, setSelectedDemoDay] = useState(9);
  const [demoReminderOn, setDemoReminderOn] = useState(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const previewDocs: FeaturedDocPreview[] = useMemo(() => {
    if (doctors.length >= 4) {
      return doctors.slice(0, 4).map((d) => ({
        id: d.id,
        name: d.name,
        specialty: d.specialty,
        credentials: d.credentials,
        experience_years: d.experience_years,
        room_number: d.room_number,
        fee_mmk: d.fee_mmk,
        supports_video: d.supports_video,
        tags: (d.symptoms_tags || []).slice(0, 3),
      }));
    }
    return FALLBACK_PREVIEW_DOCS;
  }, [doctors]);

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
    stiffness: 130,
    damping: 30,
    mass: 0.5,
  });

  useEffect(() => {
    if (!isDesktop) return;
    const unsub = scrollYProgress.on('change', (v) => {
      const now = performance.now();
      lastScrollTsRef.current = now;
      // Ignore scroll-scrubbing while a manual chapter button click is smoothly scrolling
      if (now < programmaticLockUntilRef.current) return;
      if (v > 0.01 && v < 0.99) {
        const nextIdx = Math.min(SCENES.length - 1, Math.max(0, Math.floor(v * SCENES.length)));
        setActiveScene((prev) => {
          if (prev === nextIdx) return prev;
          setDirection(nextIdx > prev ? 1 : -1);
          return nextIdx;
        });
      }
    });
    return () => unsub();
  }, [isDesktop, scrollYProgress]);

  // Continuous seamless auto-advance when visible (pauses cleanly while hovering or actively scrolling)
  useEffect(() => {
    if (!inView || hoverPaused || shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      if (performance.now() - lastScrollTsRef.current < 4200) return;
      setDirection(1);
      setActiveScene((prev) => (prev + 1) % SCENES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [inView, hoverPaused, shouldReduceMotion]);

  const handleSelectScene = (idx: number) => {
    programmaticLockUntilRef.current = performance.now() + 800;
    lastScrollTsRef.current = performance.now();
    setDirection(idx >= activeScene ? 1 : -1);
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
  const activeDoc = previewDocs[selectedDocIdx] ?? previewDocs[0];
  const activeSlot = DEMO_SLOTS[selectedSlotIdx] ?? DEMO_SLOTS[1];

  const renderSceneVisual = () => {
    if (activeScene === 0) {
      return (
        <div className="space-y-4">
          {/* Interactive Specialist Portrait Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Sparkles className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'အထူးကု ဌာနများ' : 'Live Specialist Directory'}
            </span>
            <div className="flex items-center -space-x-2">
              {previewDocs.map((doc, idx) => (
                <motion.button
                  key={doc.id}
                  type="button"
                  whileHover={fxActive ? { scale: 1.08, zIndex: 20 } : undefined}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_CALM}
                  onClick={() => setSelectedDocIdx(idx)}
                  aria-label={`Preview ${doc.name}`}
                  className={`relative rounded-2xl p-0.5 transition-all ${
                    selectedDocIdx === idx
                      ? 'z-10 ring-2 ring-[#00d4a4] ring-offset-2 ring-offset-white dark:ring-offset-[#0c1a15]'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <DoctorAvatar
                    doctorId={doc.id}
                    name={doc.name}
                    specialty={doc.specialty}
                    size="sm"
                  />
                </motion.button>
              ))}
            </div>
          </div>

          {/* Interactive Real Doctor Card with Real Portrait Photo */}
          <motion.div
            key={activeDoc.id}
            initial={fxActive ? { opacity: 0, y: 8, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-hairline bg-white/95 p-4 shadow-atelier dark:border-white/10 dark:bg-[#0b1713]/95"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="shrink-0">
                  <DoctorAvatar
                    doctorId={activeDoc.id}
                    name={activeDoc.name}
                    specialty={activeDoc.specialty}
                    size="lg"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold text-clinic-ink dark:text-white sm:text-lg">
                    {activeDoc.name}
                  </p>
                  <p className="truncate text-xs font-medium text-clinic-teal dark:text-[#00d4a4]">
                    {tSpecialty(activeDoc.specialty)} · {activeDoc.experience_years}{' '}
                    {lang === 'my' ? 'နှစ်' : 'yrs'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-clinic-slate dark:text-[#9BB2A9]">
                    {activeDoc.credentials}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-clinic-sage px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-clinic-sage-ink dark:bg-emerald-950/80 dark:text-[#7cebcb]">
                {formatMmk(activeDoc.fee_mmk)}
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              {activeDoc.supports_video && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#00d4a4]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0b5d57] dark:text-[#7cebcb]">
                  <Video className="h-3 w-3" />
                  Video
                </span>
              )}
              {activeDoc.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-hairline bg-clinic-canvas px-2.5 py-0.5 text-[11px] font-medium capitalize text-clinic-slate dark:border-white/10 dark:bg-[#13241e] dark:text-[#9BB2A9]"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Interactive Department Switcher Pills */}
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-hairline pt-3.5 dark:border-white/10">
              {previewDocs.map((doc, idx) => (
                <motion.button
                  key={doc.id}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_CALM}
                  onClick={() => setSelectedDocIdx(idx)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    selectedDocIdx === idx
                      ? 'bg-[#00d4a4] text-[#0a0a0a] shadow-mint-glow'
                      : 'border border-hairline bg-clinic-canvas text-clinic-slate hover:border-clinic-teal dark:border-white/10 dark:bg-[#13241e] dark:text-[#9BB2A9]'
                  }`}
                >
                  {tSpecialty(doc.specialty)}
                </motion.button>
              ))}
            </div>
          </motion.div>
        </div>
      );
    }

    if (activeScene === 1) {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Clock className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'မိနစ် ၂၀ အချိန်ဇယား (နှိပ်ကြည့်ပါ)' : 'Tap Any 20-Min Slot'}
            </span>
            <span className="font-mono text-xs font-semibold text-[#00b48a] dark:text-[#00d4a4]">
              MMT (UTC+6:30)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DEMO_SLOTS.map((slot, idx) => {
              const selected = idx === selectedSlotIdx;
              return (
                <motion.button
                  key={slot.start}
                  type="button"
                  disabled={slot.booked}
                  whileHover={!slot.booked && fxActive ? { scale: 1.02 } : undefined}
                  whileTap={!slot.booked ? { scale: 0.95 } : undefined}
                  transition={SPRING_CALM}
                  onClick={() => !slot.booked && setSelectedSlotIdx(idx)}
                  className={`relative flex min-h-[46px] items-center justify-center rounded-xl border px-2 font-mono text-xs font-semibold tabular-nums transition-all ${
                    selected
                      ? 'border-[#00b48a] bg-[#00d4a4] text-[#0a0a0a] shadow-mint-glow'
                      : slot.booked
                        ? 'cursor-not-allowed border-transparent bg-clinic-stone/70 text-clinic-slate/50 line-through dark:bg-white/5 dark:text-white/30'
                        : 'border-hairline bg-white/95 text-clinic-ink hover:border-[#00d4a4] dark:border-white/10 dark:bg-[#0b1713] dark:text-white'
                  }`}
                >
                  {slot.start}
                </motion.button>
              );
            })}
          </div>

          <motion.div
            key={activeSlot.start}
            initial={fxActive ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_CALM}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00d4a4]/40 bg-[#00d4a4]/15 px-4 py-3 text-xs font-semibold text-[#0b5d57] dark:text-[#7cebcb]"
          >
            <span className="inline-flex items-center gap-2 font-mono tabular-nums">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />
              {activeSlot.start} – {activeSlot.end} MMT
            </span>
            <span className="rounded-full bg-[#0a0a0a] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#00d4a4]">
              {lang === 'my' ? 'အတည်ပြုပြီး' : 'CONFIRMED'}
            </span>
          </motion.div>
        </div>
      );
    }

    if (activeScene === 2) {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
              <Lock className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my' ? 'PT-XXXX လုံခြုံရေး' : 'Patient Identity Privacy'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#00d4a4]/45 bg-white/95 p-4 dark:bg-[#0b1713]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00b48a] dark:text-[#00d4a4]">
                {lang === 'my' ? 'သင့်ရက်ချိန်းကတ်' : 'Your Pass (Private)'}
              </span>
              <p className="mt-1.5 font-display text-sm font-bold text-clinic-ink dark:text-white">
                Su Myat Noe
              </p>
              <p className="mt-0.5 font-mono text-xs text-clinic-slate dark:text-[#9BB2A9]">
                Pass RCC-4821 · PT-1042
              </p>
            </div>

            <div className="rounded-2xl border border-[#00d4a4]/25 bg-[#0a0a0a] p-4 text-white">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#00d4a4]">
                {lang === 'my' ? 'ဆေးခန်းစာရင်း' : 'Clinic Queue Screen'}
              </span>
              <p className="mt-1.5 font-mono text-sm font-bold text-white">Patient #PT-1042</p>
              <p className="mt-0.5 text-xs text-white/70">
                {lang === 'my' ? 'အမည်လျှို့ဝှက် · ဖုန်းကာကွယ်ထား' : 'Name Private · Contact Protected'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(lang === 'my'
              ? ['လူနာအမည် လျှို့ဝှက်မှု', 'ကိုယ်ပိုင် RCC ကုဒ်', 'လုံခြုံသော အကောင့်']
              : ['Name Visible Only to You', 'Private RCC Pass', 'Protected Patient ID']
            ).map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#10211b] dark:text-[#9BB2A9]"
              >
                <CheckCircle2 className="h-3 w-3 text-[#00b48a] dark:text-[#00d4a4]" />
                {item}
              </span>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00d4a4]/15 px-3 py-1 text-xs font-semibold text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#7cebcb]">
            <Calendar className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
            {lang === 'my' ? 'ပြက္ခဒိန် နှင့် သတိပေးချက်' : 'Interactive Calendar Sync'}
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_CALM}
            onClick={() => setDemoReminderOn((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
              demoReminderOn
                ? 'border-[#00b48a] bg-[#00d4a4]/20 text-[#0b5d57] dark:text-[#7cebcb]'
                : 'border-hairline bg-white/80 text-clinic-slate dark:border-white/15 dark:bg-[#13241e] dark:text-[#9BB2A9]'
            }`}
          >
            <Bell className="h-3 w-3" />
            <span>{demoReminderOn ? 'Reminder ON' : 'Reminder OFF'}</span>
          </motion.button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 rounded-2xl border border-hairline bg-white/95 p-3 dark:border-white/10 dark:bg-[#0b1713]">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <span
              key={`${d}-${i}`}
              className="text-center text-[10px] font-semibold text-clinic-slate dark:text-[#9BB2A9]"
            >
              {d}
            </span>
          ))}
          {[7, 8, 9, 10, 11, 12, 13].map((dayNum) => {
            const highlighted = dayNum === selectedDemoDay;
            return (
              <motion.button
                key={dayNum}
                type="button"
                whileHover={fxActive ? { scale: 1.04 } : undefined}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_CALM}
                onClick={() => setSelectedDemoDay(dayNum)}
                className={`relative flex h-10 items-center justify-center rounded-xl font-mono text-xs font-bold tabular-nums transition-colors ${
                  highlighted
                    ? 'text-[#0a0a0a]'
                    : 'bg-clinic-canvas text-clinic-ink hover:bg-clinic-sage/70 dark:bg-[#13241e] dark:text-white'
                }`}
              >
                {highlighted && (
                  <motion.span
                    layoutId="reel-mini-cal-pill"
                    transition={SPRING_CALM}
                    className="absolute inset-0 rounded-xl bg-[#00d4a4] shadow-mint-glow"
                  />
                )}
                <span className="relative z-10">{dayNum}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(lang === 'my'
            ? ['ရက်စွဲအလိုက် သတိပေးချက်', '၂ နာရီအလို ပြောင်းလဲနိုင်', 'EN / မြန်မာ']
            : ['Per-Date Reminders', 'Free 2h Reschedule', 'Mandalay Time (MMT)']
          ).map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-clinic-ink dark:border-white/10 dark:bg-[#10211b] dark:text-[#9BB2A9]"
            >
              <CheckCircle2 className="h-3 w-3 text-[#00b48a] dark:text-[#00d4a4]" />
              {item}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section
      id="chapter-journey"
      ref={sectionRef}
      aria-label="How Royal Care Clinic works — 4-scene interactive motion reel"
      className="relative scroll-mt-24 py-14 lg:h-[220vh] lg:py-0"
    >
      <div className="lg:sticky lg:top-20 lg:flex lg:min-h-[calc(100vh-5.5rem)] lg:items-center">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          {/* Header + Clean Chapter HUD Controls (No Pause Button Clutter) */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-[#00d4a4]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#00d4a4]" />
                {lang === 'my'
                  ? 'ဆေးခန်း စနစ် လမ်းညွှန် · အပိုင်း ၄ ခု'
                  : 'Interactive Motion Reel · 4 Chapters'}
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

            {/* Clean Scene Counter + Prev/Next */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-[38px] items-center rounded-full border border-hairline bg-white/95 px-3.5 font-mono text-xs font-bold tabular-nums text-clinic-ink shadow-sm dark:border-white/15 dark:bg-[#12211C]/95 dark:text-[#EEF4F1]">
                {activeScene + 1} / {SCENES.length}
              </span>

              <div className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/95 p-1 shadow-sm dark:border-white/15 dark:bg-[#12211C]/95">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING_CALM}
                  aria-label="Previous chapter"
                  onClick={() =>
                    handleSelectScene((activeScene - 1 + SCENES.length) % SCENES.length)
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#1a2f28]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING_CALM}
                  aria-label="Next chapter"
                  onClick={() => handleSelectScene((activeScene + 1) % SCENES.length)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-ink transition-colors hover:bg-clinic-canvas dark:text-[#EEF4F1] dark:hover:bg-[#1a2f28]"
                >
                  <ChevronRight className="h-4 w-4" />
                </motion.button>
              </div>
            </div>
          </div>

          {/* Interactive Chapter HUD Pills (Mintlify DESIGN.md hairlines + zero-flicker transitions) */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SCENES.map((item, idx) => {
              const isActive = activeScene === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectScene(idx)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`relative overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition-colors duration-200 active:scale-[0.985] ${
                    isActive
                      ? 'border-[#00b48a]/75 bg-white shadow-[0_8px_24px_rgba(0,212,164,0.12)] dark:border-[#00d4a4]/65 dark:bg-[#12241e]'
                      : 'border-[#e5e5e5] bg-white/80 text-[#5a5a5c] hover:border-[#00b48a]/40 hover:bg-white dark:border-[#1f1f1f] dark:bg-[#0e1b16]/85 dark:text-[#9BB2A9]'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors duration-200 ${
                          isActive
                            ? 'bg-[#0a0a0a] text-[#00d4a4] dark:bg-[#00d4a4] dark:text-[#0a0a0a]'
                            : 'bg-[#f7f7f7] text-[#5a5a5c] dark:bg-[#192d26] dark:text-[#9BB2A9]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className={`truncate text-xs font-semibold ${
                          isActive ? 'text-[#0a0a0a] dark:text-white' : ''
                        }`}
                      >
                        {lang === 'my' ? item.shortMy : item.shortEn}
                      </span>
                    </span>
                  </div>

                  {/* Smooth Chapter Progress Fill */}
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#0a0a0a]/10 dark:bg-white/10">
                    {isActive && (
                      <motion.div
                        key={`prog-${activeScene}-${hoverPaused ? 'hold' : 'run'}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={
                          !hoverPaused && fxActive
                            ? { duration: 5.2, ease: 'linear' }
                            : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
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

          {/* Main Pinned 2-Column Spatial Stage (rock-solid pinned during scroll) */}
          <div
            onMouseEnter={() => setHoverPaused(true)}
            onMouseLeave={() => setHoverPaused(false)}
            className="mt-5 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
          >
            {/* Left Narrative Panel */}
            <div className="mint-glass-panel flex flex-col justify-between rounded-3xl border border-white/80 p-5 dark:border-white/10 sm:p-8 lg:col-span-6">
              <motion.div
                key={`story-${activeScene}`}
                initial={fxActive ? { opacity: 0, x: direction * 20, y: 6 } : false}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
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
            <div className="lg:col-span-6" style={{ perspective: '1300px' }}>
              <SpatialTiltCard maxTilt={5} className="h-full w-full rounded-3xl">
                <div className="mint-glass-panel relative flex h-full flex-col justify-center overflow-hidden rounded-3xl border-2 border-[#00d4a4]/45 p-5 shadow-mockup dark:border-[#00d4a4]/35 sm:p-8">
                  {/* Soft Dynamic Chapter Aura Glow shifting gently per scene */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      fxActive
                        ? {
                            x: [0, activeScene % 2 === 0 ? -18 : 22],
                            y: [0, activeScene >= 2 ? 26 : -10],
                          }
                        : undefined
                    }
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#00d4a4]/20 blur-3xl dark:bg-[#00d4a4]/15"
                  />
                  <motion.div
                    key={`visual-${activeScene}`}
                    initial={
                      fxActive
                        ? {
                            opacity: 0,
                            x: direction * 24,
                          }
                        : false
                    }
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10"
                  >
                    {renderSceneVisual()}
                  </motion.div>
                </div>
              </SpatialTiltCard>
            </div>
          </div>

          {/* Subtle Continuous Scroll Rail (Desktop Pinned Indicator) */}
          <div className="mt-4 hidden items-center gap-3 lg:flex">
            <span className="text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
              {lang === 'my'
                ? 'Scroll ဖြင့် ပြောင်းလဲကြည့်ရှုနိုင်သည်'
                : 'Scroll or tap chapters to scrub'}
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
