import { useState } from 'react';
import { CREATIVE_ITEMS } from '../data/portfolio';

export function CreativeSection() {
  const [selectedId, setSelectedId] = useState(CREATIVE_ITEMS[0].id);
  const selectedItem =
    CREATIVE_ITEMS.find((item) => item.id === selectedId) ?? CREATIVE_ITEMS[0];

  return (
    <section
      id="creative"
      aria-labelledby="creative-heading"
      className="relative z-10 mx-auto max-w-[1160px] scroll-mt-24 border-t border-hairline px-4 py-20 sm:px-8 sm:py-24"
    >
      <div data-scroll-reveal className="max-w-[62ch]">
        <div className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-signal-soft px-3 py-1 text-xs font-medium text-signal">
          <span>Creative</span>
        </div>
        <h2
          id="creative-heading"
          className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl"
        >
          Editorial, events &amp; brand design.
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
          Visual systems, print publications, and campaign design alongside GTM
          engineering. Select a piece to inspect its focus and format.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left: Grid of Creative Showcase Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {CREATIVE_ITEMS.map((item) => {
            const active = item.id === selectedItem.id;
            const [c1, c2, c3] = item.palettePreview;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`interactive-control glass-surface group flex flex-col justify-between rounded-2xl p-5 text-left ${
                  active
                    ? 'border-hairline-strong bg-surface-muted'
                    : 'hover:border-hairline-strong'
                }`}
              >
                {/* Clean geometric composition frame ready for design artwork */}
                <div
                  aria-hidden="true"
                  className="relative mb-4 flex h-28 w-full items-center justify-center overflow-hidden rounded-xl border border-hairline"
                  style={{
                    background: `linear-gradient(135deg, ${c3} 0%, ${c1}55 58%, ${c2}66 100%)`,
                  }}
                >
                  <div
                    className="h-14 w-14 rounded-full opacity-75 blur-[1px] transition-transform duration-500 group-hover:scale-110"
                    style={{
                      background: `radial-gradient(circle, ${c2}, ${c1})`,
                    }}
                  />
                  <div className="absolute inset-3 rounded-lg border border-white/15" />
                  <span className="absolute bottom-2 right-2.5 font-mono text-[10px] uppercase tracking-wider text-white/80">
                    {item.category}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    {item.medium}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Focused Creative Inspector Panel */}
        <div
          data-scroll-reveal
          className="glass-surface flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-5"
        >
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-signal">
              {selectedItem.category}
            </span>
            <h3 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
              {selectedItem.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {selectedItem.summary}
            </p>

            <div className="mt-6 rounded-2xl border border-hairline bg-canvas/35 p-4">
              <p className="font-mono text-[11px] text-ink-faint">
                Deliverables &amp; craft
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink">
                {selectedItem.medium}
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4">
            <span className="text-xs text-ink-muted">Visual swatch</span>
            <div className="flex items-center gap-2" aria-hidden="true">
              {selectedItem.palettePreview.map((hex) => (
                <span
                  key={hex}
                  className="h-4 w-4 rounded-full border border-white/25"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
