import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

export interface ConvertStageHandle {
  update: (enterAlpha: number, p3: number) => void;
  reset: () => void;
}

interface ConvertStageProps {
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

const CONVERT_COPY = {
  num: '03',
  label: 'Convert',
  headline: 'Turn conversation into a booked meeting.',
  support: 'Clear answers remove doubt and lock in a time to talk.',
} as const;

export const ConvertStage = forwardRef<ConvertStageHandle, ConvertStageProps>(
  function ConvertStage({ reducedMotion = false }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const hudRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const statusRef = useRef<HTMLDivElement>(null);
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
          if (cardRef.current) {
            cardRef.current.style.opacity = '0';
          }
          if (statusRef.current) {
            statusRef.current.textContent = '';
          }
        }

        function applyUpdate(enterAlpha: number, p3Raw: number) {
          const root = rootRef.current;
          if (!root) return;

          const p3 = Math.max(0, Math.min(1, p3Raw));
          const visible = enterAlpha > 0.004;
          root.style.opacity = enterAlpha.toFixed(3);
          root.style.visibility = visible ? 'visible' : 'hidden';

          if (!visible) return;

          // Bottom-left indicator waits until Stage 02's label has faded out (zero overlap)
          if (hudRef.current) {
            const hudFade =
              p3 > 0.01 ? 1 : easeInOutCubic(smoothstep01(0.28, 0.96, enterAlpha));
            hudRef.current.style.opacity = hudFade.toFixed(3);
          }
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = `scaleX(${p3.toFixed(3)})`;
          }

          // Quiet editorial captions: pause, clarity, confirmed.
          if (cardRef.current && statusRef.current) {
            const beats: [number, number, string][] = [
              [0.22, 0.42, 'A moment of pause.'],
              [0.45, 0.62, 'Clarity lands.'],
              [0.65, 0.94, 'Time confirmed.'],
            ];
            let text = '';
            let op = 0;
            for (const [a, b, t] of beats) {
              if (p3 >= a && p3 <= b) {
                text = t;
                op = smoothstep01(a, a + 0.04, p3) * (1 - smoothstep01(b - 0.04, b, p3));
              }
            }
            if (statusRef.current.textContent !== text) statusRef.current.textContent = text;
            cardRef.current.style.opacity = op.toFixed(3);
            cardRef.current.style.letterSpacing = `${(0.02 + (1 - op) * 0.06).toFixed(3)}em`;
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
          aria-label="03 Convert"
          className="relative flex h-[100svh] w-full items-center justify-center overflow-hidden bg-[#07080D]"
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
                  'radial-gradient(ellipse 56% 44% at 50% 45%, rgba(234, 88, 12, 0.16) 0%, rgba(245, 158, 11, 0.06) 46%, transparent 74%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[45svh] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            >
              <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-amber-200/35 shadow-[0_0_48px_rgba(245,158,11,0.16)] sm:h-56 sm:w-56">
                <div className="flex h-32 w-32 items-center justify-center rounded-full border border-amber-300/45 bg-amber-300/[0.04] sm:h-40 sm:w-40">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FEF3C7] shadow-[0_0_16px_rgba(251,191,36,0.95)]" />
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
                <span className="text-amber-200">{CONVERT_COPY.num}</span>
                <span className="relative h-px w-14 overflow-hidden bg-white/25">
                  <span
                    className="absolute inset-0 origin-left"
                    style={{ background: '#FBBF24', transform: 'scaleX(1)' }}
                  />
                </span>
                <span className="uppercase tracking-[0.12em]">
                  {CONVERT_COPY.label}
                </span>
              </div>
              <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
                {CONVERT_COPY.headline}
              </h2>
              <p className="mt-2 max-w-[min(40ch,calc(100vw-138px))] text-xs leading-relaxed text-white/82 sm:max-w-[40ch] sm:text-sm">
                {CONVERT_COPY.support}
              </p>
            </div>
          </div>
        </section>
      );
    }

    return (
      <div
        ref={rootRef}
        aria-label="03 Convert"
        style={{ opacity: 0, visibility: 'hidden' }}
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      >
        {/* Cinematic caption sequence */}
        <div
          ref={cardRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute bottom-[19svh] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap text-center [@media(max-height:600px)]:bottom-auto [@media(max-height:600px)]:top-[60px]"
        >
          <span ref={statusRef} className="text-xl font-light tracking-[0.02em] text-white/95 sm:text-2xl [@media(max-height:600px)]:text-base" style={{ textShadow: '0 2px 24px rgba(0,0,0,0.9)' }} />
        </div>

        {/* Bottom-left Stage 03 Convert indicator matching Stages 01 and 02 */}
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
            <span className="text-amber-200">{CONVERT_COPY.num}</span>
            <span className="relative h-px w-14 overflow-hidden bg-white/25">
              <span
                ref={progressFillRef}
                className="absolute inset-0 origin-left"
                style={{
                  background: '#FBBF24',
                  transform: 'scaleX(0)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">
              {CONVERT_COPY.label}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            {CONVERT_COPY.headline}
          </h2>

          <p className="mt-2 max-w-[min(40ch,calc(100vw-138px))] text-xs leading-relaxed text-white/82 sm:max-w-[40ch] sm:text-sm">
            {CONVERT_COPY.support}
          </p>
        </div>
      </div>
    );
  },
);
