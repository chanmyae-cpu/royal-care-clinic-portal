import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, ShieldCheck } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';

interface PrivacyShieldSurfaceProps {
  children: React.ReactNode;
  watermarkText?: string;
  className?: string;
  enabled?: boolean;
}

/**
 * Clinic patient-data protection wrapper:
 * - Blocks copy, cut, drag, and right-click cloning on sensitive clinical surfaces.
 * - Activates an automatic blur curtain when the window loses focus or PrintScreen is triggered.
 * - Overlays a subtle non-interactive privacy watermark to deter casual screen captures.
 */
export const PrivacyShieldSurface: React.FC<PrivacyShieldSurfaceProps> = ({
  children,
  watermarkText = 'ROYAL CARE PRIVACY SHIELD · PATIENT ID PROTECTED',
  className = '',
  enabled = true,
}) => {
  const { lang } = useAppSettings();
  const [obscured, setObscured] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const triggerToast = (msg: string) => {
      setNotice(msg);
      window.setTimeout(() => {
        setNotice((cur) => (cur === msg ? null : cur));
      }, 2600);
    };

    const handleVisibility = () => {
      if (document.hidden) setObscured(true);
    };
    const handleBlur = () => setObscured(true);
    const handleFocus = () => setObscured(false);

    const handleKeyGuard = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        setObscured(true);
        try {
          void navigator.clipboard?.writeText('');
        } catch {
          // Ignore clipboard permissions
        }
        triggerToast(
          lang === 'my'
            ? 'လူနာအချက်အလက် လုံခြုံရေးအတွက် ဖန်သားပြင်ရိုက်ကူးခြင်းကို ကာကွယ်ထားပါသည်'
            : 'Screen capture protected to keep patient records private'
        );
        window.setTimeout(() => setObscured(false), 1800);
      }
      if ((e.ctrlKey || e.metaKey) && ['s', 'S', 'u', 'U'].includes(e.key)) {
        e.preventDefault();
        triggerToast(
          lang === 'my'
            ? 'လူနာအချက်အလက် ကူးယူခြင်းကို ပိတ်ပင်ထားပါသည်'
            : 'Saving or cloning protected clinic records is disabled'
        );
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('keydown', handleKeyGuard);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('keydown', handleKeyGuard);
    };
  }, [enabled, lang]);

  if (!enabled) {
    return <div className={className}>{children}</div>;
  }

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    const msg =
      lang === 'my'
        ? 'လူနာအချက်အလက် လုံခြုံရေးကြောင့် ကူးယူခွင့်မပြုပါ'
        : 'Copy & clone disabled by Patient Privacy Shield';
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  return (
    <div
      onCopy={blockAction}
      onCut={blockAction}
      onContextMenu={blockAction}
      onDragStart={blockAction}
      className={`privacy-shield-surface relative overflow-hidden ${className}`}
    >
      {/* Content (blurs instantly when tab unfocused / capture key pressed) */}
      <div className={`transition-[filter] duration-200 ${obscured ? 'blur-lg select-none' : ''}`}>
        {children}
      </div>

      {/* Subtle diagonal anti-clone watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.035] dark:opacity-[0.045]"
      >
        <div className="flex -rotate-12 select-none flex-col gap-16 text-center font-mono text-xs font-semibold tracking-[0.26em] text-clinic-ink dark:text-white">
          <span>{watermarkText}</span>
          <span>{watermarkText}</span>
          <span>{watermarkText}</span>
        </div>
      </div>

      {/* Blur Privacy Shield Overlay on tab unfocus */}
      <AnimatePresence>
        {obscured && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setObscured(false)}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-clinic-obsidian/45 p-6 text-center backdrop-blur-md"
          >
            <EyeOff className="h-7 w-7 text-emerald-300" />
            <p className="text-sm font-semibold text-white">
              {lang === 'my'
                ? 'လူနာအချက်အလက် ကာကွယ်ထားပါသည်'
                : 'Patient Privacy Shield Engaged'}
            </p>
            <p className="text-xs text-white/80">
              {lang === 'my'
                ? 'ဆက်လက်ကြည့်ရှုရန် ဝင်းဒိုးကို ပြန်နှိပ်ပါ'
                : 'Click back into window to resume protected view'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Floating Copy-Block Notification */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            role="status"
            className="pointer-events-none fixed bottom-5 right-5 z-[60] flex items-center gap-2 rounded-full border border-clinic-teal/35 bg-clinic-obsidian px-4 py-2.5 text-xs font-semibold text-white shadow-atelier-lg"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>{notice}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
