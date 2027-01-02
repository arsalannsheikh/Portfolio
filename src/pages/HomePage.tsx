import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AboutDashboardSection } from '../components/AboutDashboardSection';
import { CertificatesSection } from '../components/CertificatesSection';
import { CreativeSection } from '../components/CreativeSection';
import { SignalHero } from '../components/SignalHero';
import { GtmStageSection } from '../components/GtmStageSection';
import { LabSection } from '../components/LabSection';
import { SkillsMarqueeSection } from '../components/SkillsMarqueeSection';
import { WorkPipelineSection } from '../components/WorkPipelineSection';
import { parsePaletteParam } from '../data/palettes';
import type { GtmDiscipline } from '../data/portfolio';
import { gsap, registerGsapPlugins } from '../lib/gsap';

export function HomePage() {
  const pipelineRef = useRef<HTMLDivElement>(null);
  const desktopCurveRef = useRef<SVGPathElement>(null);
  const mobileCurveRef = useRef<SVGPathElement>(null);
  const desktopOrbRef = useRef<HTMLDivElement>(null);
  const mobileOrbRef = useRef<HTMLDivElement>(null);

  const [disciplineFilter, setDisciplineFilter] =
    useState<GtmDiscipline>('all');
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));

  useEffect(() => {
    registerGsapPlugins();

    const containerEl = pipelineRef.current;
    if (!containerEl) return;

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      for (const path of [desktopCurveRef.current, mobileCurveRef.current]) {
        if (!path) continue;
        path.style.strokeDasharray = 'none';
        path.style.strokeDashoffset = '0';
      }
      if (desktopOrbRef.current) desktopOrbRef.current.style.opacity = '0';
      if (mobileOrbRef.current) mobileOrbRef.current.style.opacity = '0';
    });

    function wireCurvedSignal(
      pathEl: SVGPathElement | null,
      orbEl: HTMLDivElement | null,
      vbWidth: number,
      vbHeight: number,
    ) {
      if (!pathEl) return;
      const totalLength = pathEl.getTotalLength();
      pathEl.style.strokeDasharray = `${totalLength}`;
      pathEl.style.strokeDashoffset = `${totalLength}`;

      gsap.to(pathEl, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: containerEl,
          start: 'top 96%',
          end: 'bottom 84%',
          scrub: 0.45,
          onUpdate: (self) => {
            if (!orbEl || !containerEl) return;
            const pt = pathEl.getPointAtLength(self.progress * totalLength);
            const x = (pt.x / vbWidth) * containerEl.clientWidth;
            const y = (pt.y / vbHeight) * containerEl.clientHeight;
            orbEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            orbEl.style.opacity =
              self.progress > 0.01 && self.progress < 0.99 ? '1' : '0';
          },
        },
      });
    }

    mm.add(
      '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
      () => {
        const ctx = gsap.context(() => {
          wireCurvedSignal(desktopCurveRef.current, desktopOrbRef.current, 1200, 2400);
        }, containerEl);
        return () => ctx.revert();
      },
    );

    mm.add(
      '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
      () => {
        const ctx = gsap.context(() => {
          wireCurvedSignal(mobileCurveRef.current, mobileOrbRef.current, 390, 2400);
        }, containerEl);
        return () => ctx.revert();
      },
    );

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const items =
          containerEl.querySelectorAll<HTMLElement>('[data-scroll-reveal]');
        items.forEach((el) => {
          gsap.fromTo(
            el,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: el,
                start: 'top 88%',
                toggleActions: 'play none none reverse',
              },
            },
          );
        });
      }, containerEl);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <div>
      <SignalHero palette={activePalette} />

      {/* overflow-x-clip keeps sticky GtmStageSection functional while blocking horizontal scroll */}
      <div ref={pipelineRef} className="relative z-20 overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 bottom-0 -z-10 bg-gradient-to-b from-transparent via-canvas/95 via-[120px] to-canvas"
        />
        {/* Continuous curved glowing SVG signal path weaving through all sections */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 2400"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
        >
          <defs>
            <linearGradient
              id="curvedSpineGrad"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="var(--accent-core)" />
              <stop offset="35%" stopColor="var(--signal-mid)" />
              <stop offset="70%" stopColor="var(--signal-from)" />
              <stop offset="100%" stopColor="var(--signal-to)" />
            </linearGradient>
          </defs>
          <path
            d="M532,0 C548,140 84,220 92,430 C102,650 1110,640 1104,920 C1098,1180 78,1210 74,1450 C70,1690 74,1960 74,2360"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            ref={desktopCurveRef}
            d="M532,0 C548,140 84,220 92,430 C102,650 1110,640 1104,920 C1098,1180 78,1210 74,1450 C70,1690 74,1960 74,2360"
            fill="none"
            stroke="url(#curvedSpineGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 8px var(--core-bloom))' }}
          />
        </svg>

        <svg
          aria-hidden="true"
          viewBox="0 0 390 2400"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 block h-full w-full lg:hidden"
        >
          <defs>
            <linearGradient
              id="mobileSpineGrad"
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop offset="0%" stopColor="var(--accent-core)" />
              <stop offset="50%" stopColor="var(--signal-mid)" />
              <stop offset="100%" stopColor="var(--signal-to)" />
            </linearGradient>
          </defs>
          <path
            d="M122,0 C90,110 18,180 18,360 C18,680 32,960 22,1380 C16,1740 24,2050 24,2360"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            ref={mobileCurveRef}
            d="M122,0 C90,110 18,180 18,360 C18,680 32,960 22,1380 C16,1740 24,2050 24,2360"
            fill="none"
            stroke="url(#mobileSpineGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Traveling signal orbs riding along the curved SVG paths */}
        <div
          ref={desktopOrbRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-10 hidden h-3.5 w-3.5 rounded-full opacity-0 lg:block"
          style={{
            background: 'var(--accent-core)',
            boxShadow:
              '0 0 18px var(--core-bloom-hot), 0 0 34px var(--core-bloom)',
          }}
        />
        <div
          ref={mobileOrbRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-10 block h-3 w-3 rounded-full opacity-0 lg:hidden"
          style={{
            background: 'var(--accent-core)',
            boxShadow: '0 0 14px var(--core-bloom-hot)',
          }}
        />

        <AboutDashboardSection onSelectDiscipline={setDisciplineFilter} />

        <GtmStageSection />

        <WorkPipelineSection
          disciplineFilter={disciplineFilter}
          onChangeDiscipline={setDisciplineFilter}
        />

        <LabSection />

        <CreativeSection />

        <SkillsMarqueeSection />

        <CertificatesSection />
      </div>
    </div>
  );
}
