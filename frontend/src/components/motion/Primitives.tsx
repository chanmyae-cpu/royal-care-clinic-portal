import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useAppSettings } from '../../contexts/AppSettingsContext';

export const SPRING_CALM = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.55,
};

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 32,
  mass: 0.45,
};

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function useIsCoarsePointer(): boolean {
  const [isCoarse, setIsCoarse] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    setIsCoarse(mq.matches);
    const handler = (event: MediaQueryListEvent) => setIsCoarse(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isCoarse;
}

interface MaskedTextRevealProps {
  lines: React.ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  once?: boolean;
}

export const MaskedTextReveal: React.FC<MaskedTextRevealProps> = ({
  lines,
  className = '',
  lineClassName = '',
  delay = 0,
  once = true,
}) => {
  return (
    <div className={className}>
      {lines.map((line, index) => (
        <span
          key={index}
          className={`block overflow-hidden py-[0.14em] -my-[0.08em] ${lineClassName}`}
        >
          <motion.span
            className="block"
            initial={{ y: '104%', opacity: 0.01 }}
            whileInView={{ y: '0%', opacity: 1 }}
            viewport={{ once, amount: 'some' }}
            transition={{
              duration: 0.62,
              delay: delay + index * 0.06,
              ease: EDITORIAL_EASE,
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </div>
  );
};

interface SpatialRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  once?: boolean;
}

export const SpatialReveal: React.FC<SpatialRevealProps> = ({
  children,
  className = '',
  delay = 0,
  yOffset = 20,
  once = true,
}) => {
  return (
    <div style={{ perspective: '1100px' }} className={className}>
      <motion.div
        initial={{ opacity: 0, y: yOffset, scale: 0.98, rotateX: 3 }}
        whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
        viewport={{ once, amount: 0.12 }}
        transition={{
          duration: 0.48,
          delay,
          ease: EDITORIAL_EASE,
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
};

interface ParallaxFloatProps {
  children: React.ReactNode;
  className?: string;
  offset?: number;
}

export const ParallaxFloat: React.FC<ParallaxFloatProps> = ({
  children,
  className = '',
  offset = 24,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const smoothY = useSpring(rawY, { stiffness: 220, damping: 32, mass: 0.35 });

  const disabled = !spatialFx || isCoarsePointer;

  return (
    <div ref={ref} className={className}>
      <motion.div style={disabled ? undefined : { y: smoothY }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  );
};

interface SpatialTiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  lift?: number;
  sheenColor?: string;
}

export const SpatialTiltCard: React.FC<SpatialTiltCardProps> = ({
  children,
  className = '',
  maxTilt = 8,
  lift = 4,
  sheenColor = 'rgba(255, 255, 255, 0.28)',
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableTilt = !spatialFx || isCoarsePointer;
  const containerRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawLift = useMotionValue(0);
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const sheenOpacity = useMotionValue(0);

  const springConfig = { stiffness: 360, damping: 28, mass: 0.5 };
  const rotateX = useSpring(rawRotateX, springConfig);
  const rotateY = useSpring(rawRotateY, springConfig);
  const translateY = useSpring(rawLift, springConfig);
  const smoothSheen = useSpring(sheenOpacity, { stiffness: 320, damping: 30 });

  const sheenBackground = useMotionTemplate`radial-gradient(380px circle at ${pointerX}% ${pointerY}%, ${sheenColor}, transparent 66%)`;
  const borderSheen = useMotionTemplate`radial-gradient(280px circle at ${pointerX}% ${pointerY}%, rgba(0, 212, 164, 0.55), transparent 62%)`;

  const handlePointerEnter = () => {
    if (disableTilt || !containerRef.current) return;
    rectRef.current = containerRef.current.getBoundingClientRect();
    rawLift.set(-lift);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableTilt) return;
    const rect = rectRef.current || containerRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const xNorm = (e.clientX - rect.left) / rect.width;
    const yNorm = (e.clientY - rect.top) / rect.height;

    rawRotateX.set((0.5 - yNorm) * 2 * maxTilt);
    rawRotateY.set((xNorm - 0.5) * 2 * maxTilt);
    pointerX.set(xNorm * 100);
    pointerY.set(yNorm * 100);
    sheenOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawLift.set(0);
    sheenOpacity.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: disableTilt ? undefined : '1200px' }}
      className={`relative ${className}`}
    >
      <motion.div
        style={{
          rotateX: disableTilt ? 0 : rotateX,
          rotateY: disableTilt ? 0 : rotateY,
          y: disableTilt ? 0 : translateY,
          transformStyle: disableTilt ? undefined : 'preserve-3d',
        }}
        className="relative h-full w-full"
      >
        {children}

        {!disableTilt && (
          <>
            <motion.div
              aria-hidden="true"
              style={{ background: sheenBackground, opacity: smoothSheen }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
            <motion.div
              aria-hidden="true"
              style={{
                background: borderSheen,
                opacity: smoothSheen,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                padding: '1.5px',
              }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
          </>
        )}
      </motion.div>
    </div>
  );
};

interface MagneticButtonProps {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  variant?: 'primary' | 'mint' | 'secondary' | 'obsidian' | 'ghost';
  showArrow?: boolean;
  className?: string;
  ariaLabel?: string;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'primary',
  showArrow = true,
  className = '',
  ariaLabel,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableMagnet = !spatialFx || isCoarsePointer || disabled;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 440, damping: 26, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 440, damping: 26, mass: 0.4 });

  const handlePointerEnter = () => {
    setHovered(true);
    if (!disableMagnet && buttonRef.current) {
      rectRef.current = buttonRef.current.getBoundingClientRect();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disableMagnet) return;
    const rect = rectRef.current || buttonRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const offsetX = Math.max(-8, Math.min(8, ((e.clientX - centerX) / rect.width) * 16));
    const offsetY = Math.max(-8, Math.min(8, ((e.clientY - centerY) / rect.height) * 16));
    rawX.set(offsetX);
    rawY.set(offsetY);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    rectRef.current = null;
    rawX.set(0);
    rawY.set(0);
  };

  const variantClasses: Record<NonNullable<MagneticButtonProps['variant']>, string> = {
    primary:
      'bg-clinic-teal text-white hover:bg-clinic-teal-hover shadow-atelier border border-transparent',
    mint:
      'bg-[#00d4a4] text-[#0a0a0a] hover:bg-[#00b48a] shadow-mint-glow border border-[#00b48a]/30 font-bold',
    secondary:
      'bg-white/92 text-clinic-ink hover:bg-clinic-sage/75 border border-hairline-strong shadow-atelier dark:bg-[#162721]/92 dark:text-white dark:border-obsidian-hairline dark:hover:bg-teal-900/50',
    obsidian:
      'bg-[#0a0a0a] text-white hover:bg-[#1c1c1e] border border-white/10 shadow-atelier-lg dark:bg-white dark:text-[#0a0a0a] dark:hover:bg-[#e6f7f2]',
    ghost:
      'bg-transparent text-clinic-ink hover:bg-clinic-ink/5 border border-hairline dark:text-white dark:border-obsidian-hairline dark:hover:bg-white/10',
  };

  return (
    <motion.button
      ref={buttonRef}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{ x: disableMagnet ? 0 : x, y: disableMagnet ? 0 : y }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={SPRING_SNAPPY}
      className={`group relative inline-flex min-h-[44px] items-center justify-center gap-2.5 overflow-hidden rounded-full px-6 py-3 text-sm font-semibold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00d4a4] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${className}`}
    >
      {(variant === 'primary' || variant === 'mint' || variant === 'obsidian') && !disabled && (
        <motion.span
          aria-hidden="true"
          initial={{ x: '-140%' }}
          animate={hovered ? { x: '165%' } : { x: '-140%' }}
          transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      )}
      <span className="relative z-10">{children}</span>
      {showArrow && (
        <span className="relative z-10 inline-flex h-4 w-4 items-center justify-center overflow-hidden">
          <motion.span
            aria-hidden="true"
            animate={hovered ? { x: 16, opacity: 0 } : { x: 0, opacity: 1 }}
            transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.span>
          <motion.span
            aria-hidden="true"
            initial={{ x: -16, opacity: 0 }}
            animate={hovered ? { x: 0, opacity: 1 } : { x: -16, opacity: 0 }}
            transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <ArrowRight className="h-4 w-4" />
          </motion.span>
        </span>
      )}
    </motion.button>
  );
};

interface SpotlightBorderCardProps {
  children: React.ReactNode;
  variant?: 'alabaster' | 'obsidian';
  className?: string;
  enableMicroTilt?: boolean;
}

export const SpotlightBorderCard: React.FC<SpotlightBorderCardProps> = ({
  children,
  variant = 'alabaster',
  className = '',
  enableMicroTilt = true,
}) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();
  const disableSpotlight = !spatialFx || isCoarsePointer;
  const cardRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const opacity = useMotionValue(0);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);

  const smoothOpacity = useSpring(opacity, { stiffness: 320, damping: 28 });
  const rotateX = useSpring(rawRx, { stiffness: 360, damping: 28, mass: 0.5 });
  const rotateY = useSpring(rawRy, { stiffness: 360, damping: 28, mass: 0.5 });

  const isDark = variant === 'obsidian';
  const surfaceGlow = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(0, 212, 164, 0.10)' : 'rgba(0, 212, 164, 0.07)'
  }, transparent 68%)`;

  const borderGlow = useMotionTemplate`radial-gradient(250px circle at ${mouseX}px ${mouseY}px, ${
    isDark ? 'rgba(124, 235, 203, 0.45)' : 'rgba(0, 180, 138, 0.55)'
  }, transparent 65%)`;

  const handlePointerEnter = () => {
    if (!disableSpotlight && cardRef.current) {
      rectRef.current = cardRef.current.getBoundingClientRect();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disableSpotlight) return;
    const rect = rectRef.current || cardRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    mouseX.set(relX);
    mouseY.set(relY);
    opacity.set(1);

    if (enableMicroTilt) {
      const xNorm = relX / rect.width;
      const yNorm = relY / rect.height;
      rawRx.set((0.5 - yNorm) * 3.4);
      rawRy.set((xNorm - 0.5) * 3.4);
    }
  };

  const handlePointerLeave = () => {
    rectRef.current = null;
    opacity.set(0);
    rawRx.set(0);
    rawRy.set(0);
  };

  return (
    <div style={{ perspective: disableSpotlight ? undefined : '1200px' }} className="h-full">
      <motion.div
        ref={cardRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX: disableSpotlight || !enableMicroTilt ? 0 : rotateX,
          rotateY: disableSpotlight || !enableMicroTilt ? 0 : rotateY,
        }}
        className={`relative rounded-3xl border transition-colors duration-200 ${
          isDark
            ? 'border-obsidian-hairline bg-[#101F1A]/94 text-clinic-canvas'
            : 'border-white/80 bg-white/92 text-clinic-ink shadow-atelier dark:border-obsidian-hairline dark:bg-[#0e1e18]/92 dark:text-[#EEF4F1]'
        } ${className}`}
      >
        {!disableSpotlight && (
          <>
            <motion.div
              aria-hidden="true"
              style={{ background: surfaceGlow, opacity: smoothOpacity }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
            <motion.div
              aria-hidden="true"
              style={{
                background: borderGlow,
                opacity: smoothOpacity,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                padding: '1.5px',
              }}
              className="pointer-events-none absolute inset-0 rounded-[inherit]"
            />
          </>
        )}
        <div className="relative z-10 h-full">{children}</div>
      </motion.div>
    </div>
  );
};

interface AnimatedCounterProps {
  value: number;
  className?: string;
  suffix?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  className = '',
  suffix = '',
}) => {
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, { stiffness: 260, damping: 28, mass: 0.6 });
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    motionVal.set(value);
  }, [value, motionVal]);

  useEffect(() => {
    const unsubscribe = springVal.on('change', (latest) => {
      setDisplayValue(Math.round(latest));
    });
    return () => unsubscribe();
  }, [springVal]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {new Intl.NumberFormat('en-US').format(displayValue)}
      {suffix}
    </span>
  );
};

export const ScrollProgressBar: React.FC = () => {
  const { spatialFx } = useAppSettings();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  if (!spatialFx) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[#0f766e] via-[#00d4a4] to-[#7cebcb] opacity-95"
    />
  );
};

export const FloatingStage: React.FC<{
  children: React.ReactNode;
  className?: string;
  amplitude?: number;
  duration?: number;
}> = ({ children, className = '', amplitude = 6, duration = 5.6 }) => {
  const { spatialFx } = useAppSettings();
  const isCoarsePointer = useIsCoarsePointer();

  if (!spatialFx || isCoarsePointer) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      animate={{
        y: [0, -amplitude, 0],
        rotateZ: [-0.3, 0.3, -0.3],
      }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AmbientOrbs: React.FC = () => null;
export const PageAtmosphere: React.FC = () => null;
