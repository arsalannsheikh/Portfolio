import { ScrollTrigger } from './gsap';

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
