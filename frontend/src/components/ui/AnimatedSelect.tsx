import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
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

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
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
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const autoId = useId();
  const controlId = id || autoId;

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const edgePad = 12;
    const gap = 8;
    // Leave room for mobile bottom dock (< lg)
    const bottomSafe = vw < 1024 ? 76 : 16;
    const topSafe = 16;

    const minMenuWidth = Math.min(240, vw - edgePad * 2);
    const desiredWidth = Math.max(rect.width, minMenuWidth);
    const width = Math.min(desiredWidth, vw - edgePad * 2);

    const rawLeft = menuAlign === 'right' ? rect.right - width : rect.left;
    const left = Math.max(edgePad, Math.min(rawLeft, vw - width - edgePad));

    const spaceBelow = vh - rect.bottom - gap - bottomSafe;
    const spaceAbove = rect.top - gap - topSafe;

    const preferredMax = 280;
    const shouldFlipUp = spaceBelow < 185 && spaceAbove > spaceBelow;
    const placement: 'bottom' | 'top' = shouldFlipUp ? 'top' : 'bottom';
    const available = placement === 'top' ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(132, Math.min(preferredMax, Math.floor(available)));

    const top =
      placement === 'bottom'
        ? rect.bottom + gap
        : Math.max(topSafe, rect.top - gap - Math.min(maxHeight, options.length * 46 + 16));

    setMenuPos({ top, left, width, maxHeight, placement });
  }, [menuAlign, options.length]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    computePosition();
  }, [open, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handleViewportUpdate = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      // Close cleanly if trigger scrolls completely out of viewport
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      computePosition();
    };

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      const inRoot = rootRef.current?.contains(target);
      const inMenu = menuRef.current?.contains(target);
      if (!inRoot && !inMenu) {
        setOpen(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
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

    window.addEventListener('resize', handleViewportUpdate, { passive: true });
    window.addEventListener('scroll', handleViewportUpdate, { passive: true, capture: true });
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('resize', handleViewportUpdate);
      window.removeEventListener('scroll', handleViewportUpdate, true);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, options, value, onChange, computePosition]);

  const triggerClasses =
    variant === 'embedded'
      ? 'flex min-h-[50px] w-full items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2 text-left transition-colors hover:bg-clinic-canvas dark:hover:bg-[#192D26] sm:rounded-full sm:px-4'
      : variant === 'field'
        ? 'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-hairline-strong bg-clinic-canvas/60 px-3.5 py-2 text-left text-sm font-medium text-clinic-ink transition-colors hover:border-clinic-teal/60 dark:border-white/15 dark:bg-[#0B1411] dark:text-[#EEF4F1]'
        : 'flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-full border border-hairline bg-white px-4 py-2 text-left text-xs font-semibold text-clinic-ink shadow-sm transition-colors hover:border-clinic-teal/55 dark:border-white/15 dark:bg-[#12211C] dark:text-[#EEF4F1] sm:w-auto';

  const dropdownPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && menuPos && (
              <motion.div
                ref={menuRef}
                role="listbox"
                aria-labelledby={controlId}
                initial={{
                  opacity: 0,
                  y: menuPos.placement === 'top' ? 8 : -8,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: menuPos.placement === 'top' ? 6 : -6,
                  scale: 0.97,
                  pointerEvents: 'none',
                  transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] },
                }}
                transition={SPRING_CALM}
                style={{
                  position: 'fixed',
                  top: menuPos.top,
                  left: menuPos.left,
                  width: menuPos.width,
                  maxHeight: menuPos.maxHeight,
                  zIndex: 100,
                }}
                className={`atelier-scroll overflow-y-auto overscroll-contain rounded-2xl border border-[#00b48a]/35 bg-white p-1.5 shadow-[0_24px_64px_-12px_rgba(10,10,10,0.28),0_0_0_1px_rgba(0,212,164,0.12)] dark:border-[#00d4a4]/35 dark:bg-[#0d1c16] dark:shadow-[0_28px_70px_-10px_rgba(0,0,0,0.75),0_0_0_1px_rgba(0,212,164,0.18)] ${menuClassName}`}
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
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.015, 0.12) }}
                      whileHover={opt.disabled ? undefined : { x: 2 }}
                      whileTap={opt.disabled ? undefined : { scale: 0.985 }}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        isSelected
                          ? 'bg-clinic-teal text-white shadow-sm'
                          : 'text-clinic-ink hover:bg-clinic-sage/75 dark:text-[#EEF4F1] dark:hover:bg-[#192D26]'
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
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div
      ref={rootRef}
      className={`relative ${open ? 'z-40' : 'z-10'} ${
        variant === 'pill' ? 'w-full sm:w-auto' : 'w-full'
      } ${className}`}
    >
      <motion.button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || kicker || placeholder}
        whileTap={disabled ? undefined : { scale: 0.98 }}
        whileHover={disabled ? undefined : { y: -0.5 }}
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
          transition={SPRING_CALM}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-clinic-canvas/80 text-clinic-slate dark:bg-white/5 dark:text-[#9BB2A9]"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </motion.button>

      {dropdownPortal}
    </div>
  );
};
