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
  thoughts: ['Is this worth it?', 'Wrong time?'],
  reply: 'Tuesday 2:00 PM — 30 min?',
} as const;

const CONVERT_CALLOUTS = [
  {
    id: 'reply-landed',
    label: 'Reply Landed',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+44px)] top-[calc(50%-6.8svh)] sm:right-[calc(50%+24.2svh)] sm:top-[calc(50%-10.5svh)]',
    startP: 2,
    endP: 0.86,
  },
  {
    id: 'doubt-cleared',
    label: 'Doubt Cleared',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+52px)] top-[calc(50%-3.2svh)] sm:left-[calc(50%+25.6svh)] sm:top-[calc(50%-5svh)]',
    startP: 2,
    endP: 0.86,
  },
  {
    id: 'time-confirmed',
    label: 'Time Confirmed',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+52px)] top-[calc(50%+3.2svh)] sm:right-[calc(50%+25.6svh)] sm:top-[calc(50%+5svh)]',
    startP: 2,
    endP: 0.86,
  },
  {
    id: 'meeting-booked',
    label: 'Meeting Booked',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+44px)] top-[calc(50%+6.8svh)] sm:left-[calc(50%+24.2svh)] sm:top-[calc(50%+10.5svh)]',
    startP: 2,
    endP: 0.93,
  },
] as const;

export const ConvertStage = forwardRef<ConvertStageHandle, ConvertStageProps>(
  function ConvertStage({ reducedMotion = false }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const usTagRef = useRef<HTMLDivElement>(null);
    const buyerTagRef = useRef<HTMLDivElement>(null);
    const thoughtRefs = useRef<(HTMLDivElement | null)[]>([]);
    const replyRef = useRef<HTMLDivElement>(null);
    const markerRefs = useRef<(HTMLDivElement | null)[]>([]);
    const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const pillRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const hudRef = useRef<HTMLDivElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);
    const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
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
          for (const el of [usTagRef.current, buyerTagRef.current]) {
            if (el) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
            }
          }
          markerRefs.current.forEach((el) => {
            if (el) el.style.opacity = '0';
          });
          thoughtRefs.current.forEach((el) => {
            if (el) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
            }
          });
          if (replyRef.current) {
            replyRef.current.style.opacity = '0';
            replyRef.current.style.visibility = 'hidden';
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

          // Beat 1 & 2 fixed architectural leader-line callouts anchored onto Us (10:30) and Buyer (4:00) orbital stations
          const streamTagOp =
            0;
          const tagShift = (1 - streamTagOp) * 8;
          if (usTagRef.current) {
            usTagRef.current.style.opacity = streamTagOp.toFixed(3);
            usTagRef.current.style.visibility =
              streamTagOp > 0.005 ? 'visible' : 'hidden';
            usTagRef.current.style.transform = `translate3d(${tagShift.toFixed(1)}px, 0, 0)`;
          }
          if (buyerTagRef.current) {
            buyerTagRef.current.style.opacity = streamTagOp.toFixed(3);
            buyerTagRef.current.style.visibility =
              streamTagOp > 0.005 ? 'visible' : 'hidden';
            buyerTagRef.current.style.transform = `translate3d(${(-tagShift).toFixed(1)}px, 0, 0)`;
          }

          // Beat 2: Buyer's doubts surface as thought bubbles while it recoils,
          // then dissolve as the reply clears them (no "hesitation" label).
          const THOUGHT_WINDOWS: [number, number][] = [
            [2, 2.1],
            [2, 2.1],
          ];
          thoughtRefs.current.forEach((el, idx) => {
            if (!el) return;
            const win = THOUGHT_WINDOWS[idx];
            if (!win) return;
            const tIn = smoothstep01(win[0], win[0] + 0.035, p3);
            const tOut = smoothstep01(win[1] - 0.035, win[1], p3);
            const tOp = tIn * (1 - tOut);
            el.style.opacity = tOp.toFixed(3);
            el.style.visibility = tOp > 0.005 ? 'visible' : 'hidden';
            const rise = (1 - tIn) * 10 - tOut * 14;
            el.style.transform = `translate3d(0, ${rise.toFixed(1)}px, 0) scale(${(0.94 + 0.06 * tIn).toFixed(3)})`;
          });

          // Us answers the doubt with a concrete time — the reply that clears it.
          if (replyRef.current) {
            const rIn = 0;
            const rOut = smoothstep01(0.575, 0.605, p3);
            const rOp = rIn * (1 - rOut);
            replyRef.current.style.opacity = rOp.toFixed(3);
            replyRef.current.style.visibility = rOp > 0.005 ? 'visible' : 'hidden';
            replyRef.current.style.transform = `translate3d(0, ${((1 - rIn) * 10 - rOut * 10).toFixed(1)}px, 0) scale(${(0.94 + 0.06 * rIn).toFixed(3)})`;
          }


          // Calendar invite card: slots scan, hesitate, lock.
          if (cardRef.current) {
            const cIn = smoothstep01(0.06, 0.16, p3);
            const cOut = smoothstep01(0.94, 1.0, p3);
            cardRef.current.style.opacity = (cIn * (1 - cOut)).toFixed(3);
            cardRef.current.style.transform = `translate(-50%, calc(-50% + ${((1 - cIn) * 26).toFixed(1)}px)) scale(${(0.96 + 0.04 * cIn).toFixed(3)})`;
          }
          const SCAN: [number, number][] = [[0.20,0.30],[0.30,0.40],[0.40,0.52],[0.52,0.60]];
          slotRefs.current.forEach((el, idx) => {
            if (!el) return;
            const win = SCAN[idx];
            const scanning = win && p3 >= win[0] && p3 < win[1];
            const chosen = idx === 2;
            const locked = chosen && p3 >= 0.68;
            const hesitating = chosen && p3 >= 0.60 && p3 < 0.68;
            const flicker = hesitating ? (Math.sin(p3 * 220) > 0 ? 1 : 0.35) : 1;
            el.style.opacity = locked || scanning || hesitating ? '1' : '0.45';
            el.style.background = locked
              ? 'rgba(52,211,153,0.92)'
              : scanning || hesitating
                ? `rgba(251,191,36,${(0.28 * flicker).toFixed(3)})`
                : 'rgba(255,255,255,0.04)';
            el.style.borderColor = locked
              ? 'rgba(52,211,153,1)'
              : scanning || hesitating
                ? 'rgba(251,191,36,0.85)'
                : 'rgba(255,255,255,0.12)';
            el.style.color = locked ? '#04150C' : '#F8FAFC';
          });
          if (statusRef.current) {
            const sIn = smoothstep01(0.70, 0.76, p3);
            statusRef.current.style.opacity = sIn.toFixed(3);
            statusRef.current.style.transform = `translateY(${((1 - sIn) * 8).toFixed(1)}px)`;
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
        {/* Beat 1 & 2: Fixed architectural leader-line callouts anchored onto Us (10:30) & Buyer (4:00) orbital rim stations */}
        <div
          ref={usTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute right-[calc(50%+62px)] top-[calc(50%-7.2svh)] flex items-center sm:right-[calc(50%+23.8svh)] sm:top-[calc(50%-16svh)]"
        >
          <span className="whitespace-nowrap rounded-full bg-amber-400 px-3 py-1.5 text-xs font-semibold tracking-[-0.01em] text-[#1A1206] shadow-[0_8px_28px_rgba(251,191,36,0.45)] sm:px-4 sm:py-2 sm:text-sm">
            ● {CONVERT_COPY.us}
          </span>
          <span className="h-px w-4 bg-gradient-to-r from-amber-100/35 to-amber-200/90 sm:w-10" />
          <span
            className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#FEF3C7]"
            style={{ boxShadow: '0 0 10px rgba(251, 191, 36, 0.92)' }}
          />
        </div>

        <div
          ref={buyerTagRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute left-[calc(50%+62px)] top-[calc(50%+7.2svh)] flex items-center sm:left-[calc(50%+23.8svh)] sm:top-[calc(50%+16svh)]"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#F5EFE6]"
            style={{ boxShadow: '0 0 10px rgba(245, 239, 230, 0.85)' }}
          />
          <span className="h-px w-4 bg-gradient-to-l from-amber-100/35 to-stone-200/85 sm:w-10" />
          <span className="whitespace-nowrap rounded-full border-2 border-[#F5EFE6]/85 bg-[#0A080C]/88 px-3 py-1.5 text-xs font-semibold tracking-[-0.01em] text-[#F5EFE6] shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-md sm:px-4 sm:py-2 sm:text-sm">
            ○ {CONVERT_COPY.buyer}
          </span>
        </div>

        {/* Beat 2: Buyer thought bubbles, anchored near the Buyer station */}
        {CONVERT_COPY.thoughts.map((thought, idx) => (
          <div
            key={thought}
            ref={(el) => {
              thoughtRefs.current[idx] = el;
            }}
            aria-hidden="true"
            style={{ opacity: 0, visibility: 'hidden' }}
            className="pointer-events-none absolute left-[calc(50%+34px)] top-[calc(50%+12svh)] sm:left-[calc(50%+22svh)] sm:top-[calc(50%+20svh)]"
          >
            <span className="relative inline-flex items-center gap-2 whitespace-nowrap rounded-2xl rounded-bl-md border border-white/25 bg-[#0B0D14]/95 px-3.5 py-2 text-[13px] font-medium italic text-white shadow-[0_10px_28px_rgba(0,0,0,0.65)] sm:px-4 sm:text-sm">
              {thought}
              <span className="convert-typing-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span aria-hidden="true" className="absolute -bottom-2 left-3 flex gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0B0D14]/95 ring-1 ring-white/25" />
                <span className="mt-1 h-1 w-1 rounded-full bg-[#0B0D14]/95 ring-1 ring-white/25" />
              </span>
            </span>
          </div>
        ))}

        {/* Us reply bubble: concrete time that clears the doubt */}
        <div
          ref={replyRef}
          aria-hidden="true"
          style={{ opacity: 0, visibility: 'hidden' }}
          className="pointer-events-none absolute right-[calc(50%+34px)] top-[calc(50%-13svh)] sm:right-[calc(50%+22svh)] sm:top-[calc(50%-21svh)]"
        >
          <span className="relative inline-flex items-center gap-2 whitespace-nowrap rounded-2xl rounded-br-md bg-amber-400 px-3.5 py-2 text-[13px] font-semibold text-[#1A1206] shadow-[0_10px_30px_rgba(251,191,36,0.5)] sm:px-4 sm:text-sm">
            {CONVERT_COPY.reply}
          </span>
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
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#F5EFE6]"
                    style={{
                      boxShadow: '0 0 10px rgba(253, 230, 138, 0.85)',
                    }}
                  />
                  <span
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-left bg-gradient-to-l from-amber-100/35 to-amber-100/85 sm:w-12"
                  />
                  <span
                    ref={(el) => {
                      pillRefs.current[idx] = el;
                    }}
                    className={
                      callout.id === 'meeting-booked'
                        ? 'whitespace-nowrap rounded-full bg-emerald-400 px-3.5 py-2 text-[13px] font-bold tracking-[-0.01em] text-[#04150C] shadow-[0_10px_32px_rgba(52,211,153,0.55)] sm:px-4 sm:text-sm'
                        : 'whitespace-nowrap rounded-full border border-amber-100/22 bg-[#080911]/76 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#FFFBEB] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs'
                    }
                  >
                    {callout.id === 'meeting-booked' ? '✓ ' : ''}
                    {callout.label}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>


        {/* Calendar invite card */}
        <div
          ref={cardRef}
          aria-hidden="true"
          style={{ opacity: 0, transform: 'translate(-50%, -50%)' }}
          className="pointer-events-none absolute left-1/2 top-[44%] z-20 w-[min(340px,86vw)] rounded-3xl border border-white/14 bg-[#0A0D16]/88 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-200/90">Tuesday</p>
              <p className="mt-1 text-lg font-medium text-white">Intro call · 30 min</p>
            </div>
            <div className="flex -space-x-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-[#1A1206] ring-2 ring-[#0A0D16]">Us</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-[#141926] text-[10px] font-semibold text-white ring-2 ring-[#0A0D16]">Buyer</span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {['09:00', '10:30', '14:00', '16:30'].map((slot, idx) => (
              <div
                key={slot}
                ref={(el) => { slotRefs.current[idx] = el; }}
                className="rounded-xl border px-3 py-2.5 text-center font-mono text-sm transition-colors duration-150"
                style={{ opacity: 0.45 }}
              >
                {slot}
              </div>
            ))}
          </div>
          <div ref={statusRef} style={{ opacity: 0 }} className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-300">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[11px] font-bold text-[#04150C]">✓</span>
            Meeting booked — Tue 14:00
          </div>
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
