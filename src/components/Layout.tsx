import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { parsePaletteParam } from '../data/palettes';
import { SITE_META } from '../data/portfolio';
import { SoundToggle } from './SoundToggle';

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
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-3 pt-3 sm:px-7 sm:pt-4">
          {/* Upper-Left: Sculpted Glowing "Arsal" Artistic Wordmark */}
          <Link
            to={`/${paletteQuery}`}
            aria-label="Arsal — Arsalan Sheikh home"
            className="pointer-events-auto group relative flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1"
          >
            <svg
              viewBox="0 0 132 40"
              className="h-7 w-auto sm:h-9"
              aria-hidden="true"
              style={{
                filter:
                  'drop-shadow(0 0 10px var(--core-bloom)) drop-shadow(0 0 20px var(--core-bloom-hot))',
              }}
            >
              <defs>
                <linearGradient id="arsalSignatureGrad" x1="0%" y1="0%" x2="100%" y2="85%">
                  <stop offset="0%" stopColor="var(--metric-num-from)" />
                  <stop offset="50%" stopColor="var(--signal-mid)" />
                  <stop offset="100%" stopColor="var(--signal-to)" />
                </linearGradient>
              </defs>
              {/* Expressive monoline + variable flourish editorial signature for "Arsal" */}
              <path
                d="M10 31 C15 17 22 6 27 6 C30 6 31 19 32 30 M14 22 C21 19 29 18 36 17 M40 29 C41 21 43 16 48 15 C51 14 52 17 52 19 M67 16 C61 13 56 16 56 20 C56 24 67 23 67 27 C67 31 58 32 54 28 M85 17 C79 14 73 18 73 24 C73 29 79 31 84 27 C86 24 87 19 87 15 L86 27 C86 30 90 30 94 25 M103 5 C100 15 98 24 99 29 C100 32 107 29 115 21"
                fill="none"
                stroke="url(#arsalSignatureGrad)"
                strokeWidth="2.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Sweep tail stroke */}
              <path
                d="M12 35 C46 31 86 30 120 33"
                fill="none"
                stroke="url(#arsalSignatureGrad)"
                strokeWidth="1.15"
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

          {/* Center: Floating Pill Navigation */}
          <nav
            aria-label="Primary sections"
            className="pointer-events-auto glass-surface mx-auto flex max-w-[calc(100vw-165px)] items-center gap-0.5 overflow-x-auto rounded-full px-1.5 py-1 sm:max-w-none sm:gap-1 sm:px-2.5 sm:py-1.5"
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

          {/* Upper-Right: Smooth Creative Orbital Eclipse Theme Toggle */}
          <div className="pointer-events-auto flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-pressed={isLight}
              aria-label={
                isLight
                  ? 'Switch to dark space theme'
                  : 'Switch to crisp light theme'
              }
              title="Toggle Dark / Light theme"
              className="glass-surface group relative flex h-9 w-[66px] cursor-pointer items-center rounded-full p-1 transition-all duration-300 hover:border-hairline-strong focus-visible:outline-2"
            >
              {/* Subtle ambient star/sky backdrop inside capsule */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
              >
                <span
                  className="absolute left-2.5 top-2 h-1 w-1 rounded-full transition-opacity duration-300"
                  style={{
                    background: 'var(--accent-core)',
                    opacity: isLight ? 0 : 0.8,
                  }}
                />
                <span
                  className="absolute left-5 bottom-2 h-0.5 w-0.5 rounded-full transition-opacity duration-300"
                  style={{
                    background: '#fff',
                    opacity: isLight ? 0 : 0.65,
                  }}
                />
                <span
                  className="absolute right-2.5 top-2.5 h-1.5 w-3 rounded-full bg-sky-300/60 blur-[1px] transition-opacity duration-300"
                  style={{ opacity: isLight ? 0.9 : 0 }}
                />
              </span>

              {/* Gliding Celestial Body (Obsidian Moon <-> Solar Orb) */}
              <span
                aria-hidden="true"
                className="relative flex h-7 w-7 items-center justify-center rounded-full shadow-md"
                style={{
                  transform: `translate3d(${isLight ? '29px' : '0px'}, 0, 0)`,
                  transition: 'transform 380ms cubic-bezier(0.22, 1.28, 0.36, 1)',
                  background: isLight
                    ? 'radial-gradient(circle at 35% 35%, #FEF08A 0%, #F59E0B 65%, #D97706 100%)'
                    : 'radial-gradient(circle at 35% 35%, #334155 0%, #0B1324 72%, #050912 100%)',
                  boxShadow: isLight
                    ? '0 0 16px rgba(245, 158, 11, 0.7)'
                    : '0 0 14px var(--core-bloom-hot)',
                }}
              >
                {/* Eclipse crescent mask in dark mode; solar corona dots in light mode */}
                {!isLight ? (
                  <span className="h-3.5 w-3.5 translate-x-1 -translate-y-0.5 rounded-full bg-cyan-300/35 blur-[0.5px]" />
                ) : (
                  <span className="h-2.5 w-2.5 rounded-full bg-white/75 blur-[1px]" />
                )}
              </span>
            </button>
          </div>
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

      <SoundToggle />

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
