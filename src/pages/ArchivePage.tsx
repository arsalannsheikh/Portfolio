import { Link, useSearchParams } from 'react-router';
import { parsePaletteParam } from '../data/palettes';
import { CREATIVE_ITEMS } from '../data/portfolio';

export function ArchivePage() {
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));
  const paletteQuery = activePalette === '2' ? '' : `?palette=${activePalette}`;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28">
      <div className="border-b border-hairline pb-8">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
          Earlier Work
        </h1>
        <p className="mt-2.5 max-w-[58ch] text-sm leading-relaxed text-ink-muted sm:text-base">
          Marketing and brand projects kept separate from revenue systems
          engineering.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {CREATIVE_ITEMS.map((item) => (
          <article key={item.id} className="glass-surface rounded-2xl p-6">
            <p className="text-xs text-ink-faint">{item.category}</p>
            <h2 className="mt-1.5 text-lg font-semibold text-ink">
              {item.title}
            </h2>
          </article>
        ))}
      </div>

      <div className="mt-12">
        <Link
          to={`/${paletteQuery}`}
          className="interactive-control glass-surface inline-flex items-center rounded-full px-4 py-2 text-sm text-ink"
        >
          Back to Signal Core
        </Link>
      </div>
    </div>
  );
}
