import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarCheck2,
  CheckCircle2,
  HelpCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface TutorialOverlayProps {
  open: boolean;
  mode: 'patient' | 'staff';
  onClose: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  open,
  mode,
  onClose,
}) => {
  const { lang, t } = useAppSettings();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setStep(0);
    }
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const patientSteps =
    lang === 'my'
      ? [
          {
            icon: Search,
            title: '၁။ အထူးကုဆရာဝန်နှင့် အချိန်ရွေးချယ်ပါ',
            body: 'အထူးကုဌာန၊ ရက်စွဲနှင့် နံနက်/နေ့လယ်/ညနေ (AM/PM) အချိန်များဖြင့် ဆရာဝန်ကို အလွယ်တကူ ရှာဖွေနိုင်ပါသည်။',
          },
          {
            icon: Sparkles,
            title: '၂။ ရက်ချိန်းယူပြီး 3D ဒစ်ဂျစ်တယ်ကတ် ရယူပါ',
            body: 'အချိန်တစ်ခုကိုနှိပ်ပြီး အချက်အလက်ဖြည့်ပါက RCC-XXXX ကုဒ်ပါသော ဒစ်ဂျစ်တယ်ကတ် ချက်ချင်းထွက်လာပါမည်။',
          },
          {
            icon: CalendarCheck2,
            title: '၃။ အချိန်ပြောင်းခြင်းနှင့် ပယ်ဖျက်ခြင်း',
            body: 'ကျွန်ုပ်၏ရက်ချိန်းများ မှတစ်ဆင့် ရက်ချိန်းမတိုင်မီ ၂ နာရီအထိ အချိန်ပြောင်းလဲခြင်း သို့မဟုတ် ပယ်ဖျက်ခြင်း ပြုလုပ်နိုင်ပါသည်။',
          },
        ]
      : [
          {
            icon: Search,
            title: '1. Find Your Specialist & AM/PM Slot',
            body: 'Search by department, doctor name, or symptom and pick any open Morning, Afternoon, or Evening time across 7 days.',
          },
          {
            icon: Sparkles,
            title: '2. Lock Your Slot & Receive a 3D Pass',
            body: 'Choose In-Clinic or Video, confirm your visit details, and receive a unique RCC-XXXX digital pass instantly.',
          },
          {
            icon: CalendarCheck2,
            title: '3. Reschedule or Cancel Anytime Online',
            body: 'Open My Bookings anytime to view your pass, reschedule to another open slot, or cancel up to 2 hours prior.',
          },
        ];

  const staffSteps =
    lang === 'my'
      ? [
          {
            icon: Stethoscope,
            title: '၁။ Needs Action ဖြင့် လူနာစာရင်းကြည့်ပါ',
            body: 'လာရောက်မည့်လူနာများကိုသာ ကြည့်ရန် Needs Action ခလုတ်ကို နှိပ်ပါ သို့မဟုတ် RCC ကုဒ်ဖြင့် ရှာပါ။',
          },
          {
            icon: CheckCircle2,
            title: '၂။ Check In နှင့် Complete မှတ်တမ်း',
            body: 'လူနာရောက်လာလျှင် Check In Patient နှိပ်ပါ။ စမ်းသပ်ပြီးလျှင် Complete & Note ဖြင့် မှတ်ချက်သိမ်းပါ။',
          },
          {
            icon: ShieldCheck,
            title: '၃။ ကိုယ်ရေးလုံခြုံမှုနှင့် Walk-In စာရင်း',
            body: 'လူနာဖုန်းနံပါတ်ကို Show နှိပ်မှသာ မြင်နိုင်ပြီး မှတ်တမ်းတင်ထားပါသည်။ Walk-In လူနာများကိုလည်း ချက်ချင်းထည့်သွင်းနိုင်ပါသည်။',
          },
        ]
      : [
          {
            icon: Stethoscope,
            title: '1. Focus on Incoming Visits Quickly',
            body: 'Tap Needs Action to see waiting patients, switch between Cards and Table views, or search directly by patient name or RCC code.',
          },
          {
            icon: CheckCircle2,
            title: '2. Check In & Record Clinical Notes',
            body: 'Click Check In Patient when they arrive at reception, then Complete & Note after consultation to save follow-up guidance.',
          },
          {
            icon: ShieldCheck,
            title: '3. Protected Privacy & Slot Controls',
            body: 'Tap Show to reveal masked patient phone numbers safely, add Walk-In patients in seconds, or Hold / Reopen open slots.',
          },
        ];

  const steps = mode === 'staff' ? staffSteps : patientSteps;
  const active = steps[step];
  const Icon = active.icon;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="tutorial-overlay-wrapper"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorial-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-clinic-obsidian/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[2rem] border border-hairline bg-white p-7 shadow-atelier-lg dark:border-obsidian-hairline dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-clinic-teal/20 dark:text-teal-200">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{mode === 'staff' ? t('tutStaffTag') : t('tutPatientTag')}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('tutSkip')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-obsidian-hairline dark:text-white/70 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Clear Role Summary */}
            <p className="mt-4 rounded-2xl border border-hairline bg-clinic-canvas px-4 py-3 text-xs leading-relaxed text-clinic-slate dark:border-obsidian-hairline dark:bg-[#0D1814] dark:text-white/75">
              {mode === 'staff' ? t('tutStaffRoleSummary') : t('tutPatientRoleSummary')}
            </p>

            {/* Animated Step Card */}
            <div className="mt-5 min-h-[155px]">
              <motion.div
                key={`${mode}-${step}`}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-clinic-teal/20 bg-clinic-sage/35 p-5 dark:border-teal-400/20 dark:bg-teal-950/35"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clinic-teal text-white shadow-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2
                    id="tutorial-title"
                    className="font-display text-lg font-bold text-clinic-ink dark:text-white"
                  >
                    {active.title}
                  </h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-clinic-slate dark:text-white/80">
                  {active.body}
                </p>
              </motion.div>
            </div>

            {/* Progress Dots + Navigation */}
            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5">
                {steps.map((s, idx) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setStep(idx)}
                    aria-label={`Step ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      step === idx
                        ? 'w-6 bg-clinic-teal'
                        : 'w-2 bg-clinic-ink/20 dark:bg-white/25'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    key="tutorial-back-btn"
                    type="button"
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    className="min-h-[42px] rounded-full border border-hairline px-4 text-xs font-semibold text-clinic-slate hover:text-clinic-ink dark:border-obsidian-hairline dark:text-white/75 dark:hover:text-white"
                  >
                    {t('tutBack')}
                  </button>
                )}

                {step < steps.length - 1 ? (
                  <button
                    key="tutorial-next-btn"
                    type="button"
                    onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                    className="min-h-[42px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                  >
                    {t('tutNext')}
                  </button>
                ) : (
                  <button
                    key="tutorial-done-btn"
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] rounded-full bg-clinic-teal px-5 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
                  >
                    {t('tutDone')}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
