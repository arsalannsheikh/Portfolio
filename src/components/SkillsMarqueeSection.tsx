import { useState } from 'react';
import { SKILL_TOOLS } from '../data/portfolio';
import type { SkillToolItem } from '../data/portfolio';

function SkillPill({
  skill,
  active,
  onInspect,
}: {
  skill: SkillToolItem;
  active: boolean;
  onInspect: (s: SkillToolItem) => void;
}) {
  return (
    <button
      type="button"
      onMouseEnter={() => onInspect(skill)}
      onFocus={() => onInspect(skill)}
      onClick={() => onInspect(skill)}
      className={`interactive-control group relative flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left ${
        active
          ? 'border-hairline-strong bg-signal-soft shadow-[0_0_24px_var(--core-bloom)]'
          : 'border-hairline bg-surface hover:border-hairline-strong'
      }`}
    >
      <div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-ink">{skill.name}</span>
          <span className="rounded-full border border-hairline-strong bg-surface-muted px-2 py-0.5 font-mono text-[10px] text-signal opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            {skill.level} · {skill.levelScore}%
          </span>
        </div>
        <span className="mt-0.5 block font-mono text-[11px] text-ink-muted">
          {skill.domain}
        </span>
      </div>
    </button>
  );
}

export function SkillsMarqueeSection() {
  const [inspectedSkill, setInspectedSkill] = useState<SkillToolItem>(
    SKILL_TOOLS[0],
  );

  // Duplicate list once for seamless infinite right-to-left loop
  const trackItems = [...SKILL_TOOLS, ...SKILL_TOOLS];

  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 border-t border-hairline px-4 py-20 sm:px-8 sm:py-24"
    >
      <div data-scroll-reveal className="max-w-[62ch]">
        <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
          <span>Skills &amp; Tools</span>
        </div>
        <h2
          id="skills-heading"
          className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl"
        >
          Production stack in continuous flow.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
          Point at or select any tool scrolling right-to-left to pause and view
          its proficiency level and role in the stack.
        </p>
      </div>

      {/* Right-to-left marquee band */}
      <div className="marquee-wrapper relative mt-8 overflow-hidden py-2">
        {/* Soft horizontal edge masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-14 sm:block"
          style={{
            background: 'linear-gradient(90deg, var(--bg-canvas), transparent)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-14 sm:block"
          style={{
            background:
              'linear-gradient(270deg, var(--bg-canvas), transparent)',
          }}
        />

        <div className="marquee-track gap-3.5">
          {trackItems.map((skill, idx) => (
            <SkillPill
              key={`${skill.id}-${idx}`}
              skill={skill}
              active={inspectedSkill.id === skill.id}
              onInspect={setInspectedSkill}
            />
          ))}
        </div>
      </div>

      {/* Live Proficiency Readout Bar (works on hover, keyboard focus, and mobile tap) */}
      <div
        aria-live="polite"
        className="glass-surface mt-5 rounded-2xl p-5 sm:flex sm:items-center sm:justify-between sm:gap-6"
      >
        <div className="max-w-[60ch]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-base font-semibold text-ink">
              {inspectedSkill.name}
            </span>
            <span className="rounded-full border border-hairline-strong bg-signal-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-signal">
              {inspectedSkill.level}
            </span>
            <span className="font-mono text-xs text-ink-faint">
              {inspectedSkill.domain}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
            {inspectedSkill.note}
          </p>
        </div>

        <div className="mt-4 w-full shrink-0 sm:mt-0 sm:w-56">
          <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
            <span>Proficiency level</span>
            <span className="tabular-nums text-signal">
              {inspectedSkill.levelScore}%
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-canvas/60">
            <div
              className="h-full origin-left rounded-full transition-transform duration-300"
              style={{
                width: '100%',
                transform: `scaleX(${inspectedSkill.levelScore / 100})`,
                background:
                  'linear-gradient(90deg, var(--signal-from), var(--signal-mid), var(--signal-to))',
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
