import { Link } from 'react-router';
import { ARCHIVE_ITEMS } from '../data/portfolio';

export function ArchivePage() {
  return (
    <div className="px-4 py-10 sm:px-8 sm:py-14">
      <div className="border-b border-hairline pb-6">
        <p className="font-mono text-xs text-signal">/archive</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
          Earlier Work
        </h1>
        <p className="mt-2 max-w-[60ch] text-sm text-ink-muted">
          Marketing and brand projects kept separate from the main GTM systems
          pipeline.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {ARCHIVE_ITEMS.map((item) => (
          <article
            key={item.id}
            className="border border-hairline bg-surface p-5"
          >
            <p className="font-mono text-[11px] text-ink-faint">
              {item.category}
            </p>
            <h2 className="mt-1.5 text-lg font-semibold text-ink">
              {item.title}
            </h2>
            <p className="mt-3 font-mono text-xs text-signal/90">
              {item.summaryTodo}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-8">
        <Link
          to="/"
          className="interactive-control inline-flex items-center border border-hairline bg-surface px-4 py-2 text-sm text-ink"
        >
          Back to Signal Flow
        </Link>
      </div>
    </div>
  );
}
