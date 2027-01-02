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
import { stageMode } from '../lib/stageMode';

interface SpineSample {
  y: number;
  len: number;
}

const SECTION_FLOW = [
  { id: 'about', side: 'left' },
  { id: 'pipeline', side: 'right' },
  { id: 'work', side: 'left' },
  { id: 'lab', side: 'right' },
  { id: 'creative', side: 'left' },
  { id: 'skills', side: 'right' },
  { id: 'certificates', side: 'left' },
] as const;

function lookupLengthAtY(samples: SpineSample[], targetY: number): number {
  if (samples.length === 0) return 0;
  if (targetY <= samples[0].y) return samples[0].len;
  const last = samples[samples.length - 1];
  if (targetY >= last.y) return last.len;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].y <= targetY) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const s0 = samples[lo];
  const s1 = samples[hi];
  const span = s1.y - s0.y;
  const t = span > 0.001 ? (targetY - s0.y) / span : 0;
  return s0.len + (s1.len - s0.len) * t;
}

export function HomePage() {
  const pipelineRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const trackPathRef = useRef<SVGPathElement>(null);
  const activePathRef = useRef<SVGPathElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);
  const samplesRef = useRef<SpineSample[]>([]);
  const totalLenRef = useRef(0);
  const heightRef = useRef(0);

  const [stagesEnabled, setStagesEnabled] = useState<boolean>(() =>
    stageMode.isEnabled(),
  );
  const [disciplineFilter, setDisciplineFilter] =
    useState<GtmDiscipline>('all');
  const [searchParams] = useSearchParams();
  const activePalette = parsePaletteParam(searchParams.get('palette'));

  useEffect(() => {
    return stageMode.subscribe(setStagesEnabled);
  }, []);

  // Build 1:1 pixel-accurate SVG spine from live DOM section positions + scroll-locked monotonic orb tracking
  useEffect(() => {
    const containerEl = pipelineRef.current;
    const svgEl = svgRef.current;
    const trackEl = trackPathRef.current;
    const activeEl = activePathRef.current;
    const orbEl = orbRef.current;
    if (!containerEl || !svgEl || !trackEl || !activeEl) return;

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    let rafId = 0;
    let displayY = 0;
    let lastTime = 0;
    let initialized = false;

    const renderAtY = (yPos: number) => {
      const totalLen = totalLenRef.current;
      const H = heightRef.current;
      if (totalLen <= 0) return;
      if (reduced) {
        activeEl.style.strokeDasharray = 'none';
        activeEl.style.strokeDashoffset = '0';
        if (orbEl) orbEl.style.opacity = '0';
        return;
      }
      const len = Math.max(0, Math.min(totalLen, lookupLengthAtY(samplesRef.current, yPos)));
      activeEl.style.strokeDasharray = `${totalLen.toFixed(2)}`;
      activeEl.style.strokeDashoffset = `${Math.max(0, totalLen - len).toFixed(2)}`;
      if (orbEl) {
        const pt = activeEl.getPointAtLength(len);
        orbEl.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        orbEl.style.opacity = yPos > 2 && yPos < H - 6 ? '1' : '0';
      }
    };

    const getTargetY = () => {
      const H = heightRef.current;
      const pipelineTop = containerEl.getBoundingClientRect().top + window.scrollY;
      return Math.max(0, Math.min(H, window.scrollY + window.innerHeight * 0.65 - pipelineTop));
    };

    const rebuildSpine = () => {
      const W = Math.max(1, Math.round(containerEl.clientWidth));
      const H = Math.max(1, Math.round(containerEl.scrollHeight));
      heightRef.current = H;
      svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);

      const cTop = containerEl.getBoundingClientRect().top;
      const isDesktop = W >= 1024;
      const contentLeft = Math.max(0, (W - 1160) / 2);
      const waveL = isDesktop
        ? Math.max(24, contentLeft >= 64 ? contentLeft - 14 : W * 0.055)
        : 14;
      const waveR = W - waveL;
      const startX = isDesktop ? W * (532 / 1200) : W * (122 / 390);

      const measured = SECTION_FLOW.map((entry) => {
        const el = document.getElementById(entry.id);
        if (!el) {
          return { id: entry.id, side: entry.side, top: 0, height: 420 };
        }
        const rect = el.getBoundingClientRect();
        return {
          id: entry.id,
          side: entry.side,
          top: Math.max(0, Math.round(rect.top - cTop)),
          height: Math.max(180, Math.round(rect.height)),
        };
      });

      let d = `M ${startX.toFixed(1)} 0`;

      if (isDesktop) {
        // Pure flowing organic S-wave river (cubic Bezier C segments ONLY — zero straight L segments, zero dots!)
        const about = measured[0];
        const aboutMidY = Math.max(220, about.top + about.height * 0.52);
        const anchors: Array<{ x: number; y: number }> = [
          { x: waveL, y: Math.min(H - 120, aboutMidY) },
        ];

        for (let i = 1; i < measured.length; i += 1) {
          const sec = measured[i];
          let x = sec.side === 'right' ? waveR : waveL;
          if (sec.id === 'skills') {
            x = Math.round(waveR * 0.88);
          } else if (sec.id === 'certificates') {
            x = waveL + 36;
          }
          const rawY =
            sec.id === 'certificates'
              ? Math.max(sec.top + 120, H - 40)
              : sec.top + sec.height * 0.5;
          const prevY = anchors[anchors.length - 1].y;
          const y = Math.min(H - 32, Math.max(prevY + 180, rawY));
          anchors.push({ x, y });
        }

        // First wide graceful arc sweeping smoothly downward-left from hero exit (532/1200, 0)
        const first = anchors[0];
        const cp1x = startX - 24;
        const cp1y = first.y * 0.36;
        const cp2x = first.x;
        const cp2y = first.y * 0.58;
        d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)} ${cp2x.toFixed(1)} ${cp2y.toFixed(1)} ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;

        // Continuous C¹ vertical-tangent S-wave curves linking every section
        for (let i = 1; i < anchors.length; i += 1) {
          const prev = anchors[i - 1];
          const curr = anchors[i];
          const dy = curr.y - prev.y;
          const c1y = prev.y + dy * 0.48;
          const c2y = curr.y - dy * 0.48;
          d += ` C ${prev.x.toFixed(1)} ${c1y.toFixed(1)} ${curr.x.toFixed(1)} ${c2y.toFixed(1)} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
        }
      } else {
        // Mobile: continuous meandering organic curves along left margin (zero straight ruler lines!)
        const waveMid = 34;
        const firstY = Math.min(H - 80, measured[0].top + 160);
        d += ` C ${(startX - 18).toFixed(1)} ${(firstY * 0.35).toFixed(1)} ${waveL.toFixed(1)} ${(firstY * 0.55).toFixed(1)} ${waveL.toFixed(1)} ${firstY.toFixed(1)}`;

        let prevX = waveL;
        let prevY = firstY;
        for (let i = 1; i < measured.length; i += 1) {
          const sec = measured[i];
          const nextX = i % 2 === 1 ? waveMid : waveL;
          const rawY =
            sec.id === 'certificates'
              ? Math.max(sec.top + 120, H - 32)
              : sec.top + sec.height * 0.5;
          const nextY = Math.min(H - 28, Math.max(prevY + 140, rawY));
          const dy = nextY - prevY;
          d += ` C ${prevX.toFixed(1)} ${(prevY + dy * 0.48).toFixed(1)} ${nextX.toFixed(1)} ${(nextY - dy * 0.48).toFixed(1)} ${nextX.toFixed(1)} ${nextY.toFixed(1)}`;
          prevX = nextX;
          prevY = nextY;
        }
      }

      trackEl.setAttribute('d', d);
      activeEl.setAttribute('d', d);

      const totalLen = activeEl.getTotalLength();
      totalLenRef.current = totalLen;
      const sampleCount = 480;
      const samples: SpineSample[] = [];
      let prevY = -Infinity;
      for (let i = 0; i <= sampleCount; i += 1) {
        const len = (i / sampleCount) * totalLen;
        const pt = activeEl.getPointAtLength(len);
        const yVal = Math.max(prevY, pt.y);
        prevY = yVal;
        samples.push({ y: yVal, len });
      }
      samplesRef.current = samples;

      const tY = getTargetY();
      if (!initialized) {
        displayY = tY;
        initialized = true;
      }
      renderAtY(reduced ? H : displayY);
    };

    const tick = (now: number) => {
      const dt = lastTime > 0 ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
      lastTime = now;
      const targetY = getTargetY();
      const diff = targetY - displayY;
      if (Math.abs(diff) < 0.6) {
        displayY = targetY;
        renderAtY(displayY);
        rafId = 0;
        lastTime = 0;
        return;
      }
      displayY += diff * (1 - Math.exp(-16 * dt));
      renderAtY(displayY);
      rafId = window.requestAnimationFrame(tick);
    };

    const scheduleTick = () => {
      if (reduced || rafId) return;
      rafId = window.requestAnimationFrame(tick);
    };

    rebuildSpine();

    const ro = new ResizeObserver(() => {
      rebuildSpine();
      scheduleTick();
    });
    ro.observe(containerEl);

    window.addEventListener('scroll', scheduleTick, { passive: true });
    window.addEventListener('resize', scheduleTick, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('scroll', scheduleTick);
      window.removeEventListener('resize', scheduleTick);
    };
  }, [stagesEnabled, disciplineFilter]);

  useEffect(() => {
    registerGsapPlugins();

    const containerEl = pipelineRef.current;
    if (!containerEl) return;

    const mm = gsap.matchMedia();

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
          className={`pointer-events-none absolute inset-x-0 bottom-0 -z-10 ${
            stagesEnabled
              ? '-top-24 bg-gradient-to-b from-transparent via-canvas/95 via-[120px] to-canvas'
              : 'top-0 bg-canvas'
          }`}
        />
        {/* Dynamic 1:1 pixel-accurate SVG signal spine following outer rails & section dividers */}
        <svg
          ref={svgRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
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
            ref={trackPathRef}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1.5"
          />
          <path
            ref={activePathRef}
            fill="none"
            stroke="url(#curvedSpineGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 8px var(--core-bloom))' }}
          />
        </svg>

        {/* Scroll-locked traveling signal orb riding along the live SVG spine */}
        <div
          ref={orbRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-10 h-3 w-3 rounded-full opacity-0 sm:h-3.5 sm:w-3.5"
          style={{
            background: 'var(--accent-core)',
            boxShadow:
              '0 0 18px var(--core-bloom-hot), 0 0 34px var(--core-bloom)',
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
