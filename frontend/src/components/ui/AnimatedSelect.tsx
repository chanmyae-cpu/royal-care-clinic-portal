import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { SPRING_CALM } from '../motion/Primitives';

export interface AnimatedSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface AnimatedSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options: AnimatedSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
  kicker?: string;
  variant?: 'pill' | 'field' | 'embedded';
  menuAlign?: 'left' | 'right';
  className?: string;
  menuClassName?: string;
}

export const AnimatedSelect: React.FC<AnimatedSelectProps> = ({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = 'Select option',
  disabled = false,
  icon,
  kicker,
  variant = 'pill',
  menuAlign = 'left',
  className = '',
  menuClassName = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const controlId = id || autoId;
  const shouldReduceMotion = useReducedMotion();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const enabled = options.filter((o) => !o.disabled);
        if (enabled.length === 0) return;
        const idx = enabled.findIndex((o) => o.value === value);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = (idx + step + enabled.length) % enabled.length;
        onChange(enabled[nextIdx].value);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, options, value, onChange]);

  const triggerClasses =
    variant === 'embedded'
      ? 'flex min-h-[50px] w-full items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2 text-left transition-colors hover:bg-clinic-canvas dark:hover:bg-[#192D26] sm:rounded-full sm:px-4'
      : variant === 'field'
        ? 'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 py-2 text-left text-sm font-medium text-clinic-ink transition-colors hover:border-clinic-teal/60 dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]'
        : 'flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-full border border-hairline bg-white px-4 py-2 text-left text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal/55 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] sm:w-auto';

  return (
    <div
      ref={rootRef}
      className={`relative ${open ? 'z-40' : 'z-10'} ${
        variant === 'pill' ? 'w-full sm:w-auto' : 'w-full'
      } ${className}`}
    >
      <motion.button
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || kicker || placeholder}
        whileTap={disabled || shouldReduceMotion ? undefined : { scale: 0.98 }}
        whileHover={disabled || shouldReduceMotion ? undefined : { y: -0.5 }}
        transition={SPRING_CALM}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`${triggerClasses} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clinic-teal disabled:cursor-not-allowed disabled:opacity-60 ${
          open && variant !== 'embedded' ? 'border-clinic-teal ring-2 ring-clinic-teal/20' : ''
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0 flex-1">
            {kicker && (
              <span className="block truncate text-[11px] font-semibold text-clinic-slate dark:text-[#9BB2A9]">
                {kicker}
              </span>
            )}
            <span
              className={`block truncate ${
                variant === 'embedded'
                  ? 'text-sm font-semibold text-clinic-ink dark:text-[#EEF4F1]'
                  : ''
              }`}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </div>
        </div>

        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : SPRING_CALM}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-clinic-canvas/80 text-clinic-slate dark:bg-white/5 dark:text-[#9BB2A9]"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-labelledby={controlId}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={shouldReduceMotion ? { duration: 0.12 } : SPRING_CALM}
            className={`atelier-scroll absolute top-[calc(100%+8px)] max-h-64 w-full min-w-[230px] overflow-y-auto rounded-2xl border border-hairline bg-white/95 p-1.5 shadow-atelier-xl backdrop-blur-xl dark:border-white/15 dark:bg-[#101E19]/95 ${
              menuAlign === 'right' ? 'right-0' : 'left-0'
            } ${menuClassName}`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  initial={shouldReduceMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.18, delay: Math.min(idx * 0.018, 0.14) }
                  }
                  whileHover={
                    opt.disabled || shouldReduceMotion ? undefined : { x: 2 }
                  }
                  whileTap={
                    opt.disabled || shouldReduceMotion ? undefined : { scale: 0.985 }
                  }
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    isSelected
                      ? 'bg-clinic-teal text-white shadow-sm'
                      : 'text-clinic-ink hover:bg-clinic-sage/60 dark:text-[#EEF4F1] dark:hover:bg-[#192D26]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{opt.label}</span>
                    {opt.sublabel && (
                      <span
                        className={`mt-0.5 block truncate text-[11px] ${
                          isSelected
                            ? 'text-white/85'
                            : 'text-clinic-slate dark:text-[#9BB2A9]'
                        }`}
                      >
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
