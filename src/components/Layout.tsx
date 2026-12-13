import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { SITE_META } from '../data/portfolio';

interface LayoutProps {
  children: ReactNode;
}

const NAV_ITEMS = [
  { label: 'Signal Flow', to: '/' },
  { label: 'Production', to: '/#production-work', isAnchor: true },
  { label: 'Command', to: '/dashboard' },
  { label: 'Archive', to: '/archive' },
] as const;

export function Layout({ children }: LayoutProps) {
  const [agentNoticeOpen, setAgentNoticeOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setAgentNoticeOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setAgentNoticeOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return;
    }

    const targetId = location.hash.slice(1);
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'auto' });
    }
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-svh flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/92 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-ink"
            >
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full bg-signal"
              />
              <span>{SITE_META.owner}</span>
            </Link>
            <span
              className="hidden sm:inline-block border-l border-hairline pl-3 font-mono text-xs text-ink-faint"
              title={SITE_META.domainNote}
            >
              {SITE_META.domainPlaceholder} (placeholder)
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-5">
            <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
              {NAV_ITEMS.map((item) => {
                if ('isAnchor' in item && item.isAnchor) {
                  const active =
                    location.pathname === '/' &&
                    location.hash === '#production-work';
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`interactive-control rounded px-2 py-1.5 text-xs sm:text-sm ${
                        active
                          ? 'text-signal'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                }

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => {
                      const isHomeWithoutProductionHash =
                        item.to === '/' &&
                        isActive &&
                        location.hash !== '#production-work';
                      const active =
                        item.to === '/' ? isHomeWithoutProductionHash : isActive;
                      return `interactive-control rounded px-2 py-1.5 text-xs sm:text-sm ${
                        active
                          ? 'text-signal'
                          : 'text-ink-muted hover:text-ink'
                      }`;
                    }}
                  >
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setAgentNoticeOpen((prev) => !prev)}
              aria-expanded={agentNoticeOpen}
              aria-controls="agent-step1-notice"
              className="interactive-control inline-flex items-center gap-2 rounded border border-hairline bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <span>Ask</span>
              <kbd className="font-mono text-[11px] text-ink-muted">⌘K</kbd>
            </button>
          </div>
        </div>

        {agentNoticeOpen ? (
          <div
            id="agent-step1-notice"
            role="status"
            className="border-t border-hairline bg-surface"
          >
            <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
              <p className="font-mono text-xs text-ink-muted">
                <span className="text-signal">STEP 5 PLACEHOLDER:</span> AI Agent
                drawer and <code className="text-ink">/api/agent</code> Worker
                will be wired in Step 5.
              </p>
              <button
                type="button"
                onClick={() => setAgentNoticeOpen(false)}
                className="interactive-control shrink-0 rounded border border-hairline px-2 py-1 font-mono text-[11px] text-ink-muted hover:text-ink"
              >
                Esc
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1160px] flex-1 border-x border-hairline/70"
      >
        {children}
      </main>

      <footer className="border-t border-hairline bg-canvas">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="text-xs text-ink-muted">
              {SITE_META.owner} — {SITE_META.role}
            </p>
            <p className="font-mono text-[11px] text-ink-faint">
              {SITE_META.domainPlaceholder} ({SITE_META.domainNote})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
            <Link to="/" className="hover:text-ink">
              Signal Flow
            </Link>
            <Link to="/dashboard" className="hover:text-ink">
              Command Summary
            </Link>
            <Link to="/archive" className="hover:text-ink">
              Earlier Work
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
