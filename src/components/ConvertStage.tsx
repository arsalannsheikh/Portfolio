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
  us: 'Us',
  buyer: 'Buyer',
  hesitation: 'Buyer Hesitation',
} as const;

const CONVERT_CALLOUTS = [
  {
    id: 'reply-landed',
    label: 'Reply Landed',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+50px)] top-[calc(50%-7svh)] sm:right-[calc(50%+24.2svh)] sm:top-[calc(50%-10.5svh)]',
    startP: 0.62,
    endP: 0.86,
  },
  {
    id: 'doubt-cleared',
    label: 'Doubt Cleared',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+56px)] top-[calc(50%-3.2svh)] sm:left-[calc(50%+25.6svh)] sm:top-[calc(50%-5svh)]',
    startP: 0.65,
    endP: 0.86,
  },
  {
    id: 'time-confirmed',
    label: 'Time Confirmed',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+56px)] top-[calc(50%+3.2svh)] sm:right-[calc(50%+25.6svh)] sm:top-[calc(50%+5svh)]',
    startP: 0.68,
    endP: 0.86,
  },
  {
    id: 'meeting-booked',
    label: 'Meeting Booked',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+50px)] top-[calc(50%+7svh)] sm:left-[calc(50%+24.2svh)] sm:top-[calc(50%+10.5svh)]',
    startP: 0.71,
    endP: 0.86,
  },
] as const;

export const ConvertStage = forwardRef<ConvertStageHandle, ConvertStageProps>(
  function ConvertStage({ reducedMotion = false }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const usTagRef = useRef<HTMLDivElement>(null);
    const buyerTagRef = useRef<HTMLDivElement>(null);
    const hesitationTagRef = useRef<HTMLDivElement>(null);
    const markerRefs = useRef<(HTMLDivElement | null)[]>([]);
    const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const pillRefs = useRef<(HTMLSpanElement | null)[]>([]);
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
          for (const el of [
            usTagRef.current,
            buyerTagRef.current,
            hesitationTagRef.current,
          ]) {
            if (el) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
            }
          }
          markerRefs.current.forEach((el) => {
            if (el) el.style.opacity = '0';
          });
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

          // Beat 1 stream labels floating near the converging 3D gold (Us) & champagne-ivory (Buyer) ribbons
          const streamTagOp =
            smoothstep01(0.03, 0.09, p3) * (1 - smoothstep01(0.38, 0.46, p3));
          const streamShift = (1 - smoothstep01(0.03, 0.14, p3)) * 8;
          if (usTagRef.current) {
            usTagRef.current.style.opacity = streamTagOp.toFixed(3);
            usTagRef.current.style.visibility =
              streamTagOp > 0.005 ? 'visible' : 'hidden';
            usTagRef.current.style.transform = `translate3d(${(-streamShift).toFixed(1)}px, 0, 0)`;
          }
          if (buyerTagRef.current) {
            buyerTagRef.current.style.opacity = streamTagOp.toFixed(3);
            buyerTagRef.current.style.visibility =
              streamTagOp > 0.005 ? 'visible' : 'hidden';
            buyerTagRef.current.style.transform = `translate3d(${streamShift.toFixed(1)}px, 0, 0)`;
          }

          // Beat 2 muted label beneath the 3D smoked-glass Hesitation Prism
          const hesIn = smoothstep01(0.2, 0.27, p3);
          const hesOut = smoothstep01(0.41, 0.48, p3);
          const hesOp = hesIn * (1 - hesOut);
          if (hesitationTagRef.current) {
            hesitationTagRef.current.style.opacity = hesOp.toFixed(3);
            hesitationTagRef.current.style.visibility =
              hesOp > 0.005 ? 'visible' : 'hidden';
            hesitationTagRef.current.style.transform = `translate3d(-50%, 0, 0) scale(${(0.96 + 0.04 * hesIn + 0.05 * hesOut).toFixed(3)})`;
          }

          // Beat 3 architectural leader-line callouts anchored onto the aligned 3D outer crystal ring
          markerRefs.current.forEach((markerEl, idx) => {
            if (!markerEl) return;
            const c = CONVERT_CALLOUTS[idx];
            if (!c) return;
            const appear = Math.max(0, Math.min(1, (p3 - c.startP) / 0.036));
            const leave =
              1 - Math.max(0, Math.min(1, (p3 - (c.endP - 0.036)) / 0.036));
            const easedIn = 1 - Math.pow(1 - appear, 3);
            const easedOut = leave * leave * (3 - 2 * leave);
            const active = easedIn * easedOut;
            markerEl.style.opacity = active.toFixed(3);

            const lineEl = lineRefs.current[idx];
            if (lineEl) {
              lineEl.style.transform = `scaleX(${Math.max(0.05, active).toFixed(3)})`;
            }
            const pillEl = pillRefs.current[idx];
            if (pillEl) {
              const shiftX = (1 - active) * (c.side === 'left' ? 8 : -8);
              pillEl.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
            }
          });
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
        {/* Beat 1: Subtle stream labels tracking the 3D gold (Us) and champagne-ivory (Buyer) streams */}
        <div
          ref={usTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute left-[7%] top-[36svh] inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-amber-200/20 bg-[#09080C]/68 px-2.5 py-1 text-[11px] font-normal text-amber-100/88 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md sm:left-[15%]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
          <span>{CONVERT_COPY.us}</span>
        </div>

        <div
          ref={buyerTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute right-[7%] top-[51svh] inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-stone-200/20 bg-[#09080C]/68 px-2.5 py-1 text-[11px] font-normal text-stone-100/85 shadow-[0_8px_22px_rgba(0,0,0,0.45)] backdrop-blur-md sm:right-[15%]"
        >
          <span>{CONVERT_COPY.buyer}</span>
          <span className="h-1.5 w-1.5 rounded-full bg-sky-200 shadow-[0_0_8px_rgba(186,230,253,0.85)]" />
        </div>

        {/* Beat 2: Quiet frosted label beneath the 3D smoked-glass Hesitation Prism */}
        <div
          ref={hesitationTagRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            visibility: 'hidden',
            transform: 'translate3d(-50%, 0, 0)',
          }}
          className="pointer-events-none absolute left-1/2 top-[calc(50%+16svh)] inline-flex items-center whitespace-nowrap rounded-full border border-amber-400/22 bg-[#120D0B]/74 px-3 py-1 text-[11px] font-normal text-amber-100/72 shadow-[0_8px_22px_rgba(0,0,0,0.5)] backdrop-blur-md"
        >
          {CONVERT_COPY.hesitation}
        </div>

        {/* Beat 3: Architectural leader-line callouts anchored onto the aligned 3D crystal timepiece ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          {CONVERT_CALLOUTS.map((callout, idx) => (
            <div
              key={callout.id}
              ref={(el) => {
                markerRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className={`absolute flex items-center ${callout.posClass}`}
            >
              {callout.side === 'left' ? (
                <>
                  <span
                    ref={(el) => {
                      pillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-amber-100/22 bg-[#080911]/76 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#FFFBEB] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                  <span
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-right bg-gradient-to-r from-amber-100/35 to-amber-200/90 sm:w-12"
                  />
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#FEF3C7]"
                    style={{
                      boxShadow: '0 0 10px rgba(251, 191, 36, 0.95)',
                    }}
                  />
                </>
              ) : (
                <>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#E0F2FE]"
                    style={{
                      boxShadow: '0 0 10px rgba(56, 189, 248, 0.95)',
                    }}
                  />
                  <span
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-left bg-gradient-to-l from-amber-100/35 to-cyan-200/85 sm:w-12"
                  />
                  <span
                    ref={(el) => {
                      pillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-amber-100/22 bg-[#080911]/76 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#FFFBEB] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                </>
              )}
            </div>
          ))}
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
