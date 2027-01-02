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
    const dotRef = useRef<HTMLSpanElement>(null);
    const statusRef = useRef<HTMLSpanElement>(null);
    const progressFillRef = useRef<HTMLSpanElement>(null);
    const bookedRef = useRef<HTMLDivElement>(null);
    const bookedLineRef = useRef<HTMLSpanElement>(null);
    const bookedPillRef = useRef<HTMLSpanElement>(null);
    const usTagRef = useRef<HTMLDivElement>(null);
    const buyerTagRef = useRef<HTMLDivElement>(null);
    const buyerDotRef = useRef<HTMLSpanElement>(null);
    const buyerFocusRef = useRef<HTMLDivElement>(null);
    const buyerFocusDotRef = useRef<HTMLSpanElement>(null);
    const buyerFocusStateRef = useRef<HTMLSpanElement>(null);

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
          if (bookedRef.current) {
            bookedRef.current.style.opacity = '0';
            bookedRef.current.style.visibility = 'hidden';
          }
          if (bookedLineRef.current) {
            bookedLineRef.current.style.transform = 'scaleX(0.05)';
          }
          if (bookedPillRef.current) {
            bookedPillRef.current.style.transform = 'translate3d(-8px, 0, 0)';
          }
          if (usTagRef.current) {
            usTagRef.current.style.opacity = '0';
            usTagRef.current.style.visibility = 'hidden';
          }
          if (buyerTagRef.current) {
            buyerTagRef.current.style.opacity = '0';
            buyerTagRef.current.style.visibility = 'hidden';
          }
          if (buyerFocusRef.current) {
            buyerFocusRef.current.style.opacity = '0';
            buyerFocusRef.current.style.visibility = 'hidden';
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

          // Integrated smoked-glass HUD beat pill (zero collision with clock ring!)
          if (cardRef.current && statusRef.current) {
            const beats: [number, number, string, boolean][] = [
              [0.18, 0.43, 'Buyer pauses', false],
              [0.44, 0.62, 'Clarity lands', false],
              [0.63, 0.96, 'Time confirmed', true],
            ];
            let text = '';
            let op = 0;
            let confirmed = false;
            for (const [a, b, t, isConfirmed] of beats) {
              if (p3 >= a && p3 <= b) {
                text = t;
                confirmed = isConfirmed;
                op =
                  smoothstep01(a, a + 0.04, p3) *
                  (1 - smoothstep01(b - 0.04, b, p3));
              }
            }
            if (statusRef.current.textContent !== text) {
              statusRef.current.textContent = text;
            }
            if (dotRef.current) {
              dotRef.current.style.backgroundColor = confirmed
                ? '#34D399'
                : '#FDE68A';
              dotRef.current.style.boxShadow = confirmed
                ? '0 0 10px rgba(52, 211, 153, 0.95)'
                : '0 0 8px rgba(251, 191, 36, 0.85)';
            }
            cardRef.current.style.opacity = op.toFixed(3);
            cardRef.current.style.transform = `translateY(${((1 - op) * 4).toFixed(1)}px)`;
          }

          // Architectural 2 o'clock confirmation callout anchored off the locked outer ring
          if (bookedRef.current) {
            const bookedIn = easeInOutCubic(smoothstep01(0.63, 0.70, p3));
            const bookedOut = 1 - smoothstep01(0.84, 0.91, p3);
            const bookedOp = bookedIn * bookedOut;
            bookedRef.current.style.opacity = bookedOp.toFixed(3);
            bookedRef.current.style.visibility =
              bookedOp > 0.005 ? 'visible' : 'hidden';
            if (bookedLineRef.current) {
              bookedLineRef.current.style.transform = `scaleX(${Math.max(0.05, bookedIn).toFixed(3)})`;
            }
            if (bookedPillRef.current) {
              bookedPillRef.current.style.transform = `translate3d(${((1 - bookedIn) * -8).toFixed(1)}px, 0, 0)`;
            }
          }

          // Wide-shot light labels during arrival (fade out as camera zooms onto Buyer fork)
          const tagIn = easeInOutCubic(smoothstep01(0.11, 0.16, p3));
          const tagOut = 1 - smoothstep01(0.19, 0.23, p3);
          const tagOp = tagIn * tagOut;
          const tagShift = (1 - tagIn) * 8;
          if (usTagRef.current) {
            usTagRef.current.style.opacity = tagOp.toFixed(3);
            usTagRef.current.style.visibility =
              tagOp > 0.005 ? 'visible' : 'hidden';
            usTagRef.current.style.transform = `translate3d(${tagShift.toFixed(1)}px, 0, 0)`;
          }
          if (buyerTagRef.current) {
            buyerTagRef.current.style.opacity = tagOp.toFixed(3);
            buyerTagRef.current.style.visibility =
              tagOp > 0.005 ? 'visible' : 'hidden';
            buyerTagRef.current.style.transform = `translate3d(${(-tagShift).toFixed(1)}px, 0, 0)`;
          }
          if (buyerDotRef.current) {
            const warm = p3 > 0.42;
            buyerDotRef.current.style.backgroundColor = warm
              ? '#FDE68A'
              : '#E2E8F0';
            buyerDotRef.current.style.boxShadow = warm
              ? '0 0 9px rgba(251, 191, 36, 0.92)'
              : '0 0 8px rgba(226, 232, 240, 0.85)';
          }

          // Close-up Buyer focus badge (HESITATING -> ALIGNED as golden reply wave intercepts walked-away orb)
          if (buyerFocusRef.current) {
            const fIn = easeInOutCubic(smoothstep01(0.26, 0.31, p3));
            const fOut = 1 - smoothstep01(0.50, 0.55, p3);
            const fOp = fIn * fOut;
            const aligned = p3 >= 0.468;
            buyerFocusRef.current.style.opacity = fOp.toFixed(3);
            buyerFocusRef.current.style.visibility =
              fOp > 0.005 ? 'visible' : 'hidden';
            buyerFocusRef.current.style.transform = `translateY(${((1 - fIn) * 6).toFixed(1)}px)`;
            buyerFocusRef.current.style.borderColor = aligned
              ? 'rgba(253, 230, 138, 0.34)'
              : 'rgba(125, 211, 252, 0.30)';
            if (buyerFocusDotRef.current) {
              buyerFocusDotRef.current.style.backgroundColor = aligned
                ? '#FDE68A'
                : '#7DD3FC';
              buyerFocusDotRef.current.style.boxShadow = aligned
                ? '0 0 10px rgba(251, 191, 36, 0.95)'
                : '0 0 10px rgba(125, 211, 252, 0.92)';
            }
            if (buyerFocusStateRef.current) {
              const label = aligned ? 'Aligned' : 'Hesitating';
              if (buyerFocusStateRef.current.textContent !== label) {
                buyerFocusStateRef.current.textContent = label;
              }
              buyerFocusStateRef.current.style.color = aligned
                ? 'rgba(253, 230, 138, 0.94)'
                : 'rgba(186, 230, 253, 0.94)';
            }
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
              <div className="absolute left-1/2 top-[calc(100%+18px)] -translate-x-1/2">
                <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-300/28 bg-[#060A0D]/78 px-3.5 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-emerald-50/95 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                    style={{ boxShadow: '0 0 10px rgba(52, 211, 153, 0.95)' }}
                  />
                  <span>Meeting booked</span>
                  <span className="h-2.5 w-px bg-white/15" />
                  <span className="tracking-[0.14em] text-amber-200/90">
                    14:00
                  </span>
                </span>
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
        {/* Smoked-obsidian glass light labels beside Us (warm gold) and Buyer (cool silver -> gold) */}
        <div
          ref={usTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute right-[calc(50%+54px)] top-[calc(50%-9.5svh)] z-20 flex items-center sm:right-[calc(50%+26.5svh)] sm:top-[calc(50%-18.5svh)]"
        >
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-200/24 bg-[#060A0D]/76 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-amber-100/95 shadow-[0_8px_24px_rgba(0,0,0,0.48)] backdrop-blur-md sm:text-[10px]">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBF24]"
              style={{ boxShadow: '0 0 8px rgba(251, 191, 36, 0.9)' }}
            />
            <span>Us</span>
          </span>
          <span className="hidden h-px w-6 bg-gradient-to-r from-amber-200/25 to-amber-200/80 sm:block" />
        </div>

        <div
          ref={buyerTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute left-[calc(50%+54px)] top-[calc(50%+9.5svh)] z-20 flex items-center sm:left-[calc(50%+26.5svh)] sm:top-[calc(50%+10.5svh)]"
        >
          <span className="hidden h-px w-6 bg-gradient-to-l from-stone-200/25 to-stone-200/80 sm:block" />
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-[#060A0D]/76 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-stone-100/92 shadow-[0_8px_24px_rgba(0,0,0,0.48)] backdrop-blur-md sm:text-[10px]">
            <span
              ref={buyerDotRef}
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E2E8F0]"
              style={{ boxShadow: '0 0 8px rgba(226, 232, 240, 0.85)' }}
            />
            <span>Buyer</span>
          </span>
        </div>

        {/* Close-up Buyer focus badge positioned cleanly in upper-right negative space */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[calc(50%-22svh)] z-20 -translate-x-1/2 sm:left-[calc(50%+20svh)] sm:top-[calc(50%-26svh)] sm:translate-x-0"
        >
          <div
            ref={buyerFocusRef}
            style={{
              opacity: 0,
              visibility: 'hidden',
              borderColor: 'rgba(125, 211, 252, 0.30)',
            }}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border bg-[#060A0D]/80 px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-stone-100/94 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md"
          >
            <span
              ref={buyerFocusDotRef}
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7DD3FC]"
              style={{ boxShadow: '0 0 10px rgba(125, 211, 252, 0.92)' }}
            />
            <span>Buyer</span>
            <span className="h-2.5 w-px bg-white/16" />
            <span
              ref={buyerFocusStateRef}
              style={{ color: 'rgba(186, 230, 253, 0.94)' }}
            >
              Hesitating
            </span>
          </div>
        </div>

        {/* Architectural 2 o'clock Meeting Booked confirmation badge */}
        <div
          ref={bookedRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute left-1/2 top-[calc(50%-18svh)] z-20 flex -translate-x-1/2 items-center sm:left-[calc(50%+23.2svh)] sm:top-[calc(50%-12.8svh)] sm:translate-x-0 sm:-translate-y-1/2"
        >
          <span
            className="hidden h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-emerald-300 sm:block"
            style={{ boxShadow: '0 0 12px rgba(52, 211, 153, 0.95)' }}
          />
          <span
            ref={bookedLineRef}
            style={{ transform: 'scaleX(0.05)' }}
            className="hidden h-px w-9 origin-left bg-gradient-to-r from-emerald-300/85 via-amber-200/45 to-white/20 sm:block"
          />
          <span
            ref={bookedPillRef}
            style={{ transform: 'translate3d(-8px, 0, 0)' }}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-300/28 bg-[#060A0D]/78 px-3.5 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-emerald-50/95 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md"
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
              style={{ boxShadow: '0 0 10px rgba(52, 211, 153, 0.95)' }}
            />
            <span>Meeting booked</span>
            <span className="h-2.5 w-px bg-white/15" />
            <span className="tracking-[0.14em] text-amber-200/90">14:00</span>
          </span>
        </div>

        {/* Bottom-left Stage 03 Convert indicator with integrated beat pill */}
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
              className="inline-flex items-center gap-2 rounded-full border border-amber-200/22 bg-[#07090F]/72 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-amber-100/92 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md"
            >
              <span
                ref={dotRef}
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FDE68A]"
                style={{ boxShadow: '0 0 8px rgba(251, 191, 36, 0.85)' }}
              />
              <span ref={statusRef} />
            </div>
          </div>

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
