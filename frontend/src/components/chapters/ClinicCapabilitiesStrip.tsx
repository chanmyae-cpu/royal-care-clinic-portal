import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Globe2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import {
  MaskedTextReveal,
  SPRING_CALM,
  SpatialTiltCard,
} from '../motion/Primitives';

type CapabilityFilter = 'ALL' | 'FR' | 'NFR';

interface CapabilityItem {
  id: string;
  kind: 'FR' | 'NFR';
  code: string;
  icon: React.FC<{ className?: string }>;
  titleEn: string;
  titleMy: string;
  descEn: string;
  descMy: string;
  highlightsEn: string[];
  highlightsMy: string[];
}

const CAPABILITIES: CapabilityItem[] = [
  {
    id: 'fr-booking',
    kind: 'FR',
    code: 'FR-006..014',
    icon: CalendarClock,
    titleEn: '20-Min Specialist Booking & Self-Service',
    titleMy: 'မိနစ် ၂၀ အထူးကု ရက်ချိန်း နှင့် ကိုယ်တိုင်စီမံမှု',
    descEn:
      'Search by department, symptom, or fee, book In-Clinic or Video visits, receive an instant RCC-XXXX digital pass, and reschedule or cancel up to 2 hours ahead.',
    descMy:
      'ဌာန၊ ရောဂါလက္ခဏာ သို့မဟုတ် စမ်းသပ်ခဖြင့် ရှာဖွေ၍ ဆေးခန်းပြ/Video ရက်ချိန်းယူနိုင်ပြီး ၂ နာရီအလိုအထိ အချိန်ပြောင်း/ပယ်ဖျက်နိုင်သည်။',
    highlightsEn: ['Morning / Afternoon / Evening AM/PM', 'Instant RCC-XXXX Pass', '2h Online Cutoff'],
    highlightsMy: ['နံနက် / နေ့လယ် / ညနေ AM/PM', 'RCC-XXXX ရက်ချိန်းကုဒ်', '၂ နာရီအလို ပြောင်းလဲနိုင်'],
  },
  {
    id: 'fr-staff-crud',
    kind: 'FR',
    code: 'FR-015..029',
    icon: ClipboardCheck,
    titleEn: 'Full Reception Staff CRUD & Doctor Desk',
    titleMy: 'ဧည့်ကြိုဝန်ထမ်း CRUD နှင့် ဆရာဝန် အချိန်ဇယား',
    descEn:
      'Reception can create walk-in or future appointments, edit doctor/date/slot/status/notes, cancel with reason, hold slots, and manage check-ins and no-shows.',
    descMy:
      'ဧည့်ကြိုဝန်ထမ်းများသည် Walk-In နှင့် ကြိုတင်ရက်ချိန်းများ ဖန်တီးခြင်း၊ ပြင်ဆင်ခြင်း၊ ပယ်ဖျက်ခြင်းနှင့် Check-In များကို အပြည့်အစုံ စီမံနိုင်သည်။',
    highlightsEn: ['Walk-In & Future Booking', 'Full Edit / Reschedule', 'Doctor Breaks & Leave'],
    highlightsMy: ['Walk-In နှင့် ကြိုတင်ရက်ချိန်း', 'အချိန်/ဆရာဝန် ပြင်ဆင်နိုင်', 'ဆရာဝန် နားချိန်/ခွင့်ရက်'],
  },
  {
    id: 'fr-admin-cal',
    kind: 'FR',
    code: 'FR-030..046',
    icon: Activity,
    titleEn: 'Visual Calendar, Reminders & Admin Console',
    titleMy: 'ပြက္ခဒိန်၊ သတိပေးချက် နှင့် အုပ်ချုပ်မှုစနစ်',
    descEn:
      'Monthly visual schedule with per-date reminder ON/OFF toggles, plus Admin CRUD for doctors, specialties, staff accounts, clinic hours, analytics, and audit logs.',
    descMy:
      'ရက်စွဲအလိုက် သတိပေးချက် အဖွင့်/အပိတ် ပြက္ခဒိန်အပြင် Admin မှ ဆရာဝန်၊ ဌာန၊ ဝန်ထမ်းနှင့် ဆေးခန်းချိန်များကို စီမံနိုင်သည်။',
    highlightsEn: ['Per-Date Reminder ON/OFF', 'Doctors & Specialties CRUD', 'Live Analytics & Audit'],
    highlightsMy: ['ရက်စွဲအလိုက် သတိပေးချက်', 'ဆရာဝန်/ဌာန စီမံခန့်ခွဲမှု', 'စာရင်းအင်း နှင့် မှတ်တမ်း'],
  },
  {
    id: 'nfr-integrity',
    kind: 'NFR',
    code: 'NFR-Data',
    icon: Database,
    titleEn: 'Zero Double-Booking Atomic Lock & Dual DB',
    titleMy: 'အချိန်မထပ်စေသော Atomic Lock နှင့် Dual Database',
    descEn:
      'Database-level unique active_slot_lock prevents concurrent booking races while instantly reopening cancelled slots across MySQL 8.0 InnoDB and SQLite WAL.',
    descMy:
      'MySQL 8.0 InnoDB နှင့် SQLite WAL တွင် active_slot_lock ဖြင့် တစ်ချိန်တည်း နှစ်ဦးထပ်မရစေဘဲ ပယ်ဖျက်ချိန်ကို ချက်ချင်းပြန်ဖွင့်ပေးသည်။',
    highlightsEn: ['MySQL 8.0 InnoDB + SQLite WAL', '11-Table Normalized ERD', 'MMT Timezone Precision'],
    highlightsMy: ['MySQL 8.0 + SQLite WAL', 'ဇယား ၁၁ ခု ERD စနစ်', 'မြန်မာစံတော်ချိန် MMT'],
  },
  {
    id: 'nfr-security',
    kind: 'NFR',
    code: 'NFR-Security',
    icon: ShieldCheck,
    titleEn: 'Hardened Security & PT-XXXX Privacy Shield',
    titleMy: 'အဆင့်မြင့် လုံခြုံရေး နှင့် PT-XXXX အမည်ကာကွယ်မှု',
    descEn:
      'Salted PBKDF2-SHA256 passwords, 5-attempt lockout, JWT jti revocation, rate limiting (120/15/10/min), 64 KB cap, XSS/SQLi guards, and anonymized PT-XXXX queues.',
    descMy:
      'PBKDF2 စကားဝှက်လုံခြုံရေး၊ ၅ ကြိမ်မှားလျှင် ပိတ်ဆို့မှု၊ JWT ဖျက်သိမ်းမှု၊ Rate Limit နှင့် PT-XXXX အမည်လျှို့ဝှက်စနစ် ပါဝင်သည်။',
    highlightsEn: ['Pentest Suite Verified', 'Audited Phone Reveal', 'RBAC 4-Role Isolation'],
    highlightsMy: ['Security စစ်ဆေးမှု အောင်မြင်', 'ဖုန်းကြည့်ရှုမှု မှတ်တမ်းတင်', 'ကဏ္ဍ ၄ ခု ခွဲခြားထား'],
  },
  {
    id: 'nfr-ux',
    kind: 'NFR',
    code: 'NFR-UX · 60fps',
    icon: Globe2,
    titleEn: '60fps Spatial FX, Responsive & Bilingual',
    titleMy: '60fps Spatial FX၊ ဖုန်း/ကွန်ပျူတာ နှင့် ဘာသာ ၂ မျိုး',
    descEn:
      'Persistent 60fps ambient canvas across page switches, Spatial FX toggle, 375px slide-in drawer through 1440px desktop with zero overflow, EN/MY & Light/Dark.',
    descMy:
      'စာမျက်နှာပြောင်းတိုင်း မပျက်ယွင်းသော 60fps နောက်ခံ၊ Spatial FX ခလုတ်၊ ဖုန်း 375px မှ 1440px အထိ ချောမွေ့ပြီး EN/MY နှင့် Light/Dark ပါဝင်သည်။',
    highlightsEn: ['375px–1440px Zero Overflow', 'Persistent 60fps Canvas', 'EN / မြန်မာ · Light / Dark'],
    highlightsMy: ['375px–1440px အပြည့်အဝ ကိုက်ညီ', '60fps နောက်ခံစနစ်', 'EN / မြန်မာ · Light / Dark'],
  },
];

export const ClinicCapabilitiesStrip: React.FC = () => {
  const { lang, spatialFx } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const fxActive = spatialFx && !shouldReduceMotion;
  const [filter, setFilter] = useState<CapabilityFilter>('ALL');

  const visibleItems =
    filter === 'ALL' ? CAPABILITIES : CAPABILITIES.filter((c) => c.kind === filter);

  const tabs: Array<{ key: CapabilityFilter; labelEn: string; labelMy: string }> = [
    { key: 'ALL', labelEn: 'All FR & NFR (6)', labelMy: 'အားလုံး (၆)' },
    { key: 'FR', labelEn: 'Functional · FR (3)', labelMy: 'လုပ်ဆောင်ချက် FR (၃)' },
    { key: 'NFR', labelEn: 'Non-Functional · NFR (3)', labelMy: 'အရည်အသွေး NFR (၃)' },
  ];

  return (
    <section
      id="chapter-capabilities"
      aria-label="Functional and Non-Functional Clinic System Architecture"
      className="relative scroll-mt-24 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-clinic-teal dark:text-[#00d4a4]">
              <Sparkles className="h-3.5 w-3.5 text-[#00b48a] dark:text-[#00d4a4]" />
              {lang === 'my'
                ? 'စနစ်အရည်အသွေး နှင့် လုပ်ဆောင်ချက်များ (FR & NFR)'
                : 'Built-In Clinic Engineering · FR & NFR Coverage'}
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-clinic-ink dark:text-[#EEF4F1] sm:text-4xl">
              <MaskedTextReveal
                lines={[
                  lang === 'my'
                    ? 'ဆေးခန်းအတွက် အပြည့်အစုံ ပါဝင်သော FR နှင့် NFR စနစ်များ'
                    : 'Every clinical workflow & security standard, built in',
                ]}
              />
            </h2>
          </div>

          {/* Interactive Filter Pills */}
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-hairline bg-white/85 p-1.5 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-[#10201a]/85 sm:rounded-full">
            {tabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <motion.button
                  key={tab.key}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_CALM}
                  onClick={() => setFilter(tab.key)}
                  className={`relative min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition-colors sm:rounded-full ${
                    active
                      ? 'text-white dark:text-[#0a0a0a]'
                      : 'text-clinic-slate hover:text-clinic-ink dark:text-[#9BB2A9] dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="capability-filter-pill"
                      transition={SPRING_CALM}
                      className="absolute inset-0 z-0 rounded-xl bg-[#0a0a0a] dark:bg-[#00d4a4] sm:rounded-full"
                    />
                  )}
                  <span className="relative z-10">
                    {lang === 'my' ? tab.labelMy : tab.labelEn}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 3D Spring-Tilted FR & NFR Grid */}
        <motion.div
          layout
          className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
        >
          {visibleItems.map((item, idx) => {
            const Icon = item.icon;
            const isNfr = item.kind === 'NFR';
            return (
              <motion.div
                key={item.id}
                layout
                initial={fxActive ? { opacity: 0, y: 18, scale: 0.97 } : false}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.15 }}
                whileHover={fxActive ? { y: -5 } : undefined}
                transition={{ ...SPRING_CALM, delay: Math.min(idx * 0.06, 0.24) }}
                className="h-full"
              >
                <SpatialTiltCard maxTilt={5} className="h-full w-full">
                  <div className="mint-glass-panel flex h-full flex-col justify-between rounded-3xl border border-white/80 p-5 transition-colors hover:border-[#00d4a4]/60 dark:border-white/10 dark:hover:border-[#00d4a4]/45 sm:p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00d4a4]/15 text-[#0b5d57] dark:bg-[#00d4a4]/20 dark:text-[#00d4a4]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              isNfr
                                ? 'bg-[#0a0a0a] text-[#00d4a4] dark:bg-[#00d4a4] dark:text-[#0a0a0a]'
                                : 'bg-clinic-sage text-clinic-sage-ink dark:bg-emerald-950/80 dark:text-[#7cebcb]'
                            }`}
                          >
                            {item.kind}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                            {item.code}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold tracking-tight text-clinic-ink dark:text-white">
                        {lang === 'my' ? item.titleMy : item.titleEn}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-clinic-slate dark:text-[#9BB2A9] sm:text-sm">
                        {lang === 'my' ? item.descMy : item.descEn}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-1.5 border-t border-hairline pt-4 dark:border-white/10">
                      {(lang === 'my' ? item.highlightsMy : item.highlightsEn).map((h) => (
                        <span
                          key={h}
                          className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white/80 px-2.5 py-1 text-[11px] font-medium text-clinic-ink dark:border-white/10 dark:bg-[#0d1c17] dark:text-[#CBE2D9]"
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-[#00b48a] dark:text-[#00d4a4]" />
                          <span>{h}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </SpatialTiltCard>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
};
