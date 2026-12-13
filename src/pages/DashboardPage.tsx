import { useState } from 'react';
import { DASHBOARD_FOUNDATION } from '../data/portfolio';

type DashboardView = (typeof DASHBOARD_FOUNDATION.views)[number];

export function DashboardPage() {
  const [view, setView] = useState<DashboardView>('Hiring Manager');

  return (
    <div className="px-4 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-col gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-signal">/dashboard</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
            Command Summary
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-ink-muted">
            One-screen overview shell. GSAP Flip transitions and full matrix
            data ship in Step 4.
          </p>
        </div>

        <div
          role="group"
          aria-label="Dashboard perspective"
          className="inline-flex self-start border border-hairline bg-surface p-1"
        >
          {DASHBOARD_FOUNDATION.views.map((option) => {
            const active = view === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                aria-pressed={active}
                className={`interactive-control px-3 py-1.5 font-mono text-xs ${
                  active
                    ? 'bg-signal-soft text-signal'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {DASHBOARD_FOUNDATION.sections.map((section) => (
          <section
            key={section}
            className="border border-hairline bg-surface p-5"
          >
            <p className="font-mono text-[11px] text-ink-faint">
              ACTIVE VIEW: {view}
            </p>
            <h2 className="mt-2 text-base font-semibold text-ink">{section}</h2>
            <p className="mt-2 font-mono text-xs text-signal/90">
              TODO: Populate in Step 4 from verified portfolio data.
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
