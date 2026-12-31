import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import type { MutableRefObject } from 'react';
import type { RouterInteractionState } from './SpaceStarfield';

export interface ReachEscapeFieldHandle {
  update: (active: boolean, p2: number, altitude: number) => void;
  reset: () => void;
}

interface ReachEscapeFieldProps {
  interactionRef?: MutableRefObject<RouterInteractionState>;
  reducedMotion?: boolean;
}

interface NoiseParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  baseAlpha: number;
  tint: [number, number, number];
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
}

interface SignalSample {
  x: number;
  y: number;
  r: number;
  v: number;
  vEsc: number;
  ratio: number;
}

const REACH_COPY = {
  num: '02',
  label: 'Reach',
  caption: 'Rise above the noise.',
  subtitle:
    'Heavy storm static drowns generic outreach. One clear signal breaks into open sky and earns attention.',
  eclipseTint:
    'radial-gradient(ellipse 68% 50% at 50% 48%, rgba(16, 24, 48, 0.14), rgba(8, 12, 26, 0.06) 52%, transparent 74%)',
} as const;

// Dimensionless Newtonian gravitational parameter for the central noise mass.
const GM = 1.0;
const SOFTENING_SQ = 0.0004;
const WELL_TILT_Y = 0.56;
const RING_RADII = [0.22, 0.36, 0.52, 0.71, 0.94, 1.2];
const MERIDIAN_COUNT = 8;
const SIGNAL_STEPS = 305;
const SIGNAL_DT = 0.01;
const NOISE_TRAIL_LEN = 5;
const DESKTOP_PARTICLE_COUNT = 56;
const MOBILE_PARTICLE_COUNT = 26;

function smoothstep01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Local escape velocity v_esc = sqrt(2 * GM / r) at distance r from the mass. */
function escapeVelocity(r: number): number {
  return Math.sqrt((2 * GM) / Math.max(r, 0.04));
}

/** Deterministic hash in [0, 1) so particle orbits stay balanced across reloads. */
function seeded01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Single Velocity Verlet gravity step for a bound orbiting noise particle. */
function stepNoiseParticle(p: NoiseParticle, dt: number): void {
  const r2 = p.x * p.x + p.y * p.y + SOFTENING_SQ;
  const r = Math.sqrt(r2);
  const invR3 = 1 / (r2 * r);
  const ax = -GM * p.x * invR3;
  const ay = -GM * p.y * invR3;

  const vxHalf = p.vx + 0.5 * ax * dt;
  const vyHalf = p.vy + 0.5 * ay * dt;

  p.x += vxHalf * dt;
  p.y += vyHalf * dt;

  const r2n = p.x * p.x + p.y * p.y + SOFTENING_SQ;
  const rn = Math.sqrt(r2n);
  const invR3n = 1 / (r2n * rn);
  const axn = -GM * p.x * invR3n;
  const ayn = -GM * p.y * invR3n;

  p.vx = vxHalf + 0.5 * axn * dt;
  p.vy = vyHalf + 0.5 * ayn * dt;

  // Enforce bound orbital speed strictly below v_esc = sqrt(2GM / r).
  const maxBoundSpeed = escapeVelocity(rn) * 0.96;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > maxBoundSpeed && speed > 1e-6) {
    const scale = maxBoundSpeed / speed;
    p.vx *= scale;
    p.vy *= scale;
  }
}

function recordNoiseTrail(p: NoiseParticle): void {
  p.trailHead = (p.trailHead + 1) % NOISE_TRAIL_LEN;
  p.trailX[p.trailHead] = p.x;
  p.trailY[p.trailHead] = p.y;
  if (p.trailCount < NOISE_TRAIL_LEN) {
    p.trailCount += 1;
  }
}

function createNoiseParticles(count: number): NoiseParticle[] {
  const particles: NoiseParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const frac = (i + 0.5) / count;
    // Semi-major axes spanning inner to outer well; denser in mid-well.
    const a = 0.25 + Math.pow(frac, 0.88) * 0.86 + (seeded01(i * 3.1 + 1) - 0.5) * 0.04;
    // Genuine elliptical eccentricities (0.14 .. 0.44), always bound (e < 1).
    const e = 0.14 + seeded01(i * 7.3 + 4) * 0.3;
    const omega = seeded01(i * 11.7 + 9) * Math.PI * 2;
    const direction = i % 9 === 0 ? -1 : 1;

    // Initialize at periapsis with exact vis-viva velocity v_p < v_esc(r_p).
    const rp = a * (1 - e);
    const vp = Math.sqrt((GM * (1 + e)) / (a * (1 - e)));

    const cosO = Math.cos(omega);
    const sinO = Math.sin(omega);

    const p: NoiseParticle = {
      x: rp * cosO,
      y: rp * sinO,
      vx: -sinO * vp * direction,
      vy: cosO * vp * direction,
      size: 0.9 + seeded01(i * 5.9 + 2) * 1.15,
      baseAlpha: 0.14 + seeded01(i * 13.1 + 7) * 0.22,
      tint:
        i % 3 === 0
          ? [124, 156, 198]
          : i % 3 === 1
            ? [148, 178, 214]
            : [108, 140, 182],
      trailX: new Float32Array(NOISE_TRAIL_LEN),
      trailY: new Float32Array(NOISE_TRAIL_LEN),
      trailHead: 0,
      trailCount: 0,
    };

    // Advance each orbit by a deterministic phase using real gravity steps.
    const warmupSteps = Math.floor(seeded01(i * 17.3 + 5) * 190);
    for (let s = 0; s < warmupSteps; s += 1) {
      stepNoiseParticle(p, 0.018);
      if (s >= warmupSteps - NOISE_TRAIL_LEN) {
        recordNoiseTrail(p);
      }
    }
    if (p.trailCount === 0) {
      recordNoiseTrail(p);
    }

    particles.push(p);
  }
  return particles;
}

/**
 * Integrates the signal's escape trajectory from a bound elliptical orbit inside
 * the gravity well using Newtonian gravity and v_esc = sqrt(2GM / r).
 * Rigidly rotated by a single constant angle (central-force symmetry) so the
 * hyperbolic escape asymptote leads cleanly into the upper-center orange entrance.
 */
function buildSignalPhysicsPath(): { samples: SignalSample[]; escapeIndex: number } {
  const raw: SignalSample[] = [];
  let x = 0.4;
  let y = 0;
  let vx = 0;
  let vy = Math.sqrt(GM / 0.4) * 0.94;
  let escapeIndex = Math.floor(SIGNAL_STEPS * 0.54);
  let escapedFound = false;

  for (let i = 0; i < SIGNAL_STEPS; i += 1) {
    const u = i / (SIGNAL_STEPS - 1);
    const r2 = x * x + y * y + SOFTENING_SQ;
    const r = Math.sqrt(r2);
    const v = Math.hypot(vx, vy);
    const vEsc = escapeVelocity(r);
    const ratio = v / vEsc;

    if (!escapedFound && ratio >= 1.0) {
      escapeIndex = i;
      escapedFound = true;
    }

    raw.push({ x, y, r, v, vEsc, ratio });

    // Smooth prograde tangential acceleration widens the orbit until v > v_esc,
    // after which pure Newtonian gravity shapes the open hyperbolic escape arc.
    const thrust =
      0.8 * smoothstep01(0.1, 0.28, u) * (1 - smoothstep01(0.6, 0.74, u));

    const invR3 = 1 / (r2 * r);
    const ax = -GM * x * invR3 + (v > 1e-6 ? (vx / v) * thrust : 0);
    const ay = -GM * y * invR3 + (v > 1e-6 ? (vy / v) * thrust : 0);

    const vxHalf = vx + 0.5 * ax * SIGNAL_DT;
    const vyHalf = vy + 0.5 * ay * SIGNAL_DT;
    x += vxHalf * SIGNAL_DT;
    y += vyHalf * SIGNAL_DT;

    const r2n = x * x + y * y + SOFTENING_SQ;
    const rn = Math.sqrt(r2n);
    const vn = Math.hypot(vxHalf, vyHalf);
    const invR3n = 1 / (r2n * rn);
    const axn = -GM * x * invR3n + (vn > 1e-6 ? (vxHalf / vn) * thrust : 0);
    const ayn = -GM * y * invR3n + (vn > 1e-6 ? (vyHalf / vn) * thrust : 0);

    vx = vxHalf + 0.5 * axn * SIGNAL_DT;
    vy = vyHalf + 0.5 * ayn * SIGNAL_DT;
  }

  const last = raw[raw.length - 1];
  const exitAngle = Math.atan2(last.y, last.x);
  const targetAngle = -Math.PI * 0.545;
  const rot = targetAngle - exitAngle;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const samples: SignalSample[] = raw.map((pt) => ({
    ...pt,
    x: pt.x * cosR - pt.y * sinR,
    y: pt.x * sinR + pt.y * cosR,
  }));

  return { samples, escapeIndex };
}

const SIGNAL_TRAJECTORY = buildSignalPhysicsPath();

interface ProjectionMetrics {
  cx: number;
  cy: number;
  wellScale: number;
  sagDepth: number;
  massRadius: number;
}

function getProjectionMetrics(width: number, height: number): ProjectionMetrics {
  const isMobile = width < 640;
  const cx = isMobile ? width * 0.56 : width * 0.585;
  const cy = isMobile ? height * 0.565 : height * 0.65;
  const wellScale = isMobile
    ? Math.min(width * 0.32, height * 0.21)
    : Math.min(width * 0.28, height * 0.35);
  return {
    cx,
    cy,
    wellScale,
    sagDepth: wellScale * 0.145,
    massRadius: Math.max(15, wellScale * 0.115),
  };
}

/** Projects orbital-plane (x, y) into screen space with gravitational well sag. */
function projectOrbital(
  x: number,
  y: number,
  m: ProjectionMetrics,
): { sx: number; sy: number } {
  const r = Math.hypot(x, y);
  const sag = Math.max(0, m.sagDepth / (r + 0.24) - m.sagDepth / 1.89);
  return {
    sx: m.cx + x * m.wellScale,
    sy: m.cy + y * m.wellScale * WELL_TILT_Y + sag,
  };
}

function drawGravityWellScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  particles: NoiseParticle[],
  scrollU: number,
  wellAlpha: number,
  signalAlpha: number,
): void {
  ctx.clearRect(0, 0, width, height);
  if (wellAlpha <= 0.004 && signalAlpha <= 0.004) return;

  const m = getProjectionMetrics(width, height);
  const massCenter = projectOrbital(0, 0, m);
  // Clamp mass center slightly above bottom of well funnel so rings bend visibly into it.
  const massY = m.cy + m.sagDepth * 1.18;

  // 1. Dark absorbing gravity shadow under the noise well
  if (wellAlpha > 0.004) {
    ctx.save();
    ctx.globalAlpha = wellAlpha;

    const shadowR = m.wellScale * 1.35;
    const shadowGrad = ctx.createRadialGradient(
      m.cx,
      massY,
      m.massRadius * 0.35,
      m.cx,
      m.cy + m.sagDepth * 0.45,
      shadowR,
    );
    shadowGrad.addColorStop(0, 'rgba(1, 3, 8, 0.82)');
    shadowGrad.addColorStop(0.28, 'rgba(2, 5, 13, 0.5)');
    shadowGrad.addColorStop(0.62, 'rgba(4, 9, 20, 0.16)');
    shadowGrad.addColorStop(1, 'rgba(4, 9, 20, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(m.cx, m.cy + m.sagDepth * 0.45, shadowR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Faint radial funnel meridians bending downward into the gravity well
    ctx.lineWidth = 0.85;
    for (let k = 0; k < MERIDIAN_COUNT; k += 1) {
      const ang = (k / MERIDIAN_COUNT) * Math.PI * 2 + 0.22;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const outer = projectOrbital(cosA * 1.26, sinA * 1.26, m);
      const inner = projectOrbital(cosA * 0.14, sinA * 0.14, m);

      const lineGrad = ctx.createLinearGradient(
        outer.sx,
        outer.sy,
        inner.sx,
        inner.sy,
      );
      lineGrad.addColorStop(0, 'rgba(116, 152, 198, 0)');
      lineGrad.addColorStop(0.45, 'rgba(116, 152, 198, 0.055)');
      lineGrad.addColorStop(0.88, 'rgba(130, 168, 214, 0.095)');
      lineGrad.addColorStop(1, 'rgba(92, 126, 174, 0.02)');

      ctx.strokeStyle = lineGrad;
      ctx.beginPath();
      const steps = 18;
      for (let s = 0; s <= steps; s += 1) {
        const rr = 1.26 - (s / steps) * (1.26 - 0.14);
        const pt = projectOrbital(cosA * rr, sinA * rr, m);
        if (s === 0) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.stroke();
    }

    // 3. Faint concentric rings depressed into the potential funnel
    const ringSegs = 72;
    for (let rIdx = 0; rIdx < RING_RADII.length; rIdx += 1) {
      const radius = RING_RADII[rIdx];
      const innerWeight = 1 - rIdx / (RING_RADII.length - 1);
      const ringAlpha = 0.048 + innerWeight * 0.115;

      // Back half (y < 0) slightly dimmer, front lip (y >= 0) subtly crisper
      for (let half = 0; half < 2; half += 1) {
        const startA = half === 0 ? Math.PI : 0;
        const endA = half === 0 ? Math.PI * 2 : Math.PI;
        const halfAlpha = half === 0 ? ringAlpha * 0.68 : ringAlpha;

        ctx.strokeStyle = `rgba(134, 172, 218, ${halfAlpha.toFixed(3)})`;
        ctx.lineWidth = 0.8 + innerWeight * 0.45;
        ctx.beginPath();
        for (let s = 0; s <= ringSegs / 2; s += 1) {
          const theta = startA + (s / (ringSegs / 2)) * (endA - startA);
          const pt = projectOrbital(
            Math.cos(theta) * radius,
            Math.sin(theta) * radius,
            m,
          );
          if (s === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();
      }
    }

    // Helper to draw either back-half (y < 0) or front-half (y >= 0) orbiting particles
    const drawNoiseLayer = (front: boolean) => {
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (front ? p.y < 0 : p.y >= 0) continue;

        const r = Math.hypot(p.x, p.y);
        const speed = Math.hypot(p.vx, p.vy);
        const speedBoost = Math.min(1, speed / 2.2);
        const depthFactor = front ? 1.0 : 0.72;
        const dotAlpha = Math.min(
          0.42,
          (p.baseAlpha + speedBoost * 0.08) * depthFactor,
        );
        const [cr, cg, cb] = p.tint;

        // Subtle short orbital streak reflecting local Keplerian speed
        if (p.trailCount > 1) {
          ctx.beginPath();
          for (let t = 0; t < p.trailCount; t += 1) {
            const idx =
              (p.trailHead - (p.trailCount - 1 - t) + NOISE_TRAIL_LEN) %
              NOISE_TRAIL_LEN;
            const pt = projectOrbital(p.trailX[idx], p.trailY[idx], m);
            if (t === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
          }
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(dotAlpha * 0.28).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.65, p.size * 0.6);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const pos = projectOrbital(p.x, p.y, m);
        // Slightly tighten particle radius when deep near core so inner well stays crisp
        const dotR = p.size * (0.86 + Math.min(0.24, r * 0.2));
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${dotAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pos.sx, pos.sy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // 4. Back-half dim orbiting noise particles (occluded behind dark mass)
    drawNoiseLayer(false);

    // 5. The dark, heavy central mass (the noise)
    const coreX = massCenter.sx;
    const coreY = massY;

    const wellVoid = ctx.createRadialGradient(
      coreX,
      coreY,
      m.massRadius * 0.2,
      coreX,
      coreY,
      m.massRadius * 2.35,
    );
    wellVoid.addColorStop(0, 'rgba(1, 2, 6, 0.96)');
    wellVoid.addColorStop(0.45, 'rgba(2, 4, 10, 0.72)');
    wellVoid.addColorStop(1, 'rgba(2, 4, 10, 0)');
    ctx.fillStyle = wellVoid;
    ctx.beginPath();
    ctx.arc(coreX, coreY, m.massRadius * 2.35, 0, Math.PI * 2);
    ctx.fill();

    const sphereGrad = ctx.createRadialGradient(
      coreX - m.massRadius * 0.3,
      coreY - m.massRadius * 0.34,
      m.massRadius * 0.1,
      coreX,
      coreY,
      m.massRadius,
    );
    sphereGrad.addColorStop(0, '#0c1426');
    sphereGrad.addColorStop(0.48, '#040710');
    sphereGrad.addColorStop(1, '#010205');
    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(coreX, coreY, m.massRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper-left gravitational horizon rim catching dim storm light
    const rimGrad = ctx.createLinearGradient(
      coreX - m.massRadius,
      coreY - m.massRadius,
      coreX + m.massRadius,
      coreY + m.massRadius,
    );
    rimGrad.addColorStop(0, 'rgba(128, 166, 214, 0.24)');
    rimGrad.addColorStop(0.45, 'rgba(72, 104, 148, 0.1)');
    rimGrad.addColorStop(1, 'rgba(12, 20, 36, 0.03)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(coreX, coreY, m.massRadius, 0, Math.PI * 2);
    ctx.stroke();

    // 6. Front-half dim orbiting noise particles
    drawNoiseLayer(true);

    ctx.restore();
  }

  // 7. The Signal — starts inside the well as just another particle, gains speed,
  // crosses v_esc = sqrt(2GM/r), stops curving, and arcs out with a brightening blue trail.
  if (signalAlpha > 0.004) {
    const samples = SIGNAL_TRAJECTORY.samples;
    const clampedU = Math.max(0, Math.min(1, scrollU));
    const exactIdx = clampedU * (samples.length - 1);
    const i0 = Math.floor(exactIdx);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = exactIdx - i0;

    const s0 = samples[i0];
    const s1 = samples[i1];
    const headX = s0.x + (s1.x - s0.x) * frac;
    const headY = s0.y + (s1.y - s0.y) * frac;
    const ratio = s0.ratio + (s1.ratio - s0.ratio) * frac;

    const awaken = smoothstep01(0.03, 0.44, clampedU);
    const escaped = smoothstep01(0.92, 1.16, ratio);
    const intensity = Math.min(1, 0.18 + awaken * 0.46 + escaped * 0.42);

    // Trail lengthens from a subtle dim whisper inside the well to a long sweeping arc on escape
    const trailSteps = Math.round(10 + awaken * 42 + escaped * 115);
    const trailStartIdx = Math.max(0, i0 - trailSteps);

    const trailPts: Array<{ sx: number; sy: number }> = [];
    for (let idx = trailStartIdx; idx <= i0; idx += 1) {
      trailPts.push(projectOrbital(samples[idx].x, samples[idx].y, m));
    }
    const headScreen = projectOrbital(headX, headY, m);
    trailPts.push(headScreen);

    ctx.save();
    ctx.globalAlpha = signalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const nPts = trailPts.length;
    if (nPts >= 2) {
      // Precompute smooth unit normals along the trail for seamless continuous tapered ribbons
      const normalsX = new Float32Array(nPts);
      const normalsY = new Float32Array(nPts);
      for (let k = 0; k < nPts; k += 1) {
        const prev = trailPts[Math.max(0, k - 1)];
        const next = trailPts[Math.min(nPts - 1, k + 1)];
        const tx = next.sx - prev.sx;
        const ty = next.sy - prev.sy;
        const len = Math.hypot(tx, ty) || 1;
        normalsX[k] = -ty / len;
        normalsY[k] = tx / len;
      }

      const drawTaperedRibbon = (
        startFrac: number,
        maxHalfWidth: number,
        rgb: string,
        midAlpha: number,
        headAlpha: number,
      ) => {
        const firstIdx = Math.min(
          nPts - 2,
          Math.max(0, Math.floor(startFrac * (nPts - 1))),
        );
        const span = nPts - 1 - firstIdx;
        if (span < 1) return;

        const tailPt = trailPts[firstIdx];
        const headPt = trailPts[nPts - 1];
        const grad = ctx.createLinearGradient(
          tailPt.sx,
          tailPt.sy,
          headPt.sx,
          headPt.sy,
        );
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.45, `rgba(${rgb}, ${midAlpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, ${headAlpha.toFixed(3)})`);

        ctx.beginPath();
        // Forward along left ribbon edge
        for (let k = firstIdx; k < nPts; k += 1) {
          const t = (k - firstIdx) / span;
          const hw = maxHalfWidth * Math.pow(t, 1.35);
          const px = trailPts[k].sx + normalsX[k] * hw;
          const py = trailPts[k].sy + normalsY[k] * hw;
          if (k === firstIdx) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        // Back along right ribbon edge
        for (let k = nPts - 1; k >= firstIdx; k -= 1) {
          const t = (k - firstIdx) / span;
          const hw = maxHalfWidth * Math.pow(t, 1.35);
          const px = trailPts[k].sx - normalsX[k] * hw;
          const py = trailPts[k].sy - normalsY[k] * hw;
          ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      };

      // 1. Wide sapphire-cobalt outer sheath
      drawTaperedRibbon(
        0,
        1.4 + intensity * 4.6,
        '2, 132, 199',
        0.09 + intensity * 0.2,
        0.22 + intensity * 0.42,
      );
      // 2. Electric-cyan mid plasma body
      drawTaperedRibbon(
        0.06,
        0.75 + intensity * 2.1,
        '56, 189, 248',
        0.14 + intensity * 0.34,
        0.34 + intensity * 0.56,
      );
      // 3. Fine icy-white inner core along leading half
      drawTaperedRibbon(
        0.36,
        0.38 + intensity * 0.82,
        '228, 249, 255',
        0.16 + intensity * 0.36,
        0.42 + intensity * 0.54,
      );
    }

    // Subtle luminance lift right as the signal crosses v = v_esc
    const thresholdPulse =
      Math.exp(-Math.pow((ratio - 1.02) / 0.14, 2)) * 0.32;

    // Wide atmospheric cyan-cobalt bloom around the bright signal point
    const bloomR = 8 + intensity * 25 + thresholdPulse * 14;
    const bloomGrad = ctx.createRadialGradient(
      headScreen.sx,
      headScreen.sy,
      0,
      headScreen.sx,
      headScreen.sy,
      bloomR,
    );
    bloomGrad.addColorStop(
      0,
      `rgba(232, 250, 255, ${(0.42 + intensity * 0.56).toFixed(3)})`,
    );
    bloomGrad.addColorStop(
      0.22,
      `rgba(56, 189, 248, ${(0.24 + intensity * 0.52).toFixed(3)})`,
    );
    bloomGrad.addColorStop(
      0.56,
      `rgba(2, 132, 199, ${(0.08 + intensity * 0.24).toFixed(3)})`,
    );
    bloomGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = bloomGrad;
    ctx.beginPath();
    ctx.arc(headScreen.sx, headScreen.sy, bloomR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous core point — brightest element on screen
    const coreR = 1.65 + intensity * 2.55;
    ctx.fillStyle = `rgba(248, 253, 255, ${(0.58 + intensity * 0.42).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(headScreen.sx, headScreen.sy, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export const ReachEscapeField = forwardRef<
  ReachEscapeFieldHandle,
  ReachEscapeFieldProps
>(function ReachEscapeField({ interactionRef, reducedMotion = false }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [reducedVisible, setReducedVisible] = useState(false);

  // Runtime state kept in refs for zero React re-renders during scroll/RAF
  const stateRef = useRef({
    active: false,
    p2: 0,
    altitude: 0,
    width: 0,
    height: 0,
    particles: [] as NoiseParticle[],
    particleCount: 0,
    rafId: 0,
    lastTime: 0,
  });

  // Reduced-motion static mode: plain opacity fade + single still frame of the escaped signal
  useEffect(() => {
    if (!reducedMotion) return;
    const el = rootRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let particles: NoiseParticle[] = [];
    let currentCount = 0;

    function renderStill() {
      if (!canvas || !ctx) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w === 0 || h === 0) return;

      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = w < 640 ? MOBILE_PARTICLE_COUNT : DESKTOP_PARTICLE_COUNT;
      if (currentCount !== targetCount) {
        particles = createNoiseParticles(targetCount);
        currentCount = targetCount;
      }

      // Draw still frame with the signal cleanly escaped out of the well
      drawGravityWellScene(ctx, w, h, particles, 0.88, 1, 1);
    }

    const ro = new ResizeObserver(renderStill);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    renderStill();

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setReducedVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.18 },
    );
    io.observe(el);

    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [reducedMotion]);

  // Interactive Stage 02 canvas setup: pauses RAF completely whenever Stage 02 is off screen
  const startLoopRef = useRef<(() => void) | null>(null);
  const stopLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;

    function syncSize() {
      if (!canvas || !ctx) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w === 0 || h === 0) return;

      st.width = w;
      st.height = h;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = w < 640 ? MOBILE_PARTICLE_COUNT : DESKTOP_PARTICLE_COUNT;
      if (st.particleCount !== targetCount) {
        st.particles = createNoiseParticles(targetCount);
        st.particleCount = targetCount;
      }
    }

    function stopLoop() {
      if (st.rafId !== 0) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = 0;
      }
    }

    function renderStep(now: number) {
      const inView = interactionRef ? interactionRef.current.inView : true;
      if (!st.active || !inView || document.hidden) {
        st.rafId = 0;
        return;
      }

      st.rafId = window.requestAnimationFrame(renderStep);

      const dt = st.lastTime > 0 ? Math.min(0.05, (now - st.lastTime) / 1000) : 0.016;
      st.lastTime = now;

      if (st.width === 0 || st.height === 0) return;

      // Advance bound elliptical orbits via real Newtonian gravity (2 Verlet substeps/frame)
      const simDt = dt * 0.62;
      const substeps = 2;
      const subDt = simDt / substeps;
      for (let i = 0; i < st.particles.length; i += 1) {
        const p = st.particles[i];
        for (let sub = 0; sub < substeps; sub += 1) {
          stepNoiseParticle(p, subDt);
        }
        recordNoiseTrail(p);
      }

      const p2 = st.p2;
      const altitude = st.altitude;
      const enterFade = smoothstep01(0.0, 0.025, p2);
      const wellOut =
        (1 - smoothstep01(0.3, 0.4, p2)) * (1 - smoothstep01(0.18, 0.52, altitude));
      const signalOut = 1 - smoothstep01(0.33, 0.41, p2);

      // Map dark-phase scroll progress (0 .. 0.355) cleanly onto the physics escape trajectory
      const scrollU = Math.max(0, Math.min(1, p2 / 0.355));

      drawGravityWellScene(
        ctx!,
        st.width,
        st.height,
        st.particles,
        scrollU,
        enterFade * wellOut,
        enterFade * signalOut,
      );
    }

    function startLoop() {
      const inView = interactionRef ? interactionRef.current.inView : true;
      if (st.rafId !== 0 || !st.active || !inView || document.hidden) return;
      st.lastTime = performance.now();
      st.rafId = window.requestAnimationFrame(renderStep);
    }

    startLoopRef.current = startLoop;
    stopLoopRef.current = stopLoop;

    function handleVisibilityChange() {
      if (document.hidden) {
        stopLoop();
      } else if (st.active) {
        startLoop();
      }
    }

    const ro = new ResizeObserver(syncSize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    syncSize();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopLoop();
      startLoopRef.current = null;
      stopLoopRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      ro.disconnect();
    };
  }, [interactionRef, reducedMotion]);

  useImperativeHandle(
    ref,
    () => {
      function applyReset() {
        const st = stateRef.current;
        st.active = false;
        st.p2 = 0;
        st.altitude = 0;
        stopLoopRef.current?.();
        if (rootRef.current) {
          rootRef.current.style.opacity = '0';
          rootRef.current.style.visibility = 'hidden';
        }
      }

      function applyUpdate(active: boolean, p2Raw: number, altitudeRaw: number) {
        const st = stateRef.current;
        const p2 = Math.max(0, Math.min(1, p2Raw));
        const altitude = Math.max(0, Math.min(1, altitudeRaw));
        const inView = interactionRef ? interactionRef.current.inView : true;
        // Stay active only while Stage 02's gravity-well / escape handoff phase is on screen
        const shouldRun = active && inView && p2 < 0.425;

        st.p2 = p2;
        st.altitude = altitude;
        st.active = shouldRun;

        if (rootRef.current) {
          rootRef.current.style.opacity = shouldRun ? '1' : '0';
          rootRef.current.style.visibility = shouldRun ? 'visible' : 'hidden';
        }

        if (shouldRun) {
          startLoopRef.current?.();
        } else {
          stopLoopRef.current?.();
        }
      }

      return {
        update: applyUpdate,
        reset: applyReset,
      };
    },
    [interactionRef],
  );

  if (reducedMotion) {
    return (
      <section
        ref={rootRef}
        aria-label="02 Reach"
        className="relative flex h-[100svh] w-full items-center justify-center overflow-hidden bg-[#040710]"
      >
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            reducedVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: REACH_COPY.eclipseTint }}
          />
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 block h-full w-full"
          />
          <div
            aria-live="polite"
            style={{
              textShadow:
                '0 2px 18px rgba(4, 7, 16, 0.92), 0 1px 4px rgba(4, 7, 16, 0.95)',
            }}
            className="pointer-events-none absolute bottom-7 left-4 z-30 max-w-[min(520px,84vw)] bg-[radial-gradient(ellipse_at_bottom_left,rgba(4,7,16,0.44)_0%,transparent_66%)] sm:bottom-10 sm:left-10"
          >
            <div className="flex items-center gap-3 font-mono text-xs text-white/85">
              <span className="text-signal">{REACH_COPY.num}</span>
              <span className="relative h-px w-14 overflow-hidden bg-white/30">
                <span
                  className="absolute inset-0 origin-left"
                  style={{
                    background: 'var(--accent-core)',
                    transform: 'scaleX(1)',
                  }}
                />
              </span>
              <span className="uppercase tracking-[0.12em]">
                {REACH_COPY.label}
              </span>
            </div>

            <h2 className="mt-2.5 text-2xl font-light tracking-[-0.03em] leading-[1.06] text-ink sm:text-4xl">
              {REACH_COPY.caption}
            </h2>

            <p className="mt-2 max-w-[40ch] text-xs leading-relaxed text-white/88 sm:text-sm">
              {REACH_COPY.subtitle}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      style={{ opacity: 0, visibility: 'hidden' }}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
      />
    </div>
  );
});
