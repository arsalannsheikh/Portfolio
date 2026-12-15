import { useEffect, useRef, useState } from 'react';
import type {
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { parsePaletteParam } from '../data/palettes';
import { SITE_META } from '../data/portfolio';

interface LayoutProps {
  children: ReactNode;
}

type ThemeMode = 'dark' | 'light';

const PILL_NAV_ITEMS = [
  { label: 'About', hash: '#about' },
  { label: 'Pipeline', hash: '#pipeline' },
  { label: 'Work', hash: '#work' },
  { label: 'Lab', hash: '#lab' },
  { label: 'Creative', hash: '#creative' },
  { label: 'Skills', hash: '#skills' },
] as const;

export function Layout({ children }: LayoutProps) {
  const [agentNoticeOpen, setAgentNoticeOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [pullOffset, setPullOffset] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const pullStartYRef = useRef<number | null>(null);
  const draggedEnoughRef = useRef(false);

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));
  const paletteQuery = activePalette === '2' ? '' : `?palette=${activePalette}`;

  useEffect(() => {
    document.documentElement.dataset.palette = activePalette;
  }, [activePalette]);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.dataset.theme = 'light';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [theme]);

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
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.pathname, location.hash]);

  function toggleThemeWithSnap() {
    setPullOffset(16);
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    window.setTimeout(() => setPullOffset(0), 220);
  }

  function handleLampPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    pullStartYRef.current = event.clientY;
    draggedEnoughRef.current = false;
    setIsPulling(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleLampPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!isPulling || pullStartYRef.current === null) return;
    const dy = Math.max(0, Math.min(26, event.clientY - pullStartYRef.current));
    setPullOffset(dy);
    if (dy >= 12) {
      draggedEnoughRef.current = true;
    }
  }

  function handleLampPointerEnd(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!isPulling) return;
    setIsPulling(false);
    pullStartYRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (draggedEnoughRef.current) {
      setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    }
    setPullOffset(0);
  }

  const isLight = theme === 'light';

  return (
    <div className="flex min-h-svh flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <a href="#work" className="skip-link">
        Skip to projects
      </a>

      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 w-full">
        <div className="mx-auto flex max-w-[1280px] items-start justify-between gap-2 px-3 pt-2.5 sm:px-7 sm:pt-3.5">
          {/* Upper-Left: Interactive Pull-String Lamp Theme Toggle */}
          <div className="pointer-events-auto flex shrink-0 items-start pt-0.5">
            <button
              type="button"
              onClick={() => {
                if (!draggedEnoughRef.current) {
                  toggleThemeWithSnap();
                }
                draggedEnoughRef.current = false;
              }}
              onPointerDown={handleLampPointerDown}
              onPointerMove={handleLampPointerMove}
              onPointerUp={handleLampPointerEnd}
              onPointerCancel={handleLampPointerEnd}
              aria-pressed={isLight}
              aria-label={
                isLight
                  ? 'Pull lamp cord to switch to dark mode'
                  : 'Pull lamp cord to switch to light mode'
              }
              title="Pull or click lamp cord to flip Dark / Light theme"
              className="group relative flex flex-col items-center rounded-b-2xl px-2 pb-2 pt-0.5 text-ink-muted select-none touch-none focus-visible:outline-2"
            >
              {/* Lamp sconce hood & bulb */}
              <span
                className="relative flex flex-col items-center"
                aria-hidden="true"
              >
                <span className="h-2.5 w-0.5 bg-ink-faint/70" />
                <span
                  className="flex h-5 w-8 items-end justify-center rounded-t-full border border-hairline-strong bg-surface-muted transition-shadow duration-300"
                  style={{
                    boxShadow: isLight
                      ? '0 8px 22px rgba(245, 158, 11, 0.42)'
                      : '0 6px 18px var(--core-bloom)',
                  }}
                >
                  <span
                    className="mb-[-4px] h-2.5 w-3 rounded-full transition-all duration-300"
                    style={{
                      background: isLight ? '#F59E0B' : 'var(--accent-core)',
                      boxShadow: isLight
                        ? '0 0 14px rgba(245, 158, 11, 0.9)'
                        : '0 0 12px var(--core-bloom-hot)',
                    }}
                  />
                </span>
              </span>

              {/* Pullable cord + weighted bead */}
              <span
                aria-hidden="true"
                className="flex flex-col items-center"
                style={{
                  transform: `translate3d(0, ${pullOffset}px, 0)`,
                  transition: isPulling
                    ? 'none'
                    : 'transform 340ms cubic-bezier(0.22, 1.4, 0.36, 1)',
                }}
              >
                <span className="h-5 w-px bg-ink-faint/80 group-hover:bg-signal" />
                <span className="h-2.5 w-2.5 rounded-full border border-hairline-strong bg-surface-muted shadow-sm group-hover:scale-110" />
              </span>

              <span className="mt-0.5 hidden font-mono text-[9px] tracking-wider text-ink-faint sm:block">
                {isLight ? 'LIGHT' : 'DARK'}
              </span>
            </button>
          </div>

          {/* Center: Floating Pill Navigation (no Archive or Command tabs) */}
          <nav
            aria-label="Primary sections"
            className="pointer-events-auto glass-surface mx-auto flex max-w-[calc(100vw-132px)] items-center gap-0.5 overflow-x-auto rounded-full px-1.5 py-1 sm:max-w-none sm:gap-1 sm:px-2.5 sm:py-1.5"
            style={{ scrollbarWidth: 'none' }}
          >
            {PILL_NAV_ITEMS.map((item) => {
              const active =
                location.pathname === '/' && location.hash === item.hash;
              return (
                <Link
                  key={item.hash}
                  to={`/${paletteQuery}${item.hash}`}
                  className={`interactive-control shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    active
                      ? 'bg-signal-soft text-signal'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-1 hidden h-4 w-px bg-hairline sm:inline-block"
            />

            <button
              type="button"
              onClick={() => setAgentNoticeOpen((prev) => !prev)}
              aria-expanded={agentNoticeOpen}
              aria-controls="agent-notice"
              className="interactive-control inline-flex shrink-0 items-center gap-1.5 rounded-full bg-signal-soft px-2.5 py-1 text-[11px] font-medium text-signal sm:px-3 sm:py-1.5 sm:text-xs"
            >
              <span>Ask</span>
              <kbd className="hidden font-mono text-[10px] opacity-80 sm:inline">
                ⌘K
              </kbd>
            </button>
          </nav>

          {/* Upper-Right: Artistic Glowing "Arsal" Wordmark Logo */}
          <Link
            to={`/${paletteQuery}`}
            aria-label="Arsal — Arsalan Sheikh home"
            className="pointer-events-auto group relative flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5"
          >
            <svg
              viewBox="0 0 116 36"
              className="h-7 w-auto sm:h-8"
              aria-hidden="true"
              style={{
                filter:
                  'drop-shadow(0 0 10px var(--core-bloom)) drop-shadow(0 0 22px var(--core-bloom-hot))',
              }}
            >
              <defs>
                <linearGradient id="arsalLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--metric-num-from)" />
                  <stop offset="55%" stopColor="var(--signal-mid)" />
                  <stop offset="100%" stopColor="var(--signal-to)" />
                </linearGradient>
              </defs>
              {/* Hand-drawn calligraphic signature strokes for "Arsal" */}
              <path
                d="M11 29 C14 17 20 6 24 6 C27 6 29 18 31 28 M15 21 C20 19 25 18 30 18 M36 27 C37 21 39 16 42 15 C44 14 46 16 47 18 M59 16 C55 14 51 16 51 19 C51 22 60 22 60 25 C60 28 53 29 49 26 M74 16 C70 14 65 17 65 22 C65 26 69 28 73 25 C75 23 76 19 76 16 L76 26 C76 28 79 28 82 24 M89 5 C87 13 85 22 86 26 C87 28 92 27 97 22"
                fill="none"
                stroke="url(#arsalLogoGrad)"
                strokeWidth="2.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Signature underline swash */}
              <path
                d="M16 32 C42 29 74 28 104 30"
                fill="none"
                stroke="url(#arsalLogoGrad)"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </svg>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full transition-transform duration-300 group-hover:scale-125"
              style={{
                background: 'var(--accent-core)',
                boxShadow: '0 0 10px var(--core-bloom-hot)',
              }}
            />
          </Link>
        </div>

        {agentNoticeOpen ? (
          <div
            id="agent-notice"
            role="status"
            className="pointer-events-auto mx-auto mt-2 max-w-[680px] px-4"
          >
            <div className="glass-surface flex items-center justify-between gap-4 rounded-2xl px-4 py-2.5">
              <p className="text-xs text-ink-muted">
                Interactive Q&amp;A assistant is staged for the next milestone.
                Explore the GTM pipeline, expandable project deep-dives, or skills
                below.
              </p>
              <button
                type="button"
                onClick={() => setAgentNoticeOpen(false)}
                className="interactive-control shrink-0 rounded-full border border-hairline px-2.5 py-1 font-mono text-[11px] text-ink-muted hover:text-ink"
              >
                Esc
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="mx-auto w-full flex-1">
        {children}
      </main>

      <footer className="border-t border-hairline bg-canvas/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-ink-muted">
            {SITE_META.owner} — {SITE_META.role}
          </p>
          <div className="flex flex-wrap items-center gap-5 text-xs text-ink-muted">
            <Link to={`/${paletteQuery}#about`} className="hover:text-ink">
              About
            </Link>
            <Link to={`/${paletteQuery}#pipeline`} className="hover:text-ink">
              Pipeline
            </Link>
            <Link to={`/${paletteQuery}#work`} className="hover:text-ink">
              Work
            </Link>
            <Link to={`/${paletteQuery}#lab`} className="hover:text-ink">
              Lab
            </Link>
            <Link to={`/${paletteQuery}#creative`} className="hover:text-ink">
              Creative
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
