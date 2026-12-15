import { Link, useLocation, useSearchParams } from 'react-router';
import { parsePaletteParam } from '../data/palettes';

export function NotFoundPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));
  const paletteQuery = activePalette === '2' ? '' : `?palette=${activePalette}`;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-20 pt-28 sm:px-8 sm:pb-28 sm:pt-32">
      <div className="glass-surface max-w-lg rounded-2xl p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          No route matches{' '}
          <code className="font-mono text-ink">{location.pathname}</code>. Return
          to the Signal Core or open Command Summary.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to={`/${paletteQuery}`}
            className="interactive-control inline-flex items-center rounded-full bg-ink px-4 py-2 text-sm font-medium text-canvas"
          >
            Go to Signal Core
          </Link>
          <Link
            to={`/dashboard${paletteQuery}`}
            className="interactive-control glass-surface inline-flex items-center rounded-full px-4 py-2 text-sm text-ink"
          >
            Command Summary
          </Link>
        </div>
      </div>
    </div>
  );
}
