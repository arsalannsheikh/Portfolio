import { useEffect, useRef, useState } from 'react';
import {
  GTM_DISCIPLINE_TABS,
  PIPELINE_MODULES,
} from '../data/portfolio';
import type { GtmDiscipline, PipelineModule } from '../data/portfolio';
import { gsap, registerGsapPlugins } from '../lib/gsap';

interface WorkPipelineSectionProps {
  disciplineFilter: GtmDiscipline;
  onChangeDiscipline: (discipline: GtmDiscipline) => void;
}

function ProjectCaseStudyModal({
  project,
  onClose,
}: {
  project: PipelineModule;
  onClose: () => void;
}) {
  const modalCardRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const workflowTrackRef = useRef<HTMLDivElement>(null);
  const workflowFillRef = useRef<HTMLDivElement>(null);
  const workflowDotRef = useRef<HTMLDivElement>(null);
  const [activeNodeIndex, setActiveNodeIndex] = useState(0);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    registerGsapPlugins();
    const cardEl = modalCardRef.current;
    const scrollerEl = scrollerRef.current;
    const trackEl = workflowTrackRef.current;
    const fillEl = workflowFillRef.current;
    const dotEl = workflowDotRef.current;

    if (!cardEl || !scrollerEl) return;

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    if (reduced) {
      if (fillEl) fillEl.style.transform = 'scaleY(1)';
      if (dotEl) dotEl.style.opacity = '0';
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardEl,
        { opacity: 0, scale: 0.95, y: 18 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.34,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );

      const reveals = scrollerEl.querySelectorAll<HTMLElement>('[data-modal-reveal]');
      reveals.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              scroller: scrollerEl,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          },
        );
      });

      if (trackEl && fillEl) {
        gsap.fromTo(
          fillEl,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: trackEl,
              scroller: scrollerEl,
              start: 'top 82%',
              end: 'bottom 68%',
              scrub: 0.3,
              onUpdate: (self) => {
                const count = project.workflowNodes.length;
                if (count > 0) {
                  setActiveNodeIndex(
                    Math.min(count - 1, Math.floor(self.progress * count)),
                  );
                }
                if (dotEl && trackEl) {
                  const y = self.progress * trackEl.clientHeight;
                  dotEl.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0)`;
                  dotEl.style.opacity =
                    self.progress > 0.02 && self.progress < 0.99 ? '1' : '0';
                }
              },
            },
          },
        );
      }
    }, cardEl);

    return () => ctx.revert();
  }, [project]);

  const hasAnyDocument = Boolean(
    project.documents.liveApp ||
      project.documents.github ||
      project.documents.prd ||
      project.documents.walkthroughVideo,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-project-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={modalCardRef}
        className="glass-surface relative flex max-h-[90svh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl"
      >
        {/* Fixed Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full"
                style={{
                  background: 'var(--accent-core)',
                  boxShadow: '0 0 10px var(--core-bloom-hot)',
                }}
              />
              <h3
                id="modal-project-title"
                className="text-xl font-semibold tracking-tight text-ink sm:text-2xl"
              >
                {project.title}
              </h3>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {project.categoryTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-hairline bg-surface-muted px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted"
                >
                  {tag}
                </span>
              ))}
              <span className="rounded-full border border-hairline-strong bg-signal-soft px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-signal">
                {project.statusLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case study"
            className="interactive-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-muted text-ink-muted hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Scrollable Case-Study Progression Body */}
        <div
          ref={scrollerRef}
          className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-7"
        >
          {/* Problem / Approach / Result Box */}
          <div className="space-y-3.5 rounded-2xl border border-hairline bg-canvas/40 p-4 sm:p-5">
            <div>
              <span className="inline-block rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-400">
                Problem
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                {project.problem}
              </p>
            </div>

            <div className="border-t border-hairline/70 pt-3">
              <span className="inline-block rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                Approach
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                {project.approach}
              </p>
            </div>

            <div className="border-t border-hairline/70 pt-3">
              <span className="inline-block rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                Result
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {project.result}
              </p>
            </div>
          </div>

          {/* Business Value */}
          <div data-modal-reveal>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Business Value
            </h4>
            <div className="mt-2.5 rounded-2xl border border-hairline-strong/40 bg-signal-soft/70 p-4">
              <ul className="space-y-2 text-xs leading-relaxed text-ink sm:text-sm">
                {project.businessValue.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <svg viewBox="0 0 14 14" className="mt-1 h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true">
                      <path d="M7 1.5 8.4 5.6 12.5 7 8.4 8.4 7 12.5 5.6 8.4 1.5 7 5.6 5.6Z" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
                    </svg>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Trade-offs */}
          <div data-modal-reveal>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Trade-Offs
            </h4>
            <div className="mt-2.5 space-y-2.5">
              {project.tradeOffs.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-hairline bg-surface-muted/75 p-4"
                >
                  <p className="flex items-start gap-2 text-xs font-semibold text-ink sm:text-sm">
                    <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true">
                      <path d="M8 2.5v11M3.5 5.5h9M5 13.5h6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    <span>
                      {item.title}.{' '}
                      <span className="font-normal text-ink-muted">
                        {item.detail}
                      </span>
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-ink-faint">
                    Gives up: {item.givesUp}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Animated Signal Walk through Workflow & Tech Stack */}
          <div data-modal-reveal>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
                Workflow Signal Trace &amp; Tech Stack
              </h4>
              <span className="font-mono text-[11px] text-signal">
                Scroll or click node
              </span>
            </div>

            <div
              ref={workflowTrackRef}
              className="relative mt-3 pl-7"
            >
              {/* Static track line */}
              <div
                aria-hidden="true"
                className="absolute bottom-2 left-2.5 top-2 w-0.5 bg-hairline"
              />
              {/* Animated fill line */}
              <div
                ref={workflowFillRef}
                aria-hidden="true"
                className="absolute bottom-2 left-2.5 top-2 w-0.5 origin-top"
                style={{
                  background:
                    'linear-gradient(180deg, var(--signal-from), var(--signal-mid), var(--signal-to))',
                }}
              />
              {/* Traveling luminous dot */}
              <div
                ref={workflowDotRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-[11px] top-0 h-3 w-3 rounded-full opacity-0"
                style={{
                  background: 'var(--accent-core)',
                  boxShadow: '0 0 12px var(--core-bloom-hot)',
                }}
              />

              <div className="space-y-3">
                {project.workflowNodes.map((node, index) => {
                  const isActive = index <= activeNodeIndex;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setActiveNodeIndex(index)}
                      className={`interactive-control relative w-full rounded-2xl border p-3.5 text-left ${
                        index === activeNodeIndex
                          ? 'border-hairline-strong bg-signal-soft'
                          : isActive
                            ? 'border-hairline-strong/40 bg-surface-muted/70'
                            : 'border-hairline bg-surface'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink sm:text-sm">
                          0{index + 1} · {node.label}
                        </span>
                        <span className="rounded-full border border-hairline bg-canvas/50 px-2.5 py-0.5 font-mono text-[10px] text-signal">
                          {node.tech}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {node.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tech Stack chips */}
            <div className="mt-4 flex flex-wrap gap-2">
              {project.stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-hairline bg-surface-muted px-3 py-1 font-mono text-[11px] text-ink-muted"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Documents & Live Endpoints */}
          <div data-modal-reveal className="border-t border-hairline pt-4">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              Documents &amp; Links
            </h4>

            {hasAnyDocument ? (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {project.documents.prd ? (
                  <a
                    href={project.documents.prd}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive-control rounded-full border border-hairline-strong bg-surface-muted px-4 py-2 text-xs font-medium text-ink"
                  >
                    PRD ↗
                  </a>
                ) : null}
                {project.documents.github ? (
                  <a
                    href={project.documents.github}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive-control rounded-full border border-hairline-strong bg-surface-muted px-4 py-2 text-xs font-medium text-ink"
                  >
                    GitHub Repo ↗
                  </a>
                ) : null}
                {project.documents.liveApp ? (
                  <a
                    href={project.documents.liveApp}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive-control rounded-full border border-hairline-strong bg-signal-soft px-4 py-2 text-xs font-medium text-signal shadow-[0_0_18px_var(--core-bloom)]"
                  >
                    Launch Live App ↗
                  </a>
                ) : null}
                {project.documents.walkthroughVideo ? (
                  <a
                    href={project.documents.walkthroughVideo}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive-control rounded-full border border-hairline-strong bg-surface-muted px-4 py-2 text-xs font-medium text-ink"
                  >
                    Walkthrough Video ↗
                  </a>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">
                {project.status === 'template'
                  ? 'Presented as sanitized architecture; internal employer repositories and links are kept private.'
                  : 'Detailed artifacts (PRD, repository, and walkthrough video) are kept private or added as public versions publish.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkPipelineSection({
  disciplineFilter,
  onChangeDiscipline,
}: WorkPipelineSectionProps) {
  const [selectedProject, setSelectedProject] = useState<PipelineModule | null>(
    null,
  );

  const visibleProjects =
    disciplineFilter === 'all'
      ? PIPELINE_MODULES
      : PIPELINE_MODULES.filter((mod) =>
          mod.disciplines.includes(disciplineFilter),
        );

  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 px-4 py-20 sm:px-8 sm:py-28"
    >
      <div id="projects" className="sr-only" />

      {/* Header + Unified Filter Controls */}
      <div
        data-scroll-reveal
        className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
      >
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
            <span>Work</span>
          </div>
          <h2
            id="work-heading"
            className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl"
          >
            GTM Work Pipeline.
          </h2>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-ink-muted sm:text-base">
            Unified production systems, live prototypes, and sanitized workflow
            architectures. Click any project card to expand the interactive case
            study.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter GTM projects by discipline"
          className="flex flex-wrap gap-2"
        >
          {GTM_DISCIPLINE_TABS.map((tab) => {
            const active = disciplineFilter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeDiscipline(tab.id)}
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
      </div>

      {/* Unified Work Project Grid (no Sales/MarkOps/RevOps row split, no Inspect Architecture button) */}
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visibleProjects.map((project) => {
          const isLive =
            project.status === 'live' || project.status === 'prototype';
          return (
            <article
              key={project.id}
              id={`project-${project.id}`}
              data-scroll-reveal
              onClick={() => setSelectedProject(project)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedProject(project);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`Open case study for ${project.title}`}
              className="interactive-control glass-surface group flex cursor-pointer flex-col justify-between rounded-2xl p-6 hover:-translate-y-0.5 hover:border-hairline-strong focus-visible:outline-2"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-ink group-hover:text-signal">
                    {project.title}
                  </h3>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isLive
                        ? 'border-hairline-strong bg-signal-soft text-signal'
                        : 'border-hairline bg-surface-muted text-ink-muted'
                    }`}
                  >
                    {isLive ? (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          background: 'var(--accent-core)',
                          boxShadow: '0 0 8px var(--core-bloom-hot)',
                        }}
                      />
                    ) : null}
                    {project.statusLabel}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {project.summary}
                </p>

                {project.metrics.length > 0 ? (
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-3">
                    {project.metrics.slice(0, 2).map((metric) => (
                      <div key={metric.label}>
                        <dt className="text-[11px] text-ink-faint">
                          {metric.label}
                        </dt>
                        <dd className="mt-0.5 font-mono text-xs tabular-nums text-ink">
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3.5">
                <span className="font-mono text-[11px] text-ink-muted group-hover:text-signal">
                  Open case study →
                </span>

                {project.demoUrl ? (
                  <a
                    href={project.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="interactive-control rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-[11px] font-medium text-signal"
                  >
                    Launch live app ↗
                  </a>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {selectedProject ? (
        <ProjectCaseStudyModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
        />
      ) : null}
    </section>
  );
}
