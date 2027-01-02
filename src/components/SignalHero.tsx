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
import { gsap, registerGsapPlugins } from '../lib/gsap';
import { spaceAudio } from '../lib/spaceAudio';
import { stageMode } from '../lib/stageMode';
import { ConvertStage } from './ConvertStage';
import type { ConvertStageHandle } from './ConvertStage';
import { GrowStage } from './GrowStage';
import type { GrowStageHandle } from './GrowStage';
import { ReachEscapeField } from './ReachEscapeField';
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
  const gatewayMarkerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const gatewayMsgRef = useRef<HTMLDivElement>(null);
  const gatewayLineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const gatewayPillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const emergeArcRef = useRef<SVGPathElement>(null);
  const mobileEmergeArcRef = useRef<SVGPathElement>(null);
  const heroTrackRef = useRef<SVGPathElement>(null);
  const mobileHeroTrackRef = useRef<SVGPathElement>(null);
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
    const trackEl = heroTrackRef.current;
    const mobTrackEl = mobileHeroTrackRef.current;

    // Reset all stage overlays cleanly before binding active mode
    function resetToOpeningRest() {
      interactionRef.current.scrollProgress = 0;
      interactionRef.current.smoothScrollProgress = 0;
      interactionRef.current.stage2Altitude = 0;
      interactionRef.current.snapScroll = true;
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
      // Clear the hero->About bridge when stages are active; Direct mode draws it on scroll.
      for (const pEl of [arcEl, mobArcEl, trackEl, mobTrackEl]) {
        if (pEl) pEl.style.opacity = '0';
      }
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
        pEl.style.opacity = stagesEnabled ? '0' : '1';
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
        // Direct mode: graceful organic curve blooms softly from beneath the Obsidian orb
        // and reaches (532/1200, 100svh) / (122/390, 100svh) right at scrollY = 0.35 * vh,
        // locking seamlessly into HomePage's 0.65 * vh focal line (zero gap!).
        resetToOpeningRest();
        const applyBridge = () => {
          const span = Math.max(1, window.innerHeight * 0.35);
          const raw = Math.max(0, Math.min(1, window.scrollY / span));
          const eased = raw * raw * (3 - 2 * raw);
          const op = Math.min(1, raw * 4.0);
          const trackOp = Math.min(1, raw * 3.0);
          for (const pEl of [arcEl, mobArcEl]) {
            if (!pEl) continue;
            pEl.style.strokeDashoffset = `${(1 - eased).toFixed(4)}`;
            pEl.style.opacity = op.toFixed(3);
          }
          for (const tEl of [trackEl, mobTrackEl]) {
            if (tEl) tEl.style.opacity = trackOp.toFixed(3);
          }
        };
        applyBridge();
        window.addEventListener('scroll', applyBridge, { passive: true });
        window.addEventListener('resize', applyBridge, { passive: true });
        return () => {
          window.removeEventListener('scroll', applyBridge);
          window.removeEventListener('resize', applyBridge);
        };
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
          ? smoothstep01(0.0, 0.1, p3) * (1 - smoothstep01(0.9, 0.985, p3))
          : 0;
        const s4Enter = inStage4
          ? smoothstep01(0.0, 0.1, p4) * (1 - smoothstep01(0.95, 0.998, p4))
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
        const s2HudOut = inStage3 || inStage4 ? 0 : 1 - smoothstep01(0.87, 0.95, p2);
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


        // Minimal etched-glass optical readout inside the lower gateway mirror.
        if (gatewayMsgRef.current) {
          const vhScale =
            window.innerWidth < 640
              ? Math.min(1, window.innerHeight / 780)
              : Math.min(1, window.innerHeight / 760);
          const labelFade = inStage2
            ? smoothstep01(0.72, 0.78, p2) * (1 - smoothstep01(0.855, 0.895, p2))
            : 0;
          gatewayMsgRef.current.style.opacity = labelFade.toFixed(3);
          gatewayMsgRef.current.style.transform = `translate(-50%, -50%) translateY(${((1 - labelFade) * 6).toFixed(1)}px) scale(${vhScale.toFixed(3)})`;
        }

        convertStageRef.current?.update(s3Enter, p3);
        growStageRef.current?.update(s4Enter, p4);

        // Suppress hero bridge while 3D stages are active (HomePage spine glides up inside Stage 04 dive)
        for (const pEl of [arcEl, mobArcEl, trackEl, mobTrackEl]) {
          if (!pEl) continue;
          if (pEl === arcEl || pEl === mobArcEl) {
            pEl.style.strokeDashoffset = '1';
          }
          pEl.style.opacity = '0';
        }
      };

      syncScrollOverlaysRef.current = syncScrollOverlays;

      let lastSyncedP = -1;
      const tickSync = () => {
        const curP =
          interactionRef.current.smoothScrollProgress ??
          interactionRef.current.scrollProgress;
        if (Math.abs(curP - lastSyncedP) < 0.00004) return;
        lastSyncedP = curP;
        syncScrollOverlays();
      };
      gsap.ticker.add(tickSync);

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

      return () => {
        gsap.ticker.remove(tickSync);
      };
    }, spacerEl);

    stageMode.scheduleRefresh();

    return () => {
      syncScrollOverlaysRef.current = null;
      ctx.revert();
    };
  }, [stagesEnabled, reducedMotion]);

  // Bounded physical wheel speed cap strictly inside the 3D journey (native speed resumes below in #about/#work)
  useEffect(() => {
    if (!stagesEnabled || reducedMotion) return;
    const spacerEl = spacerRef.current;
    if (!spacerEl) return;

    let wheelRaf = 0;
    let lastNow = 0;
    let targetY = window.scrollY;
    let lastWrittenY = window.scrollY;

    const cancelWheel = () => {
      if (wheelRaf) {
        window.cancelAnimationFrame(wheelRaf);
        wheelRaf = 0;
      }
      targetY = window.scrollY;
      lastWrittenY = window.scrollY;
    };

    const stepWheel = (now: number) => {
      const dt = lastNow > 0 ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)) : 0.016;
      lastNow = now;
      const currentY = window.scrollY;
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.5) {
        lastWrittenY = targetY;
        window.scrollTo({ top: targetY, behavior: 'instant' });
        wheelRaf = 0;
        lastNow = 0;
        return;
      }
      const maxStep = window.innerHeight * 1.25 * dt;
      const desired = diff * (1 - Math.exp(-10.5 * dt));
      const nextY = currentY + Math.max(-maxStep, Math.min(maxStep, desired));
      lastWrittenY = nextY;
      window.scrollTo({ top: nextY, behavior: 'instant' });
      wheelRaf = window.requestAnimationFrame(stepWheel);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const target = e.target as Element | null;
      if (target?.closest('[role="dialog"]')) return;

      const maxJourneyY = Math.max(
        0,
        spacerEl.offsetTop + spacerEl.offsetHeight - window.innerHeight,
      );
      const rawDelta =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * window.innerHeight
            : e.deltaY;
      if (Math.abs(rawDelta) < 0.1) return;

      const curY = window.scrollY;
      if (curY >= maxJourneyY && rawDelta > 0) {
        cancelWheel();
        return;
      }
      if (curY > maxJourneyY + 24 && rawDelta < 0) return;
      if (curY <= 0 && rawDelta < 0) return;

      e.preventDefault();
      if (!wheelRaf || Math.abs(curY - lastWrittenY) > 64) {
        targetY = curY;
      }

      const maxImpulse = window.innerHeight * 0.24;
      const clampedImpulse = Math.max(-maxImpulse, Math.min(maxImpulse, rawDelta));
      targetY = Math.max(0, Math.min(maxJourneyY + 12, targetY + clampedImpulse));

      const maxBuffer = window.innerHeight * 0.65;
      const bufDiff = targetY - curY;
      if (Math.abs(bufDiff) > maxBuffer) {
        targetY = curY + Math.sign(bufDiff) * maxBuffer;
      }

      if (!wheelRaf) {
        lastNow = performance.now();
        wheelRaf = window.requestAnimationFrame(stepWheel);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', cancelWheel, { passive: true });
    window.addEventListener('keydown', cancelWheel, { passive: true });

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', cancelWheel);
      window.removeEventListener('keydown', cancelWheel);
      cancelWheel();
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
    <div
      ref={spacerRef}
      className={`relative w-full ${
        !reducedMotion && stagesEnabled ? '-mb-[62svh]' : ''
      }`}
    >
      <section
        ref={heroRef}
        aria-label="Obsidian Signal Core"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`${
          !reducedMotion ? 'sticky top-0' : 'relative'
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
              key="obsidian-stage4-3d-v23"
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

        {/* Minimal etched hairline readout inside the lower gateway mirror */}
        <div
          ref={gatewayMsgRef}
          aria-hidden="true"
          style={{
            opacity: 0,
            transform: 'translate(-50%, -50%) translateY(6px) scale(1)',
            transformOrigin: 'center center',
            textShadow: '0 1px 12px rgba(4, 3, 2, 0.85)',
          }}
          className="pointer-events-none absolute left-1/2 top-[65.5%] z-20 flex flex-col items-center text-center"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-amber-200/22 bg-[#07090F]/72 px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-[0.22em] text-[#FEF3C7]/94 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md sm:text-[10px]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FDE68A] shadow-[0_0_10px_rgba(251,191,36,0.92)]" />
            <span>Signal received</span>
          </span>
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

        {/* Keep Stage 03 & 04 mounted when motion is allowed so toggling never spikes React/GPU */}
        {!reducedMotion ? <ConvertStage ref={convertStageRef} /> : null}
        {!reducedMotion ? <GrowStage ref={growStageRef} /> : null}

        {/* Subtle bottom nebula-to-canvas melt in Direct mode so hero seam has zero horizontal edge */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-[20svh] bg-gradient-to-b from-transparent to-canvas transition-opacity duration-200 ${
            stagesEnabled ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* Graceful organic curved signal emerging softly beneath Obsidian orb into HomePage S-wave river (Direct mode) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 360"
          preserveAspectRatio="none"
          className={`pointer-events-none absolute bottom-0 left-0 top-[64svh] z-20 hidden h-[36svh] w-full overflow-visible transition-opacity duration-200 lg:block ${
            stagesEnabled ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <defs>
            <linearGradient id="heroTrackGrad" x1="50%" y1="0%" x2="44%" y2="100%">
              <stop offset="0%" stopColor="var(--border-hairline)" stopOpacity="0" />
              <stop offset="40%" stopColor="var(--border-hairline)" stopOpacity="0.6" />
              <stop offset="100%" stopColor="var(--border-hairline)" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="heroCurveGrad" x1="50%" y1="0%" x2="44%" y2="100%">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0" />
              <stop offset="28%" stopColor="#22D3EE" stopOpacity="0.88" />
              <stop offset="100%" stopColor="var(--accent-core)" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            ref={heroTrackRef}
            d="M 600,0 C 595,120 558,240 532,360"
            fill="none"
            stroke="url(#heroTrackGrad)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            style={{ opacity: 0 }}
          />
          <path
            ref={emergeArcRef}
            d="M 600,0 C 595,120 558,240 532,360"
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
          viewBox="0 0 390 360"
          preserveAspectRatio="none"
          className={`pointer-events-none absolute bottom-0 left-0 top-[64svh] z-20 block h-[36svh] w-full overflow-visible transition-opacity duration-200 lg:hidden ${
            stagesEnabled ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <defs>
            <linearGradient id="heroTrackGradMobile" x1="50%" y1="0%" x2="31%" y2="100%">
              <stop offset="0%" stopColor="var(--border-hairline)" stopOpacity="0" />
              <stop offset="40%" stopColor="var(--border-hairline)" stopOpacity="0.6" />
              <stop offset="100%" stopColor="var(--border-hairline)" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="heroCurveGradMobile" x1="50%" y1="0%" x2="31%" y2="100%">
              <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0" />
              <stop offset="28%" stopColor="#22D3EE" stopOpacity="0.88" />
              <stop offset="100%" stopColor="var(--accent-core)" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            ref={mobileHeroTrackRef}
            d="M 195,0 C 190,120 150,240 122,360"
            fill="none"
            stroke="url(#heroTrackGradMobile)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            style={{ opacity: 0 }}
          />
          <path
            ref={mobileEmergeArcRef}
            d="M 195,0 C 190,120 150,240 122,360"
            pathLength={1}
            fill="none"
            stroke="url(#heroCurveGradMobile)"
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

      {/* Reduced-motion static Stage 02 Reach with escaped signal and simple fade reveal */}
      {reducedMotion && stagesEnabled ? <ReachEscapeField reducedMotion /> : null}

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
