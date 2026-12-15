import { LAB_ITEMS } from '../data/portfolio';

export function LabSection() {
  return (
    <section
      id="lab"
      aria-labelledby="lab-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 border-t border-hairline px-4 py-20 sm:px-8 sm:py-24"
    >
      <div data-scroll-reveal className="max-w-[62ch]">
        <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
          <span>Lab</span>
        </div>
        <h2
          id="lab-heading"
          className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl"
        >
          In-progress &amp; upcoming builds.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
          Active product experiments across outbound automation, full-stack job
          outreach, and content systems.
        </p>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {LAB_ITEMS.map((item) => (
          <article
            key={item.id}
            data-scroll-reveal
            className="glass-surface flex flex-col justify-between rounded-2xl p-6"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                <span className="rounded-full border border-hairline bg-surface-muted px-2.5 py-0.5 font-mono text-[10px] text-signal">
                  {item.stage}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                {item.logicSummary}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-1.5 border-t border-hairline pt-4">
              {item.focusAreas.map((focus) => (
                <span
                  key={focus}
                  className="rounded-full border border-hairline bg-canvas/35 px-2.5 py-0.5 font-mono text-[10px] text-ink-muted"
                >
                  {focus}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
