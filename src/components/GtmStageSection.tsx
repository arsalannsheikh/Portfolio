import { useEffect, useRef, useState } from 'react';
import { GTM_PROCESS_STEPS } from '../data/portfolio';
import { gsap, registerGsapPlugins } from '../lib/gsap';

function StageIllustration({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const stroke = active ? 'var(--accent-core)' : 'currentColor';

  switch (id) {
    case 'capture':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            d="M4 11a8 8 0 0 1 16 0M7.5 11a4.5 4.5 0 0 1 9 0"
            fill="none"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="12" cy="14" r="2.3" fill={stroke} />
          <path
            d="M12 16.5V20"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'qualify':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            d="M4 5h16l-6 7.2V19l-4-2v-4.8L4 5Z"
            fill="none"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'validate':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            d="M12 3 5 6v5.5c0 4.4 3 8.1 7 9.5 4-1.4 7-5.1 7-9.5V6l-7-3Z"
            fill="none"
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="m9.2 12 2 2 3.8-4"
            fill="none"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'route':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <circle cx="6" cy="12" r="2.2" fill={stroke} />
          <circle cx="18" cy="6.5" r="2.2" fill="none" stroke={stroke} strokeWidth="1.75" />
          <circle cx="18" cy="17.5" r="2.2" fill="none" stroke={stroke} strokeWidth="1.75" />
          <path
            d="M8.2 12h3.3c1.6 0 2-5.5 4.3-5.5M8.2 12h3.3c1.6 0 2 5.5 4.3 5.5"
            fill="none"
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            d="M5 19V13M10 19V8M15 19v-7M20 19V5"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function GtmStageSection() {
  const outerRef = useRef<HTMLElement>(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);
  const [scrollControlled, setScrollControlled] = useState(true);

  const activeStep =
    GTM_PROCESS_STEPS[activeStepIndex] ?? GTM_PROCESS_STEPS[0];
  const activeSignal =
    activeStep.signals.find((s) => s.id === selectedSignalId) ??
    activeStep.signals[0];

  useEffect(() => {
    registerGsapPlugins();
    const outerEl = outerRef.current;
    if (!outerEl) return;

    const mm = gsap.matchMedia();

    mm.add(
      '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
      () => {
        const ctx = gsap.context(() => {
          gsap.to(
            {},
            {
              scrollTrigger: {
                trigger: outerEl,
                start: 'top 15%',
                end: 'bottom 85%',
                onUpdate: (self) => {
                  const total = GTM_PROCESS_STEPS.length;
                  const nextIdx = Math.min(
                    total - 1,
                    Math.max(0, Math.floor(self.progress * total)),
                  );
                  setActiveStepIndex((prev) => {
                    if (prev !== nextIdx) {
                      setSelectedSignalId(null);
                    }
                    return nextIdx;
                  });
                },
              },
            },
          );
        }, outerEl);

        return () => ctx.revert();
      },
    );

    return () => mm.revert();
  }, []);

  function handleStepChange(index: number) {
    setActiveStepIndex(index);
    setSelectedSignalId(null);

    const outerEl = outerRef.current;
    if (
      outerEl &&
      window.innerWidth >= 1024 &&
      scrollControlled &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const rect = outerEl.getBoundingClientRect();
      const absTop = window.scrollY + rect.top;
      const travel = Math.max(0, outerEl.offsetHeight - window.innerHeight);
      const frac =
        GTM_PROCESS_STEPS.length > 1
          ? (index + 0.15) / GTM_PROCESS_STEPS.length
          : 0;
      const targetY = absTop + travel * Math.min(0.95, frac);
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }

  return (
    <section
      id="pipeline"
      ref={outerRef}
      aria-labelledby="gtm-stage-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-20 px-4 py-16 sm:px-8 lg:min-h-[210vh] lg:py-20"
    >
      <div className="lg:sticky lg:top-20">
        {/* Heading with bespoke emblem graphic */}
        <div
          data-scroll-reveal
          className="mx-auto flex max-w-[68ch] flex-col items-center text-center"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-hairline-strong bg-surface-muted shadow-[0_0_24px_var(--core-bloom)]">
            <svg
              viewBox="0 0 36 36"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <path
                d="M6 12c4-5 10-5 12 0s8 5 12 0"
                fill="none"
                stroke="var(--signal-from)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M6 20c4-5 10-5 12 0s8 5 12 0"
                fill="none"
                stroke="var(--signal-mid)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="29" cy="20" r="2.8" fill="var(--accent-core)" />
            </svg>
          </div>

          <h2
            id="gtm-stage-heading"
            className="text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl"
          >
            Many signals,{' '}
            <span className="signal-gradient-text">one operating pipeline.</span>
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted sm:text-base">
            Scroll continuously or click any stage to step from messy intake to
            verified CRM writes.
          </p>
        </div>

        {/* Horizontal interactive step rail with individual stage pictures */}
        <div
          role="tablist"
          aria-label="GTM pipeline stages"
          className="mx-auto mt-7 flex max-w-[920px] flex-wrap items-center justify-center gap-2 sm:gap-2.5"
        >
          {GTM_PROCESS_STEPS.map((step, index) => {
            const active = index === activeStepIndex;
            return (
              <button
                key={step.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setScrollControlled(true);
                  handleStepChange(index);
                }}
                className={`interactive-control inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium sm:px-4 sm:text-sm ${
                  active
                    ? 'border-hairline-strong bg-signal-soft text-signal shadow-[0_0_20px_var(--core-bloom)]'
                    : 'border-hairline bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                <StageIllustration id={step.id} active={active} />
                <span className="font-mono text-[11px] opacity-75">
                  {step.stepNumber}
                </span>
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Stage Window whose interior structure morphs per step */}
        <div className="glass-surface mx-auto mt-6 max-w-[980px] overflow-hidden rounded-3xl">
          {/* Top window bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3 sm:px-7">
            <div className="flex items-center gap-2.5">
              <StageIllustration id={activeStep.id} active />
              <span className="font-mono text-xs font-medium text-ink">
                {activeStep.stepNumber} · {activeStep.label}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-ink-muted">
              <span>Stage {activeStepIndex + 1} / {GTM_PROCESS_STEPS.length}</span>
            </div>
          </div>

          <div className="relative p-5 sm:min-h-[340px] sm:p-7">
            {/* MODE 1: SCATTER (01 Capture) */}
            {activeStep.mode === 'scatter' ? (
              <>
                <div className="grid gap-3 sm:hidden">
                  {activeStep.signals.map((sig) => (
                    <button
                      key={sig.id}
                      type="button"
                      onClick={() => setSelectedSignalId(sig.id)}
                      className={`interactive-control rounded-2xl border p-3.5 text-left ${
                        activeSignal?.id === sig.id
                          ? 'border-hairline-strong bg-surface-muted'
                          : 'border-hairline bg-surface'
                      }`}
                    >
                      <span className="font-mono text-[11px] text-signal">
                        {sig.source}
                      </span>
                      <p className="mt-1 text-xs leading-snug text-ink">
                        {sig.text}
                      </p>
                      <span className="mt-1.5 inline-block font-mono text-[11px] text-ink-faint">
                        {sig.outcome}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="relative hidden h-[270px] w-full sm:block">
                  {activeStep.signals.map((sig) => {
                    const selected = activeSignal?.id === sig.id;
                    return (
                      <button
                        key={sig.id}
                        type="button"
                        onClick={() => setSelectedSignalId(sig.id)}
                        style={{
                          left: `${sig.xPct}%`,
                          top: `${sig.yPct}%`,
                          transform: `translate(-50%, -50%) rotate(${selected ? 0 : sig.rotateDeg}deg) scale(${selected ? 1.04 : 1})`,
                        }}
                        className={`interactive-control absolute w-[228px] rounded-2xl border p-4 text-left ${
                          selected
                            ? 'z-20 border-hairline-strong bg-surface-muted shadow-[0_14px_34px_rgba(0,0,0,0.4)]'
                            : 'z-10 border-hairline bg-surface hover:z-20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-signal">
                            {sig.source}
                          </span>
                          <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink">
                          {sig.text}
                        </p>
                        <p className="mt-2 font-mono text-[11px] text-ink-muted">
                          {sig.outcome}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {/* MODE 2: TRIAGE FOCUS (02 Qualify) */}
            {activeStep.mode === 'triage' && activeStep.focusStat ? (
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-4">
                  {activeStep.signals.slice(0, 2).map((sig) => (
                    <div
                      key={sig.id}
                      className="rounded-2xl border border-hairline-strong bg-signal-soft p-3.5"
                    >
                      <span className="font-mono text-[11px] text-signal">
                        {sig.source}
                      </span>
                      <p className="mt-1 text-xs text-ink">{sig.text}</p>
                      <span className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-signal">
                        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0" aria-hidden="true">
                          <path d="M2.5 7.5 5.5 10.5 11.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{sig.outcome}</span>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl border border-hairline bg-canvas/35 px-6 py-10 text-center lg:col-span-4">
                  <div className="font-mono text-5xl font-bold tracking-tight tabular-nums text-ink sm:text-6xl">
                    <span className="metric-number-gradient">
                      {activeStep.focusStat.kept}
                    </span>
                    <span className="text-ink-faint">
                      {' '}
                      /{activeStep.focusStat.total}
                    </span>
                  </div>
                  <p className="mt-3 max-w-[24ch] text-xs leading-relaxed text-ink-muted">
                    {activeStep.focusStat.caption}
                  </p>
                </div>

                <div className="space-y-3 lg:col-span-4">
                  {activeStep.signals.slice(2, 4).map((sig) => (
                    <div
                      key={sig.id}
                      className="rounded-2xl border border-hairline bg-surface p-3.5 opacity-85"
                    >
                      <span className="font-mono text-[11px] text-ink-muted">
                        {sig.source}
                      </span>
                      <p className="mt-1 text-xs text-ink-muted line-through decoration-hairline-strong">
                        {sig.text}
                      </p>
                      <span className="mt-1.5 inline-block font-mono text-[11px] text-ink-faint">
                        → {sig.outcome}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* MODE 3/4/5: BLUEPRINT / ROLLOUT / METRICS */}
            {(activeStep.mode === 'blueprint' ||
              activeStep.mode === 'rollout' ||
              activeStep.mode === 'metrics') && (
              <div className="grid items-start gap-5 lg:grid-cols-12">
                {/* Structured Center Engine View */}
                <div className="space-y-3 rounded-2xl border border-hairline bg-canvas/35 p-4 sm:p-5 lg:col-span-7">
                  <p className="font-mono text-[11px] text-signal">
                    {activeStep.mode === 'blueprint'
                      ? 'Schema & Guardrail Layer'
                      : activeStep.mode === 'rollout'
                        ? 'Commit & Routing Destinations'
                        : 'Verified Output & Test Log'}
                  </p>

                  <div className="space-y-2.5">
                    {activeStep.blueprintChecks?.map((check) => (
                      <div
                        key={check.label}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface px-4 py-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-ink">
                            {check.label}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {check.detail}
                          </p>
                        </div>
                        <span className="rounded-full border border-hairline-strong bg-signal-soft px-2.5 py-0.5 font-mono text-[11px] text-signal">
                          {check.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Flanking Signal / Measurement Callouts */}
                <div className="space-y-3 lg:col-span-5">
                  {activeStep.signals.map((sig) => (
                    <div
                      key={sig.id}
                      className="rounded-2xl border border-hairline bg-surface p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-signal">
                          {sig.source}
                        </span>
                        {sig.metricDelta ? (
                          <span className="font-mono text-xs font-semibold text-emerald-400">
                            {sig.metricDelta}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-ink-muted">
                            {sig.outcome}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink">
                        {sig.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Narrative Bar */}
          <div className="flex flex-col gap-2 border-t border-hairline bg-canvas/35 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div>
              <p className="text-sm font-medium text-ink">
                {activeStep.headline}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {activeStep.summary}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleStepChange(Math.max(0, activeStepIndex - 1))
                }
                disabled={activeStepIndex === 0}
                className="interactive-control rounded-full border border-hairline px-3 py-1 font-mono text-[11px] text-ink-muted disabled:opacity-35"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() =>
                  handleStepChange(
                    Math.min(GTM_PROCESS_STEPS.length - 1, activeStepIndex + 1),
                  )
                }
                disabled={activeStepIndex === GTM_PROCESS_STEPS.length - 1}
                className="interactive-control rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 font-mono text-[11px] text-signal disabled:opacity-35"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
