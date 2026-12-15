import { useState } from 'react';
import { DASHBOARD_FOUNDATION } from '../data/portfolio';

type DashboardView = (typeof DASHBOARD_FOUNDATION.views)[number];

export function DashboardPage() {
  const [view, setView] = useState<DashboardView>('Hiring Manager');

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28">
      <div className="flex flex-col gap-6 border-b border-hairline pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Command Summary
          </h1>
          <p className="mt-2.5 max-w-[58ch] text-sm leading-relaxed text-ink-muted sm:text-base">
            Overview of systems, tooling, and engineering scope across revenue
            operations.
          </p>
        </div>

        <div
          role="group"
          aria-label="Dashboard perspective"
          className="glass-surface inline-flex self-start rounded-full p-1"
        >
          {DASHBOARD_FOUNDATION.views.map((option) => {
            const active = view === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                aria-pressed={active}
                className={`interactive-control rounded-full px-3.5 py-1.5 text-xs font-medium ${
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

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {DASHBOARD_FOUNDATION.sections.map((section) => (
          <section key={section} className="glass-surface rounded-2xl p-6">
            <h2 className="text-base font-semibold text-ink">{section}</h2>
            <p className="mt-2 text-sm text-ink-muted">
              {view === 'Hiring Manager'
                ? 'Role-fit outcomes and system ownership summary.'
                : 'Architecture nodes, integrations, and safeguard rules.'}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
