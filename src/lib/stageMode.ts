import { ScrollTrigger } from './gsap';
import { spaceAudio } from './spaceAudio';

type Listener = (stagesEnabled: boolean) => void;

// Scroll animation stages are OFF by default; visitors opt in via the header toggle.
let enabled = false;
const listeners = new Set<Listener>();



// Scene-change transition: content blurs and dims slightly (never a black
// screen), the jump happens underneath, then it sharpens into the new scene.
let transitionBusy = false;
function transitionJump(jump: () => void, after?: () => void): void {
  if (transitionBusy) {
    jump();
    after?.();
    return;
  }
  transitionBusy = true;
  const veil = document.createElement('div');
  veil.style.cssText =
    'position:fixed;inset:0;z-index:9998;pointer-events:none;opacity:0;' +
    'background:rgba(5,7,13,0.55);backdrop-filter:blur(18px) saturate(1.2);' +
    '-webkit-backdrop-filter:blur(14px) saturate(1.2);transition:opacity 450ms ease';
  document.body.appendChild(veil);
  requestAnimationFrame(() => {
    veil.style.opacity = '1';
    window.setTimeout(() => {
      jump();
      window.setTimeout(() => {
        veil.style.opacity = '0';
        window.setTimeout(() => {
          veil.remove();
          transitionBusy = false;
          after?.();
        }, 470);
      }, 60);
    }, 460);
  });
}

export const stageMode = {
  isEnabled(): boolean {
    return enabled;
  },

  // Enable stages without toggle's landing logic (caller handles position).
  enableForJourney(): void {
    if (enabled) return;
    enabled = true;
    listeners.forEach((fn) => fn(enabled));
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  toggle(): void {
    if (typeof window === 'undefined') {
      enabled = !enabled;
      listeners.forEach((fn) => fn(enabled));
      return;
    }
    const vh = window.innerHeight;
    const prevScrollY = window.scrollY;
    const aboutEl = document.getElementById('about');
    const prevAboutTop = aboutEl
      ? aboutEl.getBoundingClientRect().top + prevScrollY
      : Infinity;
    // Only "past the journey" if About is actually on/above screen.
    const wasPastJourney = prevScrollY >= prevAboutTop - vh * 0.5;
    const offsetFromAbout = prevScrollY - prevAboutTop;

    const skippingJourney = enabled && prevScrollY > vh * 0.5 && !wasPastJourney;
    if (skippingJourney) {
      transitionJump(() => {
        enabled = false;
        listeners.forEach((fn) => fn(enabled));
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const aboutNow = document.getElementById('about');
            if (aboutNow) {
              const target =
                aboutNow.getBoundingClientRect().top + window.scrollY + 36;
              window.scrollTo({ top: target, behavior: 'instant' });
            }
            ScrollTrigger.refresh();
            ScrollTrigger.update();
          });
        });
      });
      return;
    }

    enabled = !enabled;
    listeners.forEach((fn) => fn(enabled));

    // Wait 2 frames so React mounts/unmounts the stage spacer, then land
    // deterministically. No smooth scrolling here: animated jumps through
    // a 2460vh spacer look like the film fast-forwarding.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        const nextAboutEl = document.getElementById('about');
        const nextAboutTop = nextAboutEl
          ? nextAboutEl.getBoundingClientRect().top + window.scrollY
          : 0;
        if (wasPastJourney) {
          // Near About (journey just finished): land cleanly below header,
          // not clipped at the hero/About boundary.
          const landingOffset =
            !enabled && offsetFromAbout < 36 ? 36 : offsetFromAbout;
          window.scrollTo({
            top: Math.max(0, nextAboutTop + landingOffset),
            behavior: 'instant',
          });
        } else if (!enabled && prevScrollY > vh * 0.5) {
          window.scrollTo({ top: nextAboutTop + 36, behavior: 'instant' });
        } else {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        ScrollTrigger.refresh();
        ScrollTrigger.update();
        window.dispatchEvent(new Event('resize'));
      });
    });
  },
};

// --- Journey autoplay: click play and the page scrolls itself through the
// stages like a film. Any wheel / touch / key pauses it where it is.
export type JourneyState = 'idle' | 'playing' | 'paused';
type JourneyListener = (state: JourneyState) => void;

let journeyState: JourneyState = 'idle';
const journeyListeners = new Set<JourneyListener>();
let journeyRaf = 0;
let journeyStartY = 0;
let journeyEndY = 0;
let journeyStartTime = 0;
let journeyDurationMs = 45000;

function setJourneyState(next: JourneyState): void {
  journeyState = next;
  journeyListeners.forEach((fn) => fn(next));
}

function journeyTargetY(): number {
  const aboutEl = document.getElementById('about');
  if (!aboutEl) return 0;
  return Math.max(0, aboutEl.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.15);
}

function journeyTick(now: number): void {
  const rawT = Math.min(1, (now - journeyStartTime) / journeyDurationMs);
  // Dwell warp: Convert (journey progress ~0.61-0.805) is the story beat,
  // so it gets a disproportionate share of the runtime instead of flying past.
  const warp = (x: number): number => {
    const pts: [number, number][] = [
      [0, 0],
      [0.42, 0.61],
      [0.72, 0.805],
      [1, 1],
    ];
    for (let i = 1; i < pts.length; i += 1) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
      }
    }
    return 1;
  };
  const t = warp(rawT);
  // Gentle ease at both ends, steady through the middle.
  const eased = t < 0.06 ? (t * t) / 0.06 : t > 0.97 ? 1 - ((1 - t) * (1 - t)) / 0.03 : t;
  const y = journeyStartY + (journeyEndY - journeyStartY) * Math.min(1, eased);
  window.scrollTo({ top: y, behavior: 'instant' });
  if (rawT >= 1) {
    stopJourney();
    return;
  }
  journeyRaf = window.requestAnimationFrame(journeyTick);
}

function pauseJourney(): void {
  if (journeyState !== 'playing') return;
  window.cancelAnimationFrame(journeyRaf);
  setJourneyState('paused');
}

function stopJourney(): void {
  window.cancelAnimationFrame(journeyRaf);
  removeJourneyInterruptListeners();
  if (journeyState !== 'idle') setJourneyState('idle');
}

function onJourneyInterrupt(): void {
  pauseJourney();
}

function addJourneyInterruptListeners(): void {
  window.addEventListener('wheel', onJourneyInterrupt, { passive: true });
  window.addEventListener('touchmove', onJourneyInterrupt, { passive: true });
  window.addEventListener('keydown', onJourneyInterrupt);
}

function removeJourneyInterruptListeners(): void {
  window.removeEventListener('wheel', onJourneyInterrupt);
  window.removeEventListener('touchmove', onJourneyInterrupt);
  window.removeEventListener('keydown', onJourneyInterrupt);
}

export const journeyPlayer = {
  state(): JourneyState {
    return journeyState;
  },

  subscribe(fn: JourneyListener): () => void {
    journeyListeners.add(fn);
    return () => {
      journeyListeners.delete(fn);
    };
  },

  play(): void {
    if (typeof window === 'undefined') return;
    if (journeyState === 'playing') {
      pauseJourney();
      return;
    }
    // Watching the journey includes its soundtrack.
    void spaceAudio.setEnabled(true);
    const begin = () => {
      journeyEndY = journeyTargetY();
      if (journeyEndY <= 0) return;
      // Resume from current position; restart from top if already past it.
      journeyStartY = window.scrollY >= journeyEndY - 4 ? 0 : window.scrollY;
      const remaining = (journeyEndY - journeyStartY) / journeyEndY;
      journeyDurationMs = Math.max(4000, 45000 * remaining);
      window.scrollTo({ top: journeyStartY, behavior: 'instant' });
      journeyStartTime = performance.now();
      addJourneyInterruptListeners();
      setJourneyState('playing');
      journeyRaf = window.requestAnimationFrame(journeyTick);
    };
    if (!stageMode.isEnabled() && window.scrollY > window.innerHeight * 0.5) {
      // Deep in the page with stages off: dissolve first, enable + land on
      // the core underneath, then play. Enabling first would yank the page.
      transitionJump(
        () => {
          stageMode.enableForJourney();
          window.scrollTo({ top: 0, behavior: 'instant' });
        },
        () => window.setTimeout(begin, 150),
      );
    } else if (!stageMode.isEnabled()) {
      stageMode.toggle();
      // Let React mount the stage spacer and GSAP re-bind first.
      window.setTimeout(begin, 420);
    } else if (journeyState === 'paused') {
      begin();
    } else if (window.scrollY > window.innerHeight * 0.5 && window.scrollY < journeyTargetY() - 4) {
      // Already inside the journey: continue from here, don't restart.
      begin();
    } else if (window.scrollY > window.innerHeight * 0.5) {
      // Deep in the page (e.g. Work): blur-dissolve back to the core,
      // then play. No fast-backward shot through the whole page.
      transitionJump(
        () => window.scrollTo({ top: 0, behavior: 'instant' }),
        () => begin(),
      );
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      window.setTimeout(begin, 120);
    }
  },

  stop(): void {
    stopJourney();
  },
};
