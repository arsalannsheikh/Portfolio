import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { AMBIENT_DRIFT_TERMS } from '../data/heroField';
import type { AmbientSignalTerm } from '../data/heroField';
import type { PaletteId } from '../data/palettes';
import { gsap, registerGsapPlugins, ScrollTrigger } from '../lib/gsap';
import { spaceAudio } from '../lib/spaceAudio';
import { stageMode } from '../lib/stageMode';
import { ConvertStage } from './ConvertStage';
import type { ConvertStageHandle } from './ConvertStage';
import { GrowStage } from './GrowStage';
import type { GrowStageHandle } from './GrowStage';
import { SpaceStarfield } from './SpaceStarfield';
import type { RouterInteractionState } from './SpaceStarfield';

const LazyObsidianRock3D = lazy(() =>
  import('./ObsidianRock3D').then((m) => ({ default: m.ObsidianRock3D })),
);

interface SignalHeroProps {
  palette: PaletteId;
}

// Matches ObsidianRock3D (2460vh total spacer: 1500vh Stages 00-02 + 480vh Stage 03 Convert + 480vh Stage 04 Grow)
const STAGE1_SCROLL_SCALE = 2460 / 1320;
const STAGE2_END_P = 1500 / 2460;
const STAGE3_END_P = 1980 / 2460;
const OPEN_SHARE = 0.303;

const TARGET_STAGE = {
  num: '01',
  label: 'Target',
  caption: 'Find the right market.',
  subtitle:
    'Raw noise falls away. One clear signal locks onto accounts ready to act.',
  coldTint:
    'radial-gradient(ellipse 64% 46% at 50% 46%, rgba(8, 46, 68, 0.08), rgba(4, 16, 30, 0.04) 48%, transparent 70%)',
  warmTint:
    'radial-gradient(ellipse 52% 40% at 50% 52%, rgba(245, 158, 11, 0.09), rgba(14, 165, 233, 0.06) 46%, transparent 70%)',
} as const;

const REACH_STAGE = {
  num: '02',
  label: 'Reach',
  caption: 'Rise above the noise.',
  subtitle:
    'Heavy storm static drowns generic outreach. One clear signal breaks into open sky and earns attention.',
  eclipseTint:
    'radial-gradient(ellipse 68% 50% at 50% 48%, rgba(16, 24, 48, 0.14), rgba(8, 12, 26, 0.06) 52%, transparent 74%)',
  awakenTint:
    'radial-gradient(ellipse 62% 46% at 50% 46%, rgba(245, 158, 11, 0.14), rgba(234, 88, 12, 0.07) 48%, transparent 72%)',
} as const;

const MARKET_CALLOUTS = [
  {
    id: 'icp-fit',
    label: 'ICP Fit',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+48px)] top-[calc(50%-10svh)] sm:right-[calc(50%+19.5svh)]',
    startP: 0.575,
    endP: 0.636,
  },
  {
    id: 'buying-window',
    label: 'Buying Window',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+48px)] top-[calc(50%-6svh)] sm:left-[calc(50%+19.5svh)]',
    startP: 0.634,
    endP: 0.696,
  },
  {
    id: 'intent-signals',
    label: 'Intent Signals',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+50px)] top-[calc(50%+6svh)] sm:right-[calc(50%+20svh)]',
    startP: 0.694,
    endP: 0.756,
  },
  {
    id: 'qualified-accounts',
    label: 'Qualified Accounts',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+48px)] top-[calc(50%+11svh)] sm:left-[calc(50%+19.5svh)]',
    startP: 0.754,
    endP: 0.814,
  },
] as const;

const STORM_NOISE_CHIPS = [
  {
    id: 'cold-blast',
    label: 'Cold Blast',
    tier: 'near' as const,
    posClass: 'left-[7%] top-[24svh] sm:left-[12%]',
    startP: 0.004,
    endP: 0.280,
    driftX: -10,
    sinkY: 34,
    mobileShow: true,
  },
  {
    id: 'spray-pray',
    label: 'Spray & Pray',
    tier: 'near' as const,
    posClass: 'right-[7%] top-[22svh] sm:right-[13%]',
    startP: 0.008,
    endP: 0.288,
    driftX: 12,
    sinkY: 38,
    mobileShow: true,
  },
  {
    id: 'generic-template',
    label: 'Generic Template',
    tier: 'far' as const,
    posClass: 'left-[14%] top-[38svh] sm:left-[19%]',
    startP: 0.015,
    endP: 0.295,
    driftX: -8,
    sinkY: 28,
    mobileShow: false,
  },
  {
    id: 'wrong-timing',
    label: 'Wrong Timing',
    tier: 'near' as const,
    posClass: 'right-[9%] top-[39svh] sm:right-[17%]',
    startP: 0.022,
    endP: 0.302,
    driftX: 10,
    sinkY: 36,
    mobileShow: true,
  },
  {
    id: 'unsegmented-list',
    label: 'Unsegmented List',
    tier: 'near' as const,
    posClass: 'left-[6%] top-[51svh] sm:left-[11%]',
    startP: 0.028,
    endP: 0.308,
    driftX: -12,
    sinkY: 34,
    mobileShow: true,
  },
  {
    id: 'mass-followup',
    label: 'Mass Follow-Up',
    tier: 'far' as const,
    posClass: 'right-[12%] top-[54svh] sm:right-[20%]',
    startP: 0.034,
    endP: 0.314,
    driftX: 9,
    sinkY: 30,
    mobileShow: false,
  },
  {
    id: 'stale-intent',
    label: 'Stale Intent',
    tier: 'far' as const,
    posClass: 'left-[17%] top-[29svh] sm:left-[23%]',
    startP: 0.04,
    endP: 0.318,
    driftX: -7,
    sinkY: 26,
    mobileShow: false,
  },
  {
    id: 'inbox-clutter',
    label: 'Inbox Clutter',
    tier: 'near' as const,
    posClass: 'right-[8%] top-[64svh] sm:right-[12%]',
    startP: 0.046,
    endP: 0.322,
    driftX: 11,
    sinkY: 34,
    mobileShow: true,
  },
] as const;


function wavePath(amp: number, freq: number, phase: number, y0: number): string {
  const pts: string[] = [];
  for (let x = 0; x <= 1000; x += 25) {
    const y =
      y0 +
      amp * Math.sin(freq * (x / 1000) * Math.PI * 2 + phase) +
      amp * 0.4 * Math.sin(freq * 2.7 * (x / 1000) * Math.PI * 2 + phase * 2);
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
}

const NOISE_WAVES = Array.from({ length: 14 }, (_, i) =>
  wavePath(18 + (i % 5) * 14, 2 + (i % 6), i * 1.37, 110 + i * 40),
);
const SIGNAL_WAVE = wavePath(24, 1.5, 0, 380);

const GATEWAY_CALLOUTS = [
  {
    id: 'trigger-timing',
    label: 'Trigger Timing',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+48px)] top-[calc(50%-11svh)] sm:right-[calc(50%+18svh)]',
    startP: 0.6,
    endP: 0.87,
  },
  {
    id: 'relevant-message',
    label: 'Relevant Message',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+48px)] top-[calc(50%-5svh)] sm:left-[calc(50%+18svh)]',
    startP: 0.64,
    endP: 0.87,
  },
  {
    id: 'right-channel',
    label: 'Right Channel',
    side: 'left' as const,
    posClass:
      'right-[calc(50%+48px)] top-[calc(50%+5svh)] sm:right-[calc(50%+18svh)]',
    startP: 0.68,
    endP: 0.87,
  },
  {
    id: 'earned-attention',
    label: 'Earned Attention',
    side: 'right' as const,
    posClass:
      'left-[calc(50%+48px)] top-[calc(50%+11svh)] sm:left-[calc(50%+18svh)]',
    startP: 0.72,
    endP: 0.87,
  },
] as const;

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothstep01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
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
  const openingGlowRef = useRef<HTMLDivElement>(null);
  const openingRuleRef = useRef<HTMLSpanElement>(null);
  const stageBackdropRef = useRef<HTMLDivElement>(null);
  const stageWarmBackdropRef = useRef<HTMLDivElement>(null);
  const stageHudRef = useRef<HTMLDivElement>(null);
  const stage0FillRef = useRef<HTMLSpanElement>(null);
  const stage2BackdropRef = useRef<HTMLDivElement>(null);
  const stage2AwakenBackdropRef = useRef<HTMLDivElement>(null);
  const stage2HudRef = useRef<HTMLDivElement>(null);
  const stage2FillRef = useRef<HTMLSpanElement>(null);
  const marketMarkerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const marketLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const marketPillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stormNoiseRefs = useRef<(HTMLDivElement | null)[]>([]);
  const waveRefs = useRef<(SVGPathElement | null)[]>([]);
  const signalWaveRef = useRef<SVGPathElement>(null);
  const gatewayMarkerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const gatewayLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const gatewayPillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const emergeArcRef = useRef<SVGPathElement>(null);
  const mobileEmergeArcRef = useRef<SVGPathElement>(null);
  const ambientTagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ambientTlsRef = useRef<gsap.core.Timeline[]>([]);
  const convertStageRef = useRef<ConvertStageHandle>(null);
  const growStageRef = useRef<GrowStageHandle>(null);
  const syncScrollOverlaysRef = useRef<(() => void) | null>(null);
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
  const [stagesEnabled, setStagesEnabled] = useState<boolean>(() =>
    stageMode.isEnabled(),
  );
  const [sceneReady, setSceneReady] = useState(false);
  const [loaderHidden, setLoaderHidden] = useState(false);

  useEffect(() => {
    return stageMode.subscribe(setStagesEnabled);
  }, []);

  const launchAmbientSignals = useCallback(() => {
    if (ambientStartedRef.current || interactionRef.current.reducedMotion) return;
    ambientStartedRef.current = true;
    if (ambientLayerRef.current) {
      const p1 = Math.min(1, interactionRef.current.scrollProgress * STAGE1_SCROLL_SCALE);
      const pOpen = p1 / OPEN_SHARE;
      const fade = 1 - Math.max(0, Math.min(1, (pOpen - 0.45) / 0.1));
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

  // Mount-once setup: reduced-motion media query, continuous ambient GTM chips, IntersectionObserver & pointer/parallax loop
  useEffect(() => {
    registerGsapPlugins();

    const spacerEl = spacerRef.current;
    if (!spacerEl) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      interactionRef.current.reducedMotion = true;
      interactionRef.current.scrollProgress = 0;
      setReducedMotion(true);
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
      const parallax = computeChipParallax(
        Math.min(0.48, (smoothParallaxP * STAGE1_SCROLL_SCALE) / OPEN_SHARE),
      );
      const ptrX = s.pointerX * 16;
      const ptrY = s.pointerY * 12;

      if (ambientFarParallaxRef.current) {
        ambientFarParallaxRef.current.style.transform = `translate3d(${(parallax.x * 0.55 - ptrX * 0.5).toFixed(1)}px, ${(parallax.y * 0.55 - ptrY * 0.5).toFixed(1)}px, 0)`;
      }
      if (ambientNearParallaxRef.current) {
        ambientNearParallaxRef.current.style.transform = `translate3d(${(parallax.x * 1.3 - ptrX * 1.15).toFixed(1)}px, ${(parallax.y * 1.3 - ptrY * 1.15).toFixed(1)}px, 0)`;
      }

      syncScrollOverlaysRef.current?.();
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      mm.revert();
    };
  }, []);

  // Scroll choreography binding: switches cleanly between Full 3D Stages (1950vh) and Direct-to-About (100svh Obsidian Core -> About)!
  useEffect(() => {
    registerGsapPlugins();

    const spacerEl = spacerRef.current;
    const heroEl = heroRef.current;
    if (!spacerEl || !heroEl) return;

    const arcEl = emergeArcRef.current;
    const mobArcEl = mobileEmergeArcRef.current;

    // Reset all stage overlays cleanly before binding active mode
    function resetToOpeningRest() {
      interactionRef.current.scrollProgress = 0;
      interactionRef.current.smoothScrollProgress = 0;
      interactionRef.current.stage2Altitude = 0;
      convertStageRef.current?.reset();
      growStageRef.current?.reset();
      spaceAudio.setJourneyProgress(0);
      if (openingRuleRef.current) {
        openingRuleRef.current.style.transform = 'scaleX(0.06)';
      }
      if (openingHudRef.current) {
        openingHudRef.current.style.opacity = '1';
      }
      if (openingGlowRef.current) {
        openingGlowRef.current.style.opacity = '0.26';
      }
      if (ambientLayerRef.current && ambientStartedRef.current) {
        ambientLayerRef.current.style.opacity = '1';
      }
      for (const el of [
        stageBackdropRef.current,
        stageWarmBackdropRef.current,
        stageHudRef.current,
        stage2BackdropRef.current,
        stage2AwakenBackdropRef.current,
        stage2HudRef.current,
      ]) {
        if (el) el.style.opacity = '0';
      }
      marketMarkerRefs.current.forEach((el) => {
        if (el) el.style.opacity = '0';
      });
      // Clear the hero->About seam arc; direct mode redraws it on scroll.
      for (const pEl of [arcEl, mobArcEl]) {
        if (pEl) pEl.style.opacity = '0';
      }
      stormNoiseRefs.current.forEach((el) => {
        if (el) {
          el.style.opacity = '0';
          el.style.visibility = 'hidden';
        }
      });
      gatewayMarkerRefs.current.forEach((el) => {
        if (el) el.style.opacity = '0';
      });
    }

    if (reducedMotion) {
      resetToOpeningRest();
      for (const pEl of [arcEl, mobArcEl]) {
        if (!pEl) continue;
        pEl.style.strokeDasharray = 'none';
        pEl.style.strokeDashoffset = '0';
        pEl.style.opacity = '1';
      }
      return;
    }

    const ctx = gsap.context(() => {
      for (const pEl of [arcEl, mobArcEl]) {
        if (!pEl) continue;
        pEl.style.strokeDasharray = '1';
        pEl.style.strokeDashoffset = '1';
        pEl.style.opacity = '0';
      }

      if (!stagesEnabled) {
        // Direct mode: Obsidian Signal Core stays interactive at rest; scrolling down immediately brings up #about with a smooth connecting seam line!
        resetToOpeningRest();
        ScrollTrigger.create({
          trigger: heroEl,
          start: 'top top',
          end: 'bottom 25%',
          scrub: 0.35,
          onUpdate: (self) => {
            const raw = Math.max(0, Math.min(1, self.progress / 0.65));
            const lineP = raw * raw * (3 - 2 * raw);
            for (const pEl of [arcEl, mobArcEl]) {
              if (!pEl) continue;
              pEl.style.strokeDashoffset = `${(1 - lineP).toFixed(4)}`;
              pEl.style.opacity = lineP.toFixed(3);
            }
          },
        });
        return;
      }

      // Full 3D Stages mode across 2460vh spacer: Opening -> Stage 01 Target -> Stage 02 Reach -> Stage 03 Convert -> Stage 04 Grow
      const syncScrollOverlays = () => {
        const p =
          interactionRef.current.smoothScrollProgress ??
          interactionRef.current.scrollProgress;
        const p1 = Math.min(1, p * STAGE1_SCROLL_SCALE);
        const pOpen = p1 / OPEN_SHARE;
        const stage2StartP = 0.855 / STAGE1_SCROLL_SCALE;
        const p2 = Math.max(
          0,
          Math.min(1, (p - stage2StartP) / (STAGE2_END_P - stage2StartP)),
        );
        const p3 = Math.max(
          0,
          Math.min(1, (p - STAGE2_END_P) / (STAGE3_END_P - STAGE2_END_P)),
        );
        const p4 = Math.max(
          0,
          Math.min(1, (p - STAGE3_END_P) / (1 - STAGE3_END_P)),
        );
        const inStage4 = p >= STAGE3_END_P;
        const inStage3 = p >= STAGE2_END_P && !inStage4;
        const inStage2 = p * STAGE1_SCROLL_SCALE >= 0.855 && !inStage3 && !inStage4;

        const s3Enter = inStage3
          ? smoothstep01(0.015, 0.095, p3) * (1 - smoothstep01(0.94, 0.996, p3))
          : 0;
        const s4Enter = inStage4
          ? smoothstep01(0.02, 0.10, p4) * (1 - smoothstep01(0.94, 0.996, p4))
          : 0;

        spaceAudio.setJourneyProgress(p);

        if (ambientLayerRef.current && ambientStartedRef.current) {
          const chipAlpha = 1 - Math.max(0, Math.min(1, (pOpen - 0.44) / 0.08));
          ambientLayerRef.current.style.opacity = chipAlpha.toFixed(3);
        }

        if (openingRuleRef.current) {
          openingRuleRef.current.style.transform = `scaleX(${Math.max(0.06, Math.min(1, pOpen / 0.48)).toFixed(3)})`;
        }
        const openFade = 1 - Math.max(0, Math.min(1, (pOpen - 0.42) / 0.1));
        if (openingHudRef.current) {
          openingHudRef.current.style.opacity = openFade.toFixed(3);
        }
        if (openingGlowRef.current) {
          openingGlowRef.current.style.opacity = (0.26 * openFade).toFixed(3);
        }

        const stage1In = Math.max(0, Math.min(1, (p1 - 0.188) / 0.022));
        const stage1Out = 1 - Math.max(0, Math.min(1, (p1 - 0.824) / 0.024));
        const stage1Alpha = inStage2 ? 0 : stage1In * stage1Out;
        if (stageBackdropRef.current) {
          stageBackdropRef.current.style.opacity = stage1Alpha.toFixed(3);
        }
        if (stageHudRef.current) {
          stageHudRef.current.style.opacity = stage1Alpha.toFixed(3);
        }

        const warmLock = inStage2
          ? 0
          : Math.max(0, Math.min(1, (p1 - 0.55) / 0.05)) * stage1Out;
        if (stageWarmBackdropRef.current) {
          stageWarmBackdropRef.current.style.opacity = warmLock.toFixed(3);
        }

        marketMarkerRefs.current.forEach((markerEl, idx) => {
          if (!markerEl) return;
          const m = MARKET_CALLOUTS[idx];
          if (!m) return;
          const appear = Math.max(0, Math.min(1, (p1 - m.startP) / 0.015));
          const leave = 1 - Math.max(0, Math.min(1, (p1 - (m.endP - 0.015)) / 0.015));
          const easedIn = 1 - Math.pow(1 - appear, 3);
          const easedOut = leave * leave * (3 - 2 * leave);
          const active = inStage2 ? 0 : easedIn * easedOut;
          markerEl.style.opacity = active.toFixed(3);

          const lineEl = marketLineRefs.current[idx];
          if (lineEl) {
            lineEl.style.transform = `scaleX(${Math.max(0.05, active).toFixed(3)})`;
          }
          const pillEl = marketPillRefs.current[idx];
          if (pillEl) {
            const shiftX = (1 - active) * (m.side === 'left' ? 8 : -8);
            pillEl.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
          }
        });

        if (stage0FillRef.current) {
          const seg1 = Math.max(0, Math.min(1, (p1 - 0.188) / 0.66));
          stage0FillRef.current.style.transform = `scaleX(${seg1.toFixed(3)})`;
        }

        const stage2In = inStage2 ? Math.max(0, Math.min(1, p2 / 0.02)) : 0;
        const s2HudOut = inStage3 || inStage4 ? 0 : 1 - smoothstep01(0.89, 0.95, p2);
        const stageEndOut = 1 - smoothstep01(0.94, 0.996, p4);
        const darkCurtain =
          inStage2 || inStage3 || inStage4
            ? stageEndOut
            : smoothstep01(0.816, 0.838, p1);
        if (stage2BackdropRef.current) {
          stage2BackdropRef.current.style.opacity = darkCurtain.toFixed(3);
        }
        const s2AwakenGlow = inStage2
          ? Math.max(0, Math.min(1, (p2 - 0.34) / 0.24)) * s2HudOut
          : 0;
        if (stage2AwakenBackdropRef.current) {
          stage2AwakenBackdropRef.current.style.opacity = s2AwakenGlow.toFixed(3);
        }
        if (stage2HudRef.current) {
          stage2HudRef.current.style.opacity = (stage2In * s2HudOut).toFixed(3);
        }
        if (stage2FillRef.current) {
          stage2FillRef.current.style.transform = `scaleX(${p2.toFixed(3)})`;
        }

        const stormP2Gate = 1 - smoothstep01(0.275, 0.322, p2);
        const stormAltGate =
          1 - smoothstep01(0.04, 0.14, interactionRef.current.stage2Altitude ?? 0);
        stormNoiseRefs.current.forEach((el, idx) => {
          if (!el) return;
          if (!inStage2) {
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
            return;
          }
          const chip = STORM_NOISE_CHIPS[idx];
          if (!chip) return;
          const life = Math.max(
            0,
            Math.min(1, (p2 - chip.startP) / (chip.endP - chip.startP)),
          );
          const fadeIn = Math.max(0, Math.min(1, (p2 - chip.startP) / 0.03));
          const fadeOut =
            1 - Math.max(0, Math.min(1, (p2 - (chip.endP - 0.055)) / 0.055));
          const maxOp = chip.tier === 'near' ? 0.96 : 0.72;
          const op = fadeIn * fadeOut * maxOp * stormP2Gate * stormAltGate;
          el.style.opacity = op.toFixed(3);
          el.style.visibility = op > 0.004 ? 'visible' : 'hidden';
          const tx = chip.driftX * life * 2.2;
          const ty = -10 + chip.sinkY * life;
          const sc =
            chip.tier === 'near' ? 1 + life * 0.14 : 0.94 + life * 0.1;
          el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          // Kinetic dissolve: letters spread and blur into the storm.
          el.style.letterSpacing = `${(0.18 + life * 0.55).toFixed(3)}em`;
          el.style.filter = `blur(${(life * life * 7).toFixed(2)}px)`;
        });


        // Interference waveforms: chaos fades, one clean signal emerges.
        waveRefs.current.forEach((el, idx) => {
          if (!el) return;
          const fade = inStage2
            ? (1 - smoothstep01(0.10 + idx * 0.008, 0.30, p2)) * stormAltGate
            : 0;
          el.style.opacity = (fade * 0.5).toFixed(3);
          el.style.transform = `translateY(${((p2 * (idx % 2 ? -30 : 30))).toFixed(1)}px)`;
        });
        if (signalWaveRef.current) {
          const emerge = inStage2
            ? smoothstep01(0.08, 0.26, p2) * (1 - smoothstep01(0.30, 0.38, p2))
            : 0;
          signalWaveRef.current.style.opacity = emerge.toFixed(3);
          signalWaveRef.current.style.strokeDashoffset = `${(1400 * (1 - smoothstep01(0.08, 0.30, p2))).toFixed(0)}`;
        }

        gatewayMarkerRefs.current.forEach((markerEl, idx) => {
          if (!markerEl) return;
          if (!inStage2) {
            markerEl.style.opacity = '0';
            return;
          }
          const g = GATEWAY_CALLOUTS[idx];
          if (!g) return;
          const appear = Math.max(0, Math.min(1, (p2 - g.startP) / 0.038));
          const leave =
            1 - Math.max(0, Math.min(1, (p2 - (g.endP - 0.038)) / 0.038));
          const easedIn = 1 - Math.pow(1 - appear, 3);
          const easedOut = leave * leave * (3 - 2 * leave);
          const active = easedIn * easedOut;
          markerEl.style.opacity = active.toFixed(3);

          const lineEl = gatewayLineRefs.current[idx];
          if (lineEl) {
            lineEl.style.transform = `scaleX(${Math.max(0.05, active).toFixed(3)})`;
          }
          const pillEl = gatewayPillRefs.current[idx];
          if (pillEl) {
            const shiftX = (1 - active) * (g.side === 'left' ? 8 : -8);
            pillEl.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
          }
        });

        convertStageRef.current?.update(s3Enter, p3);
        growStageRef.current?.update(s4Enter, p4);

        // Seam bridge carries Stage 04's exiting mark smoothly down into About
        const rawLine = inStage4 ? smoothstep01(0.92, 1.0, p4) : 0;
        const lineP = rawLine * rawLine * (3 - 2 * rawLine);
        for (const pEl of [arcEl, mobArcEl]) {
          if (!pEl) continue;
          pEl.style.strokeDashoffset = `${(1 - lineP).toFixed(4)}`;
          pEl.style.opacity = lineP.toFixed(3);
        }
      };

      syncScrollOverlaysRef.current = syncScrollOverlays;

      gsap.to(interactionRef.current, {
        scrollProgress: 1,
        ease: 'none',
        onUpdate: syncScrollOverlays,
        scrollTrigger: {
          trigger: spacerEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.55,
        },
      });
    }, spacerEl);

    const refreshRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      syncScrollOverlaysRef.current = null;
      window.cancelAnimationFrame(refreshRaf);
      ctx.revert();
    };
  }, [stagesEnabled, reducedMotion]);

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

  return (
    <div ref={spacerRef} className="relative w-full">
      <section
        ref={heroRef}
        aria-label="Obsidian Signal Core"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`${
          stagesEnabled && !reducedMotion ? 'sticky top-0' : 'relative'
        } flex h-[100svh] w-full items-center justify-center overflow-hidden`}
      >
        <SpaceStarfield palette={palette} interactionRef={interactionRef} />

        {/* Cold deep-space backdrop for Apache Tears universe + warm amber-gold Target Market glow */}
        <div
          ref={stageBackdropRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            backgroundImage: TARGET_STAGE.coldTint,
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div
          ref={stageWarmBackdropRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            backgroundImage: TARGET_STAGE.warmTint,
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div
          ref={stage2BackdropRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            backgroundColor: '#040710',
            backgroundImage: REACH_STAGE.eclipseTint,
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div
          ref={stage2AwakenBackdropRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            backgroundImage: REACH_STAGE.awakenTint,
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />

        {/* Centered subtle ambient glow (Opening monolith only — fades out cleanly on entering Stage 01) */}
        <div
          ref={openingGlowRef}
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
              key="obsidian-stage4-3d-v1"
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

        {/* Clean architectural leader-line callouts anchored to the Target Monolith bevels */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          {MARKET_CALLOUTS.map((callout, idx) => (
            <div
              key={callout.id}
              ref={(el) => {
                marketMarkerRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className={`absolute flex items-center ${callout.posClass}`}
            >
              {callout.side === 'left' ? (
                <>
                  <span
                    ref={(el) => {
                      marketPillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-white/16 bg-[#050811]/72 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#F2F7FF] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                  <span
                    ref={(el) => {
                      marketLineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-right bg-gradient-to-r from-white/30 to-cyan-200/85 sm:w-12"
                  />
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#E0F2FE]"
                    style={{
                      boxShadow: '0 0 10px rgba(56, 189, 248, 0.95)',
                    }}
                  />
                </>
              ) : (
                <>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#FDE68A]"
                    style={{
                      boxShadow: '0 0 10px rgba(251, 191, 36, 0.95)',
                    }}
                  />
                  <span
                    ref={(el) => {
                      marketLineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-left bg-gradient-to-l from-white/30 to-amber-200/85 sm:w-12"
                  />
                  <span
                    ref={(el) => {
                      marketPillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-white/16 bg-[#050811]/72 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#F2F7FF] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Stage 02 interference waveforms — chaos resolving into one signal */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
          <svg viewBox="0 0 1000 760" preserveAspectRatio="none" className="h-full w-full">
            {NOISE_WAVES.map((d, idx) => (
              <path
                key={idx}
                ref={(el) => { waveRefs.current[idx] = el; }}
                d={d}
                fill="none"
                stroke="rgba(148,184,255,0.55)"
                strokeWidth="1.2"
                style={{ opacity: 0 }}
              />
            ))}
            <path
              ref={signalWaveRef}
              d={SIGNAL_WAVE}
              fill="none"
              stroke="rgba(125,211,252,0.95)"
              strokeWidth="2.4"
              strokeDasharray="1400"
              strokeDashoffset="1400"
              style={{ opacity: 0, filter: 'drop-shadow(0 0 10px rgba(56,189,248,0.8))' }}
            />
          </svg>
        </div>

        {/* Clean architectural leader-line callouts anchored to the Glowing Glass Gateway bevels */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
        >
          {GATEWAY_CALLOUTS.map((callout, idx) => (
            <div
              key={callout.id}
              ref={(el) => {
                gatewayMarkerRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
              className={`absolute flex items-center ${callout.posClass}`}
            >
              {callout.side === 'left' ? (
                <>
                  <span
                    ref={(el) => {
                      gatewayPillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-amber-100/22 bg-[#080911]/76 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#FFFBEB] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                  <span
                    ref={(el) => {
                      gatewayLineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-right bg-gradient-to-r from-amber-100/35 to-cyan-200/85 sm:w-12"
                  />
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#E0F2FE]"
                    style={{
                      boxShadow: '0 0 10px rgba(56, 189, 248, 0.95)',
                    }}
                  />
                </>
              ) : (
                <>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full border border-[#030712]/90 bg-[#FDE68A]"
                    style={{
                      boxShadow: '0 0 10px rgba(251, 191, 36, 0.95)',
                    }}
                  />
                  <span
                    ref={(el) => {
                      gatewayLineRefs.current[idx] = el;
                    }}
                    style={{ transform: 'scaleX(0.05)' }}
                    className="h-px w-4 origin-left bg-gradient-to-l from-amber-100/35 to-amber-200/90 sm:w-12"
                  />
                  <span
                    ref={(el) => {
                      gatewayPillRefs.current[idx] = el;
                    }}
                    className="whitespace-nowrap rounded-full border border-amber-100/22 bg-[#080911]/76 px-2.5 py-1 text-[11px] font-normal tracking-[-0.01em] text-[#FFFBEB] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md sm:px-3.5 sm:py-1.5 sm:text-xs"
                  >
                    {callout.label}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Bottom-left Stage 01 Target editorial chapter title */}
        <div
          ref={stageHudRef}
          aria-live="polite"
          style={{
            opacity: 0,
            textShadow: '0 4px 24px rgba(2, 4, 10, 0.85)',
          }}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(500px,84vw)] sm:bottom-10 sm:left-10"
        >
          <div className="flex items-center gap-3 font-mono text-xs text-ink-muted">
            <span className="text-signal">{TARGET_STAGE.num}</span>
            <span className="relative h-px w-14 overflow-hidden bg-hairline">
              <span
                ref={stage0FillRef}
                className="absolute inset-0 origin-left"
                style={{
                  background: 'var(--accent-core)',
                  transform: 'scaleX(0)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">
              {TARGET_STAGE.label}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            {TARGET_STAGE.caption}
          </h2>

          <p className="mt-2 max-w-[38ch] text-xs leading-relaxed text-ink-muted sm:text-sm">
            {TARGET_STAGE.subtitle}
          </p>
        </div>

        {/* Bottom-left Stage 02 Reach editorial chapter title */}
        <div
          ref={stage2HudRef}
          aria-live="polite"
          style={{
            opacity: 0,
            textShadow:
              '0 2px 18px rgba(4, 7, 16, 0.92), 0 1px 4px rgba(4, 7, 16, 0.95)',
          }}
          className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(520px,84vw)] bg-[radial-gradient(ellipse_at_bottom_left,rgba(4,7,16,0.44)_0%,transparent_66%)] sm:bottom-10 sm:left-10"
        >
          <div className="flex items-center gap-3 font-mono text-xs text-white/85">
            <span className="text-signal">{REACH_STAGE.num}</span>
            <span className="relative h-px w-14 overflow-hidden bg-white/30">
              <span
                ref={stage2FillRef}
                className="absolute inset-0 origin-left"
                style={{
                  background: 'var(--accent-core)',
                  transform: 'scaleX(0)',
                }}
              />
            </span>
            <span className="uppercase tracking-[0.12em]">
              {REACH_STAGE.label}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
            {REACH_STAGE.caption}
          </h2>

          <p className="mt-2 max-w-[40ch] text-xs leading-relaxed text-white/88 sm:text-sm">
            {REACH_STAGE.subtitle}
          </p>
        </div>

        {/* Stage 03 Convert — calm thread convergence, hesitation dissolve, and booked meeting */}
        {!reducedMotion && stagesEnabled ? (
          <ConvertStage ref={convertStageRef} />
        ) : null}

        {/* Stage 04 Grow — compounding loops, joining feeder nodes, and steady glowing mark */}
        {!reducedMotion && stagesEnabled ? (
          <GrowStage ref={growStageRef} />
        ) : null}

        {/* Bottom seam bridge connecting thin falling tail seamlessly into About (M532,0 desktop / M122,0 mobile) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 top-[84svh] left-0 z-20 hidden h-[16svh] w-full overflow-visible lg:block"
        >
          <defs>
            <linearGradient id="heroCurveGrad" x1="50%" y1="0%" x2="44%" y2="100%">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0" />
              <stop offset="35%" stopColor="#22D3EE" stopOpacity="0.85" />
              <stop offset="100%" stopColor="var(--accent-core)" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            ref={emergeArcRef}
            d="M558,0 C546,48 536,84 532,120"
            pathLength={1}
            fill="none"
            stroke="url(#heroCurveGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{
              opacity: 0,
              filter: 'drop-shadow(0 0 8px var(--core-bloom))',
            }}
          />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 390 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 top-[84svh] left-0 z-20 block h-[16svh] w-full overflow-visible lg:hidden"
        >
          <path
            ref={mobileEmergeArcRef}
            d="M148,0 C136,48 126,84 122,120"
            pathLength={1}
            fill="none"
            stroke="url(#heroCurveGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{
              opacity: 0,
              filter: 'drop-shadow(0 0 8px var(--core-bloom))',
            }}
          />
        </svg>
      </section>

      {/* Reduced-motion static Stage 03 Convert with simple fade reveal */}
      {reducedMotion && stagesEnabled ? <ConvertStage reducedMotion /> : null}

      {/* Reduced-motion static Stage 04 Grow with simple fade reveal */}
      {reducedMotion && stagesEnabled ? <GrowStage reducedMotion /> : null}

      {/* Tall 2460vh invisible scroll spacer when Stages are ON (1500vh Stages 00-02 + 480vh Stage 03 Convert + 480vh Stage 04 Grow) */}
      {!reducedMotion && stagesEnabled ? (
        <div aria-hidden="true" className="pointer-events-none h-[2460vh] w-full" />
      ) : null}
    </div>
  );
}
