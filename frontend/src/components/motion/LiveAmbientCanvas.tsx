import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import type { AppViewMode } from '../Navbar';

interface LiveAmbientCanvasProps {
  activeView: AppViewMode;
}

interface DepthParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number; // 0.35 (far) -> 1.0 (near) for true Antigravity parallax
  radius: number;
  phase: number;
  alpha: number;
  kind: 'orb' | 'plus' | 'diamond';
  tint: 'mint' | 'sky' | 'cream';
}

interface ShockwavePulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  accent: 'mint' | 'sky';
}

interface ViewMood {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  waveHueShift: number;
}

const VIEW_MOODS: Record<AppViewMode, ViewMood> = {
  patient: { ax: 0.18, ay: 0.14, bx: 0.84, by: 0.22, cx: 0.52, cy: 0.72, waveHueShift: 0 },
  calendar: { ax: 0.74, ay: 0.16, bx: 0.22, by: 0.28, cx: 0.48, cy: 0.74, waveHueShift: 0.9 },
  notifications: { ax: 0.32, ay: 0.18, bx: 0.78, by: 0.26, cx: 0.58, cy: 0.68, waveHueShift: 1.7 },
  staff: { ax: 0.16, ay: 0.22, bx: 0.84, by: 0.18, cx: 0.44, cy: 0.72, waveHueShift: 2.3 },
  admin: { ax: 0.48, ay: 0.15, bx: 0.82, by: 0.3, cx: 0.26, cy: 0.74, waveHueShift: 3.0 },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rgbaLerp(
  light: [number, number, number, number],
  dark: [number, number, number, number],
  darkBlend: number,
  alphaScale = 1
): string {
  const r = Math.round(lerp(light[0], dark[0], darkBlend));
  const g = Math.round(lerp(light[1], dark[1], darkBlend));
  const b = Math.round(lerp(light[2], dark[2], darkBlend));
  const a = +(lerp(light[3], dark[3], darkBlend) * alphaScale).toFixed(4);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Persistent full-viewport 60fps Antigravity Spatial Canvas mounted once at App root.
 * - Never unmounts across view changes OR light/dark theme switches (smoothly lerps RGB & mood).
 * - Exact Mintlify DESIGN.md atmospheric palette:
 *   Light: #87a8c8 (hero-sky-from), #f5e9d8 (hero-sky-to), #00d4a4 (brand-green), #7cebcb (soft-mint)
 *   Dark:  #1a3d4a (hero-dark-from), #2d5a4f (hero-dark-to), #00d4a4 (brand-green), #7cebcb (soft-mint)
 * - 4 Z-depth layers: volumetric aurora clouds, 3D perspective horizon grid,
 *   flowing silk atmosphere ribbons, and 3-plane parallax particles + interactive pulse rings.
 */
export const LiveAmbientCanvas: React.FC<LiveAmbientCanvasProps> = ({ activeView }) => {
  const { theme } = useAppSettings();
  const shouldReduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<AppViewMode>(activeView);
  const themeRef = useRef(theme);
  const reduceMotionRef = useRef(Boolean(shouldReduceMotion));

  viewRef.current = activeView;
  themeRef.current = theme;
  reduceMotionRef.current = Boolean(shouldReduceMotion);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let pausedByTab = document.hidden;

    // Smoothly blended theme factor (0 = Mintlify Light, 1 = Mintlify Dark)
    let darkBlend = themeRef.current === 'dark' ? 1 : 0;

    // Smooth scroll parallax + pointer tilt trackers
    let scrollYTarget = window.scrollY || 0;
    let scrollYCurrent = scrollYTarget;
    let scrollVelocity = 0;
    const pointer = { x: 0.5, y: 0.34, targetX: 0.5, targetY: 0.34 };
    const mood: ViewMood = { ...VIEW_MOODS[viewRef.current] };

    const particles: DepthParticle[] = [];
    const pulses: ShockwavePulse[] = [];

    const seedParticles = (w: number, h: number) => {
      const targetCount = w < 640 ? 18 : w < 1024 ? 28 : 40;
      particles.length = 0;
      const tints: Array<DepthParticle['tint']> = ['mint', 'sky', 'cream'];
      for (let i = 0; i < targetCount; i++) {
        // Distribute across 3 Z-depth planes: far (0.35), mid (0.65), near (0.98)
        const plane = i % 3;
        const z = plane === 0 ? 0.38 : plane === 1 ? 0.68 : 0.96;
        const kind: DepthParticle['kind'] =
          i % 9 === 0 ? 'plus' : i % 7 === 0 ? 'diamond' : 'orb';
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 22 * z,
          vy: (-6 - Math.random() * 14) * z,
          z,
          radius: (1.5 + Math.random() * 2.1) * (0.75 + z * 0.65),
          phase: Math.random() * Math.PI * 2,
          alpha: (0.28 + Math.random() * 0.38) * (0.6 + z * 0.45),
          kind,
          tint: tints[i % tints.length],
        });
      }
    };

    const spawnPulse = (x: number, y: number, maxRadius: number, accent: 'mint' | 'sky' = 'mint') => {
      pulses.push({ x, y, radius: 12, maxRadius, alpha: 0.48, accent });
      if (pulses.length > 6) pulses.shift();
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
          p.x = ((p.x % width) + width) % width;
          p.y = ((p.y % height) + height) % height;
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
      grad.addColorStop(0.5, midColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawPerspectiveSpatialGrid = (t: number, px: number, py: number, scrollShift: number) => {
      const horizonY = height * 0.38 + py * 18;
      const vanishX = width * 0.5 + px * 58;
      const bottomY = height + 40;
      const gridHeight = bottomY - horizonY;
      if (gridHeight <= 80) return;

      const lineColor = rgbaLerp(
        [15, 118, 110, 0.125],
        [0, 212, 164, 0.14],
        darkBlend
      );
      const beaconColor = rgbaLerp(
        [0, 180, 138, 0.48],
        [0, 212, 164, 0.58],
        darkBlend
      );

      ctx.save();
      ctx.lineWidth = 1;

      // Perspective horizontal depth latitudes moving subtly with scroll & time
      const rowCount = width < 640 ? 7 : 10;
      const driftOffset = ((t * 0.14 + scrollShift * 0.00055) % 1 + 1) % 1;

      const rowYs: number[] = [];
      for (let i = 0; i < rowCount; i++) {
        const linear = (i + driftOffset) / rowCount;
        // Exponential perspective spacing (tight near horizon, wider near foreground)
        const depth = Math.pow(linear, 2.15);
        const y = horizonY + depth * gridHeight;
        rowYs.push(y);

        const rowAlpha = Math.sin(linear * Math.PI) * (0.48 + depth * 0.52);
        ctx.strokeStyle = rgbaLerp(
          [15, 118, 110, 0.13],
          [124, 235, 203, 0.15],
          darkBlend,
          rowAlpha
        );
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Radiating perspective meridian rails from vanishing focal point
      const cols = width < 640 ? 7 : 13;
      const spread = width * 1.45;
      ctx.strokeStyle = lineColor;
      for (let c = -Math.floor(cols / 2); c <= Math.floor(cols / 2); c++) {
        const ratio = c / Math.max(1, Math.floor(cols / 2));
        const bottomX = vanishX + ratio * spread;
        const grad = ctx.createLinearGradient(vanishX, horizonY, bottomX, bottomY);
        grad.addColorStop(0, 'rgba(0, 212, 164, 0)');
        grad.addColorStop(0.32, rgbaLerp([15, 118, 110, 0.11], [0, 212, 164, 0.13], darkBlend));
        grad.addColorStop(1, rgbaLerp([15, 118, 110, 0.025], [0, 212, 164, 0.03], darkBlend));
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizonY);
        ctx.lineTo(bottomX, bottomY);
        ctx.stroke();
      }

      // Subtle glowing intersection beacons on desktop/tablet
      if (width >= 768) {
        for (let b = 0; b < 4; b++) {
          const rowIdx = Math.min(rowYs.length - 1, Math.floor((b * 2.3 + 2) % rowYs.length));
          const y = rowYs[rowIdx];
          const progress = (y - horizonY) / gridHeight;
          const colRatio = (b - 1.5) * 0.36;
          const x = vanishX + colRatio * spread * progress;
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.1 + b * 1.7);
          ctx.fillStyle = beaconColor;
          ctx.beginPath();
          ctx.arc(x, y, 2.2 + progress * 1.8 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const drawAtmosphericSilkRibbons = (t: number, px: number, py: number, scrollShift: number) => {
      const ribbons = [
        {
          yBase: height * 0.3 - (scrollShift * 0.04) % 90 + py * 14,
          amp: 36,
          freq: 0.0024,
          speed: 0.62,
          phase: mood.waveHueShift,
          stroke: rgbaLerp([0, 180, 138, 0.3], [0, 212, 164, 0.34], darkBlend),
          fillTop: rgbaLerp([124, 235, 203, 0.16], [0, 212, 164, 0.13], darkBlend),
          lineWidth: 1.75,
        },
        {
          yBase: height * 0.54 - (scrollShift * 0.065) % 110 - py * 12,
          amp: 44,
          freq: 0.0019,
          speed: -0.48,
          phase: mood.waveHueShift + 2.1,
          stroke: rgbaLerp([100, 146, 188, 0.34], [124, 235, 203, 0.24], darkBlend),
          fillTop: rgbaLerp([135, 168, 200, 0.15], [26, 61, 74, 0.18], darkBlend),
          lineWidth: 1.45,
        },
        {
          yBase: height * 0.78 - (scrollShift * 0.085) % 120 + py * 10,
          amp: 30,
          freq: 0.0028,
          speed: 0.4,
          phase: mood.waveHueShift + 4.0,
          stroke: rgbaLerp([0, 180, 138, 0.22], [45, 90, 79, 0.38], darkBlend),
          fillTop: rgbaLerp([245, 233, 216, 0.18], [45, 90, 79, 0.14], darkBlend),
          lineWidth: 1.3,
        },
      ];

      const step = width < 640 ? 28 : 22;

      for (const r of ribbons) {
        ctx.save();
        ctx.beginPath();
        let firstY = r.yBase;
        for (let x = 0; x <= width + step; x += step) {
          const nx = x + px * 32;
          const wave =
            Math.sin(nx * r.freq + t * r.speed + r.phase) * r.amp +
            Math.cos(nx * r.freq * 1.85 - t * r.speed * 0.65 + r.phase) * (r.amp * 0.36);
          const y = r.yBase + wave;
          if (x === 0) {
            firstY = y;
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        // Delicate luminous silk crest stroke
        ctx.strokeStyle = r.stroke;
        ctx.lineWidth = r.lineWidth;
        ctx.stroke();

        // Soft translucent vertical aurora wash trailing below the ribbon
        ctx.lineTo(width + step, r.yBase + 115);
        ctx.lineTo(0, firstY + 115);
        ctx.closePath();
        const fillGrad = ctx.createLinearGradient(0, r.yBase - r.amp, 0, r.yBase + 115);
        fillGrad.addColorStop(0, r.fillTop);
        fillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fillGrad;
        ctx.fill();
        ctx.restore();
      }
    };

    const drawSpatialOrbitalRig = (t: number, px: number, py: number) => {
      if (width < 768) return;
      const minDim = Math.min(width, height);
      const cx = width * 0.84 - px * 26;
      const cy = height * 0.25 - py * 18;
      const outerR = Math.min(210, minDim * 0.25);
      const midR = outerR * 0.76;
      const innerR = outerR * 0.48;

      ctx.save();
      ctx.translate(cx, cy);

      // Slight isometric spatial tilt via vertical compression
      ctx.save();
      ctx.rotate(t * 0.06);
      ctx.setLineDash([5, 9]);
      ctx.strokeStyle = rgbaLerp([15, 118, 110, 0.14], [0, 212, 164, 0.18], darkBlend);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Tilted 3D equatorial ellipse ring
      ctx.save();
      ctx.rotate(-0.34 + Math.sin(t * 0.22) * 0.08);
      ctx.scale(1, 0.44);
      ctx.strokeStyle = rgbaLerp([135, 168, 200, 0.34], [124, 235, 203, 0.2], darkBlend);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Counter-rotating mid ring with twin Mintlify orbital beacons
      ctx.save();
      ctx.rotate(-t * 0.12);
      ctx.strokeStyle = rgbaLerp([255, 255, 255, 0.72], [124, 235, 203, 0.16], darkBlend);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, midR, 0, Math.PI * 2);
      ctx.stroke();

      // Primary glowing mint satellite
      ctx.fillStyle = '#00d4a4';
      ctx.beginPath();
      ctx.arc(midR, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      drawRadialGlow(midR, 0, 18, 'rgba(0, 212, 164, 0.45)', 'rgba(0, 212, 164, 0.12)');

      // Opposite sky satellite
      ctx.fillStyle = rgbaLerp([135, 168, 200, 0.9], [124, 235, 203, 0.85], darkBlend);
      ctx.beginPath();
      ctx.arc(-midR, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner delicate ring
      ctx.save();
      ctx.rotate(t * 0.16);
      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = rgbaLerp([0, 180, 138, 0.22], [0, 212, 164, 0.2], darkBlend);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const renderFrame = (dt: number, animate: boolean) => {
      if (animate) elapsed += dt;
      const t = elapsed;

      // Smoothly lerp theme & activeView mood — zero pop or canvas reset!
      const targetDark = themeRef.current === 'dark' ? 1 : 0;
      const targetMood = VIEW_MOODS[viewRef.current];
      const blendRate = animate ? Math.min(1, dt * 4.2) : 1;
      darkBlend = lerp(darkBlend, targetDark, blendRate);
      mood.ax = lerp(mood.ax, targetMood.ax, blendRate * 0.65);
      mood.ay = lerp(mood.ay, targetMood.ay, blendRate * 0.65);
      mood.bx = lerp(mood.bx, targetMood.bx, blendRate * 0.65);
      mood.by = lerp(mood.by, targetMood.by, blendRate * 0.65);
      mood.cx = lerp(mood.cx, targetMood.cx, blendRate * 0.65);
      mood.cy = lerp(mood.cy, targetMood.cy, blendRate * 0.65);
      mood.waveHueShift = lerp(mood.waveHueShift, targetMood.waveHueShift, blendRate * 0.5);

      const prevScroll = scrollYCurrent;
      scrollYCurrent = lerp(scrollYCurrent, scrollYTarget, animate ? Math.min(1, dt * 7.5) : 1);
      scrollVelocity = lerp(scrollVelocity, (scrollYCurrent - prevScroll) * 0.35, Math.min(1, dt * 6));

      pointer.x = lerp(pointer.x, pointer.targetX, animate ? Math.min(1, dt * 5) : 1);
      pointer.y = lerp(pointer.y, pointer.targetY, animate ? Math.min(1, dt * 5) : 1);

      const px = pointer.x - 0.5;
      const py = pointer.y - 0.5;
      const pxOffset = px * 52;
      const pyOffset = py * 34;

      ctx.clearRect(0, 0, width, height);

      const maxDim = Math.max(width, height);
      const scrollParallaxSlow = (scrollYCurrent * 0.045) % (height * 0.55);

      // LAYER 1: Volumetric Mintlify Atmospheric Aurora Orbs
      const orb1X = width * mood.ax + Math.sin(t * 0.32) * 44 + pxOffset * 0.8;
      const orb1Y = height * mood.ay + Math.cos(t * 0.26) * 28 + pyOffset * 0.65 - scrollParallaxSlow * 0.35;
      const orb2X = width * mood.bx + Math.cos(t * 0.25) * 48 - pxOffset * 0.9;
      const orb2Y = height * mood.by + Math.sin(t * 0.29) * 32 - pyOffset * 0.55 - scrollParallaxSlow * 0.25;
      const orb3X = width * mood.cx + Math.sin(t * 0.21 + 1.4) * 58 + pxOffset * 0.45;
      const orb3Y = height * mood.cy + Math.cos(t * 0.23 + 0.8) * 26 - scrollParallaxSlow * 0.18;

      drawRadialGlow(
        orb1X,
        orb1Y,
        maxDim * 0.52,
        rgbaLerp([135, 168, 200, 0.42], [26, 61, 74, 0.78], darkBlend),
        rgbaLerp([135, 168, 200, 0.14], [26, 61, 74, 0.28], darkBlend)
      );
      drawRadialGlow(
        orb2X,
        orb2Y,
        maxDim * 0.44,
        rgbaLerp([0, 212, 164, 0.24], [0, 212, 164, 0.28], darkBlend),
        rgbaLerp([124, 235, 203, 0.11], [45, 90, 79, 0.13], darkBlend)
      );
      drawRadialGlow(
        orb3X,
        orb3Y,
        maxDim * 0.48,
        rgbaLerp([245, 233, 216, 0.64], [45, 90, 79, 0.44], darkBlend),
        rgbaLerp([245, 233, 216, 0.22], [15, 118, 110, 0.12], darkBlend)
      );

      if (!animate) return;

      // LAYER 2: 3D Perspective Architectural Spatial Grid
      drawPerspectiveSpatialGrid(t, px, py, scrollYCurrent);

      // LAYER 3: Flowing Atmospheric Silk Wave Ribbons
      drawAtmosphericSilkRibbons(t, px, py, scrollYCurrent);

      // Soft cursor-tracked Mintlify spatial light bloom (desktop/tablet)
      if (width >= 768) {
        drawRadialGlow(
          pointer.x * width,
          pointer.y * height,
          280,
          rgbaLerp([0, 212, 164, 0.12], [0, 212, 164, 0.15], darkBlend),
          rgbaLerp([124, 235, 203, 0.03], [0, 212, 164, 0.04], darkBlend)
        );
      }

      // 3D Isometric Spatial Orbital Rig (upper-right desktop depth anchor)
      drawSpatialOrbitalRig(t, px, py);

      // LAYER 4: 3-Plane Z-Parallax Floating Particles, Clinical Micro-Motifs & Filaments
      const linkDist = width < 640 ? 92 : 132;
      const drawCoords: Array<{ x: number; y: number; z: number }> = [];

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt - scrollVelocity * p.z * 0.6;

        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;
        if (p.y < -16) p.y = height + 16;
        if (p.y > height + 16) p.y = -16;

        const renderX = p.x + px * 26 * p.z;
        const renderY = p.y + py * 18 * p.z;
        drawCoords.push({ x: renderX, y: renderY, z: p.z });

        const twinkle = 0.62 + 0.38 * Math.sin(t * 1.55 + p.phase);
        const alpha = p.alpha * twinkle;

        const fillColor =
          p.tint === 'mint'
            ? rgbaLerp([0, 180, 138, 0.88], [0, 212, 164, 0.94], darkBlend, alpha)
            : p.tint === 'sky'
              ? rgbaLerp([135, 168, 200, 0.92], [124, 235, 203, 0.72], darkBlend, alpha)
              : rgbaLerp([15, 118, 110, 0.6], [238, 244, 241, 0.52], darkBlend, alpha);

        ctx.save();
        if (p.kind === 'plus') {
          const s = p.radius * 2.1;
          ctx.strokeStyle = fillColor;
          ctx.lineWidth = 1.35;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(renderX - s, renderY);
          ctx.lineTo(renderX + s, renderY);
          ctx.moveTo(renderX, renderY - s);
          ctx.lineTo(renderX, renderY + s);
          ctx.stroke();
        } else if (p.kind === 'diamond') {
          const s = p.radius * 1.85;
          ctx.strokeStyle = fillColor;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(renderX, renderY - s);
          ctx.lineTo(renderX + s, renderY);
          ctx.lineTo(renderX, renderY + s);
          ctx.lineTo(renderX - s, renderY);
          ctx.closePath();
          ctx.stroke();
        } else {
          ctx.fillStyle = fillColor;
          ctx.beginPath();
          ctx.arc(renderX, renderY, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Connect nearby particles within similar depth planes
      for (let i = 0; i < drawCoords.length; i++) {
        const a = drawCoords[i];
        for (let j = i + 1; j < drawCoords.length; j++) {
          const b = drawCoords[j];
          if (Math.abs(a.z - b.z) > 0.35) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const strength = (1 - dist / linkDist) * ((a.z + b.z) * 0.5);
            ctx.strokeStyle = rgbaLerp(
              [15, 118, 110, 0.16],
              [0, 212, 164, 0.22],
              darkBlend,
              strength
            );
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // LAYER 5: Interactive Click & Page-Shift Spatial Shockwave Pulses
      for (let i = pulses.length - 1; i >= 0; i--) {
        const w = pulses[i];
        w.radius += dt * (w.maxRadius * 1.15);
        const progress = Math.min(1, w.radius / w.maxRadius);
        const easeOut = 1 - Math.pow(progress, 1.8);
        const curAlpha = w.alpha * easeOut;

        if (progress >= 1 || curAlpha <= 0.005) {
          pulses.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.strokeStyle =
          w.accent === 'mint'
            ? rgbaLerp([0, 180, 138, 1], [0, 212, 164, 1], darkBlend, curAlpha)
            : rgbaLerp([135, 168, 200, 1], [124, 235, 203, 1], darkBlend, curAlpha);
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      if (pausedByTab) return;
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      // Calmly pace motion slightly slower if OS reduced-motion flag (e.g. Windows MinAnimate=0) is set,
      // rather than freezing the live spatial canvas dead.
      const dt = reduceMotionRef.current ? rawDt * 0.78 : rawDt;
      renderFrame(dt, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      lastNow = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || width <= 0 || height <= 0) return;
      pointer.targetX = e.clientX / width;
      pointer.targetY = e.clientY / height;
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnPulse(e.clientX, e.clientY, Math.min(240, Math.max(width, height) * 0.24), 'mint');
    };

    const onScroll = () => {
      scrollYTarget = window.scrollY || 0;
    };

    const onViewShift = () => {
      spawnPulse(width * 0.5, height * 0.26, Math.max(width, height) * 0.56, 'mint');
      spawnPulse(width * 0.78, height * 0.22, Math.max(width, height) * 0.38, 'sky');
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
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('rcc:view-shift', onViewShift);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('rcc:view-shift', onViewShift);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [shouldReduceMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-500"
    >
      {/* Static Mintlify atmospheric base layer — zero flicker across page & theme changes */}
      <div className="mint-hero-atmosphere absolute inset-0 opacity-95 transition-opacity duration-500" />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
};
