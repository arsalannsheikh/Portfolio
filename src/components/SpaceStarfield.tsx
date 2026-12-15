import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { PaletteId } from '../data/palettes';

export interface RouterInteractionState {
  inView: boolean;
  reducedMotion: boolean;
  isCharging: boolean;
  charge: number;
  recoil: number;
  scrollProgress: number;
  targetPointerX: number;
  targetPointerY: number;
  pointerX: number;
  pointerY: number;
}

interface SpaceStarfieldProps {
  palette: PaletteId;
  interactionRef: MutableRefObject<RouterInteractionState>;
}

interface DustStar {
  xNorm: number;
  yNorm: number;
  depth: number;
  size: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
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

    // Fine distant pinpoint micro-stars (zero large blurry bokeh circles!)
    const isMobile = window.innerWidth < 640;
    const starCount = isMobile ? 90 : 180;
    const stars: DustStar[] = Array.from({ length: starCount }, (_, i) => ({
      xNorm: ((i * 73.137) % 100) / 100,
      yNorm: ((i * 41.913) % 100) / 100,
      depth: 0.15 + ((i * 19) % 65) / 100,
      size: i % 9 === 0 ? 1.15 : 0.65,
      alpha: 0.16 + ((i * 23) % 44) / 100,
      twinkleSpeed: 0.7 + (i % 5) * 0.35,
      phase: i * 1.1,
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
        drawFrame(0);
      }
    }

    function drawFrame(elapsed: number) {
      if (!ctx || width === 0 || height === 0) return;

      const s = interactionRef.current;
      const isLightTheme = document.documentElement.dataset.theme === 'light';
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i];
        const px = star.xNorm * width + s.pointerX * star.depth * 14;
        const py = star.yNorm * height + s.pointerY * star.depth * 10;

        const twinkle = s.reducedMotion
          ? 1
          : 0.68 + Math.sin(elapsed * star.twinkleSpeed + star.phase) * 0.32;
        const alpha = Math.min(1, star.alpha * twinkle);

        ctx.fillStyle = isLightTheme
          ? `rgba(15, 42, 84, ${(alpha * 0.25).toFixed(3)})`
          : `rgba(232, 244, 255, ${alpha.toFixed(3)})`;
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

    function loop(now: number) {
      rafId = window.requestAnimationFrame(loop);
      const s = interactionRef.current;
      if (s.reducedMotion || !s.inView || document.hidden) return;
      drawFrame(now * 0.001);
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
