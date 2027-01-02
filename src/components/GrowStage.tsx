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
  headline: 'One win becomes a system.',
  support: 'Every conversation compounds into lasting momentum.',
} as const;

export const GrowStage = forwardRef<GrowStageHandle, GrowStageProps>(
  function GrowStage({ reducedMotion = false }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const hudRef = useRef<HTMLDivElement>(null);
    const progressFillRef = useRef<HTMLSpanElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const dotRef = useRef<HTMLSpanElement>(null);
    const statusRef = useRef<HTMLSpanElement>(null);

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
          if (cardRef.current) {
            cardRef.current.style.opacity = '0';
            cardRef.current.style.transform = 'translateY(4px)';
          }
          if (statusRef.current) {
            statusRef.current.textContent = '';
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

          // Bottom-left indicator waits until Stage 03's label fades out, then exits cleanly during the obsidian door dive
          if (hudRef.current) {
            const hudIn =
              p4 > 0.01 ? 1 : easeInOutCubic(smoothstep01(0.28, 0.96, enterAlpha));
            const hudOut = 1 - smoothstep01(0.90, 0.96, p4);
            hudRef.current.style.opacity = (hudIn * hudOut).toFixed(3);
          }
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = `scaleX(${p4.toFixed(3)})`;
          }

          // Integrated smoked-glass HUD beat pill (zero collision with 16-node network!)
          if (cardRef.current && statusRef.current) {
            const beats: [number, number, string, boolean][] = [
              [0.06, 0.27, 'First win', false],
              [0.28, 0.72, 'Compounding', true],
              [0.74, 0.93, 'Enter the work', true],
            ];
            let text = '';
            let op = 0;
            let isJade = false;
            for (const [a, b, t, jade] of beats) {
              if (p4 >= a && p4 <= b) {
                text = t;
                isJade = jade;
                op =
                  smoothstep01(a, a + 0.04, p4) *
                  (1 - smoothstep01(b - 0.04, b, p4));
              }
            }
            if (statusRef.current.textContent !== text) {
              statusRef.current.textContent = text;
            }
            if (dotRef.current) {
              dotRef.current.style.backgroundColor = isJade
                ? '#34D399'
                : '#FBBF24';
              dotRef.current.style.boxShadow = isJade
                ? '0 0 10px rgba(52, 211, 153, 0.95)'
                : '0 0 8px rgba(251, 191, 36, 0.85)';
            }
            cardRef.current.style.opacity = op.toFixed(3);
            cardRef.current.style.transform = `translateY(${((1 - op) * 4).toFixed(1)}px)`;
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
                  'radial-gradient(ellipse 58% 46% at 50% 45%, rgba(249, 115, 22, 0.16) 0%, rgba(52, 211, 153, 0.10) 42%, transparent 74%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[45svh] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            >
              <div className="relative flex h-56 w-56 items-center justify-center rounded-full border border-emerald-200/35 shadow-[0_0_52px_rgba(52,211,153,0.14)] sm:h-72 sm:w-72">
                <div className="flex h-44 w-44 items-center justify-center rounded-full border border-amber-300/30 sm:h-56 sm:w-56">
                  <div
                    className="relative h-28 w-28 rounded-full sm:h-36 sm:w-36"
                    style={{
                      background:
                        'radial-gradient(circle at 36% 32%, rgba(251, 146, 60, 0.22) 0%, rgba(16, 185, 129, 0.14) 30%, #050508 66%, #020306 100%)',
                      boxShadow:
                        'inset -8px -10px 24px rgba(249, 115, 22, 0.34), inset 6px 8px 18px rgba(52, 211, 153, 0.2), 0 0 36px rgba(249, 115, 22, 0.22)',
                      border: '1px solid rgba(251, 146, 60, 0.45)',
                    }}
                  />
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
        {/* Bottom-left Stage 04 Grow indicator with integrated beat pill */}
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
          <div className="mb-2.5 min-h-[24px]">
            <div
              ref={cardRef}
              aria-hidden="true"
              style={{ opacity: 0, transform: 'translateY(4px)' }}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-200/22 bg-[#07090F]/72 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-100/92 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              <span
                ref={dotRef}
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]"
                style={{ boxShadow: '0 0 8px rgba(251, 191, 36, 0.85)' }}
              />
              <span ref={statusRef} />
            </div>
          </div>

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
