import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Calendar, Clock, ShieldCheck, Sparkles, Stethoscope, Video } from 'lucide-react';
import { formatMmk, formatMmtDateChip, getLiveMandalayClock } from '../../lib/api';
import type { ClinicMeta, DoctorOut, SelectedSlotTarget } from '../../types/clinic';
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

  const [draftSpecialty, setDraftSpecialty] = useState(selectedSpecialty);
  const [draftDate, setDraftDate] = useState(selectedDate);
  const [mmtClock, setMmtClock] = useState<string>(() => getLiveMandalayClock());

  useEffect(() => {
    setDraftSpecialty(selectedSpecialty);
  }, [selectedSpecialty]);

  useEffect(() => {
    if (selectedDate) setDraftDate(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMmtClock(getLiveMandalayClock());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const cardParallaxY = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 48]);

  // Pick next available specialist dynamically from live /api/doctors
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
      className="relative mx-auto flex min-h-[88vh] max-w-7xl items-center px-4 pb-16 pt-28 sm:px-6 lg:px-10 lg:pb-24 lg:pt-36"
    >
      <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left 7 Cols: Editorial Typography + Quick-Search Bar */}
        <div className="lg:col-span-7">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_CALM}
            className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-hairline bg-white/80 px-4 py-1.5 shadow-atelier"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-clinic-teal opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-clinic-teal" />
            </span>
            <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-clinic-slate">
              LIVE SCHEDULE · ASIA/YANGON TIME
            </span>
          </motion.div>

          <h1 className="editorial-display text-clinic-ink">
            <MaskedTextReveal
              lines={[
                'Specialist care',
                <>
                  in <em className="italic text-clinic-teal">Mandalay</em>,
                </>,
                'booked in seconds.',
              ]}
            />
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 max-w-xl text-base leading-relaxed text-clinic-slate sm:text-lg"
          >
            Reserve live consultations across Cardiology, Pediatrics, Dermatology, and Internal
            Medicine at Royal Care Clinic—locked atomically with instant digital passes.
          </motion.p>

          {/* Architectural Quick-Search Bar */}
          <motion.form
            onSubmit={handleSubmitQuickSearch}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="mt-9 rounded-3xl border border-hairline bg-white/85 p-3 shadow-atelier-lg backdrop-blur-xl sm:rounded-full sm:p-2"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="flex min-h-[48px] flex-1 items-center gap-3 rounded-2xl px-4 py-2 transition-colors hover:bg-clinic-canvas/70 sm:rounded-full">
                <Stethoscope className="h-4 w-4 shrink-0 text-clinic-teal" />
                <div className="flex w-full flex-col">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                    Specialty
                  </span>
                  <select
                    aria-label="Filter by specialty"
                    value={draftSpecialty}
                    onChange={(e) => setDraftSpecialty(e.target.value)}
                    className="w-full cursor-pointer bg-transparent text-sm font-semibold text-clinic-ink outline-none"
                  >
                    {SPECIALTY_OPTIONS.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec === 'All' ? 'All Specialties' : spec}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <div className="hidden h-8 w-px bg-clinic-ink/10 sm:block" />

              <label className="flex min-h-[48px] flex-1 items-center gap-3 rounded-2xl px-4 py-2 transition-colors hover:bg-clinic-canvas/70 sm:rounded-full">
                <Calendar className="h-4 w-4 shrink-0 text-clinic-teal" />
                <div className="flex w-full flex-col">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                    Date (MMT)
                  </span>
                  <select
                    aria-label="Select date in Mandalay time"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="w-full cursor-pointer bg-transparent font-mono text-sm font-medium tabular-nums text-clinic-ink outline-none"
                  >
                    {dateOptions.map((d) => {
                      const chip = formatMmtDateChip(d, meta?.current_date_mmt);
                      return (
                        <option key={d} value={d}>
                          {chip.isToday ? `Today · ${chip.fullLabel}` : chip.fullLabel}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </label>

              <MagneticButton type="submit" className="w-full shrink-0 sm:w-auto">
                Find Live Slots
              </MagneticButton>
            </div>
          </motion.form>

          {/* Minimal Live Trust Strip */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.6 }}
            className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs text-clinic-slate"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-clinic-teal" />
              <span className="tabular-nums">{meta?.total_specialists ?? 8} Verified Specialists</span>
            </span>
            <span aria-hidden="true" className="text-clinic-ink/20">
              ·
            </span>
            <span>Real-Time Atomic Locks</span>
            <span aria-hidden="true" className="text-clinic-ink/20">
              ·
            </span>
            <span>Instant Online Cancel</span>
          </motion.div>
        </div>

        {/* Right 5 Cols: Interactive 3D Spatial Centerpiece */}
        <motion.div style={{ y: cardParallaxY }} className="lg:col-span-5">
          <SpatialTiltCard maxTilt={10} className="mx-auto max-w-md lg:max-w-none">
            <div className="relative overflow-hidden rounded-[2rem] border border-hairline bg-white/85 p-7 shadow-atelier-lg backdrop-blur-xl">
              {/* Back layer: Z = 0px — Thin-line botanical / pulse SVG geometry */}
              <div
                style={{ transform: 'translateZ(0px)' }}
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <svg
                  viewBox="0 0 420 460"
                  fill="none"
                  className="h-full w-full text-clinic-teal opacity-[0.22]"
                  aria-hidden="true"
                >
                  <circle cx="330" cy="88" r="145" stroke="currentColor" strokeWidth="1" />
                  <circle cx="330" cy="88" r="102" stroke="currentColor" strokeWidth="0.75" strokeDasharray="4 6" />
                  <path
                    d="M24 316 H112 L134 274 L158 348 L184 246 L210 332 L232 296 L252 316 H396"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M55 70 C90 120, 90 190, 48 235"
                    stroke="currentColor"
                    strokeWidth="0.9"
                  />
                </svg>
              </div>

              {/* Mid layer: Z = 30px — Frosted glass live clinic telemetry plate */}
              <div
                style={{ transform: 'translateZ(30px)' }}
                className="relative z-10 rounded-2xl border border-hairline bg-clinic-canvas/85 p-5 backdrop-blur-md"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-clinic-slate">
                      Mandalay Telemetry
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <AnimatedCounter
                        value={meta?.total_open_slots_today ?? 0}
                        className="text-3xl font-semibold text-clinic-ink"
                      />
                      <span className="text-xs font-medium text-clinic-slate">
                        open slots today
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-hairline bg-white px-3 py-2 text-right">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                      Clinic Time
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-clinic-teal">
                      {mmtClock} MMT
                    </span>
                  </div>
                </div>
              </div>

              {/* Front layer: Z = 60px — Next Available Specialist interactive spatial card */}
              <div
                style={{ transform: 'translateZ(60px)' }}
                className="relative z-20 mt-5 rounded-3xl border border-hairline bg-white p-6 shadow-atelier"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-sage px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-clinic-sage-ink">
                    <Sparkles className="h-3 w-3" />
                    Next Available Specialist
                  </span>
                  {nextDoctor && (
                    <span className="font-mono text-xs font-medium tabular-nums text-clinic-slate">
                      {formatMmk(nextDoctor.doctor.fee_mmk)}
                    </span>
                  )}
                </div>

                {nextDoctor ? (
                  <>
                    <div className="mt-4">
                      <h2 className="font-serif text-3xl tracking-tight text-clinic-ink">
                        {nextDoctor.doctor.name}
                      </h2>
                      <p className="mt-1 text-sm font-medium text-clinic-teal">
                        {nextDoctor.doctor.specialty} · {nextDoctor.doctor.room_number}
                      </p>
                      <p className="mt-1 text-xs text-clinic-slate">
                        {nextDoctor.doctor.credentials}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-hairline bg-clinic-canvas/70 px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-4 w-4 text-clinic-teal" />
                        <div>
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-clinic-slate">
                            Earliest Open Slot
                          </span>
                          <span className="font-mono text-sm font-semibold tabular-nums text-clinic-ink">
                            {formatMmtDateChip(nextDoctor.date, meta?.current_date_mmt).isToday
                              ? 'Today'
                              : formatMmtDateChip(nextDoctor.date, meta?.current_date_mmt)
                                  .fullLabel}{' '}
                            · {nextDoctor.time} MMT
                          </span>
                        </div>
                      </div>

                      {nextDoctor.doctor.supports_video && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-1 font-mono text-[10px] text-clinic-slate">
                          <Video className="h-3 w-3 text-clinic-teal" />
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
                        Reserve Slot
                      </MagneticButton>
                    </div>
                  </>
                ) : (
                  <div className="mt-5 rounded-2xl border border-hairline bg-clinic-canvas/60 p-5 text-sm text-clinic-slate">
                    Loading live Mandalay specialist availability...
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
