import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { useAppSettings } from '../contexts/AppSettingsContext';
import { SPRING_CALM } from './motion/Primitives';

interface TutorialOverlayProps {
  open: boolean;
  mode: 'patient' | 'staff';
  onClose: () => void;
}

/**
 * Clean single-page scannable Clinic Manual for Patients or Staff/Doctors.
 */
export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ open, mode, onClose }) => {
  const { lang, t } = useAppSettings();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items =
    mode === 'staff'
      ? lang === 'my'
        ? [
            'ဆရာဝန်များ — မိမိ၏ လူနာနံပါတ်စာရင်း (PT-XXXX) ကိုသာ မြင်နိုင်ပြီး စမ်းသပ်မှတ်ချက် ရေးနိုင်ပါသည်။',
            'ဧည့်ကြိုဝန်ထမ်း — ဆရာဝန်အားလုံး၏ အချိန်ဇယား၊ Walk-In စာရင်းနှင့် လူနာဝင်ခွင့် ဖျက်သိမ်းခြင်းကို စီမံနိုင်သည်။',
            'ကိုယ်ရေးလုံခြုံမှု — ဝန်ထမ်းစာရင်းတွင် လူနာအမည်အရင်းကို လုံးဝ မဖော်ပြဘဲ PT-XXXX ဖြင့်သာ ပြသပါသည်။',
          ]
        : [
            'Doctors: View and manage ONLY your own specialist schedule by Patient ID (PT-XXXX).',
            'Reception Staff: Manage all doctor queues, check-ins, walk-ins, schedule holds, and revoke/delete patient access.',
            'Strict Privacy: Patient real names stay hidden clinic-wide; copy and capture protections stay active.',
          ]
      : lang === 'my'
        ? [
            '၁။ သင့်တော်သော အထူးကုဆရာဝန်နှင့် AM/PM အချိန်ကို ရွေးချယ်၍ ရက်ချိန်း ယူပါ။',
            '၂။ သင့်အမည်ကို သင်တစ်ဦးတည်းသာ မြင်ရမည်ဖြစ်ပြီး ဝန်ထမ်းစာရင်းတွင် PT-XXXX နံပါတ်ဖြင့်သာ သိမ်းဆည်းပါသည်။',
            '၃။ မိမိ ရက်ချိန်းများ မှတစ်ဆင့် ရက်ချိန်းမတိုင်မီ ၂ နာရီအထိ အချိန်ပြောင်းခြင်း သို့မဟုတ် ပယ်ဖျက်နိုင်ပါသည်။',
          ]
        : [
            '1. Search by department or symptom and pick any open Morning, Afternoon, or Evening AM/PM appointment.',
            '2. Your name stays private to you — clinic staff schedules record and show only your Patient No. (PT-XXXX).',
            '3. View your Digital Pass, reschedule, or cancel online up to 2 hours prior from My Bookings.',
          ];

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
            className="fixed inset-0 bg-clinic-obsidian/50 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={SPRING_CALM}
            className="relative z-10 w-full max-w-lg rounded-[2rem] border border-hairline bg-white p-7 shadow-atelier-lg dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-clinic-sage px-3 py-1 text-xs font-semibold text-clinic-sage-ink dark:bg-emerald-950/70 dark:text-emerald-300">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{mode === 'staff' ? t('tutStaffTag') : t('tutPatientTag')}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('tutSkip')}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline text-clinic-slate hover:text-clinic-ink dark:border-white/15 dark:text-white/70 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2
              id="tutorial-title"
              className="mt-4 font-display text-2xl font-bold text-clinic-ink dark:text-white"
            >
              {mode === 'staff' ? t('tutStaffTag') : t('tutPatientTag')}
            </h2>

            <div className="mt-4 space-y-3 rounded-2xl border border-hairline bg-clinic-canvas p-5 dark:border-white/10 dark:bg-[#0B1411]">
              {items.map((line) => (
                <div key={line} className="flex items-start gap-2.5 text-sm leading-relaxed text-clinic-ink dark:text-white/90">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-clinic-teal dark:text-emerald-400" />
                  <span>{line}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-clinic-slate dark:text-[#9BB2A9]">
                <ShieldCheck className="h-4 w-4 text-clinic-teal dark:text-emerald-400" />
                <span>{t('footerPrivacyLine')}</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] shrink-0 rounded-full bg-clinic-teal px-6 text-xs font-semibold text-white hover:bg-clinic-teal-hover"
              >
                {t('tutDone')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
