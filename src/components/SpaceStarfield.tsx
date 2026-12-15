import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { PALETTES } from '../data/palettes';
import type { PaletteId } from '../data/palettes';

export interface RouterInteractionState {
  inView: boolean;
  reducedMotion: boolean;
  isCharging: boolean;
  charge: number;
  recoil: number;
  targetPointerX: number;
  targetPointerY: number;
  pointerX: number;
  pointerY: number;
}

interface SpaceStarfieldProps {
  palette: PaletteId;
  interactionRef: MutableRefObject<RouterInteractionState>;
}

interface StarParticle {
  angle: number;
  radiusNorm: number;
  depth: number;
  size: number;
  speed: number;
  alpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

interface BokehOrb {
  orbitNorm: number;
  angle: number;
  speed: number;
  radius: number;
  depth: number;
  tintIndex: 0 | 1 | 2;
}

export function SpaceStarfield({
  palette,
  interactionRef,
}: SpaceStarfieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef<PaletteId>(palette);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile = window.innerWidth < 640;
    const starCount = isMobile ? 80 : 180;
    const stars: StarParticle[] = Array.from({ length: starCount }, (_, i) => ({
      angle: ((i * 137.508) % 360) * (Math.PI / 180),
      radiusNorm: 0.12 + ((i * 37) % 100) / 105,
      depth: 0.25 + ((i * 19) % 75) / 100,
      size: i % 6 === 0 ? 1.7 : 1.0,
      speed: (0.012 + (i % 7) * 0.0035) * (i % 2 === 0 ? 1 : -1),
      alpha: 0.28 + ((i * 23) % 62) / 100,
      twinkleSpeed: 0.8 + (i % 5) * 0.4,
      twinklePhase: i * 0.7,
    }));

    const orbCount = isMobile ? 4 : 7;
    const orbs: BokehOrb[] = Array.from({ length: orbCount }, (_, i) => ({
      orbitNorm: 0.28 + (i % 3) * 0.14,
      angle: (i / orbCount) * Math.PI * 2,
      speed: (0.045 + (i % 3) * 0.02) * (i % 2 === 0 ? 1 : -1),
      radius: 26 + (i % 3) * 18,
      depth: 0.45 + (i % 3) * 0.18,
      tintIndex: (i % 3) as 0 | 1 | 2,
    }));

    let width = 0;
    let height = 0;

    function resize() {
      if (!canvas || !ctx) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (interactionRef.current.reducedMotion) {
        drawFrame(0, 0);
      }
    }

    function drawFrame(dt: number, elapsed: number) {
      if (!ctx || width === 0 || height === 0) return;

      const s = interactionRef.current;
      const pal = PALETTES[paletteRef.current].three;
      const tints = [pal.fromHex, pal.midHex, pal.coreHex] as const;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxSpan = Math.max(width, height) * 0.58;
      const pull = 1 - s.charge * 0.14 + s.recoil * 0.05;

      // Soft distant luminous space orbs (no hard rings or wireframe ellipses)
      for (let i = 0; i < orbs.length; i += 1) {
        const orb = orbs[i];
        if (!orb) continue;
        if (!s.reducedMotion) {
          orb.angle += dt * orb.speed * (1 + s.charge * 1.2);
        }
        const r = orb.orbitNorm * maxSpan * pull;
        const px = cx + Math.cos(orb.angle) * r + s.pointerX * orb.depth * 24;
        const py =
          cy +
          Math.sin(orb.angle) * r * 0.72 +
          s.pointerY * orb.depth * 18;
        const color = tints[orb.tintIndex];

        const grad = ctx.createRadialGradient(px, py, 0, px, py, orb.radius);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.save();
        ctx.globalAlpha = 0.14 + s.charge * 0.08;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, orb.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Crisp twinkling starlight field
      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i];
        if (!star) continue;
        if (!s.reducedMotion) {
          star.angle += dt * star.speed * (1 + s.charge * 1.3);
        }
        const r = star.radiusNorm * maxSpan * pull;
        const px = cx + Math.cos(star.angle) * r + s.pointerX * star.depth * 18;
        const py =
          cy +
          Math.sin(star.angle) * r * 0.72 +
          s.pointerY * star.depth * 14;

        const twinkle = s.reducedMotion
          ? 1
          : 0.72 + Math.sin(elapsed * star.twinkleSpeed + star.twinklePhase) * 0.28;
        const alpha = Math.min(1, star.alpha * twinkle * (0.8 + s.charge * 0.25));
        const isLightTheme = document.documentElement.dataset.theme === 'light';

        ctx.fillStyle = isLightTheme
          ? `rgba(15, 42, 84, ${(alpha * 0.34).toFixed(3)})`
          : `rgba(245, 247, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }
    resize();

    let rafId = 0;
    let lastTime = performance.now();

    function loop(now: number) {
      rafId = window.requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = interactionRef.current;
      if (s.reducedMotion || !s.inView || document.hidden) {
        return;
      }

      drawFrame(dt, now * 0.001);
    }

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [interactionRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
