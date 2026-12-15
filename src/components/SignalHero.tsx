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
    id: 'capture',
    num: '01',
    label: 'Capture',
    caption: 'Inbound forms, pricing visits & Clay batches converge upstream.',
    tint: 'radial-gradient(ellipse 75% 60% at 50% 45%, rgba(59, 130, 246, 0.24), transparent 72%)',
    gridPattern:
      'radial-gradient(rgba(96, 165, 250, 0.16) 1px, transparent 1px)',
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

function ObsidianFallbackRock() {
  return (
    <svg
      viewBox="0 0 220 220"
      aria-hidden="true"
      className="h-[260px] w-[260px] drop-shadow-[0_0_28px_var(--core-bloom)] sm:h-[340px] sm:w-[340px]"
    >
      <polygon
        points="110,16 176,54 190,126 144,198 68,192 28,126 46,54"
        fill="#050811"
        stroke="var(--signal-mid)"
        strokeOpacity="0.6"
        strokeWidth="1.4"
      />
      <polyline
        points="110,16 116,104 190,126"
        fill="none"
        stroke="var(--accent-core)"
        strokeOpacity="0.4"
        strokeWidth="1.1"
      />
    </svg>
  );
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
  const heroRef = useRef<HTMLElement>(null);
  const warpStageRef = useRef<HTMLDivElement>(null);
  const ambientLayerRef = useRef<HTMLDivElement>(null);
  const stageBackdropRef = useRef<HTMLDivElement>(null);
  const stageHudRef = useRef<HTMLDivElement>(null);
  const chargeCircleRef = useRef<SVGCircleElement>(null);
  const shockwaveRef = useRef<HTMLDivElement>(null);
  const emergeArcRef = useRef<SVGPathElement>(null);
  const emergeCometRef = useRef<SVGGElement>(null);
  const burstTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ambientTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const scrollBurstFiredRef = useRef(false);

  const [activeCosmicStage, setActiveCosmicStage] = useState(0);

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

    const heroEl = heroRef.current;
    if (!heroEl) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      interactionRef.current.reducedMotion = true;
      interactionRef.current.scrollProgress = 0;
      setReducedMotion(true);
      if (emergeArcRef.current) {
        emergeArcRef.current.style.strokeDasharray = 'none';
        emergeArcRef.current.style.strokeDashoffset = '0';
      }
      if (emergeCometRef.current) {
        emergeCometRef.current.style.opacity = '0';
      }
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      interactionRef.current.reducedMotion = false;
      setReducedMotion(false);

      const ctx = gsap.context(() => {
        const arcEl = emergeArcRef.current;
        const cometEl = emergeCometRef.current;
        const arcLen = arcEl ? arcEl.getTotalLength() : 0;

        if (arcEl) {
          arcEl.style.strokeDasharray = `${arcLen}`;
          arcEl.style.strokeDashoffset = `${arcLen}`;
        }
        if (cometEl) {
          cometEl.style.opacity = '0';
        }

        // Pin hero cleanly: obsidian space flight -> black-hole plunge -> Apache Tears pipeline stages -> About
        gsap.to(
          {},
          {
            scrollTrigger: {
              trigger: heroEl,
              start: 'top top',
              end: window.innerWidth >= 768 ? '+=210%' : '+=165%',
              pin: true,
              scrub: 0.35,
              anticipatePin: 1,
              onUpdate: (self) => {
                const p = self.progress;
                interactionRef.current.scrollProgress = p;

                // Black-hole warp blur peak during entry (0.30 -> 0.46)
                const wA = Math.max(0, Math.min(1, (p - 0.3) / 0.08));
                const wB = 1 - Math.max(0, Math.min(1, (p - 0.38) / 0.08));
                const warp = wA * wA * (3 - 2 * wA) * (wB * wB * (3 - 2 * wB));
                if (warpStageRef.current) {
                  warpStageRef.current.style.filter =
                    warp > 0.03 ? `blur(${(warp * 5.2).toFixed(1)}px)` : 'none';
                  warpStageRef.current.style.transform =
                    warp > 0.03 ? `scale(${(1 + warp * 0.08).toFixed(4)})` : 'none';
                }

                // Fade ambient drifting GTM cards cleanly before black-hole breach
                if (ambientLayerRef.current) {
                  ambientLayerRef.current.style.opacity = `${Math.max(0, 1 - p * 4.0).toFixed(3)}`;
                }

                // Cosmic Pipeline Stage Backdrops & HUD visibility (p = 0.46 -> 0.98)
                const stageIn = Math.max(0, Math.min(1, (p - 0.46) / 0.08));
                const stageOut = 1 - Math.max(0, Math.min(1, (p - 0.94) / 0.06));
                const stageAlpha = stageIn * stageOut;
                if (stageBackdropRef.current) {
                  stageBackdropRef.current.style.opacity = stageAlpha.toFixed(3);
                }
                if (stageHudRef.current) {
                  stageHudRef.current.style.opacity = stageAlpha.toFixed(3);
                }

                const nextStage =
                  p < 0.61 ? 0 : p < 0.74 ? 1 : p < 0.86 ? 2 : 3;
                setActiveCosmicStage((prev) =>
                  prev === nextStage ? prev : nextStage,
                );

                if (p > 0.2 && !scrollBurstFiredRef.current) {
                  scrollBurstFiredRef.current = true;
                  triggerSignalBurst(1.0);
                } else if (p <= 0.06) {
                  scrollBurstFiredRef.current = false;
                }

                // Short thin handoff line at bottom seam into About (strokeWidth 2.5 matching About)
                const rawLine = Math.max(0, Math.min(1, (p - 0.88) / 0.12));
                const lineP = rawLine * rawLine * (3 - 2 * rawLine);

                if (arcEl && arcLen > 0) {
                  arcEl.style.strokeDashoffset = `${(arcLen * (1 - lineP)).toFixed(2)}`;
                }

                if (cometEl) {
                  cometEl.style.opacity = '0';
                }
              },
            },
          },
        );

        // Pre-seed ambient radial drift across all 360 degrees so viewport is richly populated immediately
        const halfW = window.innerWidth * 0.46;
        const halfH = window.innerHeight * 0.42;

        ambientTagRefs.current.forEach((el, idx) => {
          if (!el) return;
          const total = AMBIENT_DRIFT_TERMS.length;
          const angleDeg = (idx / total) * 360 + (idx % 2 === 0 ? 10 : -8);
          const rad = (angleDeg * Math.PI) / 180;
          const startX = Math.cos(rad) * 68;
          const startY = Math.sin(rad) * 62;

          const reachFactor = 0.84 + (idx % 3) * 0.05;
          const endX = Math.cos(rad) * halfW * reachFactor;
          const endY = Math.sin(rad) * halfH * reachFactor;

          const driftDuration = 8.4 + (idx % 4) * 0.9;

          const tl = gsap.timeline({
            repeat: -1,
          });
          tl.fromTo(
            el,
            {
              x: startX,
              y: startY,
              scale: 0.78,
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

          // Distribute initial phase evenly around loop so ~12+ cards float simultaneously from t=0!
          tl.progress(((idx * 0.618) % 1));
        });
      }, heroEl);

      return () => ctx.revert();
    });

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          interactionRef.current.inView = entry.isIntersecting;
        }
      },
      { threshold: 0.02 },
    );
    io.observe(heroEl);

    let rafId = 0;
    let lastTime = performance.now();
    const circumference = 2 * Math.PI * 136;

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

      if (chargeCircleRef.current) {
        const offset = circumference * (1 - s.charge);
        chargeCircleRef.current.style.strokeDashoffset = offset.toFixed(2);
        chargeCircleRef.current.style.opacity = s.charge > 0.01 ? '1' : '0';
      }
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      mm.revert();
    };
  }, [triggerSignalBurst]);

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
    <section
      ref={heroRef}
      aria-label="Playable Obsidian Signal Core"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex h-[100svh] w-full items-center justify-center overflow-hidden"
    >
      <SpaceStarfield palette={palette} interactionRef={interactionRef} />

      {/* Stage-specific atmospheric backdrop shifting smoothly per cosmic pipeline stage */}
      <div
        ref={stageBackdropRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          backgroundImage: `${COSMIC_STAGES[activeCosmicStage].tint}, ${COSMIC_STAGES[activeCosmicStage].gridPattern}`,
          backgroundSize: '100% 100%, 34px 34px',
          transition: 'background-image 420ms ease',
        }}
        className="pointer-events-none absolute inset-0 z-0"
      />

      {/* Centered subtle halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--core-bloom) 0%, transparent 48%)',
          opacity: 0.26,
        }}
      />

      {/* Full-hero 3D WebGL stage inside warp blur wrapper for black-hole plunge */}
      <div
        ref={warpStageRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-none"
      >
        <Suspense fallback={<ObsidianFallbackRock />}>
          <LazyObsidianRock3D
            palette={palette}
            interactionRef={interactionRef}
          />
        </Suspense>
      </div>

      {/* Continuous slow edge-to-edge drifting & vanishing crisp dark GTM signal pills */}
      <div
        ref={ambientLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
      >
        {AMBIENT_DRIFT_TERMS.map((term, idx) => (
          <span
            key={term.id}
            ref={(el) => {
              ambientTagRefs.current[idx] = el;
            }}
            style={{ opacity: 0 }}
            className="absolute inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#060913]/92 px-3 py-1.5 text-[11px] font-medium text-[#F2FAFF] shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
          >
            <SignalChipIcon icon={term.icon} />
            <span>{term.label}</span>
          </span>
        ))}
      </div>

      {/* Shockwave ring, charge progress ring & burst signal chips centered over the monolith */}
      <div className="relative z-20 flex h-[300px] w-[300px] items-center justify-center sm:h-[380px] sm:w-[380px]">
        <div
          ref={shockwaveRef}
          aria-hidden="true"
          className="pointer-events-none absolute h-[230px] w-[230px] rounded-full border opacity-0 sm:h-[280px] sm:w-[280px]"
          style={{
            borderColor: 'var(--accent-core)',
            boxShadow: '0 0 36px var(--core-bloom-hot)',
          }}
        />

        <svg
          aria-hidden="true"
          viewBox="0 0 296 296"
          className="pointer-events-none absolute h-[290px] w-[290px] -rotate-90 sm:h-[360px] sm:w-[360px]"
        >
          <defs>
            <linearGradient
              id="obsidianChargeGrad"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="var(--signal-from)" />
              <stop offset="50%" stopColor="var(--signal-mid)" />
              <stop offset="100%" stopColor="var(--accent-core)" />
            </linearGradient>
          </defs>
          <circle
            ref={chargeCircleRef}
            cx="148"
            cy="148"
            r="136"
            fill="none"
            stroke="url(#obsidianChargeGrad)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 136}
            strokeDashoffset={2 * Math.PI * 136}
            style={{ opacity: 0 }}
          />
        </svg>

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

        {/* Accessible transparent hit target centered over the 3D Obsidian Monolith */}
        <button
          type="button"
          onPointerDown={handleCorePointerDown}
          onPointerUp={handleCorePointerUp}
          onPointerCancel={handleCorePointerCancel}
          onKeyDown={handleCoreKeyDown}
          onKeyUp={handleCoreKeyUp}
          aria-label="Interactive 3D Obsidian Monolith: press and hold or scroll to fracture and release live GTM signals"
          style={{ touchAction: 'none' }}
          className="relative z-30 h-[250px] w-[250px] cursor-pointer select-none rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-[320px] sm:w-[320px]"
        />
      </div>

      {/* Minimal stage HUD showing active Cosmic Pipeline stage beside the running dot & thin line */}
      <div
        ref={stageHudRef}
        aria-live="polite"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[330px] sm:bottom-10 sm:left-10"
      >
        <div className="glass-surface rounded-2xl border-hairline px-4 py-3">
          <div className="flex items-center gap-2 font-mono text-[11px] text-signal">
            <span>{COSMIC_STAGES[activeCosmicStage].num}</span>
            <span className="h-px w-5 bg-hairline-strong" />
            <span className="uppercase tracking-[0.12em]">
              {COSMIC_STAGES[activeCosmicStage].label}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink">
            {COSMIC_STAGES[activeCosmicStage].caption}
          </p>
          <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
            {COSMIC_STAGES.map((st, idx) => (
              <span
                key={st.id}
                className="h-0.5 flex-1 rounded-full transition-colors duration-300"
                style={{
                  background:
                    idx <= activeCosmicStage
                      ? 'var(--accent-core)'
                      : 'var(--border-hairline)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Bottom seam bridge connecting thin falling tail seamlessly into About (2.5px matching About) */}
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
        <g ref={emergeCometRef} style={{ opacity: 0 }} />
      </svg>

      {hasFired ? (
        <p className="sr-only" role="status" aria-live="polite">
          Obsidian signal burst emitted live event tags.
        </p>
      ) : null}
    </section>
  );
}
