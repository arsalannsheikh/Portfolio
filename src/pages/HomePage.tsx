import { Link } from 'react-router';
import { TypeSpecimen } from '../components/TypeSpecimen';
import {
  LAB_ITEMS,
  PIPELINE_MODULES,
  PRODUCTION_WORK,
  SITE_META,
} from '../data/portfolio';
import type { PipelineModule } from '../data/portfolio';

function ModuleCard({ item }: { item: PipelineModule }) {
  const isLiveOrProto = item.status === 'live' || item.status === 'prototype';

  return (
    <article className="border border-hairline bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-ink-faint">{item.stageCode}</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-ink">
            {item.title}
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[11px] ${
            isLiveOrProto
              ? 'border-signal/40 bg-signal-soft text-signal'
              : 'border-hairline bg-surface-muted text-ink-muted'
          }`}
        >
          {isLiveOrProto ? (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-signal"
            />
          ) : null}
          {item.statusLabel}
        </span>
      </div>

      <p
        className={`mt-3 max-w-[68ch] text-sm leading-relaxed ${
          item.isTodo ? 'font-mono text-xs text-signal/90' : 'text-ink-muted'
        }`}
      >
        {item.summary}
      </p>

      <dl className="mt-4 grid gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
        {item.metrics.map((metric) => (
          <div key={metric.label}>
            <dt className="font-mono text-[11px] text-ink-faint">
              {metric.label}
            </dt>
            <dd
              className={`mt-0.5 font-mono text-xs ${
                metric.isTodo ? 'text-signal/90' : 'text-ink'
              }`}
            >
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-hairline pt-4">
        {item.stack.map((tech) => (
          <span
            key={tech}
            className="border border-hairline bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-muted"
          >
            {tech}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
        <p className="font-mono text-[11px] text-ink-faint">
          {item.mediaFallbackTodo}
        </p>
        {item.demoUrl ? (
          <a
            href={item.demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="interactive-control inline-flex items-center border border-hairline bg-surface-muted px-3 py-1.5 font-mono text-xs text-ink"
          >
            Launch live app
          </a>
        ) : null}
      </div>
    </article>
  );
}

export function HomePage() {
  const acquireModules = PIPELINE_MODULES.filter((m) => m.lane === 'acquire');
  const retainModules = PIPELINE_MODULES.filter((m) => m.lane === 'retain');

  return (
    <div>
      <section
        aria-labelledby="hero-heading"
        className="px-4 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <p className="font-mono text-xs text-ink-muted">
            STEP 1 FOUNDATION SHELL
          </p>
          <p className="font-mono text-xs text-ink-faint">
            BLUEPRINT OPENING SLOT (STEP 2)
          </p>
        </div>

        <div className="mt-8 max-w-[46rem]">
          <h1
            id="hero-heading"
            className="text-[2.25rem] font-semibold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[3.5rem]"
          >
            {SITE_META.heroTitles.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>

          <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-ink-muted sm:text-lg">
            Revenue systems built as deterministic pipelines with bounded AI
            checks across acquisition routing and customer retention signals.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#signal-flow"
              className="interactive-control inline-flex items-center border border-signal bg-signal-soft px-4 py-2.5 text-sm font-medium text-signal"
            >
              Inspect Signal Flow
            </a>
            <Link
              to="/dashboard"
              className="interactive-control inline-flex items-center border border-hairline bg-surface px-4 py-2.5 text-sm font-medium text-ink"
            >
              Command Summary
            </Link>
          </div>
        </div>
      </section>

      <section
        id="signal-flow"
        aria-labelledby="signal-flow-heading"
        className="border-t border-hairline px-4 py-12 sm:px-8 sm:py-16"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs text-signal">SIGNAL FLOW</p>
            <h2
              id="signal-flow-heading"
              className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink"
            >
              Two-lane revenue pipeline
            </h2>
          </div>
          <p className="font-mono text-xs text-ink-faint">
            SVG spine &amp; interactive module widgets ship in Step 3
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-hairline pb-2.5">
              <span className="font-mono text-xs font-medium text-ink">
                01 ACQUIRE LANE
              </span>
              <span className="font-mono text-[11px] text-ink-faint">
                New business routing
              </span>
            </div>
            <div className="space-y-4">
              {acquireModules.map((item) => (
                <ModuleCard key={item.id} item={item} />
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-hairline pb-2.5">
              <span className="font-mono text-xs font-medium text-ink">
                02 RETAIN LANE
              </span>
              <span className="font-mono text-[11px] text-ink-faint">
                Churn &amp; expansion signals
              </span>
            </div>
            <div className="space-y-4">
              {retainModules.map((item) => (
                <ModuleCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        id="production-work"
        aria-labelledby="production-work-heading"
        className="border-t border-hairline px-4 py-12 sm:px-8 sm:py-16"
      >
        <div className="max-w-[64ch]">
          <h2
            id="production-work-heading"
            className="text-2xl font-semibold tracking-[-0.02em] text-ink"
          >
            Production Work
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Sanitized template versions of company systems: invented sample
            data, architecture flow, and owned scope only. No employer names,
            real numbers, or screenshots.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PRODUCTION_WORK.map((study) => (
            <article
              key={study.id}
              className="border border-hairline bg-surface p-5"
            >
              <h3 className="text-base font-semibold text-ink">
                {study.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                {study.ownershipNote}
              </p>
              <p className="mt-4 border-t border-hairline pt-3 font-mono text-xs text-signal/90">
                {study.summaryTodo}
              </p>
              <p className="mt-2 font-mono text-[11px] text-ink-faint">
                {study.flowDiagramTodo}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id="lab"
        aria-labelledby="lab-heading"
        className="border-t border-hairline px-4 py-12 sm:px-8 sm:py-16"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="lab-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-ink"
            >
              Lab
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              Internal tooling and workflow experiments.
            </p>
          </div>
          <Link
            to="/archive"
            className="interactive-control self-start border border-hairline bg-surface px-3 py-1.5 text-xs text-ink-muted hover:text-ink"
          >
            View Earlier Work Archive
          </Link>
        </div>

        <div className="mt-6 grid gap-4">
          {LAB_ITEMS.map((item) => (
            <article
              key={item.id}
              className="border border-hairline bg-surface p-5 sm:p-6"
            >
              <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
              <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-ink-muted">
                {item.logicSummary}
              </p>
              <p className="mt-3 font-mono text-xs text-signal/90">
                {item.detailsTodo}
              </p>
            </article>
          ))}
        </div>
      </section>

      <TypeSpecimen />
    </div>
  );
}
