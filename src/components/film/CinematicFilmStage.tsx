import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  FILM_CHAPTERS,
  findChapterIndex,
} from '../../data/filmChapters';
import type { PaletteId } from '../../data/palettes';
import { gsap, registerGsapPlugins } from '../../lib/gsap';
import type { FilmScrollState } from './FilmCanvas';

const LazyFilmCanvas = lazy(() =>
  import('./FilmCanvas').then((m) => ({ default: m.FilmCanvas })),
);

interface CinematicFilmStageProps {
  palette: PaletteId;
}

function StaticFilmFallback() {
  return (
    <section
      aria-label="GTM Signal Film Story"
      className="mx-auto max-w-[1160px] px-4 pb-12 pt-28 sm:px-8 sm:pt-32"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
          Signal Pipeline Film
        </h1>
        <a
          href="#work"
          className="interactive-control glass-surface rounded-full px-4 py-2 text-xs font-medium text-signal"
        >
          Skip to projects ↓
        </a>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {FILM_CHAPTERS.map((ch) => (
          <article
            key={ch.code}
            className="glass-surface overflow-hidden rounded-3xl p-6 sm:p-7"
          >
            {/* Static SVG Poster Illustration */}
            <div
              aria-hidden="true"
              className="relative mb-5 flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-hairline"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${ch.accentHex}38 0%, #050912 76%)`,
              }}
            >
              {ch.index === 0 ? (
                <svg viewBox="0 0 180 140" className="h-32 w-40">
                  <defs>
                    <radialGradient id="staticObsGrad" cx="42%" cy="36%" r="58%">
                      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.6" />
                      <stop offset="55%" stopColor="#120624" />
                      <stop offset="100%" stopColor="#020106" />
                    </radialGradient>
                  </defs>
                  <ellipse
                    cx="90"
                    cy="70"
                    rx="48"
                    ry="44"
                    fill="url(#staticObsGrad)"
                    stroke="#C084FC"
                    strokeOpacity="0.7"
                    strokeWidth="1.5"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 180 140" className="h-32 w-40">
                  <rect
                    x="56"
                    y="36"
                    width="68"
                    height="68"
                    rx="10"
                    fill={ch.accentHex}
                    fillOpacity="0.16"
                    stroke={ch.accentHex}
                    strokeWidth="1.5"
                  />
                  <line
                    x1="12"
                    y1="70"
                    x2="168"
                    y2="70"
                    stroke={ch.accentHex}
                    strokeOpacity="0.45"
                    strokeDasharray="4 4"
                  />
                </svg>
              )}
              <span className="absolute left-3.5 top-3 font-mono text-[11px] text-ink-muted">
                {ch.code} / 05
              </span>
            </div>

            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-signal">
              {ch.code} · {ch.label}
            </p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              {ch.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {ch.line}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CinematicFilmStage({ palette }: CinematicFilmStageProps) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const canvasLayerRef = useRef<HTMLDivElement>(null);
  const hudWrapperRef = useRef<HTMLDivElement>(null);

  const counterNowRef = useRef<HTMLSpanElement>(null);
  const chNumRef = useRef<HTMLSpanElement>(null);
  const chLabelRef = useRef<HTMLSpanElement>(null);
  const chTitleRef = useRef<HTMLHeadingElement>(null);
  const chLineRef = useRef<HTMLParagraphElement>(null);
  const ruleFillRef = useRef<HTMLSpanElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);
  const railDotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastChapterRef = useRef<number>(-1);

  const scrollStateRef = useRef<FilmScrollState>({
    targetP: 0,
    smoothP: 0,
    reducedMotion: false,
  });

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderHidden, setLoaderHidden] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    function onChange() {
      setReducedMotion(mq.matches);
      scrollStateRef.current.reducedMotion = mq.matches;
    }
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleCanvasReady = useCallback(() => {
    setSceneReady(true);
    window.setTimeout(() => {
      setLoaderHidden(true);
    }, 450);
  }, []);

  const handleWebglError = useCallback(() => {
    setWebglFailed(true);
    setLoaderHidden(true);
  }, []);

  // Fallback timer in case WebGL takes long to mount
  useEffect(() => {
    if (reducedMotion || webglFailed) return;
    const timer = window.setTimeout(() => {
      setLoaderHidden(true);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, webglFailed]);

  useEffect(() => {
    if (reducedMotion || webglFailed) return;

    registerGsapPlugins();
    const spacerEl = spacerRef.current;
    if (!spacerEl) return;

    function syncOverlayFromProgress(p: number) {
      const idx = findChapterIndex(p);
      const ch = FILM_CHAPTERS[idx] ?? FILM_CHAPTERS[0];

      // Progress within the active chapter for the sweeping 1px accent rule
      const span = Math.max(0.01, ch.pEnd - ch.pStart);
      const localP = Math.max(0, Math.min(1, (p - ch.pStart) / span));
      if (ruleFillRef.current) {
        ruleFillRef.current.style.transform = `scaleX(${localP.toFixed(3)})`;
      }

      if (scrollCueRef.current) {
        scrollCueRef.current.style.opacity = `${Math.max(0, 1 - p * 28).toFixed(3)}`;
      }

      // Fade fixed film canvas & HUD cleanly out once scrolling past 1100vh into normal sections
      const exitFade = 1 - Math.max(0, Math.min(1, (p - 0.94) / 0.06));
      if (canvasLayerRef.current) {
        canvasLayerRef.current.style.opacity = exitFade.toFixed(3);
      }
      if (hudWrapperRef.current) {
        hudWrapperRef.current.style.opacity = exitFade.toFixed(3);
      }

      if (lastChapterRef.current !== idx) {
        lastChapterRef.current = idx;
        if (counterNowRef.current) counterNowRef.current.textContent = ch.code;
        if (chNumRef.current) chNumRef.current.textContent = ch.code;
        if (chLabelRef.current) chLabelRef.current.textContent = ch.label;
        if (chTitleRef.current) chTitleRef.current.textContent = ch.title;
        if (chLineRef.current) chLineRef.current.textContent = ch.line;

        railDotRefs.current.forEach((dotEl, dotIdx) => {
          if (!dotEl) return;
          dotEl.dataset.active = dotIdx === idx ? 'true' : 'false';
        });
      }
    }

    syncOverlayFromProgress(0);

    const ctx = gsap.context(() => {
      gsap.to(
        {},
        {
          scrollTrigger: {
            trigger: spacerEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1,
            onUpdate: (self) => {
              const p = self.progress;
              scrollStateRef.current.targetP = p;
              syncOverlayFromProgress(p);
            },
          },
        },
      );
    }, spacerEl);

    return () => ctx.revert();
  }, [reducedMotion, webglFailed]);

  function jumpToChapter(pTarget: number) {
    const spacerEl = spacerRef.current;
    if (!spacerEl) return;
    const rect = spacerEl.getBoundingClientRect();
    const spacerTop = window.scrollY + rect.top;
    const travel = Math.max(1, spacerEl.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: spacerTop + travel * Math.min(0.99, pTarget + 0.015),
      behavior: 'smooth',
    });
  }

  if (reducedMotion || webglFailed) {
    return <StaticFilmFallback />;
  }

  return (
    <>
      {/* Fixed full-screen WebGL Canvas behind everything */}
      <div
        ref={canvasLayerRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-screen w-screen"
      >
        <Suspense fallback={null}>
          <LazyFilmCanvas
            palette={palette}
            scrollStateRef={scrollStateRef}
            onReady={handleCanvasReady}
            onWebglError={handleWebglError}
          />
        </Suspense>
      </div>

      {/* Fixed Minimal Cinematic HUD Overlay */}
      <div
        ref={hudWrapperRef}
        className="pointer-events-none fixed inset-0 z-30"
      >
        {/* Top-center chapter counter (positioned cleanly beneath centered pill navbar) */}
        <div className="absolute left-1/2 top-[68px] -translate-x-1/2 sm:top-[76px]">
          <div className="font-mono text-xs tracking-wider text-ink-muted">
            <span ref={counterNowRef} className="text-ink">
              00
            </span>
            <span className="mx-1.5 opacity-45">/</span>
            <span>05</span>
          </div>
        </div>

        {/* Bottom-left chapter readout */}
        <div className="absolute bottom-8 left-4 max-w-[min(560px,84vw)] sm:bottom-11 sm:left-10">
          <div className="flex items-center gap-3 font-mono text-xs text-ink-muted">
            <span ref={chNumRef} className="text-signal">
              00
            </span>
            <span className="relative h-px w-14 overflow-hidden bg-hairline">
              <span
                ref={ruleFillRef}
                className="absolute inset-0 origin-left"
                style={{
                  background: 'var(--accent-core)',
                  transform: 'scaleX(0)',
                }}
              />
            </span>
            <span ref={chLabelRef} className="uppercase tracking-[0.12em]">
              {FILM_CHAPTERS[0].label}
            </span>
          </div>

          <h1
            ref={chTitleRef}
            className="mt-3 text-3xl font-light tracking-[-0.03em] leading-[1.04] text-ink sm:text-5xl"
          >
            {FILM_CHAPTERS[0].title}
          </h1>

          <p
            ref={chLineRef}
            className="mt-2.5 max-w-[42ch] text-sm leading-relaxed text-ink-muted sm:text-base"
          >
            {FILM_CHAPTERS[0].line}
          </p>
        </div>

        {/* Right edge chapter navigation rail */}
        <nav
          aria-label="Film chapters"
          className="pointer-events-auto absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-3 sm:right-7"
        >
          {FILM_CHAPTERS.map((ch) => (
            <button
              key={ch.code}
              ref={(el) => {
                railDotRefs.current[ch.index] = el;
              }}
              type="button"
              data-active={ch.index === 0 ? 'true' : 'false'}
              onClick={() => jumpToChapter(ch.pStart)}
              aria-label={`Jump to ${ch.code} ${ch.title}`}
              title={`${ch.code} · ${ch.title}`}
              className="group relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-ink-faint transition-all duration-300 group-hover:scale-125 group-hover:bg-ink group-data-[active=true]:h-2.5 group-data-[active=true]:w-2.5 group-data-[active=true]:bg-signal group-data-[active=true]:shadow-[0_0_10px_var(--core-bloom-hot)]" />
            </button>
          ))}
        </nav>

        {/* Subtle vertical scroll cue */}
        <div
          ref={scrollCueRef}
          aria-hidden="true"
          className="absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 transition-opacity duration-300"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">
            Scroll
          </span>
          <span className="relative h-8 w-px overflow-hidden bg-hairline">
            <span
              className="absolute inset-x-0 top-0 h-3.5 animate-pulse"
              style={{ background: 'var(--accent-core)' }}
            />
          </span>
        </div>
      </div>

      {/* Smooth Loader Overlay */}
      {!loaderHidden ? (
        <div
          aria-live="polite"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas transition-opacity duration-500 ${
            sceneReady ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <p className="font-mono text-xs tracking-[0.14em] text-ink-muted uppercase">
            Preparing 3D stage
          </p>
          <div className="mt-3 h-px w-44 overflow-hidden bg-hairline">
            <div
              className="h-full origin-left transition-transform duration-500"
              style={{
                background: 'var(--accent-core)',
                transform: sceneReady ? 'scaleX(1)' : 'scaleX(0.45)',
              }}
            />
          </div>
          <p className="mt-2 font-mono text-[11px] text-ink-faint">
            {sceneReady ? '100' : '045'}
          </p>
        </div>
      ) : null}

      {/* Tall 1100vh Invisible Scroll Spacer driving GSAP ScrollTrigger scrub: 1 */}
      <div
        ref={spacerRef}
        aria-hidden="true"
        className="relative h-[1100vh] w-full pointer-events-none"
      />
    </>
  );
}
