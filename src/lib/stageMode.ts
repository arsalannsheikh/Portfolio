import { ScrollTrigger } from './gsap';
import { spaceAudio } from './spaceAudio';

type Listener = (stagesEnabled: boolean) => void;

// Scroll animation stages are OFF by default; visitors opt in via the header toggle.
let enabled = false;
const listeners = new Set<Listener>();

export const stageMode = {
  isEnabled(): boolean {
    return enabled;
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  toggle(): void {
    const aboutEl =
      typeof document !== 'undefined' ? document.getElementById('about') : null;
    const prevScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const prevAboutTop = aboutEl
      ? aboutEl.getBoundingClientRect().top + prevScrollY
      : Infinity;

    const wasInOrPastAbout = prevScrollY >= prevAboutTop - 48;
    const offsetFromAbout = prevScrollY - prevAboutTop;
    const wasInside3DStages =
      enabled && !wasInOrPastAbout && prevScrollY > vh * 0.35;

    enabled = !enabled;
    listeners.forEach((fn) => fn(enabled));

    if (typeof window !== 'undefined') {
      // Wait 2 animation frames so React unmounts/mounts the stage spacer & GSAP re-binds triggers
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          const nextAboutEl = document.getElementById('about');
          if (wasInOrPastAbout && nextAboutEl) {
            const nextAboutTop =
              nextAboutEl.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
              top: Math.max(0, nextAboutTop + offsetFromAbout),
              behavior: 'instant',
            });
            ScrollTrigger.update();
          } else if (wasInside3DStages && nextAboutEl) {
            window.scrollTo({ top: 0, behavior: 'instant' });
            ScrollTrigger.update();
            nextAboutEl.scrollIntoView({ behavior: 'smooth' });
          } else if (prevScrollY <= vh * 0.35) {
            window.scrollTo({ top: 0, behavior: 'instant' });
            ScrollTrigger.update();
          }
        });
      });
    }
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
  const t = Math.min(1, (now - journeyStartTime) / journeyDurationMs);
  // Gentle ease at both ends, steady through the middle.
  const eased = t < 0.06 ? (t * t) / 0.06 : t > 0.97 ? 1 - ((1 - t) * (1 - t)) / 0.03 : t;
  const y = journeyStartY + (journeyEndY - journeyStartY) * Math.min(1, eased);
  window.scrollTo({ top: y, behavior: 'instant' });
  if (t >= 1) {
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
      journeyStartTime = performance.now();
      addJourneyInterruptListeners();
      setJourneyState('playing');
      journeyRaf = window.requestAnimationFrame(journeyTick);
    };
    if (!stageMode.isEnabled()) {
      stageMode.toggle();
      // Let React mount the stage spacer and GSAP re-bind first.
      window.setTimeout(begin, 420);
    } else if (journeyState === 'paused') {
      begin();
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      window.setTimeout(begin, 120);
    }
  },

  stop(): void {
    stopJourney();
  },
};
