import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { parsePaletteParam } from '../data/palettes';
import { SITE_META } from '../data/portfolio';
import { journeyPlayer, stageMode } from '../lib/stageMode';
import type { JourneyState } from '../lib/stageMode';
import { SoundToggle } from './SoundToggle';

interface LayoutProps {
  children: ReactNode;
}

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
  const [stagesEnabled, setStagesEnabled] = useState<boolean>(() =>
    stageMode.isEnabled(),
  );

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));
  const paletteQuery = activePalette === '2' ? '' : `?palette=${activePalette}`;

  useEffect(() => {
    document.documentElement.dataset.palette = activePalette;
  }, [activePalette]);

  const [journeyState, setJourneyState] = useState<JourneyState>(() =>
    journeyPlayer.state(),
  );

  useEffect(() => {
    return stageMode.subscribe(setStagesEnabled);
  }, []);

  // Testing shortcut: ?stage=1..4 jumps straight into that stage.
  useEffect(() => {
    const stage = searchParams.get('stage');
    if (!stage) return;
    const fractions: Record<string, number> = {
      '1': 0.20,
      '2': 0.47,
      '3': 0.70,
      '4': 0.90,
    };
    const frac = fractions[stage];
    if (frac === undefined) return;
    stageMode.enableForJourney();
    const t = window.setTimeout(() => {
      const about = document.getElementById('about');
      const end = about
        ? about.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.15
        : document.documentElement.scrollHeight;
      window.scrollTo({ top: end * frac, behavior: 'instant' });
    }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return journeyPlayer.subscribe(setJourneyState);
  }, []);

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

          {/* Upper-Right: Watch the journey (autoplay) + scroll-it-yourself */}
          <div className="glass-surface pointer-events-auto relative flex shrink-0 items-center rounded-full">
            <button
              type="button"
              onClick={() => journeyPlayer.play()}
              aria-label={
                journeyState === 'playing'
                  ? 'Pause the journey'
                  : journeyState === 'paused'
                    ? 'Resume the journey'
                    : 'Watch the journey: it plays itself, no scrolling needed'
              }
              title={
                journeyState === 'playing'
                  ? 'Pause'
                  : journeyState === 'paused'
                    ? 'Resume'
                    : 'Plays itself — no scrolling needed'
              }
              className="group relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-l-full pl-2.5 pr-3 transition-all duration-300 focus-visible:outline-2 sm:pl-3.5"
            >
              <span
                aria-hidden="true"
                className="scroll-animation-play relative flex h-5 w-5 items-center justify-center rounded-full"
              >
                {journeyState === 'playing' ? (
                  <svg viewBox="0 0 10 12" className="h-2.5 w-2.5 fill-current text-[#0A0A0B]" aria-hidden="true">
                    <rect x="1" y="1" width="3" height="10" rx="0.8" />
                    <rect x="6" y="1" width="3" height="10" rx="0.8" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 10 12" className="ml-px h-2.5 w-2.5 fill-current text-[#0A0A0B]" aria-hidden="true">
                    <path d="M1 1.2v9.6c0 .8.9 1.3 1.6.9l7-4.8c.6-.4.6-1.4 0-1.8l-7-4.8C1.9-.1 1 .4 1 1.2Z" />
                  </svg>
                )}
              </span>
              <span className="hidden text-[11px] font-medium tracking-[0.01em] text-ink sm:inline">
                {journeyState === 'playing'
                  ? 'Pause'
                  : journeyState === 'paused'
                    ? 'Resume journey'
                    : 'Watch the journey'}
              </span>
              <span className="text-[11px] font-medium tracking-[0.01em] text-ink sm:hidden">
                {journeyState === 'playing' ? 'Pause' : 'Journey'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                journeyPlayer.stop();
                stageMode.toggle();
              }}
              aria-pressed={stagesEnabled}
              aria-label={
                stagesEnabled
                  ? 'Turn scroll animation off'
                  : 'Scroll the animation yourself'
              }
              title={
                stagesEnabled
                  ? 'Scroll animation on — click to turn off'
                  : 'Scroll it yourself'
              }
              className="group relative inline-flex h-9 cursor-pointer items-center rounded-r-full border-l border-white/10 pl-2.5 pr-3 transition-all duration-300 focus-visible:outline-2"
            >
              <svg
                viewBox="0 0 12 16"
                className={`h-3.5 w-3.5 ${stagesEnabled ? 'text-signal' : 'text-ink-muted group-hover:text-ink'}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 1v14M2.5 4.5 6 1l3.5 3.5M2.5 11.5 6 15l3.5-3.5" />
              </svg>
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
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-ripples.svg"
              alt=""
              aria-hidden="true"
              className="h-8 w-8 rounded-full"
            />
            <p className="text-xs text-ink-muted">
              © {new Date().getFullYear()} {SITE_META.owner}
            </p>
          </div>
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
