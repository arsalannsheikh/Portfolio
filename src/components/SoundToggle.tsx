import { useEffect, useState } from 'react';
import { spaceAudio } from '../lib/spaceAudio';

const BAR_HEIGHTS = [0.55, 1.0, 0.72, 0.88] as const;

export function SoundToggle() {
  const [enabled, setEnabled] = useState<boolean>(() => spaceAudio.isEnabled());

  useEffect(() => {
    return spaceAudio.subscribe(setEnabled);
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        void spaceAudio.toggle();
      }}
      aria-pressed={enabled}
      aria-label={
        enabled
          ? 'Turn ambient space soundtrack off'
          : 'Turn ambient space soundtrack on'
      }
      title={enabled ? 'Turn sound off' : 'Turn sound on'}
      className="glass-surface group fixed right-4 bottom-7 z-40 inline-flex cursor-pointer items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-ink shadow-[0_8px_28px_rgba(0,0,0,0.55)] transition-colors duration-200 hover:border-hairline-strong focus-visible:outline-2 sm:right-10 sm:bottom-10"
    >
      <span
        aria-hidden="true"
        className="flex h-3.5 items-end gap-[2.5px]"
      >
        {BAR_HEIGHTS.map((peak, idx) => (
          <span
            key={idx}
            className={`w-[2px] origin-bottom rounded-full transition-transform duration-300 ${
              enabled
                ? 'animate-pulse bg-signal motion-reduce:animate-none'
                : 'bg-ink-muted/60'
            }`}
            style={{
              height: '13px',
              transform: enabled ? `scaleY(${peak})` : 'scaleY(0.24)',
              animationDelay: `${idx * 140}ms`,
              animationDuration: `${900 + idx * 180}ms`,
            }}
          />
        ))}
      </span>

      <span className="font-mono text-[11px] tracking-[0.06em] text-ink-muted transition-colors group-hover:text-ink">
        Sound{' '}
        <span className={enabled ? 'text-signal' : 'text-ink-faint'}>
          {enabled ? 'on' : 'off'}
        </span>
      </span>
    </button>
  );
}
