import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { AMBIENT_DRIFT_TERMS, BURST_SIGNAL_TAGS } from '../data/heroField';
import type { AmbientSignalTerm } from '../data/heroField';
import type { PaletteId } from '../data/palettes';
import { gsap, registerGsapPlugins } from '../lib/gsap';
import { SpaceStarfield } from './SpaceStarfield';
import type { RouterInteractionState } from './SpaceStarfield';

const LazyObsidianRock3D = lazy(() =>
  import('./ObsidianRock3D').then((m) => ({ default: m.ObsidianRock3D })),
);

interface SignalHeroProps {
  palette: PaletteId;
}

const COSMIC_STAGES = [
  {
    id: 'target',
    num: '01',
    label: 'Target',
    caption: 'Find the right market.',
    tint: 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(14, 165, 233, 0.18), transparent 72%)',
    gridPattern: 'none',
  },
  {
    id: 'qualify',
    num: '02',
    label: 'Qualify',
    caption: 'Deterministic rules block free domains and enforce 2/2 fit criteria.',
    tint: 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(34, 211, 238, 0.22), transparent 72%)',
    gridPattern:
      'linear-gradient(90deg, rgba(34, 211, 238, 0.08) 1px, transparent 1px)',
  },
  {
    id: 'validate',
    num: '03',
    label: 'Validate',
    caption: 'Schema & SQLite number grounding checks guard every AI second opinion.',
    tint: 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(129, 140, 248, 0.22), transparent 72%)',
    gridPattern:
      'linear-gradient(rgba(129, 140, 248, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(129, 140, 248, 0.07) 1px, transparent 1px)',
  },
  {
    id: 'route',
    num: '04',
    label: 'Route & CRM',
    caption: 'Commits to HubSpot as Imported and alerts Slack owners before About.',
    tint: 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(52, 211, 153, 0.22), transparent 72%)',
    gridPattern:
      'radial-gradient(rgba(52, 211, 153, 0.14) 1px, transparent 1px)',
  },
] as const;

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Matches parallax shift of floating chips with the 3 orbital camera shots (0-48%). */
function computeChipParallax(p: number): { x: number; y: number } {
  if (p < 0.15) {
    const t = easeInOutCubic(p / 0.15);
    return { x: 96 * t, y: 12 * t };
  }
  if (p < 0.34) {
    const t = easeInOutCubic((p - 0.15) / 0.19);
    return { x: 96 - 208 * t, y: 12 - 22 * t };
  }
  const t = easeInOutCubic((p - 0.34) / 0.14);
  return { x: -112 * (1 - t * 0.72), y: -10 + 105 * t };
}

function SignalChipIcon({ icon }: { icon: AmbientSignalTerm['icon'] }) {
  switch (icon) {
    case 'pulse':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <path d="M1.5 7h2.4l1.5-4 2.8 8 1.6-4h2.7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chip':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.35" />
          <path d="M5.5 1.5v2M8.5 1.5v2M5.5 10.5v2M8.5 10.5v2M1.5 5.5h2M1.5 8.5h2M10.5 5.5h2M10.5 8.5h2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'target':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="7" cy="7" r="2" fill="currentColor" />
        </svg>
      );
    case 'bolt':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <path d="M7.8 1.5 3.2 7.6h3.5l-.8 4.9 4.9-6.2H7.2l.6-4.8Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case 'layers':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <path d="M2 5.2 7 2.5l5 2.7-5 2.7-5-2.7ZM2 8.2l5 2.7 5-2.7" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
    case 'clock':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M7 4.2v3l2 1.2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'db':
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <ellipse cx="7" cy="3.6" rx="4.2" ry="1.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M2.8 3.6v6.8c0 .9 1.9 1.6 4.2 1.6s4.2-.7 4.2-1.6V3.6M2.8 7c0 .9 1.9 1.6 4.2 1.6s4.2-.7 4.2-1.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 14 14" className="h-3 w-3 shrink-0 text-signal" aria-hidden="true">
          <path d="M7 1.8 8.2 5.8 12.2 7 8.2 8.2 7 12.2 5.8 8.2 1.8 7 5.8 5.8Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function SignalHero({ palette }: SignalHeroProps) {
  const spacerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const ambientLayerRef = useRef<HTMLDivElement>(null);
  const ambientFarParallaxRef = useRef<HTMLDivElement>(null);
  const ambientNearParallaxRef = useRef<HTMLDivElement>(null);
  const openingHudRef = useRef<HTMLDivElement>(null);
  const openingRuleRef = useRef<HTMLSpanElement>(null);
  const stageBackdropRef = useRef<HTMLDivElement>(null);
  const stageHudRef = useRef<HTMLDivElement>(null);
  const stageNumRef = useRef<HTMLSpanElement>(null);
  const stageLabelRef = useRef<HTMLSpanElement>(null);
  const stageCaptionRef = useRef<HTMLParagraphElement>(null);
  const stageBarRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stage0FillRef = useRef<HTMLSpanElement>(null);
  const lastStageIdxRef = useRef(0);
  const shockwaveRef = useRef<HTMLDivElement>(null);
  const emergeArcRef = useRef<SVGPathElement>(null);
  const burstTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ambientTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ambientTlsRef = useRef<gsap.core.Timeline[]>([]);
  const introSettledRef = useRef(false);
  const ambientStartedRef = useRef(false);

  const interactionRef = useRef<RouterInteractionState>({
    inView: true,
    reducedMotion: false,
    isCharging: false,
    charge: 0,
    recoil: 0,
    scrollProgress: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    pointerX: 0,
    pointerY: 0,
  });

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [hasFired, setHasFired] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderHidden, setLoaderHidden] = useState(false);

  const launchAmbientSignals = useCallback(() => {
    if (ambientStartedRef.current || interactionRef.current.reducedMotion) return;
    ambientStartedRef.current = true;
    if (ambientLayerRef.current) {
      const fade = 1 - Math.max(0, Math.min(1, (interactionRef.current.scrollProgress - 0.45) / 0.1));
      ambientLayerRef.current.style.opacity = fade.toFixed(3);
    }
    ambientTlsRef.current.forEach((tl, idx) => {
      tl.delay(idx * 0.14);
      tl.restart(true);
    });
  }, []);

  const handleIntroSettled = useCallback(() => {
    introSettledRef.current = true;
    launchAmbientSignals();
  }, [launchAmbientSignals]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
    window.setTimeout(() => {
      setLoaderHidden(true);
    }, 220);
  }, []);

  const handleSceneError = useCallback(() => {
    setSceneReady(true);
    setLoaderHidden(true);
    handleIntroSettled();
  }, [handleIntroSettled]);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setTimeout(() => {
      setSceneReady(true);
      window.setTimeout(() => {
        setLoaderHidden(true);
      }, 220);
    }, 2200);
    const ambientSafety = window.setTimeout(() => {
      handleIntroSettled();
    }, 8000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(ambientSafety);
    };
  }, [reducedMotion, handleIntroSettled]);

  const triggerSignalBurst = useCallback((intensity: number) => {
    setHasFired(true);
    if (interactionRef.current.reducedMotion) return;

    interactionRef.current.recoil = Math.max(0.65, intensity);

    if (shockwaveRef.current) {
      gsap.killTweensOf(shockwaveRef.current);
      gsap.fromTo(
        shockwaveRef.current,
        { scale: 0.78, opacity: 0.88 },
        {
          scale: 2.6 + intensity * 0.75,
          opacity: 0,
          duration: 1.05,
          ease: 'power3.out',
        },
      );
    }

    const mobileScale = window.innerWidth < 640 ? 0.65 : 1.15;

    burstTagRefs.current.forEach((tagEl, index) => {
      const tag = BURST_SIGNAL_TAGS[index];
      if (!tagEl || !tag) return;

      const rad = (tag.angleDeg * Math.PI) / 180;
      const dist = tag.distancePx * mobileScale * (0.95 + intensity * 0.28);
      const tx = Math.cos(rad) * dist;
      const ty = Math.sin(rad) * dist;

      gsap.killTweensOf(tagEl);
      const tl = gsap.timeline();
      tl.fromTo(
        tagEl,
        { x: tx * 0.14, y: ty * 0.14, scale: 0.75, opacity: 0 },
        {
          x: tx,
          y: ty,
          scale: 1,
          opacity: 0.96,
          duration: 0.72,
          ease: 'power3.out',
          delay: index * 0.03,
        },
      ).to(tagEl, {
        x: tx * 1.45,
        y: ty * 1.45,
        opacity: 0,
        scale: 0.9,
        duration: 1.35,
        ease: 'power2.in',
        delay: 0.55,
      });
    });
  }, []);

  useEffect(() => {
    registerGsapPlugins();

    const spacerEl = spacerRef.current;
    const heroEl = heroRef.current;
    if (!spacerEl || !heroEl) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      interactionRef.current.reducedMotion = true;
      interactionRef.current.scrollProgress = 0;
      setReducedMotion(true);
      if (emergeArcRef.current) {
        emergeArcRef.current.style.strokeDasharray = 'none';
        emergeArcRef.current.style.strokeDashoffset = '0';
      }
      if (ambientFarParallaxRef.current) {
        ambientFarParallaxRef.current.style.transform = 'none';
      }
      if (ambientNearParallaxRef.current) {
        ambientNearParallaxRef.current.style.transform = 'none';
      }
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      interactionRef.current.reducedMotion = false;
      setReducedMotion(false);

      const ctx = gsap.context(() => {
        const arcEl = emergeArcRef.current;
        const arcLen = arcEl ? arcEl.getTotalLength() : 0;

        if (arcEl) {
          arcEl.style.strokeDasharray = `${arcLen}`;
          arcEl.style.strokeDashoffset = `${arcLen}`;
        }

        // Single GSAP ScrollTrigger across ~400vh spacer driving orbital motion -> 3D core vortex plunge -> Apache Tears universe
        gsap.to(interactionRef.current, {
          scrollProgress: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: spacerEl,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1,
            onUpdate: (self) => {
              const p = self.progress;

              // Keep drifting chips visible & parallaxing through orbital shots, then fade cleanly before 3D plunge
              if (ambientLayerRef.current && ambientStartedRef.current) {
                const chipAlpha = 1 - Math.max(0, Math.min(1, (p - 0.44) / 0.08));
                ambientLayerRef.current.style.opacity = chipAlpha.toFixed(3);
              }

              // Opening readout tracks progress then fades out before blackhole breach
              if (openingRuleRef.current) {
                openingRuleRef.current.style.transform = `scaleX(${Math.max(0.06, Math.min(1, p / 0.48)).toFixed(3)})`;
              }
              if (openingHudRef.current) {
                const openFade = 1 - Math.max(0, Math.min(1, (p - 0.42) / 0.1));
                openingHudRef.current.style.opacity = openFade.toFixed(3);
              }

              // Cosmic Pipeline Stage Backdrops & HUD inside Apache Tears universe (0.61 -> 0.99) via refs only
              const stageIn = Math.max(0, Math.min(1, (p - 0.61) / 0.05));
              const stageOut = 1 - Math.max(0, Math.min(1, (p - 0.94) / 0.06));
              const stageAlpha = stageIn * stageOut;
              if (stageBackdropRef.current) {
                stageBackdropRef.current.style.opacity = stageAlpha.toFixed(3);
              }
              if (stageHudRef.current) {
                stageHudRef.current.style.opacity = stageAlpha.toFixed(3);
              }

              // Fill segment 1 progressively during Stage 01 (0.61 -> 0.76)
              if (stage0FillRef.current) {
                const seg1 = Math.max(0, Math.min(1, (p - 0.61) / 0.15));
                stage0FillRef.current.style.transform = `scaleX(${seg1.toFixed(3)})`;
              }

              const nextStageIdx =
                p < 0.77 ? 0 : p < 0.85 ? 1 : p < 0.93 ? 2 : 3;
              if (nextStageIdx !== lastStageIdxRef.current) {
                lastStageIdxRef.current = nextStageIdx;
                const st = COSMIC_STAGES[nextStageIdx] ?? COSMIC_STAGES[0];
                if (stageNumRef.current) stageNumRef.current.textContent = st.num;
                if (stageLabelRef.current) stageLabelRef.current.textContent = st.label;
                if (stageCaptionRef.current) stageCaptionRef.current.textContent = st.caption;
                if (stageBackdropRef.current) {
                  stageBackdropRef.current.style.backgroundImage = `${st.tint}, ${st.gridPattern}`;
                }
                stageBarRefs.current.forEach((barEl, idx) => {
                  if (!barEl || idx === 0) return;
                  barEl.style.background =
                    idx <= nextStageIdx ? 'var(--accent-core)' : 'var(--border-hairline)';
                });
              }

              // Bottom seam bridge connecting cleanly into About
              const rawLine = Math.max(0, Math.min(1, (p - 0.89) / 0.11));
              const lineP = rawLine * rawLine * (3 - 2 * rawLine);
              if (arcEl && arcLen > 0) {
                arcEl.style.strokeDashoffset = `${(arcLen * (1 - lineP)).toFixed(2)}`;
              }
            },
          },
        });

        // Hold ambient chips inside center obsidian until it settles cleanly, then drift continuously
        const halfW = window.innerWidth * 0.46;
        const halfH = window.innerHeight * 0.42;
        ambientTlsRef.current = [];
        introSettledRef.current = false;
        ambientStartedRef.current = false;

        ambientTagRefs.current.forEach((el, idx) => {
          if (!el) return;
          const total = AMBIENT_DRIFT_TERMS.length;
          const angleDeg = (idx / total) * 360 + (idx % 2 === 0 ? 10 : -8);
          const rad = (angleDeg * Math.PI) / 180;
          const startX = Math.cos(rad) * 44;
          const startY = Math.sin(rad) * 40;

          const reachFactor = 0.84 + (idx % 3) * 0.05;
          const endX = Math.cos(rad) * halfW * reachFactor;
          const endY = Math.sin(rad) * halfH * reachFactor;

          const driftDuration = 8.4 + (idx % 4) * 0.9;

          const tl = gsap.timeline({
            repeat: -1,
            paused: true,
          });
          tl.fromTo(
            el,
            {
              x: startX,
              y: startY,
              scale: 0.45,
              opacity: 0,
            },
            {
              x: startX + (endX - startX) * 0.7,
              y: startY + (endY - startY) * 0.7,
              scale: 1,
              opacity: 0.94,
              duration: driftDuration * 0.66,
              ease: 'power1.out',
            },
          ).to(el, {
            x: endX,
            y: endY,
            scale: 0.9,
            opacity: 0,
            duration: driftDuration * 0.34,
            ease: 'power1.in',
          });

          ambientTlsRef.current.push(tl);
        });
      }, spacerEl);

      return () => {
        ambientTlsRef.current = [];
        introSettledRef.current = false;
        ambientStartedRef.current = false;
        ctx.revert();
      };
    });

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          interactionRef.current.inView = entry.isIntersecting;
        }
      },
      { threshold: 0.02 },
    );
    io.observe(spacerEl);

    let rafId = 0;
    let lastTime = performance.now();
    let smoothParallaxP = 0;

    function tick(now: number) {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = interactionRef.current;
      if (s.reducedMotion || !s.inView || document.hidden) return;

      s.pointerX += (s.targetPointerX - s.pointerX) * 0.09;
      s.pointerY += (s.targetPointerY - s.pointerY) * 0.09;

      if (s.isCharging) {
        s.charge = Math.min(1, s.charge + dt * 1.15);
      } else {
        s.charge = Math.max(0, s.charge - dt * 2.2);
      }

      if (s.recoil > 0) {
        s.recoil = Math.max(0, s.recoil - dt * 2.1);
      }

      // Smooth camera-matched parallax shift on near & far chip depth layers through orbital shots
      smoothParallaxP += (s.scrollProgress - smoothParallaxP) * (1 - Math.exp(-9.0 * dt));
      const parallax = computeChipParallax(Math.min(0.48, smoothParallaxP));
      const ptrX = s.pointerX * 16;
      const ptrY = s.pointerY * 12;

      if (ambientFarParallaxRef.current) {
        ambientFarParallaxRef.current.style.transform = `translate3d(${(parallax.x * 0.55 - ptrX * 0.5).toFixed(1)}px, ${(parallax.y * 0.55 - ptrY * 0.5).toFixed(1)}px, 0)`;
      }
      if (ambientNearParallaxRef.current) {
        ambientNearParallaxRef.current.style.transform = `translate3d(${(parallax.x * 1.3 - ptrX * 1.15).toFixed(1)}px, ${(parallax.y * 1.3 - ptrY * 1.15).toFixed(1)}px, 0)`;
      }
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      mm.revert();
    };
  }, []);

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const heroEl = heroRef.current;
    if (!heroEl || interactionRef.current.reducedMotion) return;
    const rect = heroEl.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    interactionRef.current.targetPointerX = Math.max(-1, Math.min(1, nx));
    interactionRef.current.targetPointerY = Math.max(-1, Math.min(1, ny));
  }

  function handlePointerLeave() {
    interactionRef.current.targetPointerX = 0;
    interactionRef.current.targetPointerY = 0;
  }

  function handleCorePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    interactionRef.current.isCharging = true;
  }

  function handleCorePointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!interactionRef.current.isCharging) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const power = Math.max(0.6, interactionRef.current.charge);
    interactionRef.current.isCharging = false;
    triggerSignalBurst(power);
  }

  function handleCorePointerCancel() {
    interactionRef.current.isCharging = false;
  }

  function handleCoreKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) {
        interactionRef.current.isCharging = true;
      }
    }
  }

  function handleCoreKeyUp(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      const power = Math.max(0.65, interactionRef.current.charge);
      interactionRef.current.isCharging = false;
      triggerSignalBurst(power);
    }
  }

  return (
    <div ref={spacerRef} className="relative w-full">
      <section
        ref={heroRef}
        aria-label="Playable Obsidian Signal Core"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="sticky top-0 flex h-[100svh] w-full items-center justify-center overflow-hidden"
      >
        <SpaceStarfield palette={palette} interactionRef={interactionRef} />

        {/* Stage-specific atmospheric backdrop shifting cleanly inside Apache Tears universe */}
        <div
          ref={stageBackdropRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            backgroundImage: `${COSMIC_STAGES[0].tint}, ${COSMIC_STAGES[0].gridPattern}`,
            backgroundSize: '100% 100%, 34px 34px',
            transition: 'background-image 420ms ease',
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />

        {/* Centered subtle ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, var(--core-bloom) 0%, transparent 48%)',
            opacity: 0.26,
          }}
        />

        {/* Sharp 3D WebGL stage (no blur filters, no flat CSS rings) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <Suspense fallback={null}>
            <LazyObsidianRock3D
              palette={palette}
              interactionRef={interactionRef}
              onReady={handleSceneReady}
              onIntroSettled={handleIntroSettled}
              onError={handleSceneError}
            />
          </Suspense>
        </div>

        {/* Smooth Loader Overlay on refresh until 3D Velvet Obsidian renders */}
        {!loaderHidden && !reducedMotion ? (
          <div
            aria-live="polite"
            className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas transition-opacity duration-200 ${
              sceneReady ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <p className="font-mono text-xs tracking-[0.16em] text-ink-muted uppercase">
              Preparing signal core
            </p>
            <div className="mt-3 h-px w-40 overflow-hidden bg-hairline">
              <div
                className="h-full origin-left transition-transform duration-200"
                style={{
                  background: 'var(--accent-core)',
                  transform: sceneReady ? 'scaleX(1)' : 'scaleX(0.38)',
                }}
              />
            </div>
          </div>
        ) : null}

        {/* Continuous drifting GTM signal chips in 2 parallax depth layers */}
        <div
          ref={ambientLayerRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-300"
        >
          <div
            ref={ambientFarParallaxRef}
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-80"
          >
            {AMBIENT_DRIFT_TERMS.map((term, idx) =>
              idx % 2 === 0 ? (
                <span
                  key={term.id}
                  ref={(el) => {
                    ambientTagRefs.current[idx] = el;
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/12 bg-[#060913]/85 px-2.5 py-1 text-[10.5px] font-medium text-[#E6F4FF] shadow-[0_6px_18px_rgba(0,0,0,0.55)]"
                >
                  <SignalChipIcon icon={term.icon} />
                  <span>{term.label}</span>
                </span>
              ) : null,
            )}
          </div>

          <div
            ref={ambientNearParallaxRef}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            {AMBIENT_DRIFT_TERMS.map((term, idx) =>
              idx % 2 === 1 ? (
                <span
                  key={term.id}
                  ref={(el) => {
                    ambientTagRefs.current[idx] = el;
                  }}
                  style={{ opacity: 0 }}
                  className="absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/18 bg-[#060913]/94 px-3 py-1.5 text-[11px] font-medium text-[#F2FAFF] shadow-[0_8px_24px_rgba(0,0,0,0.68)]"
                >
                  <SignalChipIcon icon={term.icon} />
                  <span>{term.label}</span>
                </span>
              ) : null,
            )}
          </div>
        </div>

        {/* Soft radial pulse & burst signal chips centered over the monolith */}
        <div className="relative z-20 flex h-[300px] w-[300px] items-center justify-center sm:h-[380px] sm:w-[380px]">
          <div
            ref={shockwaveRef}
            aria-hidden="true"
            className="pointer-events-none absolute h-[220px] w-[220px] rounded-full opacity-0 sm:h-[260px] sm:w-[260px]"
            style={{
              background:
                'radial-gradient(circle, var(--core-bloom) 0%, transparent 68%)',
            }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            {BURST_SIGNAL_TAGS.map((tag, index) => {
              const rad = (tag.angleDeg * Math.PI) / 180;
              const staticX = Math.cos(rad) * 155;
              const staticY = Math.sin(rad) * 155;
              const showStatic = reducedMotion && hasFired;

              return (
                <span
                  key={tag.id}
                  ref={(el) => {
                    burstTagRefs.current[index] = el;
                  }}
                  style={
                    showStatic
                      ? {
                          transform: `translate3d(${staticX.toFixed(1)}px, ${staticY.toFixed(1)}px, 0)`,
                          opacity: 1,
                        }
                      : { opacity: 0 }
                  }
                  className="glass-surface absolute whitespace-nowrap rounded-full border-hairline-strong px-3.5 py-1 font-mono text-[11px] font-medium text-signal"
                >
                  {tag.label}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onPointerDown={handleCorePointerDown}
            onPointerUp={handleCorePointerUp}
            onPointerCancel={handleCorePointerCancel}
            onKeyDown={handleCoreKeyDown}
            onKeyUp={handleCoreKeyUp}
            aria-label="Interactive 3D Obsidian Monolith: press and hold to fracture and release live GTM signals"
            style={{ touchAction: 'none' }}
            className="relative z-30 h-[250px] w-[250px] cursor-pointer select-none rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-[320px] sm:w-[320px]"
          />
        </div>

        {/* Bottom-left Opening Obsidian & Signal readout */}
        <div
          ref={openingHudRef}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(500px,84vw)] sm:bottom-10 sm:left-10"
        >
          <div className="flex items-center gap-3 font-mono text-xs text-ink-muted">
            <span className="text-signal">00</span>
            <span className="relative h-px w-14 overflow-hidden bg-hairline">
              <span
                ref={openingRuleRef}
                className="absolute inset-0 origin-left"
                style={{
                  background: 'var(--accent-core)',
                  transform: 'scaleX(0.06)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">Opening</span>
          </div>

          <h1 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            Obsidian Signal Core
          </h1>

          <p className="mt-2 max-w-[40ch] text-xs leading-relaxed text-ink-muted sm:text-sm">
            Before revenue systems act, raw market signals gather in darkness.
          </p>
        </div>

        {/* Cosmic Pipeline stage HUD inside Apache Tears universe */}
        <div
          ref={stageHudRef}
          aria-live="polite"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[330px] sm:bottom-10 sm:left-10"
        >
          <div className="glass-surface rounded-2xl border-hairline bg-[#040710]/92 px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.72)]">
            <div className="flex items-center gap-2 font-mono text-[11px] text-signal">
              <span ref={stageNumRef}>{COSMIC_STAGES[0].num}</span>
              <span className="text-ink-faint">—</span>
              <span ref={stageLabelRef} className="uppercase tracking-[0.12em]">
                {COSMIC_STAGES[0].label}
              </span>
            </div>
            <p ref={stageCaptionRef} className="mt-1.5 text-xs leading-relaxed text-ink">
              {COSMIC_STAGES[0].caption}
            </p>
            <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
              {COSMIC_STAGES.map((st, idx) =>
                idx === 0 ? (
                  <span
                    key={st.id}
                    ref={(el) => {
                      stageBarRefs.current[0] = el;
                    }}
                    className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-hairline"
                  >
                    <span
                      ref={stage0FillRef}
                      className="absolute inset-0 origin-left rounded-full"
                      style={{
                        background: 'var(--accent-core)',
                        transform: 'scaleX(0)',
                      }}
                    />
                  </span>
                ) : (
                  <span
                    key={st.id}
                    ref={(el) => {
                      stageBarRefs.current[idx] = el;
                    }}
                    className="h-0.5 flex-1 rounded-full transition-colors duration-300"
                    style={{
                      background: 'var(--border-hairline)',
                    }}
                  />
                ),
              )}
            </div>
          </div>
        </div>

        {/* Bottom seam bridge connecting thin falling tail seamlessly into About */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 top-[84svh] left-1/2 z-20 h-[16svh] w-[360px] -translate-x-1/2 overflow-visible"
        >
          <defs>
            <linearGradient id="heroCurveGrad" x1="50%" y1="0%" x2="20%" y2="100%">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0" />
              <stop offset="35%" stopColor="#22D3EE" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            ref={emergeArcRef}
            d="M150,0 C134,48 118,84 112,120"
            fill="none"
            stroke="url(#heroCurveGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 8px var(--core-bloom))' }}
          />
        </svg>

        {hasFired ? (
          <p className="sr-only" role="status" aria-live="polite">
            Obsidian signal burst emitted live event tags.
          </p>
        ) : null}
      </section>

      {/* Tall 400vh invisible scroll spacer driving orbit shots + blackhole plunge + Apache Tears pipeline flight */}
      {!reducedMotion ? (
        <div aria-hidden="true" className="pointer-events-none h-[400vh] w-full" />
      ) : null}
    </div>
  );
}
