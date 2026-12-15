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

function ObsidianFallbackRock() {
  return (
    <svg
      viewBox="0 0 180 180"
      aria-hidden="true"
      className="h-full w-full drop-shadow-[0_0_24px_var(--core-bloom)]"
    >
      <polygon
        points="90,14 144,44 156,104 118,162 56,158 24,104 38,44"
        fill="#070B14"
        stroke="var(--signal-mid)"
        strokeWidth="1.4"
      />
      <polyline
        points="90,14 96,86 156,104"
        fill="none"
        stroke="var(--accent-core)"
        strokeOpacity="0.5"
        strokeWidth="1.1"
      />
      <polyline
        points="24,104 96,86 56,158"
        fill="none"
        stroke="var(--signal-from)"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
    </svg>
  );
}

export function SignalHero({ palette }: SignalHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const rockWrapRef = useRef<HTMLDivElement>(null);
  const chargeCircleRef = useRef<SVGCircleElement>(null);
  const shockwaveRef = useRef<HTMLDivElement>(null);
  const emergeArcRef = useRef<SVGPathElement>(null);
  const emergeBallRef = useRef<SVGCircleElement>(null);
  const burstTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ambientTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const scrollBurstFiredRef = useRef(false);

  const interactionRef = useRef<RouterInteractionState>({
    inView: true,
    reducedMotion: false,
    isCharging: false,
    charge: 0,
    recoil: 0,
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
        { scale: 0.78, opacity: 0.92 },
        {
          scale: 2.35 + intensity * 0.65,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.out',
        },
      );
    }

    const mobileScale = window.innerWidth < 640 ? 0.62 : 1;

    burstTagRefs.current.forEach((tagEl, index) => {
      const tag = BURST_SIGNAL_TAGS[index];
      if (!tagEl || !tag) return;

      const rad = (tag.angleDeg * Math.PI) / 180;
      const dist = tag.distancePx * mobileScale * (0.9 + intensity * 0.25);
      const tx = Math.cos(rad) * dist;
      const ty = Math.sin(rad) * dist;

      gsap.killTweensOf(tagEl);
      const tl = gsap.timeline();
      tl.fromTo(
        tagEl,
        { x: tx * 0.16, y: ty * 0.16, scale: 0.72, opacity: 0 },
        {
          x: tx,
          y: ty,
          scale: 1,
          opacity: 1,
          duration: 0.45,
          ease: 'power3.out',
          delay: index * 0.022,
        },
      ).to(tagEl, {
        x: tx * 1.18,
        y: ty * 1.18 + 10,
        opacity: 0,
        scale: 0.9,
        duration: 0.65,
        ease: 'power2.in',
        delay: 0.62,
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
      setReducedMotion(true);
      if (emergeArcRef.current) {
        emergeArcRef.current.style.strokeDasharray = 'none';
        emergeArcRef.current.style.strokeDashoffset = '0';
      }
      if (emergeBallRef.current) {
        emergeBallRef.current.style.opacity = '0';
      }
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      interactionRef.current.reducedMotion = false;
      setReducedMotion(false);

      const ctx = gsap.context(() => {
        // Scroll-triggered Obsidian Rock burst + curved emergence signal dot & line
        const arcEl = emergeArcRef.current;
        const ballEl = emergeBallRef.current;
        if (arcEl) {
          const arcLen = arcEl.getTotalLength();
          arcEl.style.strokeDasharray = `${arcLen}`;
          arcEl.style.strokeDashoffset = `${arcLen}`;
          if (ballEl) ballEl.style.opacity = '0';

          gsap.to(arcEl, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: heroEl,
              start: '8% top',
              end: 'bottom top',
              scrub: 0.4,
              onUpdate: (self) => {
                if (self.progress > 0.035 && !scrollBurstFiredRef.current) {
                  scrollBurstFiredRef.current = true;
                  triggerSignalBurst(0.95);
                } else if (self.progress <= 0.01) {
                  scrollBurstFiredRef.current = false;
                }

                if (ballEl) {
                  if (self.progress > 0.01 && self.progress < 0.99) {
                    const pt = arcEl.getPointAtLength(self.progress * arcLen);
                    ballEl.setAttribute('cx', pt.x.toFixed(1));
                    ballEl.setAttribute('cy', pt.y.toFixed(1));
                    ballEl.style.opacity = '1';
                  } else {
                    ballEl.style.opacity = '0';
                  }
                }
              },
            },
          });
        }

        // Ambient continuous jargon emission drifting outward and vanishing
        const mobileFactor = window.innerWidth < 640 ? 0.65 : 1;
        ambientTagRefs.current.forEach((el, idx) => {
          if (!el) return;
          const angleDeg = -165 + idx * 31;
          const rad = (angleDeg * Math.PI) / 180;
          const startDist = 42 * mobileFactor;
          const endDist = (165 + (idx % 3) * 32) * mobileFactor;

          const tl = gsap.timeline({
            repeat: -1,
            delay: idx * 0.58,
            repeatDelay: 0.75,
          });
          tl.fromTo(
            el,
            {
              x: Math.cos(rad) * startDist,
              y: Math.sin(rad) * startDist,
              scale: 0.72,
              opacity: 0,
            },
            {
              x: Math.cos(rad) * (endDist * 0.62),
              y: Math.sin(rad) * (endDist * 0.62),
              scale: 1,
              opacity: 0.76,
              duration: 1.4,
              ease: 'power1.out',
            },
          ).to(el, {
            x: Math.cos(rad) * endDist,
            y: Math.sin(rad) * endDist,
            scale: 0.88,
            opacity: 0,
            duration: 1.5,
            ease: 'power1.in',
          });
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
    const circumference = 2 * Math.PI * 102;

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

      if (rockWrapRef.current) {
        const rockScale = 1 - s.charge * 0.06 + s.recoil * 0.08;
        rockWrapRef.current.style.transform = `scale(${rockScale.toFixed(4)})`;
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
      className="relative flex h-[100svh] w-full flex-col items-center justify-center overflow-hidden px-4 pt-16"
    >
      <SpaceStarfield palette={palette} interactionRef={interactionRef} />

      {/* Centered Obsidian halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--core-bloom) 0%, transparent 46%)',
          opacity: 0.34,
        }}
      />

      {/* Minimal visitor orientation above the obsidian monolith */}
      <div className="relative z-20 mb-4 text-center">
        <p className="text-sm font-medium tracking-tight text-ink">
          Arsalan Sheikh — GTM Engineer
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Press &amp; hold the obsidian core, or scroll to burst live signals
        </p>
      </div>

      {/* Centered Interactive 3D Obsidian Rock + Ambient & Burst Jargon Emitters */}
      <div className="relative z-10 flex h-[270px] w-[270px] items-center justify-center sm:h-[320px] sm:w-[320px]">
        {/* Shockwave aura */}
        <div
          ref={shockwaveRef}
          aria-hidden="true"
          className="pointer-events-none absolute h-[196px] w-[196px] rounded-full border opacity-0 sm:h-[228px] sm:w-[228px]"
          style={{
            borderColor: 'var(--accent-core)',
            boxShadow: '0 0 32px var(--core-bloom-hot)',
          }}
        />

        {/* Charge progress ring */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="pointer-events-none absolute h-[226px] w-[226px] -rotate-90 sm:h-[262px] sm:w-[262px]"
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
            cx="110"
            cy="110"
            r="102"
            fill="none"
            stroke="url(#obsidianChargeGrad)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 102}
            strokeDashoffset={2 * Math.PI * 102}
            style={{ opacity: 0 }}
          />
        </svg>

        {/* Continuous gently drifting & vanishing GTM jargon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          {AMBIENT_DRIFT_TERMS.map((term, idx) => (
            <span
              key={term}
              ref={(el) => {
                ambientTagRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className="absolute whitespace-nowrap rounded-full border border-hairline bg-surface/75 px-2.5 py-0.5 font-mono text-[10px] text-ink-muted backdrop-blur-sm"
            >
              {term}
            </span>
          ))}
        </div>

        {/* High-energy burst signal tags on release or scroll */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          {BURST_SIGNAL_TAGS.map((tag, index) => {
            const rad = (tag.angleDeg * Math.PI) / 180;
            const staticX = Math.cos(rad) * 138;
            const staticY = Math.sin(rad) * 138;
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
                className="glass-surface absolute whitespace-nowrap rounded-full border-hairline-strong px-3 py-1 font-mono text-[11px] font-medium text-signal"
              >
                {tag.label}
              </span>
            );
          })}
        </div>

        {/* Interactive 3D Obsidian Rock Trigger */}
        <button
          type="button"
          onPointerDown={handleCorePointerDown}
          onPointerUp={handleCorePointerUp}
          onPointerCancel={handleCorePointerCancel}
          onKeyDown={handleCoreKeyDown}
          onKeyUp={handleCoreKeyUp}
          aria-label="Interactive 3D Obsidian Signal Rock: press and hold or press Enter to burst GTM signals"
          style={{ touchAction: 'none' }}
          className="relative z-20 h-[210px] w-[210px] cursor-pointer select-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-[250px] sm:w-[250px]"
        >
          <div ref={rockWrapRef} className="h-full w-full">
            <Suspense fallback={<ObsidianFallbackRock />}>
              <LazyObsidianRock3D
                palette={palette}
                interactionRef={interactionRef}
              />
            </Suspense>
          </div>
        </button>
      </div>

      {/* Curved glowing signal path + traveling dot emerging from the Obsidian Rock on scroll */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 220"
        className="pointer-events-none absolute bottom-0 left-1/2 z-0 h-[36vh] w-[360px] -translate-x-1/2 overflow-visible"
      >
        <defs>
          <linearGradient id="heroCurveGrad" x1="50%" y1="0%" x2="20%" y2="100%">
            <stop offset="0%" stopColor="var(--accent-core)" />
            <stop offset="55%" stopColor="var(--signal-mid)" />
            <stop offset="100%" stopColor="var(--signal-to)" />
          </linearGradient>
        </defs>
        <path
          ref={emergeArcRef}
          d="M180,0 C180,82 96,120 112,220"
          fill="none"
          stroke="url(#heroCurveGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{ filter: 'drop-shadow(0 0 10px var(--core-bloom-hot))' }}
        />
        <circle
          ref={emergeBallRef}
          cx="180"
          cy="0"
          r="5"
          fill="var(--accent-core)"
          style={{
            opacity: 0,
            filter: 'drop-shadow(0 0 10px var(--core-bloom-hot))',
          }}
        />
      </svg>

      {hasFired ? (
        <p className="sr-only" role="status" aria-live="polite">
          Obsidian signal burst emitted live event tags.
        </p>
      ) : null}
    </section>
  );
}
