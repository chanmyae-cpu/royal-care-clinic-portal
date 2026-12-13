import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { AppViewMode } from '../Navbar';

interface LiveAmbientCanvasProps {
  activeView: AppViewMode;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  alpha: number;
  tint: 'mint' | 'sky' | 'cream';
}

const VIEW_MOOD_OFFSETS: Record<AppViewMode, { ax: number; ay: number; bx: number; by: number }> = {
  patient: { ax: 0.2, ay: 0.16, bx: 0.82, by: 0.24 },
  calendar: { ax: 0.72, ay: 0.18, bx: 0.24, by: 0.3 },
  notifications: { ax: 0.34, ay: 0.22, bx: 0.76, by: 0.26 },
  staff: { ax: 0.18, ay: 0.24, bx: 0.84, by: 0.2 },
  admin: { ax: 0.5, ay: 0.18, bx: 0.82, by: 0.32 },
};

/**
 * Persistent full-viewport 60fps ambient canvas mounted once at App root.
 * Never unmounts during view navigation — smoothly lerps Mintlify atmospheric
 * lighting (#87a8c8 -> #f5e9d8 / #1a3d4a -> #2d5a4f) & floating particles across pages.
 */
export const LiveAmbientCanvas: React.FC<LiveAmbientCanvasProps> = ({ activeView }) => {
  const { theme, spatialFx } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<AppViewMode>(activeView);
  const themeRef = useRef(theme);
  const fxRef = useRef(spatialFx && !shouldReduceMotion);

  viewRef.current = activeView;
  themeRef.current = theme;
  fxRef.current = spatialFx && !shouldReduceMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
    let rafId = 0;
    let pausedByTab = document.hidden;

    const pointer = { x: 0.5, y: 0.35, targetX: 0.5, targetY: 0.35 };
    const mood = { ...VIEW_MOOD_OFFSETS[viewRef.current] };

    const particles: FloatingParticle[] = [];

    const seedParticles = (w: number, h: number) => {
      const targetCount = w < 640 ? 14 : w < 1024 ? 22 : 30;
      particles.length = 0;
      const tints: Array<FloatingParticle['tint']> = ['mint', 'sky', 'cream'];
      for (let i = 0; i < targetCount; i++) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.28,
          vy: (Math.random() - 0.5) * 0.24 - 0.04,
          radius: 1.5 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.28 + Math.random() * 0.36,
          tint: tints[i % tints.length],
        });
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) {
        seedParticles(width, height);
      } else {
        for (const p of particles) {
          p.x = Math.min(p.x, width);
          p.y = Math.min(p.y, height);
        }
      }
    };

    resize();

    const drawRadialGlow = (
      cx: number,
      cy: number,
      radius: number,
      innerColor: string,
      midColor: string
    ) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(0.52, midColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const renderFrame = (timeMs: number, animate: boolean) => {
      const t = timeMs * 0.001;
      const isDark = themeRef.current === 'dark';
      const targetMood = VIEW_MOOD_OFFSETS[viewRef.current];

      // Smoothly interpolate background mood across page switches (zero jump!)
      const lerpRate = animate ? 0.035 : 1;
      mood.ax += (targetMood.ax - mood.ax) * lerpRate;
      mood.ay += (targetMood.ay - mood.ay) * lerpRate;
      mood.bx += (targetMood.bx - mood.bx) * lerpRate;
      mood.by += (targetMood.by - mood.by) * lerpRate;

      pointer.x += (pointer.targetX - pointer.x) * 0.045;
      pointer.y += (pointer.targetY - pointer.y) * 0.045;

      const pxOffset = (pointer.x - 0.5) * 44;
      const pyOffset = (pointer.y - 0.5) * 30;

      ctx.clearRect(0, 0, width, height);

      const minDim = Math.min(width, height);
      const maxDim = Math.max(width, height);

      // 1. Mintlify atmospheric luminous aurora clouds
      const orb1X = width * mood.ax + Math.sin(t * 0.28) * 36 + pxOffset * 0.7;
      const orb1Y = height * mood.ay + Math.cos(t * 0.24) * 26 + pyOffset * 0.6;
      const orb2X = width * mood.bx + Math.cos(t * 0.22) * 42 - pxOffset * 0.8;
      const orb2Y = height * mood.by + Math.sin(t * 0.26) * 28 - pyOffset * 0.5;
      const orb3X = width * 0.52 + Math.sin(t * 0.19 + 1.4) * 52 + pxOffset * 0.35;
      const orb3Y = height * 0.68 + Math.cos(t * 0.21 + 0.8) * 24;

      if (isDark) {
        drawRadialGlow(
          orb1X,
          orb1Y,
          maxDim * 0.48,
          'rgba(26, 61, 74, 0.68)',
          'rgba(26, 61, 74, 0.24)'
        );
        drawRadialGlow(
          orb2X,
          orb2Y,
          maxDim * 0.4,
          'rgba(0, 212, 164, 0.24)',
          'rgba(45, 90, 79, 0.11)'
        );
        drawRadialGlow(
          orb3X,
          orb3Y,
          maxDim * 0.44,
          'rgba(45, 90, 79, 0.38)',
          'rgba(15, 118, 110, 0.10)'
        );
      } else {
        drawRadialGlow(
          orb1X,
          orb1Y,
          maxDim * 0.48,
          'rgba(135, 168, 200, 0.38)',
          'rgba(135, 168, 200, 0.14)'
        );
        drawRadialGlow(
          orb2X,
          orb2Y,
          maxDim * 0.4,
          'rgba(0, 212, 164, 0.20)',
          'rgba(124, 235, 203, 0.10)'
        );
        drawRadialGlow(
          orb3X,
          orb3Y,
          maxDim * 0.44,
          'rgba(245, 233, 216, 0.58)',
          'rgba(245, 233, 216, 0.20)'
        );
      }

      if (!animate) return;

      // Soft mouse-reactive spatial spotlight bloom (desktop)
      if (width >= 768) {
        const mx = pointer.x * width;
        const my = pointer.y * height;
        drawRadialGlow(
          mx,
          my,
          240,
          isDark ? 'rgba(0, 212, 164, 0.12)' : 'rgba(0, 212, 164, 0.10)',
          'rgba(0, 212, 164, 0.03)'
        );
      }

      // 2. Subtle rotating spatial orbital rings in upper-right focal zone (desktop/tablet)
      if (width >= 768) {
        const ringCx = width * 0.84 - pxOffset * 0.35;
        const ringCy = height * 0.28 - pyOffset * 0.25;
        const outerR = Math.min(200, minDim * 0.24);
        const innerR = outerR * 0.72;

        ctx.save();
        ctx.translate(ringCx, ringCy);

        ctx.save();
        ctx.rotate(t * 0.07);
        ctx.setLineDash([6, 9]);
        ctx.strokeStyle = isDark ? 'rgba(0, 212, 164, 0.15)' : 'rgba(15, 118, 110, 0.12)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.rotate(-t * 0.11);
        ctx.strokeStyle = isDark ? 'rgba(124, 235, 203, 0.14)' : 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.stroke();

        // Orbiting Mintlify beacon node
        ctx.fillStyle = '#00d4a4';
        ctx.beginPath();
        ctx.arc(innerR, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.restore();
      }

      // 3. Floating weightless particles + soft proximity constellation filaments
      const linkDist = width < 640 ? 96 : 128;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        const twinkle = 0.65 + 0.35 * Math.sin(t * 1.4 + p.phase);
        const alpha = p.alpha * twinkle;

        if (p.tint === 'mint') {
          ctx.fillStyle = isDark
            ? `rgba(0, 212, 164, ${alpha * 0.9})`
            : `rgba(0, 180, 138, ${alpha * 0.85})`;
        } else if (p.tint === 'sky') {
          ctx.fillStyle = isDark
            ? `rgba(124, 235, 203, ${alpha * 0.65})`
            : `rgba(135, 168, 200, ${alpha * 0.9})`;
        } else {
          ctx.fillStyle = isDark
            ? `rgba(238, 244, 241, ${alpha * 0.45})`
            : `rgba(15, 118, 110, ${alpha * 0.55})`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const lineAlpha = (1 - dist / linkDist) * (isDark ? 0.19 : 0.14);
            ctx.strokeStyle = isDark
              ? `rgba(0, 212, 164, ${lineAlpha})`
              : `rgba(15, 118, 110, ${lineAlpha})`;
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }
    };

    const tick = (now: number) => {
      if (pausedByTab) return;
      if (!fxRef.current) {
        renderFrame(now, false);
        return;
      }
      renderFrame(now, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      if (!fxRef.current) {
        renderFrame(performance.now(), false);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || width <= 0 || height <= 0) return;
      pointer.targetX = e.clientX / width;
      pointer.targetY = e.clientY / height;
    };

    const onVisibilityChange = () => {
      pausedByTab = document.hidden;
      if (!pausedByTab) {
        startLoop();
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    startLoop();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [spatialFx, shouldReduceMotion, theme]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-500"
    >
      {/* Static Mintlify atmospheric base layer — zero flicker across page changes */}
      <div className="mint-hero-atmosphere absolute inset-0 opacity-90 transition-opacity duration-500" />
      <div className="spatial-architectural-grid absolute inset-0 opacity-75" />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
};
