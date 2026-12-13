import { Link, useLocation } from 'react-router';

export function NotFoundPage() {
  const location = useLocation();

  return (
    <div className="px-4 py-16 sm:px-8 sm:py-24">
      <div className="max-w-lg border border-hairline bg-surface p-6 sm:p-8">
        <p className="font-mono text-xs text-signal">HTTP 404 / ROUTE NOT FOUND</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
          No pipeline node matches {location.pathname}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          This route does not exist. Return to the main Signal Flow trace or
          open the Command Summary.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/"
            className="interactive-control inline-flex items-center border border-signal bg-signal-soft px-4 py-2 text-sm font-medium text-signal"
          >
            Go to Signal Flow
          </Link>
          <Link
            to="/dashboard"
            className="interactive-control inline-flex items-center border border-hairline bg-surface-muted px-4 py-2 text-sm text-ink"
          >
            Command Summary
          </Link>
        </div>
      </div>
    </div>
  );
}
