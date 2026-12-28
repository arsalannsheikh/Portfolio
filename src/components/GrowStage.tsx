import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

export interface GrowStageHandle {
  update: (enterAlpha: number, p4: number) => void;
  reset: () => void;
}

interface GrowStageProps {
  reducedMotion?: boolean;
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothstep01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const GROW_COPY = {
  num: '04',
  label: 'Grow',
  headline: 'Turn one win into steady growth.',
  support: 'Each closed loop feeds the next and builds lasting momentum.',
} as const;

export const GrowStage = forwardRef<GrowStageHandle, GrowStageProps>(
  function GrowStage({ reducedMotion = false }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const hudRef = useRef<HTMLDivElement>(null);
    const progressFillRef = useRef<HTMLSpanElement>(null);

    const [reducedVisible, setReducedVisible] = useState(false);

    // Simple fade reveal for prefers-reduced-motion
    useEffect(() => {
      if (!reducedMotion) return;
      const el = rootRef.current;
      if (!el) return;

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
      return () => io.disconnect();
    }, [reducedMotion]);

    useImperativeHandle(
      ref,
      () => {
        function applyReset() {
          if (rootRef.current) {
            rootRef.current.style.opacity = '0';
            rootRef.current.style.visibility = 'hidden';
          }
          if (hudRef.current) {
            hudRef.current.style.opacity = '0';
          }
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = 'scaleX(0)';
          }
        }

        function applyUpdate(enterAlpha: number, p4Raw: number) {
          const root = rootRef.current;
          if (!root) return;

          const p4 = Math.max(0, Math.min(1, p4Raw));
          const visible = enterAlpha > 0.004;
          root.style.opacity = enterAlpha.toFixed(3);
          root.style.visibility = visible ? 'visible' : 'hidden';

          if (!visible) return;

          // Bottom-left indicator waits until Stage 03's label has faded out (zero overlap)
          if (hudRef.current) {
            const hudFade =
              p4 > 0.01 ? 1 : easeInOutCubic(smoothstep01(0.28, 0.96, enterAlpha));
            hudRef.current.style.opacity = hudFade.toFixed(3);
          }
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = `scaleX(${p4.toFixed(3)})`;
          }
        }

        return {
          update: applyUpdate,
          reset: applyReset,
        };
      },
      [],
    );

    if (reducedMotion) {
      return (
        <section
          ref={rootRef}
          aria-label="04 Grow"
          className="relative flex h-[100svh] w-full items-center justify-center overflow-hidden bg-[#07090C]"
        >
          <div
            className={`absolute inset-0 transition-opacity duration-500 ${
              reducedVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse 58% 46% at 50% 45%, rgba(52, 211, 153, 0.14) 0%, rgba(245, 158, 11, 0.07) 44%, transparent 74%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[45svh] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            >
              <div className="relative flex h-56 w-56 items-center justify-center rounded-full border border-emerald-200/45 shadow-[0_0_52px_rgba(52,211,153,0.16)] sm:h-72 sm:w-72">
                <div className="flex h-44 w-44 items-center justify-center rounded-full border border-emerald-300/35 sm:h-56 sm:w-56">
                  <div className="flex h-32 w-32 items-center justify-center rounded-full border border-amber-300/35 sm:h-40 sm:w-40">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full border border-amber-200/30 bg-emerald-300/[0.04] sm:h-24 sm:w-24">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FEF3C7] shadow-[0_0_18px_rgba(52,211,153,0.85)]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div
              aria-live="polite"
              style={{
                textShadow:
                  '0 2px 18px rgba(4, 7, 16, 0.92), 0 1px 4px rgba(4, 7, 16, 0.95)',
              }}
              className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(520px,84vw)] sm:bottom-10 sm:left-10"
            >
              <div className="flex items-center gap-3 font-mono text-xs text-white/85">
                <span className="text-emerald-200">{GROW_COPY.num}</span>
                <span className="relative h-px w-14 overflow-hidden bg-white/25">
                  <span
                    className="absolute inset-0 origin-left"
                    style={{
                      background:
                        'linear-gradient(90deg, #FBBF24 0%, #34D399 100%)',
                      transform: 'scaleX(1)',
                    }}
                  />
                </span>
                <span className="uppercase tracking-[0.12em]">
                  {GROW_COPY.label}
                </span>
              </div>
              <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
                {GROW_COPY.headline}
              </h2>
              <p className="mt-2 max-w-[min(40ch,calc(100vw-138px))] text-xs leading-relaxed text-white/82 sm:max-w-[40ch] sm:text-sm">
                {GROW_COPY.support}
              </p>
            </div>
          </div>
        </section>
      );
    }

    return (
      <div
        ref={rootRef}
        aria-label="04 Grow"
        style={{ opacity: 0, visibility: 'hidden' }}
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      >
        {/* Bottom-left Stage 04 Grow indicator matching Stages 01, 02, and 03 */}
        <div
          ref={hudRef}
          aria-live="polite"
          style={{
            opacity: 0,
            textShadow:
              '0 2px 18px rgba(4, 7, 16, 0.92), 0 1px 4px rgba(4, 7, 16, 0.95)',
          }}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(520px,84vw)] sm:bottom-10 sm:left-10"
        >
          <div className="flex items-center gap-3 font-mono text-xs text-white/85">
            <span className="text-emerald-200">{GROW_COPY.num}</span>
            <span className="relative h-px w-14 overflow-hidden bg-white/25">
              <span
                ref={progressFillRef}
                className="absolute inset-0 origin-left"
                style={{
                  background:
                    'linear-gradient(90deg, #FBBF24 0%, #34D399 100%)',
                  transform: 'scaleX(0)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">
              {GROW_COPY.label}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            {GROW_COPY.headline}
          </h2>

          <p className="mt-2 max-w-[min(40ch,calc(100vw-138px))] text-xs leading-relaxed text-white/82 sm:max-w-[40ch] sm:text-sm">
            {GROW_COPY.support}
          </p>
        </div>
      </div>
    );
  },
);
