import { useEffect, useState } from 'react';
import { CERTIFICATES } from '../data/portfolio';

export function CertificatesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = CERTIFICATES.length;

  useEffect(() => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduced || paused || count <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 3400);

    return () => window.clearInterval(timer);
  }, [paused, count]);

  function getCircularSlotStyle(idx: number) {
    // Circular signed offset around the vertical stack ring
    let offset = (idx - activeIndex + count) % count;
    if (offset > Math.floor(count / 2)) {
      offset -= count;
    }

    if (offset === 0) {
      // Front active card
      return {
        transform: 'translate3d(0, 0px, 0) scale(1)',
        opacity: 1,
        zIndex: 30,
      };
    }

    if (offset === 1) {
      // Upcoming card below: about to move up to the front
      return {
        transform: 'translate3d(0, 62px, 0) scale(0.91)',
        opacity: 0.72,
        zIndex: 20,
      };
    }

    if (offset === -1) {
      // Previous card moving upward & tucking behind
      return {
        transform: 'translate3d(0, -56px, 0) scale(0.88)',
        opacity: 0.45,
        zIndex: 15,
      };
    }

    // Furthest card cycling behind
    return {
      transform: 'translate3d(0, -96px, 0) scale(0.8)',
      opacity: 0.16,
      zIndex: 10,
    };
  }

  return (
    <section
      id="certificates"
      aria-labelledby="certificates-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 border-t border-hairline px-4 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div data-scroll-reveal className="lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
            <span>Certificates &amp; Credentials</span>
          </div>
          <h2
            id="certificates-heading"
            className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl"
          >
            Verified focus &amp; credentials.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
            Cards cycle upward in a continuous circular stack—bringing the next
            credential forward while moving the front card smoothly behind.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + count) % count)
              }
              className="interactive-control inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-4 py-1.5 font-mono text-xs text-ink-muted hover:text-ink"
            >
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
                <path d="M6 9.5V2.5M3 5.5 6 2.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % count)}
              className="interactive-control inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-signal-soft px-4 py-1.5 font-mono text-xs text-signal"
            >
              <span>Next</span>
              <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
                <path d="M6 2.5v7M3 6.5 6 9.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              className="interactive-control rounded-full border border-hairline bg-surface px-3.5 py-1.5 font-mono text-xs text-ink-muted hover:text-ink"
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        {/* 3D Vertical Circular Stack */}
        <div
          className="relative flex min-h-[340px] items-center justify-center sm:min-h-[370px] lg:col-span-7"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="relative h-[250px] w-full max-w-[520px] sm:h-[265px]">
            {CERTIFICATES.map((cert, index) => {
              const slotStyle = getCircularSlotStyle(index);
              const isFront = index === activeIndex;
              return (
                <article
                  key={cert.id}
                  onClick={() => setActiveIndex(index)}
                  style={{
                    transform: slotStyle.transform,
                    opacity: slotStyle.opacity,
                    zIndex: slotStyle.zIndex,
                    transition:
                      'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease',
                  }}
                  className={`metric-card-surface absolute inset-0 cursor-pointer rounded-3xl p-6 sm:p-7 ${
                    isFront
                      ? 'border-hairline-strong shadow-[0_22px_50px_rgba(0,0,0,0.45)]'
                      : 'border-hairline'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[11px] text-signal">
                        0{index + 1} / 0{count}
                      </span>
                      <h3 className="mt-1 text-lg font-semibold tracking-tight text-ink sm:text-xl">
                        {cert.title}
                      </h3>
                    </div>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-signal shadow-[0_0_10px_var(--core-bloom-hot)]" />
                  </div>

                  <p className="mt-2 font-mono text-xs text-ink-muted">
                    {cert.focus}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {cert.highlights.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-hairline bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] text-ink"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <p className="mt-5 border-t border-hairline pt-3 text-[11px] text-ink-faint">
                    {cert.statusNote}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
