// @refresh reset
import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { PALETTES } from '../data/palettes';
import type { PaletteId } from '../data/palettes';
import type { RouterInteractionState } from './SpaceStarfield';

interface ObsidianRock3DProps {
  palette: PaletteId;
  interactionRef: MutableRefObject<RouterInteractionState>;
  onReady?: () => void;
  onIntroSettled?: () => void;
  onError?: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function createLiquidObsidianEnvMap(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Low-key dark volcanic studio void (soft atmospheric sheen, zero harsh marble ribbons or dots)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
    baseGrad.addColorStop(0, '#041013');
    baseGrad.addColorStop(0.5, '#010103');
    baseGrad.addColorStop(1, '#080312');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 512);

    ctx.save();
    // Broad subtle teal studio wash on upper rim
    ctx.filter = 'blur(36px)';
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.28)';
    ctx.lineWidth = 90;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(90, 118);
    ctx.bezierCurveTo(300, 58, 540, 68, 760, 142);
    ctx.stroke();

    // Soft diffused cool specular sheen (no bright white marble stripe)
    ctx.filter = 'blur(18px)';
    ctx.strokeStyle = 'rgba(204, 251, 241, 0.34)';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(140, 110);
    ctx.bezierCurveTo(320, 64, 530, 74, 710, 134);
    ctx.stroke();

    // Subtle deep amethyst under-fill band
    ctx.filter = 'blur(34px)';
    ctx.strokeStyle = 'rgba(126, 34, 206, 0.26)';
    ctx.lineWidth = 76;
    ctx.beginPath();
    ctx.moveTo(180, 390);
    ctx.bezierCurveTo(420, 355, 650, 370, 860, 415);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

function createPinpointTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(220, 246, 255, 0.85)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftMoteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pure soft Gaussian falloff mote — zero hollow soap-bubble ring
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.62)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(0.8, 'rgba(255, 255, 255, 0.04)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLiquidObsidianGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1.56, 128, 96);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const swellA = Math.sin(dir.x * 1.45 + dir.y * 1.15) * 0.12;
    const swellB = Math.cos(dir.z * 1.35 - dir.x * 1.05) * 0.095;
    const r = 1.56 * (1 + swellA + swellB);
    v.set(dir.x * r * 1.08, dir.y * r * 0.95, dir.z * r * 0.92);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

function buildSmoothApacheTearGeometry(
  widthSegs: number,
  heightSegs: number,
): THREE.SphereGeometry {
  // C-infinity smooth organic asymmetric volcanic Apache Tear stone (zero Math.abs C0 kinks, zero sawtooth normals!)
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    // Rounded-triangular / asymmetric volcanic pebble silhouette (pure smooth harmonics)
    const triLobe =
      Math.sin(Math.atan2(dir.y, dir.x) * 3.0 + 0.55) *
      (1.0 - dir.z * dir.z) *
      0.062;
    const conchA = Math.sin(dir.x * 2.2 + dir.y * 1.8 - dir.z * 1.6) * 0.052;
    const conchB = Math.cos(dir.z * 2.4 - dir.x * 1.9 + dir.y * 1.5) * 0.042;

    const r = 1.0 + triLobe + conchA + conchB;
    const asymX = dir.y > 0 ? 1.0 - dir.y * 0.08 : 1.0 + (-dir.y) * 0.04;
    v.set(
      dir.x * r * 0.85 * asymX + dir.y * 0.032,
      dir.y * r * 0.86,
      dir.z * r * 0.72,
    );
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight, seamless chamfered architectural crystal-glass stadium/rounded-arch portal frame.
 * Zero intersecting box corners, 100% outward smooth normals, plus aBevel attribute along the 4 chamfered edges.
 */
function buildBeveledGlassGatewayGeometry(
  halfW: number,
  halfH: number,
  cornerR: number,
  beamW: number,
  beamDepth: number,
): THREE.BufferGeometry {
  const pathSegs = 96;
  const profSegs = 24;
  const totalVerts = pathSegs * profSegs;
  const positions = new Float32Array(totalVerts * 3);
  const bevels = new Float32Array(totalVerts);
  const indices: number[] = [];

  const sx = Math.max(0.01, halfW - cornerR);
  const sy = Math.max(0.01, halfH - cornerR);
  const lenVert = 2 * sy;
  const lenHoriz = 2 * sx;
  const lenArc = 0.5 * Math.PI * cornerR;
  const totalPerim = 2 * lenVert + 2 * lenHoriz + 4 * lenArc;

  function sampleArchLoop(dist: number): {
    cx: number;
    cy: number;
    nx: number;
    ny: number;
  } {
    let d = ((dist % totalPerim) + totalPerim) % totalPerim;
    // 0: Right straight going UP
    if (d < lenVert) {
      return { cx: halfW, cy: -sy + d, nx: 1, ny: 0 };
    }
    d -= lenVert;
    // 1: Top-Right corner arc (0 -> PI/2)
    if (d < lenArc) {
      const a = d / cornerR;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      return { cx: sx + ca * cornerR, cy: sy + sa * cornerR, nx: ca, ny: sa };
    }
    d -= lenArc;
    // 2: Top straight going LEFT
    if (d < lenHoriz) {
      return { cx: sx - d, cy: halfH, nx: 0, ny: 1 };
    }
    d -= lenHoriz;
    // 3: Top-Left corner arc (PI/2 -> PI)
    if (d < lenArc) {
      const a = Math.PI * 0.5 + d / cornerR;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      return { cx: -sx + ca * cornerR, cy: sy + sa * cornerR, nx: ca, ny: sa };
    }
    d -= lenArc;
    // 4: Left straight going DOWN
    if (d < lenVert) {
      return { cx: -halfW, cy: sy - d, nx: -1, ny: 0 };
    }
    d -= lenVert;
    // 5: Bottom-Left corner arc (PI -> 3PI/2)
    if (d < lenArc) {
      const a = Math.PI + d / cornerR;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      return { cx: -sx + ca * cornerR, cy: -sy + sa * cornerR, nx: ca, ny: sa };
    }
    d -= lenArc;
    // 6: Bottom straight going RIGHT
    if (d < lenHoriz) {
      return { cx: -sx + d, cy: -halfH, nx: 0, ny: -1 };
    }
    d -= lenHoriz;
    // 7: Bottom-Right corner arc (3PI/2 -> 2PI)
    const a = Math.PI * 1.5 + d / cornerR;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return { cx: sx + ca * cornerR, cy: -sy + sa * cornerR, nx: ca, ny: sa };
  }

  for (let i = 0; i < pathSegs; i += 1) {
    const { cx, cy, nx, ny } = sampleArchLoop((i / pathSegs) * totalPerim);
    for (let j = 0; j < profSegs; j += 1) {
      const phi = (j / profSegs) * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const offR = Math.sign(cp) * Math.pow(Math.abs(cp), 0.68) * beamW;
      const offZ = Math.sign(sp) * Math.pow(Math.abs(sp), 0.68) * beamDepth;

      const idx = i * profSegs + j;
      positions[idx * 3] = cx + nx * offR;
      positions[idx * 3 + 1] = cy + ny * offR;
      positions[idx * 3 + 2] = offZ;
      bevels[idx] = Math.pow(Math.min(1, Math.abs(cp * sp) * 2.0), 1.35);
    }
  }

  for (let i = 0; i < pathSegs; i += 1) {
    const iNext = (i + 1) % pathSegs;
    for (let j = 0; j < profSegs; j += 1) {
      const jNext = (j + 1) % profSegs;
      const a = i * profSegs + j;
      const b = iNext * profSegs + j;
      const c = iNext * profSegs + jNext;
      const d = i * profSegs + jNext;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aBevel', new THREE.BufferAttribute(bevels, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight chamfered circular crystal ring with outward normals and aBevel attribute.
 * Reuses GLASS_GATEWAY_VERTEX / GLASS_GATEWAY_FRAGMENT for Stage 03 alignment rings.
 */
function buildChamferedRingGeometry(
  radius: number,
  beamW: number,
  beamDepth: number,
): THREE.BufferGeometry {
  const pathSegs = 96;
  const profSegs = 20;
  const totalVerts = pathSegs * profSegs;
  const positions = new Float32Array(totalVerts * 3);
  const bevels = new Float32Array(totalVerts);
  const indices: number[] = [];

  for (let i = 0; i < pathSegs; i += 1) {
    const theta = (i / pathSegs) * Math.PI * 2;
    const nx = Math.cos(theta);
    const ny = Math.sin(theta);
    const cx = nx * radius;
    const cy = ny * radius;
    for (let j = 0; j < profSegs; j += 1) {
      const phi = (j / profSegs) * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const offR = Math.sign(cp) * Math.pow(Math.abs(cp), 0.68) * beamW;
      const offZ = Math.sign(sp) * Math.pow(Math.abs(sp), 0.68) * beamDepth;
      const idx = i * profSegs + j;
      positions[idx * 3] = cx + nx * offR;
      positions[idx * 3 + 1] = cy + ny * offR;
      positions[idx * 3 + 2] = offZ;
      bevels[idx] = Math.pow(Math.min(1, Math.abs(cp * sp) * 2.0), 1.35);
    }
  }

  for (let i = 0; i < pathSegs; i += 1) {
    const iNext = (i + 1) % pathSegs;
    for (let j = 0; j < profSegs; j += 1) {
      const jNext = (j + 1) % profSegs;
      const a = i * profSegs + j;
      const b = iNext * profSegs + j;
      const c = iNext * profSegs + jNext;
      const d = i * profSegs + jNext;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aBevel', new THREE.BufferAttribute(bevels, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const SKY_BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Additive volumetric nebula pocket that feathers to 0.0 at all edges so the page's #03060F dark-space canvas is 100% seamless into #about!
const SKY_BACKDROP_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uWarmth;
  uniform float uExitFade;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 uv = vUv;
    vec2 c = uv - vec2(0.5, 0.52);

    float diagFlow = sin((uv.x * 2.8 + uv.y * 2.1) + sin(uv.y * 3.4 - uTime * 0.1) * 0.5) * 0.5 + 0.5;
    float cloudB = cos((uv.x * 3.9 - uv.y * 2.7) + cos(uv.x * 2.4 + uTime * 0.08) * 0.45) * 0.5 + 0.5;
    float nebula = smoothstep(0.2, 0.9, diagFlow * 0.58 + cloudB * 0.42);

    // Smooth elliptical envelope -> strictly 0.0 at bottom/top/side edges (zero seam into #about!)
    float envX = smoothstep(0.02, 0.30, uv.x) * smoothstep(0.98, 0.70, uv.x);
    float envY = smoothstep(0.08, 0.36, uv.y) * smoothstep(0.96, 0.68, uv.y);
    float envelope = envX * envY;

    float radialCenter = exp(-dot(c * vec2(1.15, 1.35), c * vec2(1.15, 1.35)) * 2.8);
    float warmPocket = exp(-dot((uv - vec2(0.51, 0.46)) * vec2(2.1, 2.6), (uv - vec2(0.51, 0.46)) * vec2(2.1, 2.6)) * 3.2);

    // Deep nocturnal linear HDR cosmos: dark midnight void around edges with a subtle localized abyssal-teal heart
    vec3 deepTeal = vec3(0.0008, 0.0048, 0.011);
    vec3 auroraCyan = vec3(0.0018, 0.0105, 0.0205);
    vec3 warmEmber = vec3(0.015, 0.0055, 0.001);

    vec3 col = deepTeal * (0.32 + 0.68 * nebula) + auroraCyan * radialCenter * (0.38 + 0.62 * nebula);
    col += warmEmber * warmPocket * uWarmth;
    float env = envelope * uExitFade;
    col *= env;
    col += (hash21(uv * 1024.0 + fract(uTime)) - 0.5) * 0.0003 * env;

    gl_FragColor = vec4(max(col, vec3(0.0)), env);
  }
`;

const APACHE_FIELD_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const APACHE_FIELD_FRAGMENT = /* glsl */ `
  uniform float uExitFade;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = length(vViewDir);
    // Smooth dark-void horizon cutoff at 25.5 units:
    // - eliminates the 140+ distant black pepper specks clumped in the center vanishing point!
    // - rim & specular fade to 0 BEFORE alpha fades (13.5..19.5 vs 19.0..25.5), so distant stones NEVER look like white/transparent bubbles!
    float fadeAlpha = (1.0 - smoothstep(19.0, 25.5, viewDist)) * smoothstep(0.0, 0.55, uExitFade);
    if (fadeAlpha < 0.008) discard;
    float lightFade = (1.0 - smoothstep(13.5, 19.5, viewDist)) * smoothstep(0.35, 1.0, uExitFade);

    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 4.1);
    vec3 topKey = normalize(vec3(-0.44, 0.78, 0.44));
    vec3 bounceKey = normalize(vec3(0.48, -0.52, 0.55));
    float spec = pow(max(dot(reflect(-topKey, N), V), 0.0), 94.0);
    float bounceSpec = pow(max(dot(reflect(-bounceKey, N), V), 0.0), 46.0);
    float upperSheen = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 bodyCol = vec3(0.0004, 0.0008, 0.0020) + vec3(0.0012, 0.0046, 0.0105) * upperSheen * lightFade;
    vec3 rimCol = mix(vec3(0.006, 0.036, 0.088), vec3(0.042, 0.20, 0.38), upperSheen);
    vec3 col =
      bodyCol +
      (rimCol * fresnel * 0.85 +
        vec3(0.22, 0.62, 0.94) * spec * 0.72 +
        vec3(0.02, 0.09, 0.18) * bounceSpec * 0.35) *
        lightFade;

    gl_FragColor = vec4(col, fadeAlpha);
  }
`;

const CANDIDATE_TEAR_FRAGMENT = /* glsl */ `
  uniform float uProbe;
  uniform float uScanY;
  uniform float uExitFade;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = length(vViewDir);
    float fadeAlpha = (1.0 - smoothstep(21.0, 28.0, viewDist)) * smoothstep(0.0, 0.55, uExitFade);
    if (fadeAlpha < 0.008) discard;
    float lightFade = (1.0 - smoothstep(16.0, 22.0, viewDist)) * smoothstep(0.35, 1.0, uExitFade);

    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 3.6);
    float razorRim = pow(1.0 - ndotv, 6.4);
    vec3 topKey = normalize(vec3(-0.42, 0.76, 0.48));
    float spec = pow(max(dot(reflect(-topKey, N), V), 0.0), 84.0);
    float upperSheen = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    // Brief optical cyan scan wave sweeping across the dark stone as the signal probes & passes it
    float scanD = (vLocalPos.y - uScanY) / 0.18;
    float scanBand = exp(-(scanD * scanD)) * uProbe;

    vec3 bodyCol = vec3(0.0006, 0.0011, 0.0028) + vec3(0.0016, 0.006, 0.013) * upperSheen * lightFade;
    vec3 restRim = mix(vec3(0.01, 0.055, 0.12), vec3(0.05, 0.24, 0.44), upperSheen);
    vec3 probeCyan = vec3(0.09, 0.68, 1.0);

    vec3 rimCol = mix(restRim, probeCyan, uProbe);
    vec3 col =
      bodyCol +
      (probeCyan * scanBand * 0.28 +
        rimCol * (fresnel * (0.85 + 0.55 * uProbe) + razorRim * uProbe * 1.1) +
        vec3(0.24, 0.68, 0.96) * spec * (0.65 + 0.45 * uProbe)) *
        lightFade;

    gl_FragColor = vec4(col, fadeAlpha);
  }
`;

const HERO_TEAR_VERTEX = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// True clip-space full-screen quad vertex shader (guarantees 100% viewport coverage on every aspect ratio & camera angle)
const FULLSCREEN_SKY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

// Stage 02 — Reach: Full-Viewport Storm Underbelly -> Golden-Orange Stratosphere Sky Shader
const STRATOSPHERE_SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAltitude;
  uniform float uSceneFade;
  uniform float uFlash;
  uniform float uEntryBurst;
  uniform float uConvertMix;
  uniform float uConvertLock;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec2 uv = vUv;
    float alt = clamp(uAltitude, 0.0, 1.0);

    // 1) Dark moody storm sky (deep slate, indigo & abyssal teal) with 3 distinct parallax cloud layers + vignette
    float stormMask = 1.0 - smoothstep(0.16, 0.56, alt);

    // Layer 1 (far, slow): large deep indigo-slate anvil cloud deck
    vec2 uvFar = vec2(uv.x * 2.6 + uTime * 0.016, uv.y * 2.2 - uTime * 0.008);
    float cloudFar = fbm4(uvFar);

    // Layer 2 (mid, medium): domain-warped billowing slate-teal thunderheads
    vec2 uvMid = vec2(uv.x * 4.4 + uTime * 0.044, uv.y * 3.4 - uTime * 0.022);
    float warpMid = fbm4(uvMid + vec2(uTime * 0.018, -uTime * 0.010));
    float cloudMid = fbm4(uvMid * 1.35 + vec2(warpMid * 1.35, -warpMid * 0.90));

    // Layer 3 (near, fast): wind-sheared dark foreground storm wisps
    vec2 uvNear = vec2(uv.x * 7.2 - uTime * 0.098, uv.y * 4.2 + uTime * 0.036);
    float cloudNear = fbm4(uvNear + vec2(warpMid * 0.75, 0.0));

    float stormBillow = clamp(cloudFar * 0.34 + cloudMid * 0.44 + cloudNear * 0.22, 0.0, 1.0);

    // Occasional muffled lightning flashes deep inside the rolling cloud seams
    vec2 boltUv = vec2(uv.x * 5.0 + warpMid * 1.1, uv.y * 2.7 - uTime * 0.035);
    float ridgeA = pow(max(1.0 - abs(vnoise(boltUv) * 2.0 - 1.0), 0.0001), 10.0);
    float ridgeB = pow(max(1.0 - abs(vnoise(boltUv * 1.85 + vec2(3.7, 1.9)) * 2.0 - 1.0), 0.0001), 10.0);
    float lightningVeins = max(ridgeA, ridgeB * 0.75) * smoothstep(0.46, 0.80, cloudMid);
    float sheetLightning = uFlash * smoothstep(0.36, 0.86, stormBillow) * stormMask;

    // ACES-calibrated dark storm palette (deep charcoal-slate, midnight indigo, abyssal teal — never bright blue!)
    vec3 stormAbyss = vec3(0.0018, 0.0026, 0.0062);
    vec3 stormIndigo = vec3(0.0052, 0.0068, 0.0175);
    vec3 stormTeal = vec3(0.0058, 0.0135, 0.0220);
    vec3 stormCrest = vec3(0.0125, 0.0185, 0.0300);
    vec3 lightningTint = vec3(0.20, 0.30, 0.58);
    vec3 silverAmberFilter = vec3(0.16, 0.062, 0.012);

    // Hint of warm golden light ONLY once we begin breaching above the storm clouds (zero orange leak deep inside!)
    float preBreakWarmth = smoothstep(0.32, 0.96, uv.y) * smoothstep(0.22, 0.54, alt);

    // Keep lightning flashes localized inside upper-mid rolling cloud seams
    float upperStormMask = stormMask * smoothstep(0.25, 0.85, uv.y);

    vec3 stormCol = mix(stormAbyss, stormIndigo, smoothstep(0.24, 0.74, cloudFar));
    stormCol = mix(stormCol, stormTeal, smoothstep(0.34, 0.80, cloudMid) * 0.72);
    stormCol = mix(stormCol, stormCrest, smoothstep(0.56, 0.92, cloudNear) * 0.55);
    stormCol += lightningTint * (sheetLightning * 0.75 * smoothstep(0.25, 0.85, uv.y) + lightningVeins * uFlash * 1.15 * upperStormMask);
    stormCol += silverAmberFilter * preBreakWarmth * (0.35 + 0.65 * stormBillow);

    // Soft cinematic storm vignette
    float vig = 1.0 - smoothstep(0.32, 1.18, length((uv - 0.5) * vec2(1.38, 1.12)));
    stormCol *= mix(0.28, 1.0, vig);

    // 2) Warm Golden-Orange Stratosphere above the cloud sea (alt: 0.30 -> 1.0)
    // Horizon sits around uv.y = 0.35 so the golden cloud deck fills the lower frame & warm golden sky towers above!
    float horizonY = 0.35;
    float skyT = clamp((uv.y - horizonY) / (1.0 - horizonY), 0.0, 1.0);
    float belowHorizonT = clamp((horizonY - uv.y) / horizonY, 0.0, 1.0);

    vec3 horizonApricot = vec3(0.44, 0.148, 0.024);
    vec3 lowerGoldenOrange = vec3(0.28, 0.082, 0.014);
    vec3 midBurntAmber = vec3(0.105, 0.028, 0.016);
    vec3 zenithTwilight = vec3(0.010, 0.014, 0.042);

    vec3 upperSky = mix(horizonApricot, lowerGoldenOrange, smoothstep(0.0, 0.24, skyT));
    upperSky = mix(upperSky, midBurntAmber, smoothstep(0.18, 0.56, skyT));
    upperSky = mix(upperSky, zenithTwilight, smoothstep(0.48, 0.96, skyT));

    // Distant sunlit golden cloud-sea horizon fading below uv.y = 0.35
    float farCloudWave = fbm4(vec2(uv.x * 9.0 + uTime * 0.02, belowHorizonT * 7.5));
    vec3 farCloudLit = vec3(0.34, 0.125, 0.024);
    vec3 farCloudShadow = vec3(0.032, 0.018, 0.028);
    vec3 lowerSea = mix(farCloudLit, farCloudShadow, smoothstep(0.15, 0.88, belowHorizonT * 0.78 + (1.0 - farCloudWave) * 0.35));

    float horizonBlend = smoothstep(horizonY - 0.045, horizonY + 0.045, uv.y);
    vec3 stratoCol = mix(lowerSea, upperSky, horizonBlend);

    // Warm golden solar corona & atmospheric haze centered behind the floating Glass Gateway
    vec2 sunDelta = (uv - vec2(0.50, 0.52)) * vec2(1.35, 1.0);
    float sunDist = length(sunDelta);
    float sunCorona = exp(-sunDist * 4.2) * 0.85 + exp(-sunDist * 11.0) * 0.45;
    float hd = (uv.y - horizonY) / 0.075;
    float horizonGlowBand = exp(-(hd * hd));
    stratoCol += vec3(0.48, 0.20, 0.038) * sunCorona + vec3(0.20, 0.072, 0.012) * horizonGlowBand;

    // High wispy golden cirrus streaks in the stratosphere
    float cirrus = smoothstep(0.56, 0.88, fbm4(vec2(uv.x * 6.5 - uTime * 0.015, uv.y * 14.0))) * smoothstep(0.05, 0.55, skyT) * (1.0 - smoothstep(0.65, 0.95, skyT));
    stratoCol += vec3(0.18, 0.075, 0.018) * cirrus * 0.45;

    // 3) Spatial cloud-ceiling breakthrough: 0% orange visible deep in storm (alt < 0.26), tears open overhead on ascent!
    float ceilingBase = mix(1.38, 0.34, smoothstep(0.26, 0.68, alt));
    float cloudCeilingY = ceilingBase + (stormBillow - 0.5) * 0.22 * (1.0 - smoothstep(0.45, 0.74, alt));
    float skyReveal = smoothstep(cloudCeilingY - 0.13, cloudCeilingY + 0.13, uv.y);
    float breakMix = max(skyReveal, smoothstep(0.48, 0.72, alt));

    vec3 finalCol = mix(stormCol, stratoCol, breakMix);

    // Molten golden-amber silver-lining glowing along the tearing cloud top edge
    float bd = (uv.y - cloudCeilingY) / 0.085;
    float breakEdge = exp(-(bd * bd)) * smoothstep(0.06, 0.30, alt) * (1.0 - smoothstep(0.55, 0.76, alt));
    finalCol += vec3(0.68, 0.28, 0.055) * breakEdge * (0.65 + 0.35 * stormBillow);

    // Brief warm sunlit cloud-vapor mist right as the camera physically punches through y = 0
    float md = (alt - 0.44) / 0.10;
    float breachMist = exp(-(md * md)) * (0.45 + 0.55 * stormBillow);
    finalCol = mix(finalCol, vec3(0.42, 0.19, 0.055), clamp(breachMist * 0.55, 0.0, 0.65));

    // Subtle moody slate-teal portal emergence bloom arriving from Stage 01 Target core
    float entryR = length((uv - 0.5) * vec2(1.45, 1.0));
    float entryCore = exp(-entryR * 3.6) * uEntryBurst;
    float ed = (entryR - (1.0 - uEntryBurst) * 0.68) / 0.12;
    float entryRing = exp(-(ed * ed)) * uEntryBurst;
    finalCol += vec3(0.035, 0.095, 0.165) * (entryCore * 0.55 + entryRing * 0.35);

    // Smooth atmospheric cross-morph into Stage 03 Convert's calm velvet-amber sanctuary
    if (uConvertMix > 0.001) {
      vec2 cuv = (uv - vec2(0.5, 0.52)) * vec2(1.32, 1.0);
      float cDist = length(cuv);
      float warmPool = exp(-(cDist * cDist) * 2.6);
      float lockAura = exp(-(cDist * cDist) * 6.2) * uConvertLock;
      float hb = (uv.y - 0.38) / 0.16;
      float horizonBand = exp(-(hb * hb));

      vec3 sanctuaryVoid = vec3(0.0012, 0.0015, 0.0032);
      vec3 sanctuaryUmber = vec3(0.020, 0.0075, 0.0022);
      vec3 sanctuaryAmber = vec3(0.068, 0.026, 0.0048);
      vec3 sanctuaryGold = vec3(0.115, 0.052, 0.011);

      vec3 convSky =
        sanctuaryVoid +
        sanctuaryUmber * horizonBand * 0.75 +
        sanctuaryAmber * warmPool +
        sanctuaryGold * lockAura;
      finalCol = mix(finalCol, convSky, clamp(uConvertMix, 0.0, 1.0));
    }

    // Subtle film dither so warm golden gradients have zero 8-bit banding
    finalCol += (hash21(uv * 1024.0 + fract(uTime)) - 0.5) * 0.0012;

    gl_FragColor = vec4(max(finalCol, vec3(0.0)), uSceneFade);
  }
`;

// 3D Undulating Volumetric Cloud-Deck Strata (9 stacked horizontal layers from y = -2.8 to y = +0.45)
const CLOUD_STRATA_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uLayerNorm;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Gentle 3D billowing cumulus topography on each cloud layer
    float swellA = sin(pos.x * 0.17 + uTime * 0.16 + uLayerNorm * 3.1) * cos(pos.y * 0.15 - uTime * 0.11) * 0.36;
    float swellB = cos(pos.x * 0.33 - pos.y * 0.27 + uTime * 0.12 + uLayerNorm * 5.0) * 0.18;
    pos.z += (swellA + swellB) * (0.45 + 0.75 * uLayerNorm);

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CLOUD_STRATA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uLayerNorm;
  uniform float uAltitude;
  uniform float uSceneFade;
  uniform float uFlash;
  uniform vec3 uSignalPos;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm5(vec2 p) {
    float s = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      s += a * vnoise(p);
      p = rot * p * 2.04;
      a *= 0.49;
    }
    return s;
  }

  void main() {
    // Soft elliptical boundary fade so cloud sheets have zero rectangular edges
    vec2 centeredUv = (vUv - 0.5) * 2.0;
    float edgeMask = 1.0 - smoothstep(0.48, 0.96, length(centeredUv));
    if (edgeMask < 0.006) discard;

    // Seamless vertical, lens & grazing-angle clearance so sheets never read as flat horizontal stripes inside the storm!
    float dyCam = abs(vWorldPos.y - cameraPosition.y);
    float distCam = distance(vWorldPos, cameraPosition);
    vec3 viewRay = normalize(vWorldPos - cameraPosition);
    float grazingFade = smoothstep(0.04, 0.25, abs(viewRay.y));
    float planeClear = smoothstep(0.06, 0.42, dyCam) * smoothstep(0.85, 2.8, distCam) * grazingFade;
    float farFade = 1.0 - smoothstep(34.0, 56.0, distCam);
    if (planeClear * farFade < 0.006) discard;

    vec2 wind = vec2(uTime * 0.14, -uTime * 0.09) * (0.65 + 0.5 * uLayerNorm);
    vec2 p = vWorldPos.xz * 0.145 + vec2(uLayerNorm * 4.7, uLayerNorm * 2.9) + wind;
    float warp = fbm5(p * 0.85);
    float n = fbm5(p + vec2(warp * 1.15, -warp * 0.85));

    // Directional derivative toward the golden stratosphere sun (0, +5, -42) for real 3D cumulus crest highlights!
    float nSun = fbm5(p + vec2(0.0, -0.24) + vec2(warp * 1.15, -warp * 0.85));
    float sunSlope = clamp((n - nSun) * 3.4 + 0.45, 0.0, 1.0);

    float density = smoothstep(0.28, 0.75, n);
    float alpha = density * edgeMask * planeClear * farFade * (0.72 - 0.18 * uLayerNorm) * uSceneFade;
    if (alpha < 0.006) discard;

    // Lower strata: deep dark charcoal-slate & midnight-indigo thunderclouds; Upper strata: warm golden-apricot cloud-top ocean!
    vec3 stormDark = vec3(0.0022, 0.0032, 0.0072);
    vec3 stormMid = vec3(0.0065, 0.0095, 0.019);
    vec3 stormRim = vec3(0.013, 0.019, 0.031);
    vec3 stormCol = mix(stormDark, stormMid, smoothstep(0.15, 0.70, density * 0.7 + sunSlope * 0.3));
    stormCol = mix(stormCol, stormRim, pow(max(sunSlope, 0.0001), 1.8) * smoothstep(0.45, 0.85, n));

    vec3 cloudShadow = vec3(0.024, 0.016, 0.032);
    vec3 cloudWarmMid = vec3(0.24, 0.088, 0.020);
    vec3 cloudGoldCrest = vec3(0.62, 0.27, 0.056);
    vec3 sunlitCol = mix(cloudShadow, cloudWarmMid, smoothstep(0.18, 0.72, sunSlope * 0.65 + density * 0.35));
    sunlitCol = mix(sunlitCol, cloudGoldCrest, pow(max(sunSlope, 0.0001), 2.2) * smoothstep(0.42, 0.85, n));

    // Forward-scattered golden sun path down the center toward the floating Glass Gateway
    float sunX = vWorldPos.x * 0.11;
    float sunPath = exp(-(sunX * sunX)) * smoothstep(-8.0, -34.0, vWorldPos.z);
    sunlitCol += vec3(0.26, 0.105, 0.022) * sunPath * sunSlope;

    float topCrownMix = smoothstep(0.26, 0.62, uAltitude);
    vec3 col = mix(stormCol, sunlitCol, topCrownMix);

    // Muffled thunderhead lightning flash glow + warm top-rim amber leak on breaking storm strata
    col += vec3(0.14, 0.22, 0.44) * uFlash * (0.35 + 0.65 * density) * (1.0 - topCrownMix);
    col += vec3(0.18, 0.072, 0.014) * smoothstep(0.14, 0.50, uAltitude) * uLayerNorm * (1.0 - topCrownMix);

    // Tight localized glow from our travelling signal (never paints a wide bright-blue floor!)
    float sigDist = distance(vWorldPos, uSignalPos);
    float sigGlow = exp(-(sigDist * sigDist) / 4.2);
    vec3 sigTint = mix(vec3(0.06, 0.46, 0.82), vec3(0.85, 0.42, 0.08), uAltitude);
    col += sigTint * sigGlow * 0.055;

    gl_FragColor = vec4(col, alpha);
  }
`;

// Vertical Volumetric FBM Cloud-Tower Billows flanking our climb through the storm deck
const CLOUD_PUFF_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uIsTop;
  uniform float uAltitude;
  uniform float uSceneFade;
  uniform float uFlash;
  uniform vec3 uFlashPos;
  uniform vec3 uSignalPos;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm4(vec2 p) {
    float s = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float radial = length(c * vec2(0.95, 1.15));
    float falloff = 1.0 - smoothstep(0.18, 0.92, radial);
    if (falloff < 0.008) discard;

    float distCam = distance(vWorldPos, cameraPosition);
    float camClear = smoothstep(0.75, 2.9, distCam) * (1.0 - smoothstep(28.0, 44.0, distCam));
    if (camClear < 0.008) discard;

    vec2 np = vUv * 3.4 + vec2(uSeed * 7.3 + uTime * 0.04, uSeed * 3.9);
    float billow = fbm4(np + fbm4(np * 1.4));
    float puffAlpha = smoothstep(0.24, 0.72, billow * falloff * 1.38) * falloff * camClear * 0.68 * uSceneFade;
    if (puffAlpha < 0.006) discard;

    float topLight = clamp(vUv.y * 0.85 + billow * 0.35 - 0.15, 0.0, 1.0);
    // Zero premature orange puffs inside the dark storm (uAltitude < 0.36)!
    float crownMix = uIsTop * smoothstep(0.36, 0.68, uAltitude);
    vec3 stormBody = mix(vec3(0.0022, 0.0032, 0.0075), vec3(0.011, 0.016, 0.028), topLight);
    float flashDist = distance(vWorldPos, uFlashPos);
    float localFlash = uFlash * (0.22 + 0.78 * exp(-(flashDist * flashDist) / 46.0));
    stormBody += vec3(0.24, 0.36, 0.72) * localFlash * (0.35 + 0.65 * billow) * (1.0 - crownMix);
    vec3 goldCrown = mix(vec3(0.032, 0.020, 0.034), vec3(0.56, 0.23, 0.045), topLight * sqrt(max(topLight, 0.0)));
    vec3 col = mix(stormBody, goldCrown, crownMix);

    float sigDist = distance(vWorldPos, uSignalPos);
    col += mix(vec3(0.06, 0.48, 0.86), vec3(0.85, 0.40, 0.08), crownMix) * exp(-(sigDist * sigDist) / 3.8) * 0.075;

    gl_FragColor = vec4(col, puffAlpha);
  }
`;

// Sculpted Prismatic Architectural Glass Gateway Floating in the Warm Golden Stratosphere
const GLASS_GATEWAY_VERTEX = /* glsl */ `
  attribute float aBevel;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vBevel;

  void main() {
    vBevel = aBevel;
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLASS_GATEWAY_FRAGMENT = /* glsl */ `
  uniform float uActivate;
  uniform float uTime;
  uniform float uSceneFade;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vBevel;

  void main() {
    float viewDist = distance(cameraPosition, vWorldPos);
    float distVis = 1.0 - smoothstep(26.0, 36.0, viewDist);
    if (distVis * uSceneFade < 0.008) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.8);
    float razorEdge = pow(max(1.0 - ndotv, 0.0001), 5.8);

    // Warm golden stratosphere sun + cool zenith sky reflections across chamfered crystal bevels
    vec3 sunDir = normalize(vec3(-0.38, 0.62, 0.68));
    vec3 bounceDir = normalize(vec3(0.52, -0.58, 0.62));
    float specSun = pow(max(dot(reflect(-sunDir, N), V), 0.0001), 110.0);
    float specBroad = pow(max(dot(reflect(-sunDir, N), V), 0.0001), 22.0);
    float specBounce = pow(max(dot(reflect(-bounceDir, N), V), 0.0001), 54.0);

    // Smoked amber-quartz translucent crystal body
    vec3 crystalCore = vec3(0.032, 0.016, 0.012);
    vec3 warmRefraction = vec3(0.32, 0.13, 0.028) * (0.35 + 0.65 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    // Subtle dichroic cyan-gold dispersion along the 4 precision-cut chamfered bevels
    float prismWave = 0.5 + 0.5 * sin(vLocalPos.y * 2.2 - uTime * 1.4 + N.x * 2.5);
    vec3 prismEdge = mix(vec3(0.96, 0.52, 0.10), vec3(0.18, 0.78, 1.05), prismWave * 0.45);

    float activeBoost = 0.45 + 0.85 * uActivate;
    vec3 col =
      crystalCore +
      warmRefraction * (0.45 + 0.4 * fresnel) +
      prismEdge * (vBevel * 0.42 * activeBoost + fresnel * 0.68 * activeBoost + razorEdge * 0.95 * activeBoost) +
      vec3(1.15, 0.78, 0.34) * specSun * 1.1 +
      vec3(0.58, 0.26, 0.05) * specBroad * 0.42 +
      vec3(0.16, 0.62, 0.92) * specBounce * (0.28 + 0.45 * uActivate);

    // Translucent glass alpha: clear smoked crystal in center faces, dense opaque brilliance on fresnel & chamfered bevels!
    float glassAlpha = clamp(0.52 + fresnel * 0.42 + vBevel * 0.22 + specSun * 0.4, 0.0, 0.97) * distVis * uSceneFade;
    gl_FragColor = vec4(col, glassAlpha);
  }
`;

// Luminous Shimmering Golden-Ice Portal Veil inside the Floating Glass Gateway
const GATEWAY_VEIL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uActivate;
  uniform float uRipple;
  uniform float uPassOpen;
  uniform float uSceneFade;
  varying vec2 vUv;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    // Exact stadium-arch inner aperture SDF matching halfW=1.26, halfH=1.96, cornerR=0.40
    vec2 p = (vUv - 0.5) * vec2(2.56, 3.96);
    float d = sdRoundBox(p, vec2(1.25, 1.95), 0.40);
    if (d > 0.0) discard;

    float innerBorder = exp(d * 7.2);
    float centerDist = length(p * vec2(0.85, 0.55));

    // Gentle upward liquid-light caustics + concentric impact ripple when our signal pierces the gateway!
    float flow = sin(p.y * 3.6 - uTime * 1.5 + sin(p.x * 3.2 + uTime * 0.9) * 0.6) * 0.5 + 0.5;
    float ripRadius = uRipple * 1.85;
    float ripD = (centerDist - ripRadius) / 0.14;
    float ripRing = exp(-(ripD * ripD)) * sin(uRipple * 3.1415926);

    float openRadius = uPassOpen * 1.95;
    float openMask = smoothstep(openRadius - 0.18, openRadius + 0.16, centerDist);
    float edgeD = (centerDist - openRadius) / 0.13;
    float partRim = exp(-(edgeD * edgeD)) * smoothstep(0.02, 0.25, uPassOpen) * (1.0 - smoothstep(0.82, 1.0, uPassOpen));

    vec3 warmGold = vec3(0.95, 0.48, 0.09);
    vec3 apricotGlow = vec3(1.18, 0.72, 0.26);
    vec3 signalIce = vec3(0.22, 0.82, 1.12);

    vec3 col =
      (mix(warmGold * 0.14, apricotGlow * 0.24, flow) * (0.30 + 0.45 * uActivate) +
        mix(warmGold, signalIce, 0.36) * innerBorder * (0.34 + 0.48 * uActivate) +
        mix(apricotGlow, signalIce, 0.45) * ripRing * 0.72) *
        openMask +
      apricotGlow * partRim * 0.55;

    float veilAlpha = clamp((0.07 + innerBorder * 0.38 + uActivate * 0.10 + ripRing * 0.34) * openMask + partRim * 0.38, 0.0, 0.76) * uSceneFade;
    gl_FragColor = vec4(col, veilAlpha);
  }
`;

// Soft Diagonal Stratosphere Sunbeams streaming past the Floating Glass Gateway
const SUNBEAM_FRAGMENT = /* glsl */ `
  uniform float uAltitude;
  uniform float uSceneFade;
  varying vec2 vUv;

  void main() {
    float across = sin(vUv.x * 3.1415926);
    float rayBands =
      pow(max(sin(vUv.x * 9.42 + 0.4) * 0.5 + 0.5, 0.0001), 2.4) * 0.65 +
      pow(max(sin(vUv.x * 15.7 - 0.8) * 0.5 + 0.5, 0.0001), 3.0) * 0.35;
    float along = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float mask = pow(max(across, 0.0001), 1.6) * rayBands * along * smoothstep(0.32, 0.68, uAltitude) * uSceneFade;

    vec3 rayCol = vec3(0.52, 0.22, 0.042);
    gl_FragColor = vec4(rayCol * mask, mask * 0.42);
  }
`;

// Stage 03 — Convert: Architectural datum floor reflecting warm amber alignment glow
const CONVERT_FLOOR_FRAGMENT = /* glsl */ `
  uniform float uSceneFade;
  uniform float uLock;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * vec2(42.0, 48.0);
    float r = length(p);
    float env = 1.0 - smoothstep(11.0, 21.5, r);
    if (env * uSceneFade < 0.004) discard;

    float rf = (fract(r / 3.2) - 0.5) * 18.0;
    float rings = exp(-(rf * rf));
    float longAxis = exp(-(p.x * p.x) * 14.0);
    float crossAxis = exp(-(p.y * p.y) * 14.0);
    float gridZ = exp(-pow(max(abs(fract(p.y / 4.0 + 0.5) - 0.5) * 20.0, 0.0001), 2.0));
    float pool = exp(-(r * r) / 46.0);
    float outerPool = exp(-(r * r) / 140.0);

    vec3 lineCol = mix(vec3(0.18, 0.085, 0.022), vec3(0.46, 0.23, 0.058), uLock);
    vec3 poolCol = mix(vec3(0.18, 0.072, 0.015), vec3(0.36, 0.16, 0.036), uLock);
    float lineMask = rings * 0.42 + min(1.0, longAxis + crossAxis) * 0.34 + gridZ * 0.16;
    vec3 col = lineCol * lineMask + poolCol * (pool * 0.72 + outerPool * 0.28);
    float alpha = clamp((lineMask * 0.52 + pool * 0.48 + outerPool * 0.22) * env, 0.0, 0.72) * uSceneFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 03 — Convert: Smoked dark-amber faceted crystal Hesitation Prism with molten-gold fracture seams
const HESITATION_PRISM_FRAGMENT = /* glsl */ `
  uniform float uResolve;
  uniform float uSceneFade;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    float dissolve = 1.0 - smoothstep(0.42, 1.0, uResolve);
    if (dissolve * uSceneFade < 0.006) discard;
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.2);
    float razor = pow(max(1.0 - ndotv, 0.0001), 5.2);

    vec3 keyA = normalize(vec3(-0.48, 0.66, 0.58));
    vec3 keyB = normalize(vec3(0.62, -0.34, 0.70));
    float specA = pow(max(dot(reflect(-keyA, N), V), 0.0001), 64.0);
    float specB = pow(max(dot(reflect(-keyB, N), V), 0.0001), 38.0);

    // Internal molten-gold fracture seams lighting up as reply lands (uResolve: 0.05 -> 0.48)
    float ignite = smoothstep(0.05, 0.48, uResolve);
    vec3 lp = vLocalPos;
    float fA = sin(lp.x * 9.5 + lp.y * 7.2 - lp.z * 8.4);
    float fB = cos(lp.y * 10.2 + lp.z * 6.8 + lp.x * 5.4);
    float seamA = exp(-((fA * fA) / 0.022));
    float seamB = exp(-((fB * fB) / 0.028));
    float seamMask = clamp(max(seamA, seamB * 0.82), 0.0, 1.0) * ignite;

    float coreDist = length(vLocalPos);
    float waveD = (coreDist - uResolve * 1.35) / 0.24;
    float clarifyWave = exp(-(waveD * waveD)) * smoothstep(0.02, 0.24, uResolve);

    vec3 darkBody = vec3(0.014, 0.008, 0.008);
    vec3 smokedFacet = vec3(0.08, 0.032, 0.014) * (0.35 + 0.65 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 tensionEdge = vec3(0.62, 0.20, 0.032);
    vec3 coolRim = vec3(0.28, 0.52, 0.78);
    vec3 warmClarify = vec3(1.22, 0.68, 0.18);

    vec3 col =
      mix(darkBody + smokedFacet, warmClarify * 0.52, uResolve * 0.82) +
      mix(tensionEdge, warmClarify, uResolve) * (fresnel * 1.05 + razor * 0.9 + specA * 1.15) +
      coolRim * specB * 0.48 * (1.0 - uResolve * 0.6) +
      warmClarify * (seamMask * 1.55 + clarifyWave * 1.35);
    float alpha = clamp(0.88 + fresnel * 0.12, 0.0, 0.98) * dissolve * uSceneFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 03 — Convert: View-normal volumetric 3D light tube vertex shader (zero UV seam)
const EXCHANGE_PULSE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Stage 03 — Convert: Volumetric 3D light packet arcing back and forth between Us and Buyer
const EXCHANGE_PULSE_FRAGMENT = /* glsl */ `
  uniform float uPulse;
  uniform float uFade;
  uniform vec3 uTint;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    if (uFade < 0.006) discard;
    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float safeRadial = max(radial, 0.0001);
    float sheath = pow(safeRadial, 1.6);
    float core = pow(safeRadial, 6.0);
    float distBehind = uPulse - vUv.x;
    float packet =
      smoothstep(-0.03, 0.025, distBehind) *
      exp(-max(0.0, distBehind) * 7.2);
    float trace = step(vUv.x, uPulse) * 0.22;
    float endSoft = smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.95, 1.0, vUv.x));
    float energy = packet * 1.45 + trace;
    float mask = (sheath * energy * 0.72 + core * energy * 0.95) * endSoft * uFade;
    if (mask < 0.005) discard;
    vec3 col = uTint * (0.72 + 1.05 * packet) + vec3(0.32, 0.24, 0.14) * core * packet;
    gl_FragColor = vec4(col * mask, min(1.0, mask));
  }
`;

// Stage 03 — Convert: Circular resonance veil inside the aligned inner crystal timepiece ring
const LOCK_VEIL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uActivate;
  uniform float uRipple;
  uniform float uPassOpen;
  uniform float uSceneFade;
  varying vec2 vUv;

  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float r = length(c);
    if (r > 1.0) discard;

    float rim = exp(-max(0.0, 1.0 - r) * 6.5);
    float flow = sin(r * 10.0 - uTime * 1.6) * 0.5 + 0.5;
    float ripD = (r - uRipple * 1.05) / 0.10;
    float ripRing = exp(-(ripD * ripD)) * sin(uRipple * 3.1415926);

    float openR = uPassOpen * 1.18;
    float openMask = smoothstep(openR - 0.14, openR + 0.12, r);
    float partD = (r - openR) / 0.09;
    float partRim = exp(-(partD * partD)) * smoothstep(0.02, 0.25, uPassOpen) * (1.0 - smoothstep(0.84, 1.0, uPassOpen));

    vec3 warmGold = vec3(0.95, 0.50, 0.10);
    vec3 champagne = vec3(1.18, 0.78, 0.34);
    vec3 signalIce = vec3(0.32, 0.84, 1.10);

    vec3 col =
      (mix(warmGold * 0.09, champagne * 0.22, flow) * uActivate +
        mix(warmGold, signalIce, 0.30) * rim * (0.18 + 0.55 * uActivate) +
        champagne * ripRing * 0.85) *
        openMask +
      champagne * partRim * 0.65;

    float alpha = clamp((rim * 0.32 + uActivate * 0.14 + ripRing * 0.42) * openMask + partRim * 0.40, 0.0, 0.72) * uSceneFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

const HERO_TEAR_WORLD_VERTEX = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const HERO_TEAR_FRAGMENT = /* glsl */ `
  uniform float uLock;
  uniform float uTime;
  uniform float uPortal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = distance(cameraPosition, vWorldPos);
    float fadeAlpha = 1.0 - smoothstep(23.0, 31.0, viewDist);
    if (fadeAlpha < 0.008) discard;
    float lightFade = 1.0 - smoothstep(18.0, 24.5, viewDist);

    // 100% WORLD-SPACE normals & WORLD-FIXED lights: the Target stone stays completely statue-still in space as WE fly 360° around it!
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 3.6);
    float razorRim = pow(1.0 - ndotv, 6.8);

    // World-fixed directional studio lights (moving around the stone reveals different lit & crescent faces!)
    vec3 worldKeyA = normalize(vec3(-0.58, 0.68, 0.45));
    vec3 worldKeyB = normalize(vec3(0.52, -0.58, -0.62));
    float specCool = pow(max(dot(reflect(-worldKeyA, N), V), 0.0), 96.0);
    float specWarm = pow(max(dot(reflect(-worldKeyB, N), V), 0.0), 76.0);

    // Static internal obsidian mineral mist (zero uTime drift on surface so stone reads 100% stationary!)
    vec3 q = vLocalPos * 1.4;
    float mistA = sin(q.x * 1.8 + q.y * 1.4) * 0.5 + 0.5;
    float mistB = cos(q.y * 1.6 - q.z * 1.7) * 0.5 + 0.5;
    float velvetMist = smoothstep(0.25, 0.85, mistA * 0.55 + mistB * 0.45);

    vec3 jetObsidian = vec3(0.0005, 0.0009, 0.0022);
    vec3 deepTealSheen = vec3(0.0035, 0.024, 0.042);
    vec3 deepAmethystSheen = vec3(0.011, 0.004, 0.024);
    vec3 warmTranslucentEdge = vec3(0.045, 0.018, 0.003);

    float upperLeft = clamp(N.y * 0.55 - N.x * 0.45 + 0.5, 0.0, 1.0);
    float lowerWarm = smoothstep(-0.2, 0.75, -N.y * 0.72 + N.x * 0.48);

    vec3 subsurface = mix(deepAmethystSheen, deepTealSheen, upperLeft) * velvetMist * 0.55;
    subsurface += warmTranslucentEdge * lowerWarm * pow(1.0 - ndotv, 2.2) * uLock * 0.85;

    vec3 body = jetObsidian + subsurface;

    vec3 coolRim = vec3(0.07, 0.58, 1.0);
    vec3 goldRim = vec3(1.0, 0.48, 0.06);
    vec3 lockedRim = mix(coolRim, goldRim, lowerWarm * 0.86);
    vec3 activeRim = mix(vec3(0.025, 0.16, 0.34), lockedRim, uLock);

    vec3 rimRadiance = activeRim * (fresnel * (0.42 + 0.45 * uLock) + razorRim * (0.25 + 1.18 * uLock));
    vec3 clearcoatSpec =
      vec3(0.35, 0.84, 1.0) * specCool * 0.85 +
      mix(coolRim, vec3(1.0, 0.72, 0.26), uLock) * specWarm * (0.25 + 0.8 * uLock);

    // Core portal window opening directly into Stage 02's dark storm sky (never fades outer stone transparent into empty space!)
    float vortexR = 1.0 - ndotv;
    float portalRadius = uPortal * 1.12;
    float outsideCore = mix(1.0, smoothstep(portalRadius - 0.05, portalRadius + 0.13, vortexR), uPortal);
    float portalRingDist = (vortexR - portalRadius) / 0.048;
    float ringMask = exp(-(portalRingDist * portalRingDist)) * smoothstep(0.03, 0.24, uPortal) * (1.0 - smoothstep(0.74, 0.98, uPortal));
    vec3 stormSingularityRim = mix(coolRim, vec3(0.18, 0.62, 0.88), smoothstep(0.25, 0.85, uPortal));
    vec3 portalRingCol = mix(goldRim, stormSingularityRim, smoothstep(0.15, 0.70, uPortal)) * 1.35;
    vec3 stormAbyss = vec3(0.0018, 0.0026, 0.0062);

    float windowOpen = smoothstep(0.24, 0.56, uPortal);
    vec3 litStone = body + (rimRadiance + clearcoatSpec) * lightFade;
    vec3 col = mix(stormAbyss, litStone, outsideCore) + portalRingCol * ringMask;
    float holeAlpha = mix(1.0, clamp(outsideCore + min(1.0, ringMask * 1.4), 0.0, 1.0), windowOpen);

    gl_FragColor = vec4(col, fadeAlpha * holeAlpha);
  }
`;

const ORBIT_ARC_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ORBIT_ARC_FRAGMENT = /* glsl */ `
  uniform float uLock;
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;

  void main() {
    // Appear cleanly only during final close-up lock (no early wireframe ghost at 79%)
    float lockGate = smoothstep(0.35, 1.0, uLock);
    float ang = fract(vUv.x + uTime * 0.045 + uPhase);
    float arcA = smoothstep(0.0, 0.08, ang) * (1.0 - smoothstep(0.24, 0.34, ang));
    float arcB = smoothstep(0.52, 0.60, ang) * (1.0 - smoothstep(0.70, 0.78, ang));
    float mask = (arcA + arcB * 0.6) * lockGate;

    vec3 col = mix(vec3(0.08, 0.62, 1.0), vec3(1.0, 0.56, 0.12), arcA * 0.68) * 1.25;
    gl_FragColor = vec4(col * mask, mask * 0.85);
  }
`;

const TAIL_BASE_RADIUS = 0.034;

const TAIL_VERTEX = /* glsl */ `
  uniform float uTip;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    // Physical 3D shooting-star taper: razor needle tip -> sculpted full 3D energy body -> long tapered cosmic wake
    float distBehindTip = max(0.0, uTip - uv.x);
    float headTaper = smoothstep(0.0, 0.009, distBehindTip);
    float wakeTaper = mix(0.38, 1.0, exp(-distBehindTip * 3.2));
    float radiusScale = mix(0.28, 1.0, headTaper) * wakeTaper;

    vec3 displaced = position + normal * (${TAIL_BASE_RADIUS.toFixed(4)} * (radiusScale - 1.0));
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TAIL_FRAGMENT = /* glsl */ `
  uniform float uTip;
  uniform float uWarmth;
  uniform float uTime;
  uniform float uHeroU;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    float drawn = step(vUv.x, uTip);
    float distBehind = max(0.0, uTip - vUv.x);
    float headSoft = smoothstep(0.0, 0.005, distBehind);
    float originFade = smoothstep(0.0, 0.06, vUv.x);
    // Long luminous shooting-star wake decaying smoothly behind the head
    float wakeDecay = mix(0.32, 1.0, exp(-distBehind * 2.4));

    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);

    // 3 volumetric 3D depth layers: deep royal-cobalt glass sheath + helical plasma strands + razor-thin inner core
    float safeRadial = max(radial, 0.0001);
    float outerSheath = pow(safeRadial, 1.25);
    float midBody = pow(safeRadial, 2.8);
    float razorCore = pow(safeRadial, 9.5);

    // Intertwined 3D helical energy filaments wrapping around the tube circumference (vUv.y * 2*PI)
    float angle = vUv.y * 6.2831853;
    float helixA = sin(angle * 2.0 + vUv.x * 220.0 - uTime * 3.8) * 0.5 + 0.5;
    float helixB = cos(angle * 1.0 - vUv.x * 150.0 + uTime * 2.6) * 0.5 + 0.5;
    float plasmaDetail = smoothstep(0.22, 0.92, helixA * 0.6 + helixB * 0.4);

    // Extra shooting-star energy concentration near the leading head
    float headEnergy = exp(-distBehind * 24.0);

    float mask = drawn * headSoft * originFade * outerSheath * wakeDecay * uFade;

    // Deep sapphire/cobalt -> electric cyan along flight; warms smoothly into molten amber-gold throughout the entire 2-orbit wrap around the Hero Target (vUv.x >= uHeroU)!
    float tearZone = smoothstep(uHeroU - 0.04, uHeroU + 0.06, vUv.x) * uWarmth;

    vec3 sheathCool = vec3(0.008, 0.13, 0.42);
    vec3 plasmaCool = vec3(0.025, 0.52, 0.94);
    vec3 coreCool = vec3(0.32, 0.88, 1.32);

    vec3 sheathWarm = vec3(0.36, 0.11, 0.01);
    vec3 plasmaWarm = vec3(0.95, 0.44, 0.05);
    vec3 coreWarm = vec3(1.38, 0.84, 0.28);

    vec3 sheathCol = mix(sheathCool, sheathWarm, tearZone * 0.9);
    vec3 plasmaCol = mix(plasmaCool, plasmaWarm, tearZone * 0.9);
    vec3 coreCol = mix(coreCool, coreWarm, tearZone * 0.92);

    vec3 col =
      sheathCol * 0.85 +
      plasmaCol * midBody * (0.55 + 0.65 * plasmaDetail + 0.45 * headEnergy) +
      coreCol * razorCore * (0.95 + 0.55 * headEnergy);

    gl_FragColor = vec4(col * mask, mask * 0.96);
  }
`;

export function ObsidianRock3D({
  palette,
  interactionRef,
  onReady,
  onIntroSettled,
  onError,
}: ObsidianRock3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<PaletteId>(palette);
  const onReadyRef = useRef(onReady);
  const onIntroSettledRef = useRef(onIntroSettled);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

  useEffect(() => {
    onReadyRef.current = onReady;
    onIntroSettledRef.current = onIntroSettled;
    onErrorRef.current = onError;
  }, [onReady, onIntroSettled, onError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        outputBufferType: THREE.HalfFloatType,
        powerPreference: 'high-performance',
      });
    } catch {
      onErrorRef.current?.();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;

    // Tight, jewel-like HDR bloom inside Stage 01 Target (zero blown-out white glare on spark or stream!)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(320, 320),
      0.46,
      0.38,
      0.85,
    );
    bloomPass.enabled = false;
    renderer.setEffects([bloomPass]);

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 320);
    camera.position.set(0, 0.08, 8.8);

    const envMap = createLiquidObsidianEnvMap(renderer);
    scene.environment = envMap;

    const pinpointTex = createPinpointTexture();
    const softMoteTex = createSoftMoteTexture();

    // 1. Full 360-degree Infinite Skybox Pinpoint Starfield (radius 180..235 so it sits strictly BEHIND every 3D rock!)
    const starCount = 720;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const u = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const v = Math.abs((Math.sin(i * 78.233) * 28461.123) % 1);
      const w = Math.abs((Math.sin(i * 45.164) * 19384.712) % 1);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const dist = 180.0 + w * 55.0;
      starPos[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = dist * Math.cos(phi);
      starPos[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: new THREE.Color('#E2F2FF'),
      map: pinpointTex,
      size: 0.95,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    starField.renderOrder = -20;
    scene.add(starField);

    // 2. Velvet Obsidian Hero Monolith (0% -> 60.5% — approved Opening & black-hole pull shader untouched)
    const monolithGroup = new THREE.Group();
    scene.add(monolithGroup);

    const obsidianGeo = buildLiquidObsidianGeometry();
    const vortexUniforms = {
      uPull: { value: 0 },
    };
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#040308'),
      emissive: new THREE.Color('#05030C'),
      emissiveIntensity: 0.24,
      metalness: 0.06,
      roughness: 0.045,
      clearcoat: 0.92,
      clearcoatRoughness: 0.05,
      ior: 1.54,
      reflectivity: 0.88,
      iridescence: 0.42,
      iridescenceIOR: 1.44,
      iridescenceThicknessMinimum: 220,
      iridescenceThicknessMaximum: 460,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 1,
    });

    obsidianMat.onBeforeCompile = (shader) => {
      shader.uniforms.uPull = vortexUniforms.uPull;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vLiqNorm;
           varying vec3 vObsLocalPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vLiqNorm = normalize(normalMatrix * normal);
           vObsLocalPos = position;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uPull;
           varying vec3 vLiqNorm;
           varying vec3 vObsLocalPos;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           vec3 obsN = normalize(vLiqNorm);
           vec3 obsV = normalize(vViewPosition);
           float ndotv = clamp(abs(dot(obsN, obsV)), 0.0, 1.0);
           float centerFacing = ndotv;

           vec3 pCoord = vObsLocalPos;
           float angTwist = uPull * 4.2 * centerFacing;
           float cTw = cos(angTwist);
           float sTw = sin(angTwist);
           vec2 twistedXY = mat2(cTw, -sTw, sTw, cTw) * pCoord.xy;
           vec3 pSpiral = vec3(twistedXY, pCoord.z) * (1.0 + uPull * 0.58);

           vec3 q = pSpiral * 1.45 + 0.55 * vec3(
             sin(pSpiral.y * 2.1 + pSpiral.z * 1.7),
             cos(pSpiral.z * 2.3 - pSpiral.x * 1.6),
             sin(pSpiral.x * 1.9 + pSpiral.y * 2.2)
           );
           float wispA = sin(q.x * 2.2 + cos(q.y * 2.7)) * 0.5 + 0.5;
           float wispB = cos(q.y * 3.1 - sin(q.z * 2.9 + q.x)) * 0.5 + 0.5;
           float wispC = sin((q.x + q.z) * 4.2 + wispA * 2.4) * 0.5 + 0.5;
           float fineVein = smoothstep(0.32, 0.92, wispA * 0.48 + wispB * 0.34 + wispC * 0.18);

           float velvetShift = smoothstep(0.18, 0.84, 0.52 + pSpiral.y * 0.34 - pSpiral.x * 0.32 + (wispA - 0.5) * 0.28);

           vec3 emeraldTeal = mix(vec3(0.02, 0.18, 0.20), vec3(0.10, 0.64, 0.56), fineVein);
           vec3 deepBluePull = mix(vec3(0.02, 0.08, 0.20), vec3(0.06, 0.32, 0.64), fineVein);
           vec3 royalPlum = mix(vec3(0.14, 0.03, 0.24), vec3(0.42, 0.11, 0.56), fineVein);

           vec3 restingVelvet = mix(royalPlum, emeraldTeal, velvetShift);
           vec3 pullVelvet = mix(deepBluePull, emeraldTeal, velvetShift * 0.72 + 0.28 * fineVein);
           vec3 velvetInternal = mix(restingVelvet, pullVelvet, uPull);

           float vortexRadius = 1.0 - centerFacing;
           float ringRadius = uPull * 0.72;
           float outerClear = smoothstep(ringRadius - 0.04, ringRadius + 0.16, vortexRadius);
           float outsideSingularity = mix(1.0, outerClear, uPull);

           float ringDist = (vortexRadius - ringRadius) / 0.05;
           float ringBand = exp(-ringDist * ringDist) * smoothstep(0.05, 0.35, uPull);
           vec3 ringLight = mix(vec3(0.08, 0.55, 0.85), vec3(0.24, 0.88, 0.80), 0.5 + 0.5 * wispA);

           float sheenMask = fineVein * (0.28 + 0.72 * pow(ndotv, 0.85)) * outsideSingularity;
           diffuseColor.rgb = mix(vec3(0.002, 0.004, 0.008), diffuseColor.rgb, outsideSingularity);
           diffuseColor.rgb += velvetInternal * sheenMask * 0.36;
           totalEmissiveRadiance = totalEmissiveRadiance * outsideSingularity + velvetInternal * sheenMask * 0.92 + ringLight * ringBand * 2.8;

           float rimEdge = pow(1.0 - ndotv, 4.8);
           vec3 restingRim = mix(vec3(0.44, 0.16, 0.74), vec3(0.20, 0.74, 0.70), velvetShift);
           vec3 pullRim = mix(vec3(0.05, 0.36, 0.74), vec3(0.16, 0.78, 0.74), wispA);
           vec3 rimTint = mix(restingRim, pullRim, uPull);
           rimTint = mix(rimTint, vec3(0.82, 0.92, 0.96), rimEdge * 0.32);
           totalEmissiveRadiance += rimTint * rimEdge * 2.2 * outsideSingularity;`,
        );
    };

    const obsidianMesh = new THREE.Mesh(obsidianGeo, obsidianMat);
    monolithGroup.add(obsidianMesh);

    // 3. Stage 01 — Target: Deep 68-Unit Spatial Apache Tears Journey (pOpen >= 0.605 <=> p >= 0.2541)
    const universeWorldGroup = new THREE.Group();
    universeWorldGroup.visible = false;
    scene.add(universeWorldGroup);

    const heroTargetCenter = new THREE.Vector3(0.0, 0.02, -68.0);

    // 4 Wide Left-Right Sculptural Candidate Apache Tears (shooting star crosses center first, then weaves RIGHT -> LEFT -> RIGHT -> LEFT in slow-mo!)
    const candidateSpecs = [
      {
        pos: new THREE.Vector3(4.25, -0.58, -18.9),
        scale: 0.82,
        rot: [-0.14, 1.42, 0.22],
        ringRot: [1.15, -0.34, 0.32],
      },
      {
        pos: new THREE.Vector3(-4.42, 0.78, -31.5),
        scale: 0.86,
        rot: [0.16, 0.55, -0.18],
        ringRot: [1.08, 0.28, -0.24],
      },
      {
        pos: new THREE.Vector3(4.32, 0.88, -43.9),
        scale: 0.8,
        rot: [-0.18, 0.92, 0.16],
        ringRot: [1.12, 0.32, 0.26],
      },
      {
        pos: new THREE.Vector3(-3.62, -0.76, -55.9),
        scale: 0.84,
        rot: [0.15, 1.88, -0.2],
        ringRot: [-1.1, -0.24, 0.3],
      },
    ] as const;

    // 3a. Far-Horizon Volumetric Deep Aurora Sky Plane (placed 160 units ahead — STRICTLY BEHIND all rocks so ZERO rocks look transparent!)
    const skyGeo = new THREE.PlaneGeometry(355, 215);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: SKY_BACKDROP_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uWarmth: { value: 0 },
        uExitFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(0, 0.2, -160);
    skyMesh.renderOrder = -10;
    universeWorldGroup.add(skyMesh);

    // 3b. Soft Gaussian Cinema Dust & Depth-of-Field Light Motes (zero hollow grey circles!)
    function createDustLayer(
      count: number,
      size: number,
      colorHex: string,
      opacity: number,
      zMin: number,
      zSpan: number,
      xySpread: [number, number],
    ) {
      const arr = new Float32Array(count * 3);
      const base = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const rx = ((Math.sin(i * 31.7 + size * 17) * 43758.5453) % 1 + 1) % 1;
        const ry = ((Math.sin(i * 57.3 + size * 29) * 28461.123) % 1 + 1) % 1;
        const rz = ((Math.sin(i * 91.1 + size * 43) * 19384.712) % 1 + 1) % 1;
        const x = (rx - 0.5) * xySpread[0];
        const y = (ry - 0.5) * xySpread[1];
        const z = zMin - rz * zSpan;
        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
        base[i * 3] = x;
        base[i * 3 + 1] = y;
        base[i * 3 + 2] = z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.PointsMaterial({
        color: new THREE.Color(colorHex),
        map: softMoteTex,
        size,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.renderOrder = 6;
      universeWorldGroup.add(pts);
      return { geo, mat, pts, base, count };
    }

    const dustNearCyan = createDustLayer(140, 0.1, '#7DD3FC', 0.4, -2.0, 74.0, [24, 14]);
    const dustMidIce = createDustLayer(240, 0.085, '#E0F2FE', 0.52, -3.5, 78.0, [28, 16]);
    const dustWarmGold = createDustLayer(150, 0.095, '#FCD34D', 0.48, -6.0, 74.0, [22, 13]);

    // 4. ONE Unified Continuous 3D Trajectory:
    // Shooting-star crosses dead-center -> weaves RIGHT -> LEFT -> RIGHT -> LEFT past 4 Candidate Rocks ->
    // NEVER flies away: directly enters 2.2 smooth 360° revolutions AROUND the stationary Hero Target (-68.0) and spirals INTO its core!
    const flightWaypoints: THREE.Vector3[] = [
      new THREE.Vector3(-7.6, 2.38, -6.2),   // Emerges from upper-left like a shooting star
      new THREE.Vector3(0.12, 0.14, -10.2),  // Crosses DEAD-CENTER right in front of our stationary camera
      new THREE.Vector3(3.12, -0.34, -19.2), // Swings wide RIGHT to graze Candidate Rock 1 (z=-18.9)
      new THREE.Vector3(-3.26, 0.48, -31.8), // Swings wide LEFT to graze Candidate Rock 2 (z=-31.5)
      new THREE.Vector3(3.18, 0.56, -44.2),  // Swings wide RIGHT to graze Candidate Rock 3 (z=-43.9)
      new THREE.Vector3(-2.48, -0.46, -56.2),// Swings wide LEFT to graze Candidate Rock 4 (z=-55.9)
      new THREE.Vector3(-1.65, -0.32, -64.4),// Smooth tangent lead-in onto the Hero Target's orbital ring
    ];

    // Append 24 helical orbit points wrapping 2.2 full revolutions around stationary heroTargetCenter (-68.0) and diving straight into its core!
    const orbitSteps = 24;
    const orbitStartAngle = -0.78;
    const totalOrbitTurns = 2.2;
    const orbitEntryPoint = new THREE.Vector3();
    for (let i = 0; i <= orbitSteps; i += 1) {
      const st = i / orbitSteps;
      const ang = orbitStartAngle + st * Math.PI * 2 * totalOrbitTurns;
      // Hold steady orbital radius (1.34 -> 1.06) during the 2 revolutions, then tighten (st > 0.82) straight into the center core (0.03)!
      const diveCore = smoothstep(0.82, 1.0, st);
      const steadyRad = 1.34 - 0.28 * Math.min(1, st / 0.82);
      const rad = steadyRad * (1 - diveCore) + 0.03 * diveCore;
      const yWave =
        Math.sin(ang * 1.0 - 0.4) * 0.34 * (1 - diveCore) +
        (1 - smoothstep(0.0, 0.25, st)) * -0.18;
      const pt = new THREE.Vector3(
        heroTargetCenter.x + Math.sin(ang) * rad,
        heroTargetCenter.y + yWave,
        heroTargetCenter.z + Math.cos(ang) * rad,
      );
      if (i === 0) {
        orbitEntryPoint.copy(pt);
      }
      flightWaypoints.push(pt);
    }

    const pipelineCurve = new THREE.CatmullRomCurve3(
      flightWaypoints,
      false,
      'centripetal',
      0.5,
    );

    // Precompute exact u-coordinates along the unified curve:
    // - crossCenterU: where shooting star crosses center
    // - candClosestU[0..3]: 4 Candidate Rock flybys (for 4.5x Bullet-Time Slow-Motion)
    // - orbitStartU: exact u where the signal enters its 2.2 revolutions around the Hero Target!
    const LUT_STEPS = 512;
    const sampleTmp = new THREE.Vector3();
    let crossCenterU = 0.06;
    let bestCrossDist = Infinity;
    let orbitStartU = 0.68;
    let bestOrbitEntryDist = Infinity;
    const candClosestU = candidateSpecs.map(() => 0.4);
    const candBestDist = candidateSpecs.map(() => Infinity);

    for (let i = 0; i <= LUT_STEPS; i += 1) {
      const u = i / LUT_STEPS;
      pipelineCurve.getPointAt(u, sampleTmp);
      if (u >= 0.02 && u <= 0.18) {
        const dCross = Math.hypot(sampleTmp.x - 0.12, sampleTmp.z + 10.2);
        if (dCross < bestCrossDist) {
          bestCrossDist = dCross;
          crossCenterU = u;
        }
      }
      if (u >= 0.45 && u <= 0.85) {
        const dEntry = sampleTmp.distanceTo(orbitEntryPoint);
        if (dEntry < bestOrbitEntryDist) {
          bestOrbitEntryDist = dEntry;
          orbitStartU = u;
        }
      }
      if (u <= 0.75) {
        for (let c = 0; c < candidateSpecs.length; c += 1) {
          const dCand = sampleTmp.distanceTo(candidateSpecs[c].pos);
          if (dCand < candBestDist[c]) {
            candBestDist[c] = dCand;
            candClosestU[c] = u;
          }
        }
      }
    }
    const heroCradleU = orbitStartU;

    // Pre-sample exact signal & pursuit-camera positions along [0, orbitStartU] so we only nudge the ~6 stones that would clip the lens/beam (keeping full 210-stone space density!)
    const corridorSamples: { sp: THREE.Vector3; cam: THREE.Vector3 }[] = [];
    const tanTmp = new THREE.Vector3();
    for (let k = 0; k <= 160; k += 1) {
      const u = (k / 160) * orbitStartU;
      const sp = pipelineCurve.getPointAt(Math.max(0.005, u));
      pipelineCurve.getTangentAt(Math.max(0.005, u), tanTmp);
      const posRaw = smoothstep(crossCenterU, crossCenterU + 0.17, u);
      const smoothPos = Math.max(0, Math.min(1, Math.pow(posRaw, 1.8) * (3 - 2 * posRaw)));
      const safeTanZ = Math.min(-0.42, tanTmp.z);
      const cx = (sp.x - tanTmp.x * 3.65 * 0.78) * smoothPos - Math.sin(posRaw * Math.PI) * 0.75;
      const cy = 0.12 * (1 - smoothPos) + (sp.y - tanTmp.y * 3.65 * 0.55 + 0.3) * smoothPos;
      const cz = -0.2 * (1 - smoothPos) + (sp.z - safeTanZ * 3.65) * smoothPos;
      corridorSamples.push({ sp, cam: new THREE.Vector3(cx, cy, cz) });
    }

    // 3c. 138 Stratified Golden-Angle Sculptural Volcanic Apache Tears:
    // - Evenly frames all 4 widescreen quadrants at every scroll position (~36 glossy 3D tears visible at once)
    // - Zero center vanishing-point swarm of tiny black specks, zero overlapping clumps, zero transparent bubbles, zero collisions!
    const apacheFieldGeo = buildSmoothApacheTearGeometry(44, 30);
    const apacheFieldMat = new THREE.ShaderMaterial({
      vertexShader: APACHE_FIELD_VERTEX,
      fragmentShader: APACHE_FIELD_FRAGMENT,
      uniforms: {
        uExitFade: { value: 1 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });

    const tearCount = 138;
    const tearsInstanced = new THREE.InstancedMesh(
      apacheFieldGeo,
      apacheFieldMat,
      tearCount,
    );
    tearsInstanced.renderOrder = 1;
    universeWorldGroup.add(tearsInstanced);

    const tearDummy = new THREE.Object3D();
    const tearSeeds = Array.from({ length: tearCount }, (_, i) => {
      const u = ((Math.sin(i * 19.31) * 43758.5453) % 1 + 1) % 1;
      const v = ((Math.sin(i * 47.83) * 28461.123) % 1 + 1) % 1;
      const wJitter = (((Math.sin(i * 83.17) * 19384.712) % 1 + 1) % 1 - 0.5) * 0.65;
      const w = Math.max(0.0, Math.min(1.0, (i + 0.5 + wJitter) / tearCount));
      const z = -3.2 - w * 87.3;

      // Center the widescreen gallery ring gently around the local flight corridor so left/right/top/bottom stay balanced throughout the slalom
      let axisX = 0;
      let axisY = 0;
      let bestDz = Infinity;
      for (let k = 0; k < corridorSamples.length; k += 1) {
        const dz = Math.abs(corridorSamples[k].sp.z - z);
        if (dz < bestDz) {
          bestDz = dz;
          axisX = corridorSamples[k].sp.x * 0.55;
          axisY = corridorSamples[k].sp.y * 0.55;
        }
      }

      // Golden-angle (137.508°) cylindrical stratification around the open center corridor
      let angle = i * 2.39996323 + (u - 0.5) * 0.34;
      const inTargetOrbitZone = Math.abs(z - heroTargetCenter.z) < 9.8;
      const minRad = inTargetOrbitZone ? 6.5 : 2.65;
      const radSpan = inTargetOrbitZone ? 9.5 : 10.2;
      const radius = minRad + Math.pow(v, 0.88) * radSpan;

      let x = axisX + Math.cos(angle) * radius * 1.42;
      let y = axisY + Math.sin(angle) * radius * 0.88;

      // Keep clean angular separation from the 4 Hero Candidate Rocks
      for (let c = 0; c < candidateSpecs.length; c += 1) {
        const cp = candidateSpecs[c].pos;
        if (Math.hypot(x - cp.x, y - cp.y, z - cp.z) < 2.6) {
          angle += 0.95;
          x = axisX + Math.cos(angle) * radius * 1.42;
          y = axisY + Math.sin(angle) * radius * 0.88;
        }
      }

      // Guarantee zero lens or signal-beam clipping
      for (let k = 0; k < corridorSamples.length; k += 1) {
        const { sp, cam } = corridorSamples[k];
        if (Math.hypot(x - sp.x, y - sp.y, z - sp.z) < 1.65) {
          const pushA = Math.atan2(y - sp.y, x - sp.x);
          x = sp.x + Math.cos(pushA) * 2.25;
          y = sp.y + Math.sin(pushA) * 2.25;
        }
        if (Math.hypot(x - cam.x, y - cam.y, z - cam.z) < 1.95) {
          const pushA = Math.atan2(y - cam.y, x - cam.x);
          x = cam.x + Math.cos(pushA) * 2.45;
          y = cam.y + Math.sin(pushA) * 2.45;
        }
      }

      // Sculptural glossy scale (0.24 -> 0.50): every visible stone clearly shows curved 3D obsidian glass & specular highlight!
      const baseScale = 0.24 + (i % 5) * 0.064;
      return {
        x,
        y,
        z,
        sxScale: baseScale * (0.88 + (i % 3) * 0.12),
        syScale: baseScale * (0.95 + (i % 4) * 0.09),
        szScale: baseScale * (0.86 + (i % 2) * 0.14),
        phase: i * 0.73,
        rx: (u - 0.5) * 0.85,
        ry: v * Math.PI * 2,
        rz: (w - 0.5) * 0.65,
        spinY: 0.14 + (i % 4) * 0.06,
        spinX: 0.08 + (i % 3) * 0.04,
      };
    });

    // 3c-bis. 4 Probed Candidate Apache Tears Along the Winding Signal Slalom
    const candidateGeo = buildSmoothApacheTearGeometry(56, 40);
    const candidateRingGeo = new THREE.TorusGeometry(1.26, 0.012, 12, 96);
    const candidateNodes = candidateSpecs.map((spec) => {
      const group = new THREE.Group();
      group.position.copy(spec.pos);
      universeWorldGroup.add(group);

      const mat = new THREE.ShaderMaterial({
        vertexShader: HERO_TEAR_VERTEX,
        fragmentShader: CANDIDATE_TEAR_FRAGMENT,
        uniforms: {
          uProbe: { value: 0 },
          uScanY: { value: 0 },
          uExitFade: { value: 1 },
        },
        transparent: true,
        depthWrite: true,
        depthTest: true,
      });
      const mesh = new THREE.Mesh(candidateGeo, mat);
      mesh.renderOrder = 2;
      mesh.scale.setScalar(spec.scale);
      mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      group.add(mesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38BDF8'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(candidateRingGeo, ringMat);
      ring.renderOrder = 4;
      ring.rotation.set(spec.ringRot[0], spec.ringRot[1], spec.ringRot[2]);
      ring.scale.setScalar(spec.scale);
      group.add(ring);

      return { group, mesh, mat, ring, ringMat, spec };
    });

    // 3d. The ONE Hero Target Apache Tear (centered cleanly below navbar, dark glossy glass + dual-tone HDR Fresnel rim)
    const heroTargetGroup = new THREE.Group();
    heroTargetGroup.position.copy(heroTargetCenter);
    universeWorldGroup.add(heroTargetGroup);

    const heroTearGeo = buildSmoothApacheTearGeometry(96, 72);
    const heroTearMat = new THREE.ShaderMaterial({
      vertexShader: HERO_TEAR_WORLD_VERTEX,
      fragmentShader: HERO_TEAR_FRAGMENT,
      uniforms: {
        uLock: { value: 0 },
        uTime: { value: 0 },
        uPortal: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    const heroTearMesh = new THREE.Mesh(heroTearGeo, heroTearMat);
    heroTearMesh.renderOrder = 2;
    heroTearMesh.scale.set(0.94, 0.94, 0.94);
    // Fixed sculptural pose in world space — NEVER self-spins; WE orbit around it!
    heroTearMesh.rotation.set(0.06, 0.34, -0.06);
    heroTargetGroup.add(heroTearMesh);

    // Two razor-thin 3D precision orbital lock arcs around the Hero Target Apache Tear
    const orbitArcGeoA = new THREE.TorusGeometry(1.14, 0.0055, 14, 180);
    const orbitArcMatA = new THREE.ShaderMaterial({
      vertexShader: ORBIT_ARC_VERTEX,
      fragmentShader: ORBIT_ARC_FRAGMENT,
      uniforms: {
        uLock: { value: 0 },
        uTime: { value: 0 },
        uPhase: { value: 0.0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbitArcA = new THREE.Mesh(orbitArcGeoA, orbitArcMatA);
    orbitArcA.renderOrder = 4;
    orbitArcA.rotation.set(1.14, -0.28, 0.22);
    heroTargetGroup.add(orbitArcA);

    const orbitArcGeoB = new THREE.TorusGeometry(1.3, 0.0042, 14, 180);
    const orbitArcMatB = new THREE.ShaderMaterial({
      vertexShader: ORBIT_ARC_VERTEX,
      fragmentShader: ORBIT_ARC_FRAGMENT,
      uniforms: {
        uLock: { value: 0 },
        uTime: { value: 0 },
        uPhase: { value: 0.37 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbitArcB = new THREE.Mesh(orbitArcGeoB, orbitArcMatB);
    orbitArcB.renderOrder = 4;
    orbitArcB.rotation.set(-1.02, 0.36, -0.44);
    heroTargetGroup.add(orbitArcB);

    // Build Slow-Mo LUT over the approach flight [0, orbitStartU] so candidate rocks get 4.5x slow-mo,
    // while the 2.2 orbital revolutions [orbitStartU, 1.0] glide smoothly in sync with our orbiting camera!
    const slowMoCumTime = new Float32Array(LUT_STEPS + 1);
    slowMoCumTime[0] = 0;
    for (let i = 1; i <= LUT_STEPS; i += 1) {
      const uMid = ((i - 0.5) / LUT_STEPS) * orbitStartU;
      let rockProximity = 0;
      for (let c = 0; c < candClosestU.length; c += 1) {
        const du = (uMid - candClosestU[c]) / 0.028;
        rockProximity = Math.max(rockProximity, Math.exp(-du * du));
      }
      const pivotDu = (uMid - (crossCenterU + 0.05)) / 0.052;
      const pivotSlow = Math.exp(-pivotDu * pivotDu) * 0.72;

      const slowFactor = Math.max(0.78 * rockProximity, pivotSlow);
      const localSpeed = 1.0 - slowFactor;
      slowMoCumTime[i] = slowMoCumTime[i - 1] + 1.0 / localSpeed;
    }
    const totalScrollWeight = slowMoCumTime[LUT_STEPS];
    for (let i = 1; i <= LUT_STEPS; i += 1) {
      slowMoCumTime[i] /= totalScrollWeight;
    }

    function warpApproachSlowMo(linearT: number): number {
      const clamped = Math.max(0, Math.min(1, linearT));
      if (clamped <= 0) return 0;
      if (clamped >= 1) return orbitStartU;
      let lo = 0;
      let hi = LUT_STEPS;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (slowMoCumTime[mid] <= clamped) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const t0 = slowMoCumTime[lo];
      const t1 = slowMoCumTime[hi];
      const frac = t1 > t0 ? (clamped - t0) / (t1 - t0) : 0;
      return ((lo + frac) / LUT_STEPS) * orbitStartU;
    }

    const tubularSegments = 960;
    const radialSegments = 28;

    const tailRibbonGeo = new THREE.TubeGeometry(
      pipelineCurve,
      tubularSegments,
      TAIL_BASE_RADIUS,
      radialSegments,
      false,
    );
    const tailRibbonMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0 },
        uTime: { value: 0 },
        uHeroU: { value: heroCradleU },
        uFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tailRibbonMesh = new THREE.Mesh(tailRibbonGeo, tailRibbonMat);
    tailRibbonMesh.renderOrder = 5;
    tailRibbonGeo.setDrawRange(0, 0);
    universeWorldGroup.add(tailRibbonMesh);

    // Compact, jewel-like electric-cyan shooting-star spark (never big or bleached white!)
    const signalDotGroup = new THREE.Group();
    signalDotGroup.renderOrder = 8;
    universeWorldGroup.add(signalDotGroup);

    const coreBallGeo = new THREE.SphereGeometry(0.015, 16, 16);
    const coreBallMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.28, 0.98, 1.55),
      transparent: true,
      opacity: 0,
    });
    signalDotGroup.add(new THREE.Mesh(coreBallGeo, coreBallMat));

    const haloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#0284C7'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(0.11, 0.11, 1);
    signalDotGroup.add(haloSprite);

    // 5. NEW UNIVERSE — Stage 02: Reach ("Breaking Above the Storm Clouds -> Warm Golden Stratosphere & Glowing Glass Gateway")
    // ZERO rocks, ZERO Apache Tears, ZERO obsidian shards — short, atmospheric, punchy ~372vh flight!
    const stage2WorldGroup = new THREE.Group();
    stage2WorldGroup.visible = false;
    scene.add(stage2WorldGroup);

    const stage2Disposables: THREE.BufferGeometry[] = [];
    const stage2Mats: THREE.Material[] = [];

    // 5a. True Clip-Space Full-Viewport Storm-to-Golden-Stratosphere Sky Quad (zero vertical cutoff edge on any aspect ratio!)
    const stage2SkyGeo = new THREE.PlaneGeometry(2, 2);
    const stage2SkyMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_SKY_VERTEX,
      fragmentShader: STRATOSPHERE_SKY_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uAltitude: { value: 0 },
        uSceneFade: { value: 1 },
        uFlash: { value: 0 },
        uEntryBurst: { value: 0 },
        uConvertMix: { value: 0 },
        uConvertLock: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const stage2SkyMesh = new THREE.Mesh(stage2SkyGeo, stage2SkyMat);
    stage2SkyMesh.frustumCulled = false;
    stage2SkyMesh.visible = false;
    stage2SkyMesh.renderOrder = -100;
    scene.add(stage2SkyMesh);

    // 5b. Stage 02 Climbing Signal Trajectory:
    // Emerges deep inside dark storm clouds (y = -3.45) -> punches UP through the y = 0 cloud deck ->
    // arcs gracefully across the warm golden-orange stratosphere into the floating Glowing Glass Gateway (0, 3.35, -34.0)!
    const gatewayCenterPos = new THREE.Vector3(0.0, 3.35, -34.0);
    const stage2Curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.42, -3.95, -2.0),
        new THREE.Vector3(0.78, -2.65, -8.5),
        new THREE.Vector3(-0.52, -0.45, -15.2),
        new THREE.Vector3(0.96, 2.85, -23.2),
        new THREE.Vector3(0.0, 3.35, -33.8),
        new THREE.Vector3(0.0, 3.35, -35.6),
        new THREE.Vector3(-2.55, 3.5, -38.2),
      ],
      false,
      'centripetal',
      0.5,
    );

    // Find exact u where signal pierces the Glass Gateway center (-33.8)
    let s2GatewayU = 0.88;
    let s2BestGateDz = Infinity;
    for (let i = 0; i <= 256; i += 1) {
      const u = i / 256;
      stage2Curve.getPointAt(u, sampleTmp);
      const dz = Math.abs(sampleTmp.z - -33.8);
      if (dz < s2BestGateDz) {
        s2BestGateDz = dz;
        s2GatewayU = u;
      }
    }

    // 5c. 12 Stacked 3D Undulating Volumetric Cloud-Sea Strata (y = -4.60 up to y = +0.50):
    // Camera starts submerged inside heavy slate thunderclouds -> punches physically upward into golden-apricot cumulus ocean!
    const cloudStrataGeo = new THREE.PlaneGeometry(92, 72, 56, 44);
    stage2Disposables.push(cloudStrataGeo);
    const cloudStrataCount = 12;
    const cloudStrataMats: THREE.ShaderMaterial[] = [];

    for (let l = 0; l < cloudStrataCount; l += 1) {
      const layerNorm = l / (cloudStrataCount - 1);
      const layerY = -4.6 + layerNorm * 5.1; // -4.60 .. +0.50
      const cMat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_STRATA_VERTEX,
        fragmentShader: CLOUD_STRATA_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uLayerNorm: { value: layerNorm },
          uAltitude: { value: 0 },
          uSceneFade: { value: 1 },
          uFlash: { value: 0 },
          uSignalPos: { value: new THREE.Vector3(0, -3.4, -2) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      cloudStrataMats.push(cMat);
      stage2Mats.push(cMat);

      const cMesh = new THREE.Mesh(cloudStrataGeo, cMat);
      cMesh.rotation.x = -Math.PI * 0.5;
      cMesh.position.set(0, layerY, -25.0);
      cMesh.renderOrder = -6 + l * 0.2;
      stage2WorldGroup.add(cMesh);
    }

    // 5d. 44 Camera-Facing 3D Volumetric Thundercloud Billows (16 along storm corridor + 28 wide flanking/upper golden sea!)
    const cloudPuffGeo = new THREE.PlaneGeometry(11.6, 7.8);
    stage2Disposables.push(cloudPuffGeo);
    const cloudPuffs = Array.from({ length: 44 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const isCorridor = i < 16;
      const z = isCorridor ? -3.2 - (i / 16) * 18.5 : -3.8 - ((i - 16) / 28) * 31.0;
      const isTop = isCorridor ? 0.0 : (i - 16) / 28 > 0.4 ? 1.0 : 0.0;
      const y = isCorridor
        ? -4.3 + (i % 5) * 0.88
        : isTop > 0.5
          ? -0.35 + (i % 3) * 0.42
          : -3.4 + (i % 4) * 0.68;
      const x = isCorridor
        ? side * (1.35 + ((i * 1.31) % 2.4))
        : side * (3.6 + ((i * 1.73) % 5.8));
      const roll = ((i % 7) - 3) * 0.18;

      const pMat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_STRATA_VERTEX,
        fragmentShader: CLOUD_PUFF_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uLayerNorm: { value: 0 },
          uSeed: { value: i * 1.37 },
          uIsTop: { value: isTop },
          uAltitude: { value: 0 },
          uSceneFade: { value: 1 },
          uFlash: { value: 0 },
          uFlashPos: { value: new THREE.Vector3(0, -1.2, -16) },
          uSignalPos: { value: new THREE.Vector3() },
        },
        transparent: true,
        depthWrite: false,
      });
      stage2Mats.push(pMat);

      const pMesh = new THREE.Mesh(cloudPuffGeo, pMat);
      pMesh.position.set(x, y, z);
      pMesh.renderOrder = -2;
      stage2WorldGroup.add(pMesh);
      return { mesh: pMesh, mat: pMat, baseX: x, baseY: y, roll };
    });

    // Warm Golden Sunlit Atmospheric Motes drifting high in the stratosphere above the cloud sea
    function createStage2Dust(
      count: number,
      size: number,
      colorHex: string,
      opacity: number,
      yMin: number,
      ySpan: number,
    ) {
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const rx = ((Math.sin(i * 41.3 + size * 19) * 43758.5453) % 1 + 1) % 1;
        const ry = ((Math.sin(i * 67.1 + size * 31) * 28461.123) % 1 + 1) % 1;
        const rz = ((Math.sin(i * 89.7 + size * 47) * 19384.712) % 1 + 1) % 1;
        arr[i * 3] = (rx - 0.5) * 24;
        arr[i * 3 + 1] = yMin + ry * ySpan;
        arr[i * 3 + 2] = -6.0 - rz * 34.0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.PointsMaterial({
        color: new THREE.Color(colorHex),
        map: softMoteTex,
        size,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.renderOrder = 6;
      stage2WorldGroup.add(pts);
      return { geo, mat };
    }
    const stage2DustGold = createStage2Dust(115, 0.095, '#FDE68A', 0.52, 0.6, 5.8);
    const stage2DustCyan = createStage2Dust(70, 0.08, '#FED7AA', 0.42, 0.4, 5.4);

    // 5e. Monumental Glowing Glass Gateway Floating in the Golden Stratosphere Above the Clouds (0, 3.35, -34.0)
    const gatewayGroup = new THREE.Group();
    gatewayGroup.position.copy(gatewayCenterPos);
    stage2WorldGroup.add(gatewayGroup);

    // Diagonal golden sunbeam shafts streaming softly behind the floating Glass Gateway
    const sunbeamGeo = new THREE.PlaneGeometry(18, 14);
    stage2Disposables.push(sunbeamGeo);
    const sunbeamMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: SUNBEAM_FRAGMENT,
      uniforms: {
        uAltitude: { value: 0 },
        uSceneFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage2Mats.push(sunbeamMat);
    const sunbeamMesh = new THREE.Mesh(sunbeamGeo, sunbeamMat);
    sunbeamMesh.position.set(0.4, -0.4, -1.6);
    sunbeamMesh.rotation.z = -0.26;
    sunbeamMesh.renderOrder = 1;
    gatewayGroup.add(sunbeamMesh);

    // Precision-cut chamfered crystal-glass portal arch
    const gatewayFrameGeo = buildBeveledGlassGatewayGeometry(1.42, 2.12, 0.54, 0.16, 0.25);
    stage2Disposables.push(gatewayFrameGeo);
    const gatewayFrameMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_GATEWAY_VERTEX,
      fragmentShader: GLASS_GATEWAY_FRAGMENT,
      uniforms: {
        uActivate: { value: 0 },
        uTime: { value: 0 },
        uSceneFade: { value: 1 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    stage2Mats.push(gatewayFrameMat);
    const gatewayFrameMesh = new THREE.Mesh(gatewayFrameGeo, gatewayFrameMat);
    gatewayFrameMesh.renderOrder = 3;
    gatewayGroup.add(gatewayFrameMesh);

    // Fine inner golden-ice light trim lining the inside of the glass doorway
    const gatewayInnerTrimGeo = buildBeveledGlassGatewayGeometry(1.26, 1.96, 0.4, 0.018, 0.035);
    stage2Disposables.push(gatewayInnerTrimGeo);
    const gatewayInnerTrimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.82, 0.54, 0.22),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage2Mats.push(gatewayInnerTrimMat);
    const gatewayInnerTrimMesh = new THREE.Mesh(gatewayInnerTrimGeo, gatewayInnerTrimMat);
    gatewayInnerTrimMesh.renderOrder = 4;
    gatewayGroup.add(gatewayInnerTrimMesh);

    // Shimmering liquid golden-cyan portal veil inside the Glass Gateway
    const gatewayVeilGeo = new THREE.PlaneGeometry(2.56, 3.96);
    stage2Disposables.push(gatewayVeilGeo);
    const gatewayVeilMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: GATEWAY_VEIL_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uActivate: { value: 0 },
        uRipple: { value: 0 },
        uPassOpen: { value: 0 },
        uSceneFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage2Mats.push(gatewayVeilMat);
    const gatewayVeilMesh = new THREE.Mesh(gatewayVeilGeo, gatewayVeilMat);
    gatewayVeilMesh.renderOrder = 4;
    gatewayGroup.add(gatewayVeilMesh);

    // 5f. Continuing Plasma Signal Stream Punching Above the Storm & Curving Straight Into the Glass Gateway!
    const stage2Segs = 300;
    const stage2RibbonGeo = new THREE.TubeGeometry(
      stage2Curve,
      stage2Segs,
      TAIL_BASE_RADIUS,
      24,
      false,
    );
    const stage2RibbonMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0 },
        uTime: { value: 0 },
        uHeroU: { value: 0.34 },
        uFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stage2RibbonMesh = new THREE.Mesh(stage2RibbonGeo, stage2RibbonMat);
    stage2RibbonMesh.renderOrder = 5;
    stage2RibbonGeo.setDrawRange(0, 0);
    stage2WorldGroup.add(stage2RibbonMesh);

    const stage2SparkGroup = new THREE.Group();
    stage2SparkGroup.renderOrder = 8;
    stage2WorldGroup.add(stage2SparkGroup);
    const stage2CoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.32, 1.02, 1.55),
      transparent: true,
      opacity: 0,
    });
    stage2SparkGroup.add(new THREE.Mesh(coreBallGeo, stage2CoreMat));
    const stage2HaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#0284C7'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const stage2Halo = new THREE.Sprite(stage2HaloMat);
    stage2Halo.scale.set(0.11, 0.11, 1);
    stage2SparkGroup.add(stage2Halo);

    // 6. NEW UNIVERSE — Stage 03: Convert (Option C: 3D Dual Light Streams, Smoked-Glass Hesitation Prism & Crystal Timepiece Rings)
    const stage3WorldGroup = new THREE.Group();
    stage3WorldGroup.visible = false;
    scene.add(stage3WorldGroup);

    const stage3Disposables: THREE.BufferGeometry[] = [];
    const stage3Mats: THREE.Material[] = [];
    const lockCenterPos = new THREE.Vector3(0.0, 3.35, -49.0);

    // 6a. Architectural datum floor reflecting warm amber lock glow
    const convertFloorGeo = new THREE.PlaneGeometry(42, 48);
    stage3Disposables.push(convertFloorGeo);
    const convertFloorMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: CONVERT_FLOOR_FRAGMENT,
      uniforms: {
        uSceneFade: { value: 0 },
        uLock: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(convertFloorMat);
    const convertFloorMesh = new THREE.Mesh(convertFloorGeo, convertFloorMat);
    convertFloorMesh.position.set(0, 1.48, -47.2);
    convertFloorMesh.rotation.x = -Math.PI * 0.5;
    convertFloorMesh.renderOrder = -4;
    stage3WorldGroup.add(convertFloorMesh);

    // 6b. 65 Quiet warm champagne atmospheric motes drifting inside the calm sanctuary
    const s3DustCount = 65;
    const s3DustArr = new Float32Array(s3DustCount * 3);
    for (let i = 0; i < s3DustCount; i += 1) {
      const rx = ((Math.sin(i * 53.7 + 12.1) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 97.3 + 29.5) * 28461.123) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 131.9 + 41.7) * 19384.712) % 1 + 1) % 1;
      s3DustArr[i * 3] = (rx - 0.5) * 22;
      s3DustArr[i * 3 + 1] = 1.4 + ry * 4.4;
      s3DustArr[i * 3 + 2] = -37.0 - rz * 31.0;
    }
    const stage3DustGeo = new THREE.BufferGeometry();
    stage3DustGeo.setAttribute('position', new THREE.BufferAttribute(s3DustArr, 3));
    stage3Disposables.push(stage3DustGeo);
    const stage3DustMat = new THREE.PointsMaterial({
      color: new THREE.Color('#FDE68A'),
      map: softMoteTex,
      size: 0.065,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(stage3DustMat);
    const stage3DustPoints = new THREE.Points(stage3DustGeo, stage3DustMat);
    stage3DustPoints.renderOrder = 2;
    stage3WorldGroup.add(stage3DustPoints);

    // 6c. Two converging 3D plasma light streams: Us (left, amber-gold) & Buyer (right, champagne-ivory)
    const usCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.65, 3.52, -37.6),
        new THREE.Vector3(-2.22, 3.28, -41.0),
        new THREE.Vector3(-1.58, 3.46, -44.4),
        new THREE.Vector3(-0.88, 3.36, -47.2),
        new THREE.Vector3(0.0, 3.35, -49.0),
      ],
      false,
      'centripetal',
      0.5,
    );
    const buyerCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(2.65, 3.18, -37.6),
        new THREE.Vector3(2.2, 3.44, -41.2),
        new THREE.Vector3(1.56, 3.24, -44.6),
        new THREE.Vector3(0.88, 3.34, -47.2),
        new THREE.Vector3(0.0, 3.35, -49.0),
      ],
      false,
      'centripetal',
      0.5,
    );

    const s3StreamSegs = 220;
    const usRibbonGeo = new THREE.TubeGeometry(usCurve, s3StreamSegs, 0.036, 20, false);
    stage3Disposables.push(usRibbonGeo);
    const usRibbonMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 1.0 },
        uTime: { value: 0 },
        uHeroU: { value: -0.1 },
        uFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(usRibbonMat);
    const usRibbonMesh = new THREE.Mesh(usRibbonGeo, usRibbonMat);
    usRibbonMesh.renderOrder = 5;
    usRibbonGeo.setDrawRange(0, 0);
    stage3WorldGroup.add(usRibbonMesh);

    const buyerRibbonGeo = new THREE.TubeGeometry(buyerCurve, s3StreamSegs, 0.034, 20, false);
    stage3Disposables.push(buyerRibbonGeo);
    const buyerRibbonMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0.0 },
        uTime: { value: 0 },
        uHeroU: { value: 0.72 },
        uFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(buyerRibbonMat);
    const buyerRibbonMesh = new THREE.Mesh(buyerRibbonGeo, buyerRibbonMat);
    buyerRibbonMesh.renderOrder = 5;
    buyerRibbonGeo.setDrawRange(0, 0);
    stage3WorldGroup.add(buyerRibbonMesh);

    const usSparkGroup = new THREE.Group();
    usSparkGroup.renderOrder = 8;
    stage3WorldGroup.add(usSparkGroup);
    const usCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.38, 0.88, 0.34),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(usCoreMat);
    usSparkGroup.add(new THREE.Mesh(coreBallGeo, usCoreMat));
    const usHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#F59E0B'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage3Mats.push(usHaloMat);
    const usHalo = new THREE.Sprite(usHaloMat);
    usHalo.scale.set(0.22, 0.22, 1);
    usSparkGroup.add(usHalo);

    const buyerSparkGroup = new THREE.Group();
    buyerSparkGroup.renderOrder = 8;
    stage3WorldGroup.add(buyerSparkGroup);
    const buyerCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.86, 0.96, 1.35),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(buyerCoreMat);
    buyerSparkGroup.add(new THREE.Mesh(coreBallGeo, buyerCoreMat));
    const buyerHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#BAE6FD'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage3Mats.push(buyerHaloMat);
    const buyerHalo = new THREE.Sprite(buyerHaloMat);
    buyerHalo.scale.set(0.21, 0.21, 1);
    buyerSparkGroup.add(buyerHalo);

    // 6d. Three volumetric arcing 3D exchange pulse bridges + travelling glowing 3D message capsules
    const pulseCapsuleGeo = new THREE.SphereGeometry(0.044, 16, 16);
    stage3Disposables.push(pulseCapsuleGeo);
    const arcSpecs = [
      {
        curve: new THREE.QuadraticBezierCurve3(
          usCurve.getPointAt(0.34),
          new THREE.Vector3(0.0, 3.86, -41.8),
          buyerCurve.getPointAt(0.48),
        ),
        tint: new THREE.Color(1.32, 0.84, 0.3),
        haloHex: '#F59E0B',
      },
      {
        curve: new THREE.QuadraticBezierCurve3(
          buyerCurve.getPointAt(0.56),
          new THREE.Vector3(0.0, 2.84, -44.8),
          usCurve.getPointAt(0.68),
        ),
        tint: new THREE.Color(0.76, 0.95, 1.32),
        haloHex: '#BAE6FD',
      },
      {
        curve: new THREE.QuadraticBezierCurve3(
          usCurve.getPointAt(0.78),
          new THREE.Vector3(-0.34, 3.54, -47.9),
          lockCenterPos.clone(),
        ),
        tint: new THREE.Color(1.45, 0.96, 0.4),
        haloHex: '#FBBF24',
      },
    ];
    const exchangeArcs = arcSpecs.map((spec) => {
      const geo = new THREE.TubeGeometry(spec.curve, 64, 0.022, 16, false);
      stage3Disposables.push(geo);
      const mat = new THREE.ShaderMaterial({
        vertexShader: EXCHANGE_PULSE_VERTEX,
        fragmentShader: EXCHANGE_PULSE_FRAGMENT,
        uniforms: {
          uPulse: { value: 0 },
          uFade: { value: 0 },
          uTint: { value: spec.tint },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage3Mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 6;
      stage3WorldGroup.add(mesh);

      const orbGroup = new THREE.Group();
      orbGroup.renderOrder = 8;
      orbGroup.visible = false;
      stage3WorldGroup.add(orbGroup);

      const orbCoreMat = new THREE.MeshBasicMaterial({
        color: spec.tint.clone(),
        transparent: true,
        opacity: 0,
      });
      stage3Mats.push(orbCoreMat);
      const orbCapsule = new THREE.Mesh(pulseCapsuleGeo, orbCoreMat);
      orbCapsule.scale.set(0.85, 0.85, 2.15);
      orbGroup.add(orbCapsule);

      const orbHaloMat = new THREE.SpriteMaterial({
        map: softMoteTex,
        color: new THREE.Color(spec.haloHex),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      });
      stage3Mats.push(orbHaloMat);
      const orbHalo = new THREE.Sprite(orbHaloMat);
      orbHalo.scale.set(0.32, 0.32, 1);
      orbGroup.add(orbHalo);

      return { mesh, mat, curve: spec.curve, orbGroup, orbCoreMat, orbHaloMat };
    });

    // 6e. Center 3D Sculpture: Dual-Faceted Smoked-Glass Hesitation Prism + Dual Tilted Crystal Timepiece Rings
    const stage3LockGroup = new THREE.Group();
    stage3LockGroup.position.copy(lockCenterPos);
    stage3WorldGroup.add(stage3LockGroup);

    const hesitationPrismGroup = new THREE.Group();
    stage3LockGroup.add(hesitationPrismGroup);

    const hesitationPrismGeo = new THREE.OctahedronGeometry(0.82, 0);
    const hesitationInnerGeo = new THREE.OctahedronGeometry(0.54, 0);
    stage3Disposables.push(hesitationPrismGeo, hesitationInnerGeo);
    const hesitationPrismMat = new THREE.ShaderMaterial({
      vertexShader: HERO_TEAR_WORLD_VERTEX,
      fragmentShader: HESITATION_PRISM_FRAGMENT,
      uniforms: {
        uResolve: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    stage3Mats.push(hesitationPrismMat);
    const hesitationPrismOuter = new THREE.Mesh(hesitationPrismGeo, hesitationPrismMat);
    hesitationPrismOuter.renderOrder = 3;
    hesitationPrismGroup.add(hesitationPrismOuter);

    const hesitationPrismInner = new THREE.Mesh(hesitationInnerGeo, hesitationPrismMat);
    hesitationPrismInner.rotation.set(-0.24, 0.78, -0.18);
    hesitationPrismInner.renderOrder = 3;
    hesitationPrismGroup.add(hesitationPrismInner);

    const resolveMoteCount = 44;
    const resolveMoteArr = new Float32Array(resolveMoteCount * 3);
    for (let i = 0; i < resolveMoteCount; i += 1) {
      const y = 1 - (i / (resolveMoteCount - 1)) * 2;
      const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * 2.39996323;
      const r = 0.48 + (i % 5) * 0.14;
      resolveMoteArr[i * 3] = Math.cos(theta) * radAtY * r;
      resolveMoteArr[i * 3 + 1] = y * r;
      resolveMoteArr[i * 3 + 2] = Math.sin(theta) * radAtY * r;
    }
    const resolveMotesGeo = new THREE.BufferGeometry();
    resolveMotesGeo.setAttribute('position', new THREE.BufferAttribute(resolveMoteArr, 3));
    stage3Disposables.push(resolveMotesGeo);
    const resolveMotesMat = new THREE.PointsMaterial({
      color: new THREE.Color('#FDE68A'),
      map: softMoteTex,
      size: 0.095,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(resolveMotesMat);
    const resolveMotesPoints = new THREE.Points(resolveMotesGeo, resolveMotesMat);
    resolveMotesPoints.renderOrder = 6;
    stage3LockGroup.add(resolveMotesPoints);

    // Outer chamfered crystal alignment ring
    const outerLockGroup = new THREE.Group();
    stage3LockGroup.add(outerLockGroup);
    const outerLockGeo = buildChamferedRingGeometry(1.48, 0.095, 0.14);
    stage3Disposables.push(outerLockGeo);
    const outerLockMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_GATEWAY_VERTEX,
      fragmentShader: GLASS_GATEWAY_FRAGMENT,
      uniforms: {
        uActivate: { value: 0 },
        uTime: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    stage3Mats.push(outerLockMat);
    const outerLockMesh = new THREE.Mesh(outerLockGeo, outerLockMat);
    outerLockMesh.renderOrder = 4;
    outerLockGroup.add(outerLockMesh);

    // Inner chamfered crystal timepiece ring + 12 horology ticks + iconic 2 o'clock golden booked-slot sector & dial needle
    const innerLockGroup = new THREE.Group();
    stage3LockGroup.add(innerLockGroup);
    const innerLockGeo = buildChamferedRingGeometry(1.06, 0.074, 0.11);
    stage3Disposables.push(innerLockGeo);
    const innerLockMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_GATEWAY_VERTEX,
      fragmentShader: GLASS_GATEWAY_FRAGMENT,
      uniforms: {
        uActivate: { value: 0 },
        uTime: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    stage3Mats.push(innerLockMat);
    const innerLockMesh = new THREE.Mesh(innerLockGeo, innerLockMat);
    innerLockMesh.renderOrder = 4;
    innerLockGroup.add(innerLockMesh);

    const innerGoldTrimGeo = new THREE.TorusGeometry(0.94, 0.008, 12, 120);
    stage3Disposables.push(innerGoldTrimGeo);
    const innerGoldTrimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.85, 0.56, 0.22),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(innerGoldTrimMat);
    const innerGoldTrimMesh = new THREE.Mesh(innerGoldTrimGeo, innerGoldTrimMat);
    innerGoldTrimMesh.renderOrder = 5;
    innerLockGroup.add(innerGoldTrimMesh);

    const tickGeoNormal = new THREE.BoxGeometry(0.016, 0.075, 0.024);
    const tickGeoBooked = new THREE.BoxGeometry(0.026, 0.125, 0.032);
    stage3Disposables.push(tickGeoNormal, tickGeoBooked);
    const normalTickMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.95, 0.72, 0.42),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bookedTickMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.42, 0.96, 0.34),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(normalTickMat, bookedTickMat);
    for (let k = 0; k < 12; k += 1) {
      const ang = Math.PI * 0.5 - (k / 12) * Math.PI * 2;
      const isBooked = k === 2;
      const tickMesh = new THREE.Mesh(
        isBooked ? tickGeoBooked : tickGeoNormal,
        isBooked ? bookedTickMat : normalTickMat,
      );
      tickMesh.position.set(Math.cos(ang) * 0.86, Math.sin(ang) * 0.86, 0.01);
      tickMesh.rotation.z = ang - Math.PI * 0.5;
      tickMesh.renderOrder = 5;
      innerLockGroup.add(tickMesh);
    }

    // Illuminated 2 o'clock 1-hour booked time-slot sector + sculpted arc + sweeping timepiece pointer needle
    const bookedSlotGroup = new THREE.Group();
    innerLockGroup.add(bookedSlotGroup);

    const bookedArcGeo = new THREE.TorusGeometry(0.86, 0.026, 14, 36, Math.PI / 6);
    const bookedSectorGeo = new THREE.RingGeometry(
      0.64,
      0.9,
      28,
      1,
      Math.PI / 12,
      Math.PI / 6,
    );
    const bookedNeedleGeo = new THREE.BoxGeometry(0.6, 0.018, 0.022);
    stage3Disposables.push(bookedArcGeo, bookedSectorGeo, bookedNeedleGeo);

    const bookedArcMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.48, 0.98, 0.36),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bookedSectorMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.15, 0.68, 0.2),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage3Mats.push(bookedArcMat, bookedSectorMat);

    const bookedArcMesh = new THREE.Mesh(bookedArcGeo, bookedArcMat);
    bookedArcMesh.rotation.z = Math.PI / 12;
    bookedArcMesh.position.z = 0.014;
    bookedArcMesh.renderOrder = 6;
    bookedSlotGroup.add(bookedArcMesh);

    const bookedSectorMesh = new THREE.Mesh(bookedSectorGeo, bookedSectorMat);
    bookedSectorMesh.position.z = 0.008;
    bookedSectorMesh.renderOrder = 5;
    bookedSlotGroup.add(bookedSectorMesh);

    const bookedNeedleMesh = new THREE.Mesh(bookedNeedleGeo, bookedArcMat);
    const bookedCenterAng = Math.PI / 6;
    bookedNeedleMesh.position.set(
      Math.cos(bookedCenterAng) * 0.38,
      Math.sin(bookedCenterAng) * 0.38,
      0.014,
    );
    bookedNeedleMesh.rotation.z = bookedCenterAng;
    bookedNeedleMesh.renderOrder = 6;
    bookedSlotGroup.add(bookedNeedleMesh);

    const lockVeilGeo = new THREE.PlaneGeometry(1.88, 1.88);
    stage3Disposables.push(lockVeilGeo);
    const lockVeilMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: LOCK_VEIL_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uActivate: { value: 0 },
        uRipple: { value: 0 },
        uPassOpen: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage3Mats.push(lockVeilMat);
    const lockVeilMesh = new THREE.Mesh(lockVeilGeo, lockVeilMat);
    lockVeilMesh.renderOrder = 5;
    innerLockGroup.add(lockVeilMesh);

    const lockJewelGroup = new THREE.Group();
    lockJewelGroup.renderOrder = 8;
    stage3LockGroup.add(lockJewelGroup);
    const lockJewelGeo = new THREE.SphereGeometry(0.042, 20, 20);
    stage3Disposables.push(lockJewelGeo);
    const lockJewelMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 1.06, 0.58),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(lockJewelMat);
    lockJewelGroup.add(new THREE.Mesh(lockJewelGeo, lockJewelMat));
    const lockJewelHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#FCD34D'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage3Mats.push(lockJewelHaloMat);
    const lockJewelHalo = new THREE.Sprite(lockJewelHaloMat);
    lockJewelHalo.scale.set(0.34, 0.34, 1);
    lockJewelGroup.add(lockJewelHalo);

    // 6f. Beat 4: Fused steady golden-white beam shooting forward along -Z toward Stage 04
    const fusedCurve = new THREE.LineCurve3(
      new THREE.Vector3(0, 3.35, -49.0),
      new THREE.Vector3(0, 3.35, -69.0),
    );
    const fusedSegs = 120;
    const fusedBeamGeo = new THREE.TubeGeometry(fusedCurve, fusedSegs, 0.036, 20, false);
    stage3Disposables.push(fusedBeamGeo);
    const fusedBeamMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0.86 },
        uTime: { value: 0 },
        uHeroU: { value: -0.1 },
        uFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(fusedBeamMat);
    const fusedBeamMesh = new THREE.Mesh(fusedBeamGeo, fusedBeamMat);
    fusedBeamMesh.renderOrder = 6;
    fusedBeamGeo.setDrawRange(0, 0);
    stage3WorldGroup.add(fusedBeamMesh);

    const fusedSparkGroup = new THREE.Group();
    fusedSparkGroup.renderOrder = 8;
    stage3WorldGroup.add(fusedSparkGroup);
    const fusedCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 1.05, 0.56),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(fusedCoreMat);
    fusedSparkGroup.add(new THREE.Mesh(coreBallGeo, fusedCoreMat));
    const fusedHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#FBBF24'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage3Mats.push(fusedHaloMat);
    const fusedHalo = new THREE.Sprite(fusedHaloMat);
    fusedHalo.scale.set(0.26, 0.26, 1);
    fusedSparkGroup.add(fusedHalo);

    // Studio lights for Opening Velvet Obsidian (0% -> 60.5%)
    const ambient = new THREE.AmbientLight('#0E131D', 0.26);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#F5FFFF', 3.4);
    keyLight.position.set(3.4, 5.2, 5.4);
    scene.add(keyLight);

    const rimLeft = new THREE.DirectionalLight('#2DD4BF', 2.6);
    rimLeft.position.set(-5.2, 2.4, -1.8);
    scene.add(rimLeft);

    const rimCool = new THREE.DirectionalLight('#9333EA', 2.4);
    rimCool.position.set(4.5, -3.5, -1.8);
    scene.add(rimCool);

    let lastPalette = paletteRef.current;

    function resize() {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 320;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    let rafId = 0;
    let lastTime = performance.now();
    let spinY = 0;
    let introAge = 0;
    let renderedFrames = 0;
    let readyNotified = false;
    let settledNotified = false;
    let smoothP = interactionRef.current.scrollProgress;
    let smoothRoll = 0;
    const camPosVec = new THREE.Vector3();
    const lookTargetVec = new THREE.Vector3();
    const lookSmoothVec = new THREE.Vector3(0, 0, 0);
    const ballPosVec = new THREE.Vector3();
    const chaseSparkVec = new THREE.Vector3();
    const chaseAheadVec = new THREE.Vector3();
    const chaseTanVec = new THREE.Vector3();
    const chasePosVec = new THREE.Vector3();
    const chaseLookVec = new THREE.Vector3();
    const centerWatchLookVec = new THREE.Vector3();
    const centerBlendedLookVec = new THREE.Vector3();
    const orbitPosVec = new THREE.Vector3();
    const orbitLookVec = new THREE.Vector3();
    const skyDirVec = new THREE.Vector3();
    const stage2SparkVec = new THREE.Vector3();
    const stage2AheadVec = new THREE.Vector3();
    const stage2TanVec = new THREE.Vector3();
    const stage2FlashPos = new THREE.Vector3(0, -1.2, -16);
    const stage2ChasePosVec = new THREE.Vector3();
    const stage2ChaseLookVec = new THREE.Vector3();
    const stage2DwellPosVec = new THREE.Vector3();
    const stage2DwellLookVec = new THREE.Vector3();
    const s3UsSparkVec = new THREE.Vector3();
    const s3BuyerSparkVec = new THREE.Vector3();
    const s3FusedSparkVec = new THREE.Vector3();
    const s3OrbPosVec = new THREE.Vector3();
    const s3OrbLookVec = new THREE.Vector3();
    const portalEndLookVec = new THREE.Vector3(0, 0, -2.2);
    const overheadStartPos = new THREE.Vector3();
    const pullCenterPos = new THREE.Vector3();
    const breachEntryPos = new THREE.Vector3(0, 0, -0.2);
    const restRimColor = new THREE.Color('#9333EA');
    const pullRimColor = new THREE.Color('#0284C7');
    const starStage1Color = new THREE.Color('#E2F2FF');
    let prevWorldId = 0;

    // 1920vh total spacer: 1500vh Stages 00-02 (unchanged speed!) + 420vh Stage 03 Convert
    const STAGE1_SCROLL_SCALE = 1920 / 1320;
    const STAGE2_END_P = 1500 / 1920;
    const OPEN_SHARE = 0.303;

    function sampleOrbitAndBreachCamera(
      p1: number,
      p2: number,
      p3: number,
      inStage2: boolean,
      inStage3: boolean,
      runT: number,
      stage2RunT: number,
      isMobile: boolean,
      outPos: THREE.Vector3,
      outLook: THREE.Vector3,
    ): number {
      const mobileMult = isMobile ? 1.22 : 1.0;
      const pOpen = p1 / OPEN_SHARE;

      if (pOpen < 0.15) {
        const t = easeInOutCubic(pOpen / 0.15);
        const azimuth = -1.36 * Math.pow(t, 0.78);
        const radius = (8.8 - 3.9 * t) * mobileMult;
        const elevY = 0.08 - 0.14 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(-0.15 * t, 0, 0);
        return Math.sin(t * Math.PI) * 0.035;
      }

      if (pOpen < 0.34) {
        const t = easeInOutCubic((pOpen - 0.15) / 0.19);
        const azimuth = -1.36 + 2.82 * t;
        const dip = Math.sin(t * Math.PI) * 0.45;
        const radius = (4.9 + 0.25 * t - dip) * mobileMult;
        const elevY = -0.06 + 0.22 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(-0.15 + 0.3 * t, 0, 0);
        return -Math.sin(t * Math.PI) * 0.055;
      }

      if (pOpen < 0.48) {
        const t = easeInOutCubic((pOpen - 0.34) / 0.14);
        const azimuth = 1.46 * (1 - t) + 0.16 * t;
        const radius = (5.15 + 0.65 * t) * mobileMult;
        const elevY = 0.16 + 5.1 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(0.15 * (1 - t), 1.38 * t, 0);
        return Math.sin(t * Math.PI) * 0.025;
      }

      if (pOpen < 0.63) {
        const raw = (pOpen - 0.48) / 0.15;
        const alignT = easeInOutCubic(Math.min(1, raw / 0.46));
        const diveRaw = Math.max(0, (raw - 0.44) / 0.56);
        const diveT = diveRaw * diveRaw * diveRaw;

        const endAz = 0.16;
        const endRad = 5.8 * mobileMult;
        overheadStartPos.set(Math.sin(endAz) * endRad, 5.26, Math.cos(endAz) * endRad);
        pullCenterPos.set(0, 0, 5.1 * mobileMult);
        outPos.lerpVectors(overheadStartPos, pullCenterPos, alignT);
        breachEntryPos.set(0, 0.12, -0.2);
        outPos.lerp(breachEntryPos, diveT);

        outLook.set(0, 1.38 * (1 - alignT), -2.2 * diveT);
        return 0;
      }

      // STAGE 02 — REACH: POV Signal Pursuit up through dark 3D storm thunderclouds & drowning dim sparks ->
      // breaks above the cloud deck to reveal the warm golden-orange sky & Glowing Glass Gateway ahead!
      if (inStage2) {
        const track2U = Math.min(s2GatewayU, Math.max(0.01, stage2RunT));
        const ahead2U = Math.min(s2GatewayU + 0.02, track2U + 0.035);
        stage2Curve.getPointAt(track2U, stage2SparkVec);
        stage2Curve.getPointAt(ahead2U, stage2AheadVec);
        stage2Curve.getTangentAt(track2U, stage2TanVec);

        const base2Back = isMobile ? 4.6 : 3.85;
        const safe2TanZ = Math.min(-0.42, stage2TanVec.z);

        stage2ChasePosVec.set(
          stage2SparkVec.x - stage2TanVec.x * base2Back * 0.82,
          stage2SparkVec.y - stage2TanVec.y * base2Back * 0.62 + 0.24,
          Math.min(-0.4, stage2SparkVec.z - safe2TanZ * base2Back),
        );
        stage2ChaseLookVec.lerpVectors(stage2SparkVec, stage2AheadVec, 0.38);

        const gateHoldBlend = easeInOutCubic(smoothstep(0.56, 0.68, p2));
        const passThrough = easeInOutCubic(smoothstep(0.86, 1.0, p2));
        const startBack = isMobile ? 11.4 : 10.4;
        const viewBack = startBack * (1 - passThrough) - 1.6 * passThrough;

        stage2DwellPosVec.set(
          0,
          gatewayCenterPos.y,
          gatewayCenterPos.z + viewBack,
        );
        stage2DwellLookVec.set(
          0,
          gatewayCenterPos.y,
          gatewayCenterPos.z - 14.0 * passThrough,
        );

        outPos.lerpVectors(stage2ChasePosVec, stage2DwellPosVec, gateHoldBlend);
        outLook.lerpVectors(stage2ChaseLookVec, stage2DwellLookVec, gateHoldBlend);

        return -stage2TanVec.x * 0.12 * (1 - gateHoldBlend);
      }

      // STAGE 03 — CONVERT: Starts seamlessly right past the Glass Gateway (0, 3.35, -35.6) ->
      // sweeps dynamically alongside dual streams -> locks close & square on the crystal timepiece ring -> exits forward!
      if (inStage3) {
        const glideT = easeInOutCubic(smoothstep(0.0, 0.56, p3));
        const lockBack = isMobile ? 9.0 : 7.4;
        const arcEnv = Math.sin(glideT * Math.PI);
        const camX = Math.sin(glideT * Math.PI * 2.0) * (isMobile ? 0.55 : 1.05) * arcEnv;
        const camY = 3.35 + (isMobile ? 0.34 : 0.52) * arcEnv;
        const camZ = -35.6 + (-49.0 + lockBack - -35.6) * glideT;
        const exitPass = Math.pow(smoothstep(0.86, 1.0, p3), 1.75);

        outPos.set(
          camX * (1 - exitPass),
          camY * (1 - exitPass) + 3.35 * exitPass,
          camZ - (lockBack + 2.4) * exitPass,
        );
        outLook.set(
          camX * 0.18 * (1 - exitPass),
          3.35 - 0.08 * arcEnv * (1 - exitPass),
          -48.0 - 1.0 * glideT - 14.0 * exitPass,
        );
        return -camX * 0.048 * (1 - exitPass);
      }

      // STAGE 01 — TARGET JOURNEY (19.1% -> 85.5% of p1):
      const settleCenterLook = smoothstep(0.191, 0.212, p1);
      centerWatchLookVec.set(
        ballPosVec.x * 0.16 * settleCenterLook,
        0.08 + ballPosVec.y * 0.1 * settleCenterLook,
        -2.2 - 7.8 * settleCenterLook,
      );

      const lookPursuit = easeInOutCubic(
        smoothstep(crossCenterU, crossCenterU + 0.11, runT),
      );
      const posRaw = smoothstep(crossCenterU, crossCenterU + 0.17, runT);
      const smoothPosPursuit = Math.max(
        0,
        Math.min(1, Math.pow(posRaw, 1.8) * (3 - 2 * posRaw)),
      );

      const trackU = Math.min(orbitStartU, Math.max(0.01, runT));
      const aheadU = Math.min(orbitStartU + 0.02, trackU + 0.018);
      pipelineCurve.getPointAt(trackU, chaseSparkVec);
      pipelineCurve.getPointAt(aheadU, chaseAheadVec);
      pipelineCurve.getTangentAt(trackU, chaseTanVec);

      let activeSlowMo = 0;
      let activeCandIdx = -1;
      for (let c = 0; c < candClosestU.length; c += 1) {
        const du = (runT - candClosestU[c]) / 0.03;
        const w = Math.exp(-du * du);
        if (w > activeSlowMo) {
          activeSlowMo = w;
          activeCandIdx = c;
        }
      }

      const baseBack = isMobile ? 4.4 : 3.65;
      const followBack = baseBack - activeSlowMo * 0.58;
      const safeTanZ = Math.min(-0.42, chaseTanVec.z);
      chasePosVec.set(
        chaseSparkVec.x - chaseTanVec.x * followBack * 0.78,
        chaseSparkVec.y - chaseTanVec.y * followBack * 0.55 + 0.3 - activeSlowMo * 0.08,
        chaseSparkVec.z - safeTanZ * followBack,
      );

      chaseLookVec.lerpVectors(chaseSparkVec, chaseAheadVec, 0.22);
      if (activeCandIdx >= 0 && activeSlowMo > 0.02) {
        chaseLookVec.lerp(candidateSpecs[activeCandIdx].pos, activeSlowMo * 0.22);
      }

      // Smooth orbital revolution around the STATIONARY Target Stone (p1: 0.555 -> 0.855):
      // Camera follows the revolving signal 2.15 full revolutions around heroTargetCenter at steady viewing distance, then dives inside at 0.815 -> 0.855!
      const orbitBlend = easeInOutCubic(smoothstep(0.545, 0.59, p1));
      const orbitProgress = Math.max(0, Math.min(1, (p1 - 0.565) / 0.29));
      const plungeT = smoothstep(0.812, 0.855, p1);
      const plungeIn = plungeT * plungeT * (3 - 2 * plungeT);

      const finalDist = isMobile ? 4.35 : 3.55;
      const endPlungeDist = isMobile ? 3.25 : 3.05;
      // Match camera azimuth smoothly with the signal's 2.2 revolutions around heroTargetCenter (trailing slightly behind the spark!)
      const camTheta = -0.36 + (orbitProgress - 0.06 * plungeIn) * Math.PI * 2 * 2.15;
      const orbitRadius = finalDist * (1 - plungeIn) + endPlungeDist * plungeIn;
      const orbitElev =
        Math.sin(camTheta * 1.0 - 0.3) * 0.38 * (1 - plungeIn);

      orbitPosVec.set(
        heroTargetCenter.x + Math.sin(camTheta) * orbitRadius,
        heroTargetCenter.y + orbitElev,
        heroTargetCenter.z + Math.cos(camTheta) * orbitRadius,
      );
      orbitLookVec.lerpVectors(
        heroTargetCenter,
        ballPosVec,
        0.1 * (1 - plungeIn),
      );

      breachEntryPos.set(0, 0.12, -0.2);
      outPos.lerpVectors(breachEntryPos, chasePosVec, smoothPosPursuit);
      outPos.x -= Math.sin(posRaw * Math.PI) * 0.75 * (1 - orbitBlend);

      centerBlendedLookVec
        .copy(portalEndLookVec)
        .lerp(centerWatchLookVec, settleCenterLook);
      outLook.lerpVectors(centerBlendedLookVec, chaseLookVec, lookPursuit);

      outPos.lerp(orbitPosVec, orbitBlend);
      outLook.lerp(orbitLookVec, orbitBlend);

      const orbitBank = Math.sin(orbitProgress * Math.PI) * 0.055 * orbitBlend;
      const slalomBank =
        -chaseTanVec.x * 0.11 * smoothPosPursuit * (1 - orbitBlend);
      return slalomBank + orbitBank;
    }

    function renderFrame(now: number) {
      rafId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = now * 0.001;

      const s = interactionRef.current;
      if ((!s.inView || document.hidden) && now > 120) {
        return;
      }

      if (paletteRef.current !== lastPalette) {
        lastPalette = paletteRef.current;
        const pal = PALETTES[lastPalette].three;
        restRimColor.set(pal.midHex);
      }

      if (!s.reducedMotion) {
        const scrollLerp = 1 - Math.exp(-12.0 * dt);
        smoothP += (s.scrollProgress - smoothP) * scrollLerp;
      } else {
        smoothP = 0;
      }
      const p = s.reducedMotion ? 0 : smoothP;
      s.smoothScrollProgress = p;
      const p1Raw = p * STAGE1_SCROLL_SCALE;
      const p1 = Math.min(1, p1Raw);
      const pOpen = p1 / OPEN_SHARE;
      const stage2StartP = 0.855 / STAGE1_SCROLL_SCALE;
      const p2 = Math.max(
        0,
        Math.min(1, (p - stage2StartP) / (STAGE2_END_P - stage2StartP)),
      );
      const p3 = Math.max(
        0,
        Math.min(1, (p - STAGE2_END_P) / (1 - STAGE2_END_P)),
      );

      const pullStrength = smoothstep(0.5, 0.59, pOpen);
      vortexUniforms.uPull.value = pullStrength;
      rimCool.color.lerpColors(restRimColor, pullRimColor, pullStrength);

      const accelRaw = Math.max(0, Math.min(1, (pOpen - 0.55) / 0.08));
      const accelEase = accelRaw * accelRaw * accelRaw;
      const bubbleZoomScale = 1 + accelEase * 2.2;
      const obsidianFadeOut = 1 - smoothstep(0.595, 0.635, pOpen);

      const inStage3 = p >= STAGE2_END_P;
      const inStage2 = p1Raw >= 0.855 && !inStage3;
      const inUniverse = pOpen >= 0.605 && !inStage2 && !inStage3;
      const inAnyPostBreach = pOpen >= 0.605;
      const curWorldId = inStage2 || inStage3 ? 2 : inUniverse ? 1 : 0;
      const universeAppear = inAnyPostBreach ? 1 : 0;

      universeWorldGroup.visible = inUniverse;
      stage2WorldGroup.visible = inStage2;
      stage3WorldGroup.visible = (inStage2 && p2 >= 0.84) || inStage3;
      starField.visible = !inStage2 && !inStage3;
      bloomPass.enabled = inAnyPostBreach;

      // Unified Stage 01 Signal Progress (driven by p1 so speed is 100% pixel-identical!):
      // - 0.194 -> 0.565: approach flight with Bullet-Time Slow-Motion [0 -> orbitStartU]
      // - 0.565 -> 0.848: 2.2 smooth orbital revolutions around stationary Target & plunge into its core [orbitStartU -> 1.0]
      let runT = 1;
      if (!s.reducedMotion) {
        if (p1 <= 0.565) {
          const approachLin = smoothstep(0.194, 0.565, p1);
          runT = warpApproachSlowMo(approachLin);
        } else {
          const orbitLin = Math.max(0, Math.min(1, (p1 - 0.565) / 0.283));
          runT = orbitStartU + orbitLin * (1.0 - orbitStartU);
        }
      }
      pipelineCurve.getPointAt(runT, ballPosVec);

      const isMobile = (container ? container.clientWidth : 1000) < 640;
      const marketLock = s.reducedMotion ? 1 : smoothstep(0.545, 0.6, p1);
      const stage1ExitFade = s.reducedMotion ? 1 : 1 - smoothstep(0.808, 0.83, p1);
      const plungeT = s.reducedMotion ? 0 : smoothstep(0.812, 0.855, p1);

      // Stage 02 Reach Signal Progress: flies up through dark storm clouds -> breaks out -> enters Glass Gateway!
      let stage2RunT = s2GatewayU;
      if (!s.reducedMotion && inStage2) {
        if (p2 <= 0.68) {
          stage2RunT = 0.072 + smoothstep(0.0, 0.68, p2) * (s2GatewayU - 0.072);
        } else {
          const exitLin = smoothstep(0.87, 0.99, p2);
          stage2RunT = s2GatewayU + exitLin * (1.0 - s2GatewayU);
        }
      }

      if (readyNotified) {
        introAge = Math.min(2.15, introAge + dt);
      }
      const rawIntroT = s.reducedMotion ? 1 : Math.min(1, introAge / 1.45);
      const introEase = 1 - Math.pow(1 - rawIntroT, 3);
      const introScale = 0.28 + 0.72 * introEase;
      const introTurn = s.reducedMotion ? 0 : 2.15 * introEase;

      if (!s.reducedMotion && readyNotified) {
        spinY += dt * (0.14 + s.charge * 1.1 + s.recoil * 1.3);
      }

      monolithGroup.visible = obsidianFadeOut > 0.01;
      obsidianMat.opacity = obsidianFadeOut * Math.min(1, introEase * 1.4);
      if (monolithGroup.visible) {
        const targetRotX = s.reducedMotion
          ? 0
          : -s.pointerY * 0.22 + Math.sin(elapsedSec * 0.8) * 0.04;
        const targetRotY = s.reducedMotion ? 0 : spinY + introTurn + s.pointerX * 0.32;
        monolithGroup.rotation.x += (targetRotX - monolithGroup.rotation.x) * 0.09;
        monolithGroup.rotation.y += (targetRotY - monolithGroup.rotation.y) * 0.14;
        const pressScale =
          introScale *
          bubbleZoomScale *
          (1 - s.charge * 0.06 + s.recoil * 0.08);
        monolithGroup.scale.setScalar(pressScale);
      }

      if (inUniverse) {
        const preStormSkyAlpha = s.reducedMotion ? 0 : smoothstep(0.816, 0.84, p1);
        stage2SkyMesh.visible = preStormSkyAlpha > 0.004;
        stage2SkyMesh.renderOrder = -5;
        if (stage2SkyMesh.visible) {
          stage2SkyMat.uniforms.uTime.value = elapsedSec;
          stage2SkyMat.uniforms.uAltitude.value = 0;
          stage2SkyMat.uniforms.uSceneFade.value = preStormSkyAlpha;
          stage2SkyMat.uniforms.uFlash.value = 0;
          stage2SkyMat.uniforms.uEntryBurst.value = 0;
          stage2SkyMat.uniforms.uConvertMix.value = 0;
          stage2SkyMat.uniforms.uConvertLock.value = 0;
        }
        s.stage2Altitude = 0;

        const lockEase = easeInOutCubic(marketLock);

        skyMat.uniforms.uTime.value = elapsedSec;
        skyMat.uniforms.uWarmth.value = lockEase;
        skyMat.uniforms.uExitFade.value = stage1ExitFade;

        apacheFieldMat.uniforms.uExitFade.value = stage1ExitFade;
        tearsInstanced.visible = stage1ExitFade > 0.01;

        heroTearMat.uniforms.uLock.value = lockEase;
        heroTearMat.uniforms.uTime.value = elapsedSec;
        heroTearMat.uniforms.uPortal.value = s.reducedMotion
          ? 0
          : smoothstep(0.812, 0.854, p1);
        const coreZoomScale = 0.94 + Math.pow(plungeT, 1.75) * 1.71;
        heroTearMesh.scale.setScalar(coreZoomScale);

        // Keep Hero Target Apache Tear 100% STATUE-STILL in world space (zero spin — WE move around it!)
        heroTearMesh.rotation.set(0.06, 0.34, -0.06);

        const arcExit = s.reducedMotion ? 1 : 1 - smoothstep(0.794, 0.816, p1);
        orbitArcMatA.uniforms.uLock.value = lockEase * arcExit;
        orbitArcMatA.uniforms.uTime.value = elapsedSec * 0.25;
        orbitArcMatB.uniforms.uLock.value = lockEase * arcExit;
        orbitArcMatB.uniforms.uTime.value = elapsedSec * 0.25;

        // Probe & pass each of the 4 wide left-right Candidate Rocks as the leading signal spark grazes past!
        const probeActive = smoothstep(0.2, 0.225, p1) * (1 - smoothstep(0.54, 0.575, p1));
        for (let c = 0; c < candidateNodes.length; c += 1) {
          const cn = candidateNodes[c];
          const floatY = s.reducedMotion ? 0 : Math.sin(elapsedSec * 0.75 + c * 1.7) * 0.1;
          cn.group.position.set(cn.spec.pos.x, cn.spec.pos.y + floatY, cn.spec.pos.z);
          cn.group.visible = stage1ExitFade > 0.01;
          if (!s.reducedMotion) {
            cn.mesh.rotation.y = cn.spec.rot[1] + elapsedSec * 0.16;
            cn.ring.rotation.z = cn.spec.ringRot[2] + elapsedSec * 0.45;
          }
          const dist = ballPosVec.distanceTo(cn.group.position);
          const probe = s.reducedMotion ? 0 : Math.exp(-(dist * dist) / 4.2) * probeActive;
          const signedDz = (cn.group.position.z - ballPosVec.z) * 0.38;
          cn.mat.uniforms.uProbe.value = probe;
          cn.mat.uniforms.uScanY.value = Math.max(-1.0, Math.min(1.0, signedDz));
          cn.mat.uniforms.uExitFade.value = stage1ExitFade;
          cn.ringMat.opacity = probe * 0.76 * stage1ExitFade;
          cn.ring.scale.setScalar(cn.spec.scale * (0.92 + (1 - probe) * 0.18));
        }

        dustNearCyan.mat.opacity = 0.4 * stage1ExitFade;
        dustMidIce.mat.opacity = 0.52 * stage1ExitFade;
        dustWarmGold.mat.opacity = 0.48 * stage1ExitFade;

        for (let i = 0; i < tearCount; i += 1) {
          const ts = tearSeeds[i];
          const floatY = s.reducedMotion
            ? 0
            : Math.sin(elapsedSec * 0.72 + ts.phase) * 0.14;
          tearDummy.position.set(ts.x, ts.y + floatY, ts.z);
          tearDummy.rotation.set(
            ts.rx + (s.reducedMotion ? 0 : Math.sin(elapsedSec * ts.spinX + ts.phase) * 0.18),
            ts.ry + (s.reducedMotion ? 0 : elapsedSec * ts.spinY),
            ts.rz,
          );
          tearDummy.scale.set(ts.sxScale, ts.syScale, ts.szScale);
          tearDummy.updateMatrix();
          tearsInstanced.setMatrixAt(i, tearDummy.matrix);
        }
        tearsInstanced.instanceMatrix.needsUpdate = true;

        if (!s.reducedMotion) {
          const layers = [dustNearCyan, dustMidIce, dustWarmGold];
          for (let l = 0; l < layers.length; l += 1) {
            const lay = layers[l];
            const attr = lay.geo.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < lay.count; i += 1) {
              const bx = lay.base[i * 3] + Math.sin(elapsedSec * 0.32 + i) * 0.2;
              const by = lay.base[i * 3 + 1] + Math.cos(elapsedSec * 0.26 + i * 0.7) * 0.22;
              attr.setXY(i, bx, by);
            }
            attr.needsUpdate = true;
          }
        }
      }

      // Unified Stage 01 shooting-star spark & plasma ribbon (arrives, revolves 2.2x around stationary Target, & fades cleanly before diving!)
      signalDotGroup.position.copy(ballPosVec);
      const dotFade = inUniverse
        ? smoothstep(0.194, 0.212, p1) * (1 - smoothstep(0.798, 0.820, p1))
        : 0;
      signalDotGroup.visible = dotFade > 0.005;
      signalDotGroup.scale.setScalar(1.0 + Math.sin(elapsedSec * 5.2) * 0.05);
      coreBallMat.color.setRGB(
        0.28 + marketLock * 1.05,
        0.98 - marketLock * 0.14,
        1.55 - marketLock * 1.25,
      );
      coreBallMat.opacity = dotFade;
      haloMat.opacity = dotFade * 0.52;

      const tailFade = inUniverse ? 1 - smoothstep(0.796, 0.818, p1) : 0;
      const segs = Math.floor(runT * tubularSegments);
      const indexCount = segs * radialSegments * 6;
      tailRibbonGeo.setDrawRange(0, indexCount);
      tailRibbonMat.uniforms.uTip.value = runT;
      tailRibbonMat.uniforms.uWarmth.value = marketLock;
      tailRibbonMat.uniforms.uTime.value = elapsedSec;
      tailRibbonMat.uniforms.uFade.value = tailFade;
      tailRibbonMesh.visible =
        inUniverse && runT > 0.004 && tailFade > 0.006;

      // Stage 02 Reach (Dark Storm Clouds -> Golden Stratosphere & Floating Glass Gateway)
      if (inStage2) {
        stage2Curve.getPointAt(stage2RunT, stage2SparkVec);

        // Stays 0.0 deep inside dark storm (p2 < 0.33), sweeps 0 -> 1 across breakthrough (0.33 -> 0.53), holds 1.0 in golden sky!
        const altitude = s.reducedMotion ? 1 : smoothstep(-1.8, 2.2, stage2SparkVec.y);
        s.stage2Altitude = altitude;
        stage2SkyMesh.visible = true;
        stage2SkyMesh.renderOrder = -100;
        const cloudExit = s.reducedMotion ? 1 : 1 - smoothstep(0.87, 0.96, p2);
        const gatePassFade = s.reducedMotion ? 1 : 1 - smoothstep(0.97, 0.998, p2);
        const convertSkyMix = s.reducedMotion
          ? 0
          : easeInOutCubic(smoothstep(0.87, 0.985, p2));
        const s2EnterFade = s.reducedMotion ? 1 : smoothstep(0.0, 0.022, p2);
        const cloudEnterFade = cloudExit * (0.62 + 0.38 * s2EnterFade);
        const entryBurst = s.reducedMotion
          ? 0
          : 0.09 * smoothstep(0.0, 0.025, p2) * (1 - smoothstep(0.025, 0.1, p2));
        const stormIntensity = 1 - smoothstep(0.24, 0.56, altitude);

        // Localized internal thunderhead lightning cycling across distinct cloud clusters
        const cycleA = (elapsedSec * 0.48) % 1;
        const strikeA =
          Math.exp(-Math.pow((cycleA - 0.18) / 0.024, 2)) +
          0.68 * Math.exp(-Math.pow((cycleA - 0.25) / 0.036, 2));
        const cycleB = (elapsedSec * 0.31 + 0.52) % 1;
        const strikeB = Math.exp(-Math.pow((cycleB - 0.68) / 0.028, 2));
        const flash = s.reducedMotion
          ? 0
          : Math.min(1, (strikeA * 0.85 + strikeB * 0.55) * stormIntensity);

        const clusterIdx = Math.floor(elapsedSec * 0.48) % 3;
        if (clusterIdx === 0) {
          stage2FlashPos.set(-4.2, -1.6, -15.5);
        } else if (clusterIdx === 1) {
          stage2FlashPos.set(4.5, -0.9, -18.2);
        } else {
          stage2FlashPos.set(0.4, -0.8, -22.5);
        }

        // Gateway stays hidden behind the thick dark storm clouds until we break out above them, then parts open as we fly through!
        const gatewayReveal =
          gatePassFade * (s.reducedMotion ? 1 : smoothstep(0.32, 0.62, altitude));
        const gatewayActivate = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.56, 0.78, p2));
        const veilRipple = s.reducedMotion
          ? 0
          : Math.max(0, Math.min(1, (p2 - 0.72) / 0.18));
        const passOpen = s.reducedMotion ? 0 : smoothstep(0.86, 0.96, p2);

        stage2SkyMat.uniforms.uTime.value = elapsedSec;
        stage2SkyMat.uniforms.uAltitude.value = altitude;
        stage2SkyMat.uniforms.uSceneFade.value = 1.0;
        stage2SkyMat.uniforms.uFlash.value = flash;
        stage2SkyMat.uniforms.uEntryBurst.value = entryBurst;
        stage2SkyMat.uniforms.uConvertMix.value = convertSkyMix;
        stage2SkyMat.uniforms.uConvertLock.value = 0;

        for (let l = 0; l < cloudStrataMats.length; l += 1) {
          const cm = cloudStrataMats[l];
          cm.uniforms.uTime.value = elapsedSec;
          cm.uniforms.uAltitude.value = altitude;
          cm.uniforms.uSceneFade.value = cloudEnterFade;
          cm.uniforms.uFlash.value = flash;
          (cm.uniforms.uSignalPos.value as THREE.Vector3).copy(stage2SparkVec);
        }

        for (let i = 0; i < cloudPuffs.length; i += 1) {
          const cp = cloudPuffs[i];
          cp.mat.uniforms.uTime.value = elapsedSec;
          cp.mat.uniforms.uAltitude.value = altitude;
          cp.mat.uniforms.uSceneFade.value = cloudEnterFade;
          cp.mat.uniforms.uFlash.value = flash;
          (cp.mat.uniforms.uFlashPos.value as THREE.Vector3).copy(stage2FlashPos);
          (cp.mat.uniforms.uSignalPos.value as THREE.Vector3).copy(stage2SparkVec);
          if (!s.reducedMotion) {
            cp.mesh.position.x = cp.baseX + Math.sin(elapsedSec * 0.25 + i) * 0.28;
            cp.mesh.position.y = cp.baseY + Math.cos(elapsedSec * 0.2 + i * 0.7) * 0.16;
          }
        }

        stage2DustGold.mat.opacity = 0.54 * smoothstep(0.32, 0.65, altitude) * cloudExit;
        stage2DustCyan.mat.opacity = 0.42 * smoothstep(0.28, 0.6, altitude) * cloudExit;

        // Floating Glowing Glass Gateway fixed above the golden cloud ocean, aligning square-on as we approach
        const alignT = s.reducedMotion ? 1 : easeInOutCubic(smoothstep(0.5, 0.84, p2));
        const floatBob = s.reducedMotion ? 0 : Math.sin(elapsedSec * 0.85) * 0.08 * (1 - alignT * 0.5);
        gatewayGroup.visible = gatewayReveal > 0.006;
        gatewayGroup.scale.setScalar(isMobile ? 0.48 : 1.0);
        gatewayGroup.position.set(
          gatewayCenterPos.x,
          gatewayCenterPos.y + floatBob,
          gatewayCenterPos.z,
        );
        gatewayGroup.rotation.set(
          0.04 * (1 - alignT),
          -0.24 * (1 - alignT),
          0.02 * (1 - alignT),
        );

        gatewayFrameMat.uniforms.uActivate.value = gatewayActivate;
        gatewayFrameMat.uniforms.uTime.value = elapsedSec;
        gatewayFrameMat.uniforms.uSceneFade.value = gatewayReveal;
        gatewayInnerTrimMat.opacity = (0.28 + 0.34 * gatewayActivate) * gatewayReveal;

        gatewayVeilMat.uniforms.uTime.value = elapsedSec;
        gatewayVeilMat.uniforms.uActivate.value = gatewayActivate;
        gatewayVeilMat.uniforms.uRipple.value = veilRipple;
        gatewayVeilMat.uniforms.uPassOpen.value = passOpen;
        gatewayVeilMat.uniforms.uSceneFade.value = gatewayReveal;

        sunbeamMat.uniforms.uAltitude.value = altitude;
        sunbeamMat.uniforms.uSceneFade.value = gatewayReveal;

        // Hero signal spark & plasma ribbon visible continuously through the parting Glass Gateway!
        stage2SparkGroup.position.copy(stage2SparkVec);
        const s2DotAlpha = s.reducedMotion
          ? 1
          : s2EnterFade * (1 - smoothstep(0.95, 0.996, p2));
        stage2SparkGroup.visible = s2DotAlpha > 0.005;
        stage2CoreMat.color.setRGB(
          0.32 + altitude * 1.02,
          1.02 - altitude * 0.14,
          1.55 - altitude * 1.2,
        );
        stage2CoreMat.opacity = s2DotAlpha;
        stage2HaloMat.opacity = s2DotAlpha * 0.52;

        const s2Draw = Math.floor(stage2RunT * stage2Segs);
        stage2RibbonGeo.setDrawRange(0, s2Draw * 24 * 6);
        stage2RibbonMat.uniforms.uTip.value = stage2RunT;
        stage2RibbonMat.uniforms.uWarmth.value = altitude * 0.92;
        stage2RibbonMat.uniforms.uTime.value = elapsedSec;
        stage2RibbonMat.uniforms.uFade.value = s2EnterFade * cloudExit;
        stage2RibbonMesh.visible =
          stage2RunT > 0.004 && s2EnterFade * cloudExit > 0.02;
      }

      // Stage 03 Convert (visible peeking through the open Glass Gateway during p2 >= 0.84, then full scene for inStage3!)
      if (stage3WorldGroup.visible) {
        const s3PreEnter = inStage3 ? 1 : smoothstep(0.85, 0.96, p2);
        const s3ExitFade = inStage3 ? 1 - smoothstep(0.93, 0.996, p3) : 1;
        const s3Vis = s3PreEnter * s3ExitFade;
        const effP3 = inStage3 ? p3 : 0;

        const resolveT = easeInOutCubic(smoothstep(0.38, 0.55, effP3));
        const alignT = easeInOutCubic(smoothstep(0.48, 0.68, effP3));
        const lockFlash = easeInOutCubic(smoothstep(0.56, 0.72, effP3));
        const slotSettle = easeInOutCubic(smoothstep(0.52, 0.7, effP3));
        const lockRipple = Math.max(0, Math.min(1, (effP3 - 0.6) / 0.2));
        const s3PassOpen = smoothstep(0.86, 0.96, effP3);

        if (inStage3) {
          stage2SkyMesh.visible = true;
          stage2SkyMesh.renderOrder = -100;
          stage2SkyMat.uniforms.uTime.value = elapsedSec;
          stage2SkyMat.uniforms.uAltitude.value = 1;
          stage2SkyMat.uniforms.uConvertMix.value = 1;
          stage2SkyMat.uniforms.uConvertLock.value = lockFlash;
          stage2SkyMat.uniforms.uSceneFade.value = s3ExitFade;
          s.stage2Altitude = 1;
        }

        convertFloorMat.uniforms.uSceneFade.value = s3Vis;
        convertFloorMat.uniforms.uLock.value = lockFlash;
        stage3DustMat.opacity = 0.48 * s3Vis;

        // Dual 3D streams (Us + Buyer) advance progressively with the dialogue, hold at Hesitation Prism, then fuse into the aligned crystal ring
        const preApproach = inStage3 ? 1 : smoothstep(0.85, 1.0, p2);
        const approachPart =
          0.28 * preApproach + 0.52 * easeInOutCubic(smoothstep(0.0, 0.26, effP3));
        const fusePart = 0.2 * easeInOutCubic(smoothstep(0.48, 0.62, effP3));
        const streamTip = Math.min(1, approachPart + fusePart);
        const s3Draw = Math.floor(streamTip * s3StreamSegs);

        usRibbonGeo.setDrawRange(0, s3Draw * 20 * 6);
        usRibbonMat.uniforms.uTip.value = streamTip;
        usRibbonMat.uniforms.uWarmth.value = 1.0;
        usRibbonMat.uniforms.uTime.value = elapsedSec;
        usRibbonMat.uniforms.uFade.value = s3Vis;
        usRibbonMesh.visible = streamTip > 0.005 && s3Vis > 0.006;

        buyerRibbonGeo.setDrawRange(0, s3Draw * 20 * 6);
        buyerRibbonMat.uniforms.uTip.value = streamTip;
        buyerRibbonMat.uniforms.uWarmth.value = alignT * 0.92;
        buyerRibbonMat.uniforms.uTime.value = elapsedSec;
        buyerRibbonMat.uniforms.uFade.value = s3Vis;
        buyerRibbonMesh.visible = streamTip > 0.005 && s3Vis > 0.006;

        usCurve.getPointAt(streamTip, s3UsSparkVec);
        buyerCurve.getPointAt(streamTip, s3BuyerSparkVec);
        usSparkGroup.position.copy(s3UsSparkVec);
        buyerSparkGroup.position.copy(s3BuyerSparkVec);
        const sparkSoloFade = s3Vis * (1 - smoothstep(0.57, 0.63, effP3));
        usSparkGroup.visible = sparkSoloFade > 0.006;
        buyerSparkGroup.visible = sparkSoloFade > 0.006;
        usCoreMat.opacity = sparkSoloFade;
        usHaloMat.opacity = sparkSoloFade * 0.68;
        buyerCoreMat.opacity = sparkSoloFade;
        buyerHaloMat.opacity = sparkSoloFade * 0.64;

        // 3 volumetric arcing 3D exchange pulses back and forth + travelling glowing 3D message capsules
        const pulseWindows = [
          {
            u: smoothstep(0.05, 0.19, effP3) * 1.18,
            f: s3Vis * smoothstep(0.04, 0.07, effP3) * (1 - smoothstep(0.36, 0.45, effP3)),
          },
          {
            u: smoothstep(0.16, 0.3, effP3) * 1.18,
            f: s3Vis * smoothstep(0.15, 0.18, effP3) * (1 - smoothstep(0.39, 0.47, effP3)),
          },
          {
            u: smoothstep(0.28, 0.41, effP3) * 1.16,
            f: s3Vis * smoothstep(0.27, 0.3, effP3) * (1 - smoothstep(0.41, 0.49, effP3)),
          },
        ];
        for (let a = 0; a < exchangeArcs.length; a += 1) {
          const arc = exchangeArcs[a];
          const win = pulseWindows[a];
          arc.mat.uniforms.uPulse.value = win.u;
          arc.mat.uniforms.uFade.value = win.f;
          arc.mesh.visible = win.f > 0.005;

          const clampedU = Math.max(0.01, Math.min(0.99, win.u));
          const orbVisible = win.f > 0.008 && win.u >= 0.01 && win.u <= 0.99;
          arc.orbGroup.visible = orbVisible;
          if (orbVisible) {
            arc.curve.getPointAt(clampedU, s3OrbPosVec);
            arc.curve.getPointAt(Math.min(1, clampedU + 0.02), s3OrbLookVec);
            arc.orbGroup.position.copy(s3OrbPosVec);
            arc.orbGroup.lookAt(s3OrbLookVec);
            const orbEdge =
              smoothstep(0.01, 0.07, win.u) * (1 - smoothstep(0.93, 0.99, win.u));
            const orbAlpha = win.f * orbEdge;
            arc.orbCoreMat.opacity = orbAlpha;
            arc.orbHaloMat.opacity = orbAlpha * 0.78;
          }
        }

        // Center 3D sculpture: dual-faceted Hesitation Prism fractures & melts into warm motes as counter-tilted crystal timepiece rings click aligned
        stage3LockGroup.scale.setScalar(isMobile ? 0.44 : 1.0);
        hesitationPrismGroup.visible = resolveT < 0.99;
        hesitationPrismMat.uniforms.uResolve.value = resolveT;
        hesitationPrismMat.uniforms.uSceneFade.value = s3Vis;
        hesitationPrismGroup.rotation.set(
          0.36,
          -0.48 + (s.reducedMotion ? 0 : Math.sin(elapsedSec * 0.9) * 0.09),
          0.28,
        );
        const pScale = 1 + 0.3 * resolveT;
        hesitationPrismGroup.scale.set(0.88 * pScale, 1.18 * pScale, 0.56 * pScale);
        if (!s.reducedMotion) {
          hesitationPrismInner.rotation.y = 0.78 - elapsedSec * 0.16;
        }

        resolveMotesMat.opacity = Math.sin(resolveT * Math.PI) * 0.85 * s3Vis;
        resolveMotesPoints.scale.setScalar(0.55 + 1.55 * resolveT);
        resolveMotesPoints.rotation.y = resolveT * 0.92;

        const ringFade = s3Vis * (1 - smoothstep(0.95, 0.995, effP3));
        outerLockGroup.rotation.set(
          0.66 * (1 - alignT),
          -0.52 * (1 - alignT),
          0.26 * (1 - alignT),
        );
        innerLockGroup.rotation.set(
          -0.58 * (1 - alignT),
          0.62 * (1 - alignT),
          -0.32 * (1 - alignT),
        );
        outerLockMat.uniforms.uActivate.value = lockFlash;
        outerLockMat.uniforms.uTime.value = elapsedSec;
        outerLockMat.uniforms.uSceneFade.value = ringFade;
        innerLockMat.uniforms.uActivate.value = lockFlash;
        innerLockMat.uniforms.uTime.value = elapsedSec;
        innerLockMat.uniforms.uSceneFade.value = ringFade;
        innerGoldTrimMat.opacity = (0.3 + 0.44 * lockFlash) * ringFade;
        normalTickMat.opacity = (0.28 + 0.36 * lockFlash) * ringFade;
        bookedTickMat.opacity = (0.42 + 0.58 * lockFlash) * ringFade;

        bookedSlotGroup.rotation.z = (1 - slotSettle) * -0.82;
        bookedSlotGroup.position.z = (1 - slotSettle) * 0.14;
        bookedArcMat.opacity =
          smoothstep(0.5, 0.62, effP3) * (0.45 + 0.55 * lockFlash) * ringFade;
        bookedSectorMat.opacity =
          smoothstep(0.54, 0.68, effP3) * 0.25 * lockFlash * ringFade;

        lockVeilMat.uniforms.uTime.value = elapsedSec;
        lockVeilMat.uniforms.uActivate.value = lockFlash;
        lockVeilMat.uniforms.uRipple.value = lockRipple;
        lockVeilMat.uniforms.uPassOpen.value = s3PassOpen;
        lockVeilMat.uniforms.uSceneFade.value = ringFade;

        const jewelOp =
          smoothstep(0.56, 0.63, effP3) *
          (1 - smoothstep(0.88, 0.94, effP3)) *
          s3Vis;
        lockJewelGroup.visible = jewelOp > 0.005;
        lockJewelMat.opacity = jewelOp;
        lockJewelHaloMat.opacity = jewelOp * 0.65;
        lockJewelGroup.scale.setScalar(0.85 + 0.25 * lockFlash);

        // Beat 4 fused golden-white beam shooting forward along -Z toward Stage 04
        const fusedTip = easeInOutCubic(smoothstep(0.62, 0.97, effP3));
        const fusedDraw = Math.floor(fusedTip * fusedSegs);
        const fusedFade = smoothstep(0.6, 0.66, effP3) * s3ExitFade;
        fusedBeamGeo.setDrawRange(0, fusedDraw * 20 * 6);
        fusedBeamMat.uniforms.uTip.value = fusedTip;
        fusedBeamMat.uniforms.uTime.value = elapsedSec;
        fusedBeamMat.uniforms.uFade.value = fusedFade;
        fusedBeamMesh.visible = fusedTip > 0.005 && fusedFade > 0.006;

        fusedCurve.getPointAt(fusedTip, s3FusedSparkVec);
        fusedSparkGroup.position.copy(s3FusedSparkVec);
        fusedSparkGroup.visible = fusedFade > 0.006;
        fusedCoreMat.opacity = fusedFade;
        fusedHaloMat.opacity = fusedFade * 0.62;
      }

      if (!inUniverse && !inStage2 && !inStage3) {
        stage2SkyMesh.visible = false;
        s.stage2Altitude = 0;
      }

      const targetBank = sampleOrbitAndBreachCamera(
        p1,
        p2,
        p3,
        inStage2,
        inStage3,
        runT,
        stage2RunT,
        isMobile,
        camPosVec,
        lookTargetVec,
      );

      // Calm handheld drift during Target orbital callouts, Stage 02 Gateway lock, & Stage 03 ring alignment lock!
      const s1Calm =
        smoothstep(0.56, 0.59, p1) * (1 - smoothstep(0.81, 0.84, p1));
      const s2Calm = inStage2 ? smoothstep(0.7, 0.76, p2) : 0;
      const s3Calm = inStage3
        ? smoothstep(0.56, 0.64, p3) * (1 - smoothstep(0.85, 0.89, p3))
        : 0;
      const closeCalm = 1 - Math.max(s1Calm, s2Calm, s3Calm) * 0.85;
      const driftX = s.reducedMotion
        ? 0
        : (Math.sin(elapsedSec * 0.55) * 0.045 + Math.cos(elapsedSec * 1.13) * 0.015) *
          closeCalm;
      const driftY = s.reducedMotion
        ? 0
        : (Math.cos(elapsedSec * 0.48) * 0.035 + Math.sin(elapsedSec * 0.97) * 0.012) *
          closeCalm;
      const driftRoll = s.reducedMotion
        ? 0
        : Math.sin(elapsedSec * 0.41) * 0.01 * closeCalm;

      camera.position.set(
        camPosVec.x +
          driftX +
          (s.reducedMotion ? 0 : s.pointerX * 0.16 * (1 - universeAppear)),
        camPosVec.y +
          driftY -
          (s.reducedMotion ? 0 : s.pointerY * 0.12 * (1 - universeAppear)),
        camPosVec.z,
      );

      // Snap lookSmoothVec on hard world-portal cuts (0 <-> 1 <-> 2) so scrolling forward or backward never whips backward!
      if (curWorldId !== prevWorldId) {
        prevWorldId = curWorldId;
        lookSmoothVec.copy(lookTargetVec);
      } else {
        const lookDamp = s.reducedMotion ? 1 : 1 - Math.exp(-10.0 * dt);
        lookSmoothVec.lerp(lookTargetVec, lookDamp);
      }
      camera.lookAt(lookSmoothVec);

      // Keep infinite 360° skybox star sphere (r=180..235) & far nebula planes STRICTLY BEHIND all 3D geometry!
      if (inUniverse) {
        starField.position.copy(camera.position);
        starMat.color.copy(starStage1Color);
        starMat.opacity = 0.55 * stage1ExitFade;
        skyDirVec.subVectors(lookSmoothVec, camera.position);
        if (skyDirVec.lengthSq() > 0.0001) {
          skyDirVec.normalize();
        } else {
          skyDirVec.set(0, 0, -1);
        }
        skyMesh.position.copy(camera.position).addScaledVector(skyDirVec, 160.0);
        skyMesh.lookAt(camera.position);
      } else if (inStage2) {
        for (let i = 0; i < cloudPuffs.length; i += 1) {
          const cp = cloudPuffs[i];
          cp.mesh.quaternion.copy(camera.quaternion);
          cp.mesh.rotateZ(cp.roll);
        }
      } else {
        starField.position.set(0, 0, 0);
        starMat.color.copy(starStage1Color);
        starMat.opacity = 0.72;
      }

      smoothRoll += (targetBank + driftRoll - smoothRoll) * (1 - Math.exp(-8.5 * dt));
      if (!s.reducedMotion) {
        camera.rotateZ(smoothRoll);
      }

      renderer.render(scene, camera);
      renderedFrames += 1;
      if (!readyNotified && renderedFrames >= 3) {
        readyNotified = true;
        onReadyRef.current?.();
      }
      const introAndDwellDone = s.reducedMotion ? true : introAge >= 1.95;
      if (!settledNotified && readyNotified && introAndDwellDone) {
        settledNotified = true;
        onIntroSettledRef.current?.();
      }
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.setEffects([]);
      bloomPass.dispose();
      starGeo.dispose();
      starMat.dispose();
      obsidianGeo.dispose();
      obsidianMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      dustNearCyan.geo.dispose();
      dustNearCyan.mat.dispose();
      dustMidIce.geo.dispose();
      dustMidIce.mat.dispose();
      dustWarmGold.geo.dispose();
      dustWarmGold.mat.dispose();
      apacheFieldGeo.dispose();
      apacheFieldMat.dispose();
      candidateGeo.dispose();
      candidateRingGeo.dispose();
      candidateNodes.forEach((cn) => {
        cn.mat.dispose();
        cn.ringMat.dispose();
      });
      heroTearGeo.dispose();
      heroTearMat.dispose();
      orbitArcGeoA.dispose();
      orbitArcMatA.dispose();
      orbitArcGeoB.dispose();
      orbitArcMatB.dispose();
      coreBallGeo.dispose();
      coreBallMat.dispose();
      haloMat.dispose();
      tailRibbonGeo.dispose();
      tailRibbonMat.dispose();
      stage2SkyGeo.dispose();
      stage2SkyMat.dispose();
      stage2DustCyan.geo.dispose();
      stage2DustCyan.mat.dispose();
      stage2DustGold.geo.dispose();
      stage2DustGold.mat.dispose();
      stage2Disposables.forEach((g) => g.dispose());
      stage2Mats.forEach((m) => m.dispose());
      stage2RibbonGeo.dispose();
      stage2RibbonMat.dispose();
      stage2CoreMat.dispose();
      stage2HaloMat.dispose();
      stage3Disposables.forEach((g) => g.dispose());
      stage3Mats.forEach((m) => m.dispose());
      pinpointTex.dispose();
      softMoteTex.dispose();
      envMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [interactionRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="h-full w-full [&>canvas]:h-full [&>canvas]:w-full"
    />
  );
}
