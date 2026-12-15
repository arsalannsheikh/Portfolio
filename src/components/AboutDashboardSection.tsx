import { useState } from 'react';
import {
  ABOUT_DASHBOARD_CARDS,
  GTM_DISCIPLINE_TABS,
} from '../data/portfolio';
import type { GtmDiscipline } from '../data/portfolio';

interface AboutDashboardSectionProps {
  onSelectDiscipline?: (discipline: GtmDiscipline) => void;
}

export function AboutDashboardSection({
  onSelectDiscipline,
}: AboutDashboardSectionProps) {
  const [activeDiscipline, setActiveDiscipline] =
    useState<GtmDiscipline>('all');
  const [selectedStat, setSelectedStat] = useState<string | null>(null);

  const activeTab =
    GTM_DISCIPLINE_TABS.find((tab) => tab.id === activeDiscipline) ??
    GTM_DISCIPLINE_TABS[0];

  function handleTabSelect(discipline: GtmDiscipline) {
    setActiveDiscipline(discipline);
    onSelectDiscipline?.(discipline);
  }

  function handleStatClick(label: string, targetSectionId?: string) {
    setSelectedStat(label);
    if (!targetSectionId) return;
    const target = document.getElementById(targetSectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 px-4 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
        {/* Left: Who Arsalan is & GTM discipline switcher */}
        <div data-scroll-reveal className="lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background: 'var(--accent-core)',
                boxShadow: '0 0 8px var(--core-bloom-hot)',
              }}
            />
            <span>About</span>
          </div>

          <h1
            id="about-heading"
            className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl"
          >
            Revenue systems across{' '}
            <span className="signal-gradient-text">
              Marketing, Sales &amp; RevOps.
            </span>
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
            I am Arsalan Sheikh, a GTM Engineer. I build automated pipelines
            that capture buyer and usage signals, score them with deterministic
            rules plus bounded AI checks, and route clean data into the CRM.
          </p>

          {/* Interactive Discipline Selector */}
          <div
            role="tablist"
            aria-label="GTM disciplines"
            className="mt-7 flex flex-wrap gap-2"
          >
            {GTM_DISCIPLINE_TABS.map((tab) => {
              const active = activeDiscipline === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => handleTabSelect(tab.id)}
                  className={`interactive-control rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                    active
                      ? 'border-hairline-strong bg-signal-soft text-signal'
                      : 'border-hairline bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 min-h-[3.5rem] text-sm leading-relaxed text-ink">
            {activeTab.summary}
          </p>
        </div>

        {/* Right: High-Contrast Interactive Career & Systems Dashboard Cards */}
        <div className="space-y-5 lg:col-span-7">
          {ABOUT_DASHBOARD_CARDS.map((card, cardIdx) => (
            <div
              key={card.id}
              data-scroll-reveal
              className="metric-card-surface relative overflow-hidden rounded-2xl p-6 sm:p-7"
            >
              {/* Subtle harmonious radial top-corner sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-40 blur-2xl"
                style={{
                  background:
                    cardIdx === 0 ? 'var(--signal-mid)' : 'var(--signal-to)',
                }}
              />

              <p className="relative text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                {card.category}
              </p>

              <div className="relative mt-5 grid gap-5 sm:grid-cols-3">
                {card.stats.map((stat) => {
                  const isPicked = selectedStat === stat.label;
                  return (
                    <button
                      key={stat.label}
                      type="button"
                      onClick={() =>
                        handleStatClick(stat.label, stat.targetSectionId)
                      }
                      className={`interactive-control group rounded-xl border p-3.5 text-left ${
                        isPicked
                          ? 'border-hairline-strong bg-surface-muted'
                          : 'border-hairline/40 bg-canvas/20 hover:border-hairline-strong hover:bg-surface-muted/70'
                      }`}
                    >
                      <span className="metric-number-gradient block font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                        {stat.value}
                      </span>
                      <span className="mt-2 block text-xs font-medium leading-snug text-ink-muted group-hover:text-ink">
                        {stat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
