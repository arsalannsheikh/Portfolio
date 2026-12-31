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

interface ConvectiveParcel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  buoyancy: number;
  drag: number;
  shearDir: number;
  depth: number;
  cooled: number;
  seed: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailHead: number;
  trailCount: number;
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

const DESKTOP_PARCEL_COUNT = 48;
const MOBILE_PARCEL_COUNT = 22;
const TRAIL_LEN = 12;
const WARMUP_STEPS = 120;
const GRAVITY_COOL_ACCEL = 0.24;
const ACTIVE_P2_CUTOFF = 0.48;

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function smoothstep01(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** Deterministic hash in [0, 1) so parcel distributions stay balanced across reloads. */
function seeded01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Computes the capping inversion ceiling parameters coupled reversibly to
 * Stage 02 scroll progress (p2) and shader breakthrough altitude.
 */
function computeCeilingState(p2: number, altitude: number) {
  const breach = Math.max(
    smoothstep01(0.24, 0.44, p2),
    smoothstep01(0.18, 0.68, altitude),
  );
  // Descends smoothly from 0.23 at p2=0 -> ~0.35 approaching cap -> 0.88 as breach completes
  const approachDrop = smoothstep01(0.0, 0.26, p2) * 0.12;
  const capNorm = 0.23 + approachDrop + breach * 0.53;
  // Overshooting dome lifts upward at center as the focused signal punches the inversion
  const domeLift =
    smoothstep01(0.08, 0.24, p2) * (1 - smoothstep01(0.32, 0.48, p2)) * 0.065;
  // Center parting opens the mist softly outward into flanking vapor wisps
  const partAmount = smoothstep01(0.3, 0.85, breach);

  return { capNorm, breach, domeLift, partAmount };
}

/** Local capping ceiling height yNorm(xNorm) including the central overshooting top dome. */
function localCapNorm(
  xNorm: number,
  capBase: number,
  domeLift: number,
  partAmount: number,
): number {
  const dx = xNorm - 0.5;
  const dome = Math.exp(-(dx * dx) / 0.022) * domeLift * (1 - partAmount * 0.55);
  // Subtle undulating cloud-deck contour away from center
  const wave =
    Math.sin(xNorm * 11.4 + 0.6) * 0.011 + Math.cos(xNorm * 23.0 - 0.4) * 0.005;
  return capBase - dome + wave;
}

/** Picks a spawn x in [0.04, 0.96], mostly flanking the centered 3D blue signal corridor. */
function pickFlankingX(randA: number, randB: number): number {
  const raw = 0.04 + randA * 0.92;
  if (Math.abs(raw - 0.5) < 0.06) {
    const side = raw < 0.5 ? -1 : 1;
    return Math.max(0.04, Math.min(0.96, 0.5 + side * (0.065 + randB * 0.18)));
  }
  return raw;
}

function recordTrailPoint(p: ConvectiveParcel): void {
  p.trailHead = (p.trailHead + 1) % TRAIL_LEN;
  p.trailX[p.trailHead] = p.x;
  p.trailY[p.trailHead] = p.y;
  if (p.trailCount < TRAIL_LEN) {
    p.trailCount += 1;
  }
}

function resetTrailAtCurrent(p: ConvectiveParcel): void {
  p.trailHead = 0;
  p.trailCount = 1;
  p.trailX[0] = p.x;
  p.trailY[0] = p.y;
}

function spawnParcelFromBottom(
  p: ConvectiveParcel,
  randSeed: number,
  initialY?: number,
): void {
  const r1 = seeded01(randSeed + 1.3);
  const r2 = seeded01(randSeed + 5.7);
  const r3 = seeded01(randSeed + 9.1);
  const r4 = seeded01(randSeed + 14.9);
  const r5 = seeded01(randSeed + 21.4);

  p.x = pickFlankingX(r1, r2);
  p.y = initialY !== undefined ? initialY : 0.96 + r3 * 0.14;
  p.depth = 0.25 + r4 * 0.75;
  p.buoyancy = 0.17 + r5 * 0.18;
  p.drag = 1.6 + seeded01(randSeed + 28.2) * 1.4;
  p.vx = (seeded01(randSeed + 33.6) - 0.5) * 0.025;
  p.vy = -(0.07 + r4 * 0.11) * (0.7 + 0.45 * p.depth);
  // Push outward away from the central updraft core when hitting the inversion cap
  const sideBias = p.x < 0.5 ? -1 : 1;
  p.shearDir = sideBias * (0.65 + seeded01(randSeed + 40.1) * 0.7);
  p.cooled = 0;
  p.seed = randSeed;
  resetTrailAtCurrent(p);
}

/**
 * Single physics step combining Archimedes' buoyancy, inversion cooling & outward
 * wind shear near the capping ceiling, crosswind turbulence, and quadratic drag.
 */
function stepParcel(
  p: ConvectiveParcel,
  dt: number,
  elapsed: number,
  capBase: number,
  domeLift: number,
  partAmount: number,
): void {
  const ceilingY = localCapNorm(p.x, capBase, domeLift, partAmount);
  const distBelow = p.y - ceilingY;

  let ax = 0;
  let ay = 0;

  // Below the capping inversion, positive thermal buoyancy lifts the parcel upward.
  // Approaching/at the cap (distBelow < 0.16), cold stable air cools the parcel,
  // reverses its buoyancy downward, and shears it sideways into anvil spread.
  if (distBelow < 0.16) {
    const capProximity = clamp01((0.16 - distBelow) / 0.16);
    const coolRate = 1.45 + capProximity * 3.1;
    p.cooled = Math.min(1, p.cooled + dt * coolRate);

    // Outward wind shear along the inversion lid
    const shearBand = Math.exp(-Math.pow((distBelow - 0.02) / 0.085, 2));
    ax += p.shearDir * (0.14 + 0.24 * p.depth) * (0.35 * capProximity + shearBand);

    // Hard thermal lid keeps noise parcels from piercing the stratosphere
    if (distBelow < 0) {
      ay += Math.min(1.6, 0.5 + -distBelow * 8.5);
    }
  } else if (p.cooled > 0) {
    // Once cooled at the cap, noise parcels continue sinking as downdrafts/rain streaks
    p.cooled = Math.min(1, p.cooled + dt * 0.28);
  }

  // Net buoyancy force (upward when warm, downward gravity/downdraft once cooled)
  const netBuoyancy = p.buoyancy * (1 - p.cooled * 1.45) - p.cooled * GRAVITY_COOL_ACCEL;
  ay -= netBuoyancy;

  // Subtle deterministic atmospheric crosswind turbulence
  const crossWind =
    Math.sin(p.y * 9.0 + elapsed * 0.85 + p.seed) * 0.036 +
    Math.cos(p.x * 7.5 - elapsed * 0.62 + p.seed * 1.3) * 0.018;
  ax += crossWind * (0.45 + 0.55 * (1 - p.cooled * 0.4));

  // Quadratic aerodynamic drag: F_d = -k * v * |v|
  const speed = Math.hypot(p.vx, p.vy);
  ax -= p.drag * p.vx * speed;
  ay -= p.drag * p.vy * speed;

  // Semi-implicit Euler integration
  p.vx += ax * dt;
  p.vy += ay * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Gentle side containment drift without hard bounces
  if (p.x < 0.015) {
    p.x = 0.015;
    p.vx = Math.abs(p.vx) * 0.35;
  } else if (p.x > 0.985) {
    p.x = 0.985;
    p.vx = -Math.abs(p.vx) * 0.35;
  }
}

function createParcels(count: number): ConvectiveParcel[] {
  const parcels: ConvectiveParcel[] = [];
  const initCap = 0.23;

  for (let i = 0; i < count; i += 1) {
    const seed = i * 7.919 + 3.17;
    const p: ConvectiveParcel = {
      x: 0.5,
      y: 0.8,
      vx: 0,
      vy: -0.1,
      buoyancy: 0.24,
      drag: 2.0,
      shearDir: i % 2 === 0 ? -1 : 1,
      depth: 0.6,
      cooled: 0,
      seed,
      trailX: new Float32Array(TRAIL_LEN),
      trailY: new Float32Array(TRAIL_LEN),
      trailHead: 0,
      trailCount: 0,
    };

    const startY = 0.3 + seeded01(seed + 45.2) * 0.78;
    spawnParcelFromBottom(p, seed, startY);

    // Deterministically stagger warmup so frame 0 shows rising, stalling, curling, and falling streaks
    const steps = 38 + Math.floor(seeded01(seed + 58.3) * (WARMUP_STEPS - 38));
    for (let s = 0; s < steps; s += 1) {
      stepParcel(p, 0.025, s * 0.025, initCap, 0, 0);
      if (p.y > 1.12 || p.y < 0.08) {
        spawnParcelFromBottom(p, seed + s * 0.37, 0.95 + seeded01(seed + s) * 0.14);
      }
      if (s >= steps - TRAIL_LEN) {
        recordTrailPoint(p);
      }
    }
    if (p.trailCount === 0) {
      recordTrailPoint(p);
    }

    parcels.push(p);
  }

  return parcels;
}

/** Shifts all parcel positions & trails vertically for scroll-reversible parallax. */
function applyScrollParallax(
  parcels: ConvectiveParcel[],
  dp2: number,
  capNorm: number,
): void {
  if (Math.abs(dp2) < 1e-5) return;

  const isJump = Math.abs(dp2) > 0.12;
  for (let i = 0; i < parcels.length; i += 1) {
    const p = parcels[i];
    const shift = dp2 * (0.85 + 0.65 * p.depth) * 1.35;
    p.y += shift;

    for (let t = 0; t < p.trailCount; t += 1) {
      const idx = (p.trailHead - t + TRAIL_LEN) % TRAIL_LEN;
      p.trailY[idx] += shift;
    }

    // Wrap smoothly if a rapid scrub pushes parcels past screen margins while inside storm
    if (capNorm < 0.76) {
      if (p.y < -0.16 && dp2 < 0) {
        p.y = 0.96 + seeded01(p.seed + i + p.y) * 0.12;
        p.cooled = 0;
        p.vy = -(0.07 + p.depth * 0.1);
        resetTrailAtCurrent(p);
      } else if (p.y > 1.18 && dp2 < 0) {
        p.y = Math.max(capNorm + 0.08, 0.3 + seeded01(p.seed * 1.7 + i) * 0.66);
        resetTrailAtCurrent(p);
      } else if (isJump && p.y > 1.18) {
        // When jumping back into storm deck, keep visible distribution
        resetTrailAtCurrent(p);
      }
    }
  }
}

/** Soft layered atmospheric mist bands tracing the capping inversion (no ctx.filter blurs). */
function drawInversionCeiling(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  capNorm: number,
  breach: number,
  domeLift: number,
  partAmount: number,
  masterAlpha: number,
): void {
  const segs = 40;
  const bandThickness = height * (0.115 + (1 - breach) * 0.045);

  // Split into left/center/right horizontal fades so the ceiling visibly parts outward on breach
  const drawMistPass = (
    offsetY: number,
    thickness: number,
    slateAlpha: number,
    amberAlpha: number,
    isRim: boolean,
  ) => {
    const startX = 0;
    const endX = width;

    // Sample ceiling contour points
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      const y = localCapNorm(u, capNorm, domeLift, partAmount) * height + offsetY;
      pts.push({ x: startX + u * (endX - startX), y });
    }

    const midY = localCapNorm(0.5, capNorm, domeLift, partAmount) * height + offsetY;
    const vGrad = ctx.createLinearGradient(0, midY - thickness * 0.55, 0, midY + thickness * 0.55);

    const mixR = Math.round(82 + (224 - 82) * breach);
    const mixG = Math.round(118 + (138 - 118) * breach);
    const mixB = Math.round(162 + (62 - 162) * breach);
    const baseA = (slateAlpha * (1 - breach) + amberAlpha * breach) * masterAlpha;

    if (isRim) {
      vGrad.addColorStop(0, `rgba(${mixR}, ${mixG}, ${mixB}, 0)`);
      vGrad.addColorStop(0.5, `rgba(${mixR}, ${mixG}, ${mixB}, ${baseA.toFixed(3)})`);
      vGrad.addColorStop(1, `rgba(${mixR}, ${mixG}, ${mixB}, 0)`);
    } else {
      vGrad.addColorStop(0, `rgba(10, 18, 34, 0)`);
      vGrad.addColorStop(0.45, `rgba(${mixR}, ${mixG}, ${mixB}, ${baseA.toFixed(3)})`);
      vGrad.addColorStop(0.82, `rgba(14, 24, 44, ${(baseA * 0.35).toFixed(3)})`);
      vGrad.addColorStop(1, `rgba(14, 24, 44, 0)`);
    }

    ctx.save();
    // Part the center cleanly outward into flanking vapor wisps during breakthrough
    if (partAmount > 0.01) {
      const gapHalfW = width * (0.04 + partAmount * 0.34);
      const drawHalf = (isLeft: boolean) => {
        ctx.save();
        ctx.beginPath();
        if (isLeft) {
          ctx.rect(0, 0, Math.max(0, width * 0.5 - gapHalfW + width * 0.06), height);
        } else {
          ctx.rect(Math.min(width, width * 0.5 + gapHalfW - width * 0.06), 0, width, height);
        }
        ctx.clip();
        ctx.globalAlpha = 1 - partAmount * 0.38;
        ctx.fillStyle = vGrad;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y - thickness * 0.55);
        for (let i = 1; i <= segs; i += 1) {
          ctx.lineTo(pts[i].x, pts[i].y - thickness * 0.55);
        }
        for (let i = segs; i >= 0; i -= 1) {
          ctx.lineTo(pts[i].x, pts[i].y + thickness * 0.55);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawHalf(true);
      drawHalf(false);
    } else {
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - thickness * 0.55);
      for (let i = 1; i <= segs; i += 1) {
        ctx.lineTo(pts[i].x, pts[i].y - thickness * 0.55);
      }
      for (let i = segs; i >= 0; i -= 1) {
        ctx.lineTo(pts[i].x, pts[i].y + thickness * 0.55);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Fine backlit crest contour highlighting the physical inversion boundary
    if (isRim) {
      const hGrad = ctx.createLinearGradient(0, 0, width, 0);
      hGrad.addColorStop(0, `rgba(${mixR}, ${mixG}, ${mixB}, 0)`);
      hGrad.addColorStop(0.24, `rgba(${mixR}, ${mixG}, ${mixB}, ${(baseA * 0.85).toFixed(3)})`);
      hGrad.addColorStop(
        0.5,
        `rgba(${mixR}, ${mixG}, ${mixB}, ${(baseA * (1.25 - partAmount * 1.15)).toFixed(3)})`,
      );
      hGrad.addColorStop(0.76, `rgba(${mixR}, ${mixG}, ${mixB}, ${(baseA * 0.85).toFixed(3)})`);
      hGrad.addColorStop(1, `rgba(${mixR}, ${mixG}, ${mixB}, 0)`);

      ctx.strokeStyle = hGrad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= segs; i += 1) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  drawMistPass(-bandThickness * 0.08, bandThickness, 0.065, 0.082, false);
  drawMistPass(bandThickness * 0.06, bandThickness * 0.55, 0.048, 0.062, false);
  drawMistPass(-2, bandThickness * 0.28, 0.088, 0.11, true);
}

/** Whisper-faint laminar cyan streamlines framing the existing centered 3D blue signal. */
function drawLaminarSlipstream(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  capNorm: number,
  breach: number,
  domeLift: number,
  partAmount: number,
  elapsed: number,
  masterAlpha: number,
): void {
  if (masterAlpha <= 0.01) return;

  const offsets = [-0.055, -0.022, 0.022, 0.055];
  const capYCenter = localCapNorm(0.5, capNorm, domeLift, partAmount);
  const topY = Math.max(0.06, capYCenter - 0.14 - breach * 0.12) * height;
  const bottomY = height * 0.94;
  const spanY = bottomY - topY;
  if (spanY < 30) return;

  ctx.save();
  ctx.lineCap = 'round';
  const segs = 22;

  for (let l = 0; l < offsets.length; l += 1) {
    const baseOffset = offsets[l];
    const isInner = Math.abs(baseOffset) < 0.03;
    const baseAlpha = (isInner ? 0.095 : 0.052) * (1 - breach * 0.35) * masterAlpha;
    if (baseAlpha <= 0.005) continue;

    const grad = ctx.createLinearGradient(0, bottomY, 0, topY);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.28, `rgba(56, 189, 248, ${(baseAlpha * 0.72).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(125, 211, 252, ${baseAlpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = isInner ? 1.15 : 0.85;
    ctx.beginPath();

    for (let s = 0; s <= segs; s += 1) {
      const t = s / segs; // 0 bottom -> 1 top
      const y = bottomY - t * spanY;
      // Gently converges in the focused updraft core, then curls softly outward around the dome top
      const pinch = 1 - Math.sin(t * Math.PI * 0.78) * 0.32;
      const domeFlare = Math.pow(Math.max(0, t - 0.66) / 0.34, 2) * (0.048 + breach * 0.04);
      const side = Math.sign(baseOffset);
      const sway = Math.sin(t * 6.5 - elapsed * 1.15 + l * 1.7) * 0.0045;
      const x =
        (0.5 + baseOffset * pinch + side * domeFlare + sway) * width;

      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws tapered translucent streaks for rising, stalling/curling, and falling noise parcels. */
function drawNoiseParcels(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  parcels: ConvectiveParcel[],
  masterAlpha: number,
): void {
  if (masterAlpha <= 0.01) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < parcels.length; i += 1) {
    const p = parcels[i];
    if (p.y < -0.15 || p.y > 1.15) continue;

    // Fade gently near viewport edges
    const edgeV = smoothstep01(-0.08, 0.08, p.y) * (1 - smoothstep01(0.94, 1.12, p.y));
    const edgeH = smoothstep01(0.0, 0.06, p.x) * (1 - smoothstep01(0.94, 1.0, p.x));
    const vis = edgeV * edgeH * masterAlpha;
    if (vis <= 0.01) continue;

    // Classify thermal state smoothly from vertical velocity & cooling
    const isFalling = p.vy > 0.025 && p.cooled > 0.55;
    const isStalling = !isFalling && (Math.abs(p.vy) < 0.048 || p.cooled > 0.3);

    let r = 130;
    let g = 170;
    let b = 212;
    let alphaPeak = 0.12 + p.depth * 0.17; // 0.12 .. 0.29 rising
    let widthBase = 0.95 + p.depth * 1.1;

    if (isStalling) {
      r = 118;
      g = 146;
      b = 180;
      alphaPeak = 0.08 + p.depth * 0.11; // 0.08 .. 0.19 stalling/curling
      widthBase = 0.9 + p.depth * 0.85;
    } else if (isFalling) {
      r = 96;
      g = 126;
      b = 164;
      alphaPeak = 0.07 + p.depth * 0.095; // 0.07 .. 0.165 rain/downdraft
      widthBase = 0.65 + p.depth * 0.55;
    }

    const alpha = alphaPeak * vis;
    const headX = p.x * width;
    const headY = p.y * height;

    if (p.trailCount >= 2) {
      const tailIdx = (p.trailHead - (p.trailCount - 1) + TRAIL_LEN) % TRAIL_LEN;
      const tailX = p.trailX[tailIdx] * width;
      const tailY = p.trailY[tailIdx] * height;

      // Guard against long jump lines if trail was far away
      if (Math.hypot(headX - tailX, headY - tailY) < height * 0.28) {
        const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
        grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.48).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = widthBase;
        ctx.beginPath();
        for (let t = p.trailCount - 1; t >= 0; t -= 1) {
          const idx = (p.trailHead - t + TRAIL_LEN) % TRAIL_LEN;
          const sx = p.trailX[idx] * width;
          const sy = p.trailY[idx] * height;
          if (t === p.trailCount - 1) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
    }

    // Subtle dim head dot on rising parcels so competing updrafts remain legible without competing with the 3D signal
    if (!isFalling) {
      const headR = (0.9 + p.depth * 0.8) * (isStalling ? 0.82 : 1.0);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.3, alpha * 1.15).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(headX, headY, headR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawLiveConvectiveScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  parcels: ConvectiveParcel[],
  p2: number,
  altitude: number,
  elapsed: number,
): void {
  ctx.clearRect(0, 0, width, height);

  const enterFade = smoothstep01(0.0, 0.025, p2);
  const exitFade =
    (1 - smoothstep01(0.36, 0.46, p2)) * (1 - smoothstep01(0.48, 0.85, altitude));
  const masterAlpha = enterFade * exitFade;
  if (masterAlpha <= 0.004) return;

  const { capNorm, breach, domeLift, partAmount } = computeCeilingState(p2, altitude);

  drawInversionCeiling(ctx, width, height, capNorm, breach, domeLift, partAmount, masterAlpha);
  drawLaminarSlipstream(
    ctx,
    width,
    height,
    capNorm,
    breach,
    domeLift,
    partAmount,
    elapsed,
    masterAlpha,
  );
  drawNoiseParcels(ctx, width, height, parcels, masterAlpha);
}

/** Static still frame for prefers-reduced-motion: punched-through blue signal above the dark storm ceiling. */
function drawReducedMotionStill(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  parcels: ConvectiveParcel[],
): void {
  ctx.clearRect(0, 0, width, height);

  // Subtle warm orange breakthrough glow above the parted storm ceiling
  const skyGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.14,
    width * 0.02,
    width * 0.5,
    height * 0.22,
    Math.max(width, height) * 0.58,
  );
  skyGrad.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  skyGrad.addColorStop(0.38, 'rgba(234, 88, 12, 0.1)');
  skyGrad.addColorStop(1, 'rgba(4, 7, 16, 0)');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const capNorm = 0.46;
  const breach = 0.55;
  const domeLift = 0.048;
  const partAmount = 0.48;

  drawInversionCeiling(ctx, width, height, capNorm, breach, domeLift, partAmount, 1);
  drawLaminarSlipstream(ctx, width, height, capNorm, breach, domeLift, partAmount, 0, 1);
  drawNoiseParcels(ctx, width, height, parcels, 1);

  // Single bright cyan-blue signal punching cleanly above the storm ceiling
  const sigX = width * 0.5;
  const sigY = height * 0.24;
  const tailY = height * 0.72;

  ctx.save();
  ctx.lineCap = 'round';

  const trailGrad = ctx.createLinearGradient(sigX, tailY, sigX, sigY);
  trailGrad.addColorStop(0, 'rgba(2, 132, 199, 0)');
  trailGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.45)');
  trailGrad.addColorStop(1, 'rgba(224, 247, 255, 0.92)');

  ctx.strokeStyle = 'rgba(2, 132, 199, 0.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sigX, tailY);
  ctx.lineTo(sigX, sigY);
  ctx.stroke();

  ctx.strokeStyle = trailGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(sigX, tailY);
  ctx.lineTo(sigX, sigY);
  ctx.stroke();

  const bloom = ctx.createRadialGradient(sigX, sigY, 0, sigX, sigY, 34);
  bloom.addColorStop(0, 'rgba(232, 250, 255, 0.95)');
  bloom.addColorStop(0.25, 'rgba(56, 189, 248, 0.65)');
  bloom.addColorStop(0.6, 'rgba(2, 132, 199, 0.22)');
  bloom.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(sigX, sigY, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(248, 253, 255, 1)';
  ctx.beginPath();
  ctx.arc(sigX, sigY, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const ReachEscapeField = forwardRef<
  ReachEscapeFieldHandle,
  ReachEscapeFieldProps
>(function ReachEscapeField({ interactionRef, reducedMotion = false }, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [reducedVisible, setReducedVisible] = useState(false);

  const stateRef = useRef({
    active: false,
    p2: 0,
    prevP2: 0,
    altitude: 0,
    width: 0,
    height: 0,
    parcels: [] as ConvectiveParcel[],
    parcelCount: 0,
    rafId: 0,
    lastTime: 0,
    elapsed: 0,
  });

  // Reduced-motion static mode: plain opacity fade + single still frame (no RAF)
  useEffect(() => {
    if (!reducedMotion) return;
    const el = rootRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let parcels: ConvectiveParcel[] = [];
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

      const targetCount = w < 640 ? MOBILE_PARCEL_COUNT : DESKTOP_PARCEL_COUNT;
      if (currentCount !== targetCount) {
        parcels = createParcels(targetCount);
        // Settle parcels below the still-frame ceiling at 0.46h
        for (let step = 0; step < 30; step += 1) {
          for (let i = 0; i < parcels.length; i += 1) {
            stepParcel(parcels[i], 0.028, step * 0.028, 0.46, 0.048, 0.48);
            if (parcels[i].y < 0.48) {
              parcels[i].y = 0.5 + seeded01(parcels[i].seed + step) * 0.46;
              parcels[i].cooled = 0.6;
              resetTrailAtCurrent(parcels[i]);
            }
            recordTrailPoint(parcels[i]);
          }
        }
        currentCount = targetCount;
      }

      drawReducedMotionStill(ctx, w, h, parcels);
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

  // Interactive Stage 02 canvas loop: pauses RAF immediately when off screen or past storm ceiling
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

      const targetCount = w < 640 ? MOBILE_PARCEL_COUNT : DESKTOP_PARCEL_COUNT;
      if (st.parcelCount !== targetCount) {
        st.parcels = createParcels(targetCount);
        st.parcelCount = targetCount;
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
      if (!st.active || !inView || document.hidden || st.p2 >= ACTIVE_P2_CUTOFF) {
        st.rafId = 0;
        return;
      }

      st.rafId = window.requestAnimationFrame(renderStep);

      const dt = st.lastTime > 0 ? Math.min(0.05, (now - st.lastTime) / 1000) : 0.016;
      st.lastTime = now;
      st.elapsed += dt;

      if (st.width === 0 || st.height === 0) return;

      const { capNorm, domeLift, partAmount } = computeCeilingState(st.p2, st.altitude);

      // Apply scroll-linked vertical parallax cleanly from scroll delta
      const dp2 = st.p2 - st.prevP2;
      if (Math.abs(dp2) > 1e-5) {
        applyScrollParallax(st.parcels, dp2, capNorm);
        st.prevP2 = st.p2;
      }

      // Advance Archimedes buoyancy + drag + inversion shear (2 substeps/frame)
      const substeps = 2;
      const subDt = dt / substeps;
      for (let i = 0; i < st.parcels.length; i += 1) {
        const p = st.parcels[i];
        for (let sub = 0; sub < substeps; sub += 1) {
          stepParcel(p, subDt, st.elapsed, capNorm, domeLift, partAmount);
        }
        recordTrailPoint(p);

        // Recycle fallen/exited parcels from lower storm only while below the ceiling
        if (p.y > 1.12 || p.y < -0.14) {
          if (capNorm < 0.76) {
            spawnParcelFromBottom(p, p.seed + st.elapsed * 0.73 + i * 0.19);
          }
        }
      }

      drawLiveConvectiveScene(
        ctx!,
        st.width,
        st.height,
        st.parcels,
        st.p2,
        st.altitude,
        st.elapsed,
      );
    }

    function startLoop() {
      const inView = interactionRef ? interactionRef.current.inView : true;
      if (
        st.rafId !== 0 ||
        !st.active ||
        !inView ||
        document.hidden ||
        st.p2 >= ACTIVE_P2_CUTOFF
      ) {
        return;
      }
      st.lastTime = performance.now();
      st.rafId = window.requestAnimationFrame(renderStep);
    }

    startLoopRef.current = startLoop;
    stopLoopRef.current = stopLoop;

    function handleVisibilityChange() {
      if (document.hidden) {
        stopLoop();
      } else if (st.active && st.p2 < ACTIVE_P2_CUTOFF) {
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
        st.prevP2 = 0;
        st.altitude = 0;
        stopLoopRef.current?.();
        if (rootRef.current) {
          rootRef.current.style.opacity = '0';
          rootRef.current.style.visibility = 'hidden';
        }
      }

      function applyUpdate(active: boolean, p2Raw: number, altitudeRaw: number) {
        const st = stateRef.current;
        const p2 = clamp01(p2Raw);
        const altitude = clamp01(altitudeRaw);
        const inView = interactionRef ? interactionRef.current.inView : true;
        const shouldRun = active && inView && p2 < ACTIVE_P2_CUTOFF;

        if (!st.active && shouldRun) {
          // Avoid a giant parallax jump when re-entering Stage 02
          st.prevP2 = p2;
        }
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
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
});
