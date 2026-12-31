import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import type { MutableRefObject } from 'react';
import type { RouterInteractionState } from './SpaceStarfield';

export interface ReachEscapeFieldHandle {
  update: (active: boolean, p2: number, altitude: number) => void;
  reset: () => void;
}

interface ReachEscapeFieldProps {
  interactionRef?: MutableRefObject<RouterInteractionState>;
  reducedMotion?: boolean;
}

const REACH_COPY = {
  num: '02',
  label: 'Reach',
  caption: 'Rise above the noise.',
  subtitle:
    'Heavy storm static drowns generic outreach. One clear signal breaks into open sky and earns attention.',
  eclipseTint:
    'radial-gradient(ellipse 68% 50% at 50% 48%, rgba(16, 24, 48, 0.14), rgba(8, 12, 26, 0.06) 52%, transparent 74%)',
} as const;

/**
 * Static still frame for prefers-reduced-motion:
 * dark storm lower half with 4 dim deflected arcs peeling away into the clouds,
 * warm golden breakthrough glow above, and one bright cyan-blue signal rising
 * cleanly toward a warm golden answering spark at top.
 */
function drawReducedMotionStill(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  ctx.clearRect(0, 0, width, height);

  // Subtle warm golden breakthrough glow above the storm horizon
  const skyGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.18,
    width * 0.02,
    width * 0.5,
    height * 0.24,
    Math.max(width, height) * 0.62,
  );
  skyGrad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
  skyGrad.addColorStop(0.4, 'rgba(234, 88, 12, 0.1)');
  skyGrad.addColorStop(1, 'rgba(4, 7, 16, 0)');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 4 dim deflected competitor arcs peeling away into the lower storm clouds
  const deflectedArcs: Array<[number, number, number, number, number, number]> = [
    [0.44, 0.88, 0.36, 0.66, 0.16, 0.72],
    [0.56, 0.88, 0.64, 0.64, 0.84, 0.7],
    [0.47, 0.82, 0.39, 0.58, 0.24, 0.62],
    [0.53, 0.82, 0.61, 0.56, 0.76, 0.61],
  ];

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < deflectedArcs.length; i += 1) {
    const [sx, sy, cx, cy, ex, ey] = deflectedArcs[i];
    const grad = ctx.createLinearGradient(
      sx * width,
      sy * height,
      ex * width,
      ey * height,
    );
    grad.addColorStop(0, 'rgba(56, 118, 180, 0)');
    grad.addColorStop(0.45, 'rgba(72, 132, 194, 0.24)');
    grad.addColorStop(1, 'rgba(56, 118, 180, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = i < 2 ? 2.2 : 1.7;
    ctx.beginPath();
    ctx.moveTo(sx * width, sy * height);
    ctx.quadraticCurveTo(cx * width, cy * height, ex * width, ey * height);
    ctx.stroke();
  }

  // Hero cyan-blue signal rising cleanly out of the storm toward the golden gateway spark
  const sigX = width * 0.45;
  const sigY = height * 0.3;
  const buyerX = width * 0.55;
  const buyerY = height * 0.3;
  const tailX = width * 0.5;
  const tailY = height * 0.86;

  const trailGrad = ctx.createLinearGradient(tailX, tailY, sigX, sigY);
  trailGrad.addColorStop(0, 'rgba(2, 132, 199, 0)');
  trailGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.48)');
  trailGrad.addColorStop(1, 'rgba(224, 247, 255, 0.92)');

  ctx.strokeStyle = 'rgba(2, 132, 199, 0.25)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.quadraticCurveTo(width * 0.52, height * 0.56, sigX, sigY);
  ctx.stroke();

  ctx.strokeStyle = trailGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.quadraticCurveTo(width * 0.52, height * 0.56, sigX, sigY);
  ctx.stroke();

  // Harmonic arc connecting Us (cyan) -> Buyer (warm gold)
  const bridgeGrad = ctx.createLinearGradient(sigX, sigY, buyerX, buyerY);
  bridgeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
  bridgeGrad.addColorStop(1, 'rgba(251, 191, 36, 0.9)');
  ctx.strokeStyle = bridgeGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sigX, sigY);
  ctx.quadraticCurveTo(width * 0.5, sigY - Math.min(28, height * 0.045), buyerX, buyerY);
  ctx.stroke();

  // Us cyan bloom + core
  const usBloom = ctx.createRadialGradient(sigX, sigY, 0, sigX, sigY, 30);
  usBloom.addColorStop(0, 'rgba(224, 247, 255, 0.95)');
  usBloom.addColorStop(0.28, 'rgba(56, 189, 248, 0.62)');
  usBloom.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = usBloom;
  ctx.beginPath();
  ctx.arc(sigX, sigY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F0FAFF';
  ctx.beginPath();
  ctx.arc(sigX, sigY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Buyer warm golden answering bloom + core
  const buyerBloom = ctx.createRadialGradient(buyerX, buyerY, 0, buyerX, buyerY, 34);
  buyerBloom.addColorStop(0, 'rgba(255, 247, 224, 0.95)');
  buyerBloom.addColorStop(0.3, 'rgba(245, 158, 11, 0.64)');
  buyerBloom.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = buyerBloom;
  ctx.beginPath();
  ctx.arc(buyerX, buyerY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(buyerX, buyerY, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const ReachEscapeField = forwardRef<
  ReachEscapeFieldHandle,
  ReachEscapeFieldProps
>(function ReachEscapeField({ reducedMotion = false }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedVisible, setReducedVisible] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      update() {
        // Live Stage 02 now renders natively inside ObsidianRock3D.tsx
      },
      reset() {
        if (rootRef.current) {
          rootRef.current.style.opacity = '0';
          rootRef.current.style.visibility = 'hidden';
        }
      },
    }),
    [],
  );

  // Reduced-motion static mode: plain opacity fade + single still frame (no RAF)
  useEffect(() => {
    if (!reducedMotion) return;
    const el = rootRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function renderStill() {
      if (!canvas || !ctx) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w === 0 || h === 0) return;

      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawReducedMotionStill(ctx, w, h);
    }

    const ro = new ResizeObserver(renderStill);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    renderStill();

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setReducedVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    io.observe(el);

    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [reducedMotion]);

  if (!reducedMotion) {
    return null;
  }

  return (
    <section
      ref={rootRef}
      aria-label="02 Reach"
      className="relative flex h-[100svh] w-full items-center justify-center overflow-hidden bg-[#040710]"
    >
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          reducedVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: REACH_COPY.eclipseTint }}
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 block h-full w-full"
        />
        <div
          aria-live="polite"
          style={{
            textShadow:
              '0 2px 18px rgba(4, 7, 16, 0.92), 0 1px 4px rgba(4, 7, 16, 0.95)',
          }}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(520px,84vw)] bg-[radial-gradient(ellipse_at_bottom_left,rgba(4,7,16,0.44)_0%,transparent_66%)] sm:bottom-10 sm:left-10"
        >
          <div className="flex items-center gap-3 font-mono text-xs text-white/85">
            <span className="text-signal">{REACH_COPY.num}</span>
            <span className="relative h-px w-14 overflow-hidden bg-white/30">
              <span
                className="absolute inset-0 origin-left"
                style={{
                  background: 'var(--accent-core)',
                  transform: 'scaleX(1)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">
              {REACH_COPY.label}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            {REACH_COPY.caption}
          </h2>

          <p className="mt-2 max-w-[40ch] text-xs leading-relaxed text-white/88 sm:text-sm">
            {REACH_COPY.subtitle}
          </p>
        </div>
      </div>
    </section>
  );
});
