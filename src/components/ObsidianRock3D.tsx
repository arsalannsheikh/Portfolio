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
  uniform float uRejected;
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

    // Rejected candidate: dims to dull grey once the signal passes it.
    float lum = dot(col, vec3(0.333));
    col = mix(col, vec3(0.045, 0.05, 0.055) + vec3(lum) * 0.25, uRejected * 0.9);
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
  uniform float uGrowMix;
  uniform float uGrowSettle;
  uniform float uPortalWash;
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

    // Smooth atmospheric cross-morph into Stage 03 Convert's warm golden-dusk studio
    if (uConvertMix > 0.001) {
      float duskHorY = 0.28;
      float duskSkyT = clamp((uv.y - duskHorY) / (1.0 - duskHorY), 0.0, 1.0);
      float duskBelowT = clamp((duskHorY - uv.y) / duskHorY, 0.0, 1.0);

      vec3 duskHorizon = vec3(0.115, 0.036, 0.009);
      vec3 duskMid = vec3(0.032, 0.011, 0.012);
      vec3 duskZenith = vec3(0.0045, 0.0055, 0.016);

      vec3 duskUpper = mix(duskHorizon, duskMid, smoothstep(0.0, 0.38, duskSkyT));
      duskUpper = mix(duskUpper, duskZenith, smoothstep(0.32, 0.96, duskSkyT));

      vec3 floorRim = vec3(0.092, 0.029, 0.008);
      vec3 floorDeep = vec3(0.005, 0.0035, 0.007);
      vec3 duskFloor = mix(floorRim, floorDeep, smoothstep(0.0, 0.88, duskBelowT));

      float fx = (uv.x - 0.5) / 0.16;
      float floorColReflect = exp(-(fx * fx)) * exp(-duskBelowT * 2.1) * (0.55 + 0.45 * uConvertLock);
      duskFloor += vec3(0.13, 0.048, 0.011) * floorColReflect;

      float duskSeam = smoothstep(duskHorY - 0.045, duskHorY + 0.045, uv.y);
      vec3 convSky = mix(duskFloor, duskUpper, duskSeam);

      vec2 cuv = (uv - vec2(0.50, 0.50)) * vec2(1.35, 1.0);
      float cDist = length(cuv);
      float duskCorona = exp(-cDist * 3.4) * (0.42 + 0.36 * uConvertLock);
      float hd2 = (uv.y - duskHorY) / 0.075;
      float duskHorBand = exp(-(hd2 * hd2));
      convSky += vec3(0.135, 0.048, 0.010) * duskCorona + vec3(0.055, 0.018, 0.004) * duskHorBand;

      finalCol = mix(finalCol, convSky, clamp(uConvertMix, 0.0, 1.0));
    }

    // Smooth atmospheric cross-morph into Stage 04 Grow's warm bronze-jade sanctuary
    if (uGrowMix > 0.001) {
      float gHorY = 0.26;
      float gSkyT = clamp((uv.y - gHorY) / (1.0 - gHorY), 0.0, 1.0);
      float gBelowT = clamp((gHorY - uv.y) / gHorY, 0.0, 1.0);

      vec3 gHorizon = vec3(0.082, 0.036, 0.016);
      vec3 gMid = vec3(0.016, 0.020, 0.018);
      vec3 gZenith = vec3(0.0035, 0.0065, 0.012);

      vec3 gUpper = mix(gHorizon, gMid, smoothstep(0.0, 0.42, gSkyT));
      gUpper = mix(gUpper, gZenith, smoothstep(0.35, 0.96, gSkyT));

      vec3 gFloorRim = vec3(0.068, 0.030, 0.014);
      vec3 gFloorDeep = vec3(0.0035, 0.0045, 0.0065);
      vec3 gFloor = mix(gFloorRim, gFloorDeep, smoothstep(0.0, 0.88, gBelowT));

      float gfx = (uv.x - 0.5) / 0.18;
      float gReflect = exp(-(gfx * gfx)) * exp(-gBelowT * 2.0) * (0.45 + 0.55 * uGrowSettle);
      gFloor += mix(vec3(0.10, 0.048, 0.014), vec3(0.045, 0.115, 0.078), 0.48) * gReflect;

      float gSeam = smoothstep(gHorY - 0.045, gHorY + 0.045, uv.y);
      vec3 growSky = mix(gFloor, gUpper, gSeam);

      vec2 guv = (uv - vec2(0.50, 0.50)) * vec2(1.32, 1.0);
      float gDist = length(guv);
      float gAura = exp(-gDist * 3.1) * (0.38 + 0.42 * uGrowSettle);
      growSky += mix(vec3(0.11, 0.046, 0.012), vec3(0.042, 0.125, 0.082), 0.42 + 0.25 * uGrowSettle) * gAura;

      finalCol = mix(finalCol, growSky, clamp(uGrowMix, 0.0, 1.0));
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

    // Gentle upward liquid-light caustics + delicate double harmonic resonance ripple behind the Us <-> Buyer duet
    float flow = sin(p.y * 3.6 - uTime * 1.5 + sin(p.x * 3.2 + uTime * 0.9) * 0.6) * 0.5 + 0.5;
    float ripCenterDist = length((p - vec2(0.0, 0.56)) * vec2(0.95, 0.72));
    float ripRadiusA = uRipple * 1.7;
    float ripDA = (ripCenterDist - ripRadiusA) / 0.085;
    float ripEchoU = max(0.0, (uRipple - 0.2) / 0.8);
    float ripRadiusB = ripEchoU * 1.38;
    float ripDB = (ripCenterDist - ripRadiusB) / 0.075;
    float ripRing =
      exp(-(ripDA * ripDA)) * sin(uRipple * 3.1415926) +
      0.45 * exp(-(ripDB * ripDB)) * sin(ripEchoU * 3.1415926) * step(0.01, uRipple);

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
        mix(apricotGlow, signalIce, 0.45) * ripRing * 0.46) *
        openMask +
      apricotGlow * partRim * 0.55;

    float veilAlpha = clamp((0.07 + innerBorder * 0.38 + uActivate * 0.10 + ripRing * 0.24) * openMask + partRim * 0.38, 0.0, 0.76) * uSceneFade;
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

// Stage 02 -> 03: Dark midnight-velvet portal backdrop expanding strictly inside the Glass Gateway arch
const GATEWAY_PORTAL_BACKDROP_FRAGMENT = /* glsl */ `
  uniform float uPortalOpen;
  uniform float uSceneFade;
  varying vec2 vUv;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    if (uPortalOpen < 0.004 || uSceneFade < 0.004) discard;
    vec2 p = (vUv - 0.5) * vec2(2.56, 3.96);
    float d = sdRoundBox(p, vec2(1.25, 1.95), 0.40);
    if (d > 0.0) discard;

    float centerDist = length(p * vec2(0.82, 0.52));
    float openR = uPortalOpen * 1.98;
    float insideMask = 1.0 - smoothstep(openR - 0.14, openR + 0.12, centerDist);
    float rimD = (centerDist - openR) / 0.085;
    float expandRim = exp(-(rimD * rimD)) * smoothstep(0.02, 0.2, uPortalOpen) * (1.0 - smoothstep(0.85, 1.0, uPortalOpen));
    float archRim = exp(d * 8.5) * insideMask;

    float vY = clamp(vUv.y, 0.0, 1.0);
    vec3 duskLow = vec3(0.095, 0.030, 0.008);
    vec3 duskMidP = vec3(0.034, 0.012, 0.012);
    vec3 duskHigh = vec3(0.006, 0.006, 0.016);
    vec3 voidCol = mix(duskLow, duskMidP, smoothstep(0.15, 0.55, vY));
    voidCol = mix(voidCol, duskHigh, smoothstep(0.50, 0.95, vY));
    voidCol += vec3(0.11, 0.040, 0.009) * exp(-(centerDist * centerDist) * 0.85);
    vec3 goldEdge = vec3(0.92, 0.44, 0.08);
    vec3 col = voidCol + goldEdge * (expandRim * 0.65 + archRim * 0.28);
    float alpha = clamp(insideMask * smoothstep(0.01, 0.14, uPortalOpen) + expandRim * 0.45, 0.0, 1.0) * uSceneFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 03 — Convert: Calm dark-mirror specular reflection pool (no radar rings, crosshairs, or sonar pings)
const CONVERT_FLOOR_FRAGMENT = /* glsl */ `
  uniform float uLock;
  uniform float uSceneFade;
  varying vec2 vUv;

  void main() {
    if (uSceneFade < 0.004) discard;
    vec2 p = (vUv - 0.5) * vec2(42.0, 48.0);
    float r = length(p);
    float edgeFade = 1.0 - smoothstep(10.0, 19.5, r);
    if (edgeFade < 0.004) discard;

    float dialPool = exp(-(p.x * p.x) * 0.22 - (p.y * p.y) * 0.052);
    float horizonSheen = exp(-(p.x * p.x) * 0.032 - (p.y * p.y) * 0.12);

    vec3 deepAmber = vec3(0.16, 0.058, 0.012);
    vec3 warmChampagne = vec3(0.42, 0.185, 0.042);

    float glow = (dialPool * (0.62 + 0.45 * uLock) + horizonSheen * (0.28 + 0.20 * uLock)) * edgeFade;
    vec3 col = mix(deepAmber, warmChampagne, clamp(dialPool + uLock * 0.35, 0.0, 1.0)) * glow;
    float alpha = clamp(glow * 0.42, 0.0, 0.32) * uSceneFade;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 03 — Convert: Dedicated vertex shader parameterized by exact TubeGeometry radius (zero pinching/inversion!)
const CONVERSATION_THREAD_VERTEX = /* glsl */ `
  uniform float uTip;
  uniform float uBaseRadius;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    float distBehindTip = max(0.0, uTip - uv.x);
    float headTaper = smoothstep(0.0, 0.022, distBehindTip);
    float wakeTaper = mix(0.46, 1.0, exp(-distBehindTip * 2.4));
    float radiusScale = mix(0.34, 1.0, headTaper) * wakeTaper;

    vec3 displaced = position + normal * (uBaseRadius * (radiusScale - 1.0));
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Stage 03 — Convert: Warm amber-gold (Us) & champagne-ivory pearl (Buyer) cooling to guarded frost-slate on reluctance
const CONVERSATION_THREAD_FRAGMENT = /* glsl */ `
  uniform float uTip;
  uniform float uRole;
  uniform float uHarmonize;
  uniform float uReluctance;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    if (uFade < 0.004 || vUv.x > uTip) discard;
    float distBehind = max(0.0, uTip - vUv.x);
    float headSoft = smoothstep(0.0, 0.012, distBehind);
    float originFade = smoothstep(0.0, 0.10, vUv.x);
    float wakeDecay = mix(0.26, 1.0, exp(-distBehind * 2.2));

    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float safeR = max(radial, 0.0001);
    float sheath = pow(safeR, 1.45);
    float core = pow(safeR, 6.0);

    float mask = headSoft * originFade * wakeDecay * sheath * uFade;
    if (mask < 0.004) discard;

    vec3 usSheath = vec3(0.88, 0.38, 0.06);
    vec3 usCore = vec3(1.42, 0.96, 0.44);

    vec3 buyerPearlSheath = vec3(0.58, 0.50, 0.42);
    vec3 buyerPearlCore = vec3(1.28, 1.18, 1.04);

    vec3 buyerGuardedSheath = vec3(0.22, 0.34, 0.62);
    vec3 buyerGuardedCore = vec3(0.56, 0.74, 1.08);

    float relMix = uReluctance * (1.0 - uHarmonize);
    vec3 buyerBaseSheath = mix(buyerPearlSheath, buyerGuardedSheath, relMix);
    vec3 buyerBaseCore = mix(buyerPearlCore, buyerGuardedCore, relMix);

    vec3 buyerSheath = mix(buyerBaseSheath, usSheath, uHarmonize * 0.78);
    vec3 buyerCore = mix(buyerBaseCore, usCore, uHarmonize * 0.78);

    vec3 sheathCol = mix(usSheath, buyerSheath, uRole);
    vec3 coreCol = mix(usCore, buyerCore, uRole);

    vec3 col = sheathCol * 0.65 + coreCol * core * 1.05;
    gl_FragColor = vec4(col * mask, min(1.0, mask * 0.94));
  }
`;

// Stage 03 — Convert: Smooth convex smoked-glass watch crystal dome clearing radially outward from center spindle
const SMOKED_DIAL_LENS_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SMOKED_DIAL_LENS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uClear;
  uniform float uSceneFade;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    if (uSceneFade < 0.004 || uClear > 0.995) discard;
    vec2 p = vLocalPos.xy / 0.79;
    float r = length(p);
    if (r > 1.0) discard;

    // Radial clearing wave expanding from center spindle (r = 0) outward to rim (r = 1)
    float clearFront = uClear * 1.24;
    float smokeRemain = smoothstep(clearFront - 0.16, clearFront + 0.10, r);
    float edgeFit = 1.0 - smoothstep(0.90, 1.0, r);

    // Soft swirling dark doubt-vapor inside the smooth convex watch crystal (zero facets!)
    float ang = atan(p.y, p.x);
    float swirlA = sin(r * 7.5 - uTime * 1.35 + sin(ang * 2.0 + uTime * 0.6)) * 0.5 + 0.5;
    float swirlB = cos(p.x * 5.2 - p.y * 4.8 + uTime * 0.95) * 0.5 + 0.5;
    float vapor = mix(0.62, 1.0, swirlA * 0.55 + swirlB * 0.45);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.8);

    // Golden clarity wave-crest right at the expanding clearing boundary
    float crestD = (r - clearFront) / 0.075;
    float clearCrest = exp(-(crestD * crestD)) * smoothstep(0.02, 0.16, uClear) * (1.0 - smoothstep(0.84, 0.99, uClear));

    vec3 darkSmoke = mix(vec3(0.012, 0.014, 0.022), vec3(0.036, 0.026, 0.020), vapor);
    vec3 specularSheen = vec3(0.28, 0.22, 0.16) * fresnel;
    vec3 goldCrestCol = vec3(1.18, 0.72, 0.24) * clearCrest;

    vec3 col = (darkSmoke + specularSheen) * smokeRemain + goldCrestCol * 0.78;
    float alpha = clamp((0.46 * vapor + 0.14 * fresnel) * smokeRemain + clearCrest * 0.44, 0.0, 0.52) * edgeFit * uSceneFade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 03 — Convert: Sleek volumetric travelling light-streak along exchange arcs (zero floating balls!)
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

const EXCHANGE_PULSE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform float uWarmth;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    if (uFade < 0.004 || uProgress <= 0.002 || uProgress >= 1.36) discard;
    float distBehind = uProgress - vUv.x;
    if (distBehind < 0.0 || distBehind > 0.36) discard;

    float headTaper = smoothstep(0.0, 0.028, distBehind);
    float tailFade = exp(-distBehind * 9.5);
    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float safeR = max(radial, 0.0001);
    float sheath = pow(safeR, 1.3);
    float core = pow(safeR, 5.5);

    float mask = headTaper * tailFade * sheath * uFade;
    if (mask < 0.004) discard;

    vec3 ivoryCol = mix(vec3(0.55, 0.48, 0.40), vec3(1.22, 1.14, 1.02), core);
    vec3 warmCol = mix(vec3(0.88, 0.42, 0.08), vec3(1.38, 0.96, 0.44), core);
    vec3 col = mix(ivoryCol, warmCol, uWarmth);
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

    float rim = exp(-max(0.0, 1.0 - r) * 8.0);
    float ripD = (r - uRipple * 1.05) / 0.09;
    float ripRing = exp(-(ripD * ripD)) * sin(uRipple * 3.1415926);

    float openR = uPassOpen * 1.18;
    float openMask = smoothstep(openR - 0.14, openR + 0.12, r);
    float partD = (r - openR) / 0.09;
    float partRim = exp(-(partD * partD)) * smoothstep(0.02, 0.25, uPassOpen) * (1.0 - smoothstep(0.84, 1.0, uPassOpen));

    vec3 warmGold = vec3(0.92, 0.48, 0.10);
    vec3 champagne = vec3(1.18, 0.82, 0.40);
    vec3 ivory = vec3(1.05, 0.96, 0.84);

    float softGlow = exp(-(r * r) * 2.2) * uActivate * 0.08;
    vec3 col =
      (champagne * softGlow +
        mix(warmGold, ivory, 0.28) * rim * (0.16 + 0.44 * uActivate) +
        champagne * ripRing * 0.72) *
        openMask +
      champagne * partRim * 0.58;

    float alpha = clamp((rim * 0.28 + softGlow + ripRing * 0.32) * openMask + partRim * 0.32, 0.0, 0.54) * uSceneFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

// Stage 04 — Grow: Seamless compounding loops blending warm amber-gold into jade momentum
const GROW_LOOP_FRAGMENT = /* glsl */ `
  uniform float uTip;
  uniform float uJadeMix;
  uniform float uEnergy;
  uniform float uClosed;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    if (uFade < 0.004 || vUv.x > uTip) discard;
    float distBehind = max(0.0, uTip - vUv.x);
    float headSoft = mix(smoothstep(0.0, 0.014, distBehind), 1.0, uClosed);
    float originSoft = mix(smoothstep(0.0, 0.04, vUv.x), 1.0, uClosed);

    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float safeR = max(radial, 0.0001);
    float sheath = pow(safeR, 1.35);
    float core = pow(safeR, 5.4);

    float mask = headSoft * originSoft * sheath * uFade;
    if (mask < 0.004) discard;

    vec3 goldSheath = vec3(0.88, 0.40, 0.07);
    vec3 goldCore = vec3(1.42, 0.98, 0.46);

    vec3 jadeSheath = vec3(0.08, 0.62, 0.42);
    vec3 jadeCore = vec3(0.62, 1.36, 0.98);

    vec3 sheathCol = mix(goldSheath, jadeSheath, uJadeMix);
    vec3 coreCol = mix(goldCore, jadeCore, uJadeMix);

    vec3 col = (sheathCol * 0.68 + coreCol * core * 1.05) * uEnergy;
    gl_FragColor = vec4(col * mask, min(1.0, mask * 0.95));
  }
`;

// Stage 04 — Grow: Calm radial aureole behind Beat 4's settled glowing center mark
const GROW_AUREOLE_FRAGMENT = /* glsl */ `
  uniform float uSettle;
  uniform float uFade;
  varying vec2 vUv;

  void main() {
    if (uSettle < 0.004 || uFade < 0.004) discard;
    vec2 c = (vUv - 0.5) * 2.0;
    float r = length(c);
    if (r > 1.0) discard;

    float coreBloom = exp(-(r * r) * 14.0);
    float outerHalo = exp(-(r * r) * 3.4) * (1.0 - smoothstep(0.75, 1.0, r));
    float rd = (r - 0.16) / 0.022;
    float innerSeal = exp(-(rd * rd)) * 0.65;

    vec3 warmGold = vec3(1.32, 0.90, 0.38);
    vec3 momentumJade = vec3(0.24, 1.02, 0.68);
    vec3 col = warmGold * (coreBloom * 0.85 + innerSeal) + mix(warmGold, momentumJade, 0.52) * outerHalo * 0.38;
    float alpha = clamp((coreBloom * 0.56 + innerSeal * 0.44 + outerHalo * 0.24) * uSettle, 0.0, 0.72) * uFade;
    if (alpha < 0.004) discard;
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

const DEFLECT_TAIL_VERTEX = /* glsl */ `
  uniform float uTip;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    float distBehindTip = max(0.0, uTip - uv.x);
    float headTaper = smoothstep(0.0, 0.016, distBehindTip);
    float wakeTaper = mix(0.28, 1.0, exp(-distBehindTip * 2.2));
    float radiusScale = mix(0.32, 1.0, headTaper) * wakeTaper;

    // Subtle erratic static jitter after deflection knee (uv.x > 0.48)
    float jitterMask = smoothstep(0.42, 0.78, uv.x);
    vec3 jitter = vec3(
      sin(uv.x * 52.0 - uTime * 9.0),
      cos(uv.x * 43.0 + uTime * 7.5),
      sin(uv.x * 37.0 - uTime * 8.0)
    ) * 0.032 * jitterMask;

    vec3 displaced = position + jitter + normal * (0.0420 * (radiusScale - 1.0));
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DEFLECT_TAIL_FRAGMENT = /* glsl */ `
  uniform float uTip;
  uniform float uTime;
  uniform float uFade;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    float drawn = step(vUv.x, uTip);
    float distBehind = max(0.0, uTip - vUv.x);
    float headSoft = smoothstep(0.0, 0.008, distBehind);
    float originFade = smoothstep(0.0, 0.05, vUv.x);
    float wakeDecay = mix(0.32, 1.0, exp(-distBehind * 1.9));
    // Break up into static interference dashes after getting deflected
    float staticDash = mix(1.0, 0.55 + 0.45 * sin(vUv.x * 68.0 - uTime * 6.5), smoothstep(0.45, 0.75, vUv.x));
    float breakup = (1.0 - smoothstep(0.76, 1.0, vUv.x)) * staticDash;

    float radial = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
    float safeRadial = max(radial, 0.0001);
    float sheath = pow(safeRadial, 1.1);
    float body = pow(safeRadial, 2.1);
    float core = pow(safeRadial, 5.2);

    float mask = drawn * headSoft * originFade * wakeDecay * breakup * sheath * uFade;
    // Bold crimson-coral noise streams contrasting sharply against the coherent cyan hero signal
    vec3 colSheath = vec3(0.55, 0.05, 0.09);
    vec3 colBody = vec3(0.95, 0.16, 0.20);
    vec3 colCore = vec3(1.25, 0.42, 0.36);
    vec3 col = colSheath * 0.95 + colBody * body * 1.05 + colCore * core * 0.95;

    gl_FragColor = vec4(col * mask, min(1.0, mask * 0.95));
  }
`;

const DUET_BRIDGE_VERTEX = /* glsl */ `
  uniform float uTip;
  varying vec2 vUv;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    float distBehindTip = max(0.0, uTip - uv.x);
    float headTaper = smoothstep(0.0, 0.025, distBehindTip);
    float radiusScale = mix(0.35, 1.0, headTaper);

    vec3 displaced = position + normal * (0.0143 * (radiusScale - 1.0));
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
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

    const tearCount = 18;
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
          uRejected: { value: 0 },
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
        uGrowMix: { value: 0 },
        uGrowSettle: { value: 0 },
        uPortalWash: { value: 0 },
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
        new THREE.Vector3(0.0, 3.35, -36.2),
        new THREE.Vector3(-0.58, 3.36, -39.2),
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

    // Shimmering liquid golden-cyan portal veil inside the Glass Gateway + opaque dark velvet portal backdrop
    const gatewayVeilGeo = new THREE.PlaneGeometry(2.56, 3.96);
    stage2Disposables.push(gatewayVeilGeo);
    const gatewayPortalBackdropMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: GATEWAY_PORTAL_BACKDROP_FRAGMENT,
      uniforms: {
        uPortalOpen: { value: 0 },
        uSceneFade: { value: 1 },
      },
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage2Mats.push(gatewayPortalBackdropMat);
    const gatewayPortalBackdropMesh = new THREE.Mesh(
      gatewayVeilGeo,
      gatewayPortalBackdropMat,
    );
    gatewayPortalBackdropMesh.position.z = -0.02;
    gatewayPortalBackdropMesh.renderOrder = 3.5;
    gatewayPortalBackdropMesh.visible = false;
    gatewayGroup.add(gatewayPortalBackdropMesh);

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

    // Hero focused 3D Fresnel bow-wave cone + harmonic pulse ring showing why this signal cuts through the static
    const stage2BowGroup = new THREE.Group();
    stage2SparkGroup.add(stage2BowGroup);

    const stage2BowConeGeo = new THREE.ConeGeometry(0.24, 0.72, 28, 1, true);
    stage2BowConeGeo.rotateX(Math.PI * 0.5);
    stage2BowConeGeo.translate(0, 0, -0.32);
    stage2Disposables.push(stage2BowConeGeo);
    const stage2BowConeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uWarmth: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uWarmth;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          if (uOpacity < 0.004) discard;
          float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float rim = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.65);
          // Fade smoothly from nose tip (vUv.y = 1) back to open skirt (vUv.y = 0)
          float axial = smoothstep(0.0, 0.55, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
          float pulse = 0.78 + 0.22 * sin(vUv.y * 22.0 + uTime * 8.0);
          vec3 col = mix(vec3(0.32, 0.86, 1.0), vec3(1.0, 0.72, 0.34), uWarmth * 0.75);
          float alpha = (0.14 + rim * 0.86) * axial * pulse * uOpacity;
          gl_FragColor = vec4(col * alpha * 1.15, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage2Mats.push(stage2BowConeMat);
    const stage2BowConeMesh = new THREE.Mesh(stage2BowConeGeo, stage2BowConeMat);
    stage2BowConeMesh.renderOrder = 8;
    stage2BowGroup.add(stage2BowConeMesh);

    const stage2BowRingGeo = new THREE.TorusGeometry(0.18, 0.008, 10, 48);
    stage2Disposables.push(stage2BowRingGeo);
    const stage2BowRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7DD3FC'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage2Mats.push(stage2BowRingMat);
    const stage2BowRingMesh = new THREE.Mesh(stage2BowRingGeo, stage2BowRingMat);
    stage2BowRingMesh.position.z = -0.18;
    stage2BowRingMesh.renderOrder = 8;
    stage2BowGroup.add(stage2BowRingMesh);

    // 5f-2. 3D Storm-Static Interference Canopy: heavy electromagnetic noise layer that drowns generic outreach
    // and physically parts open with a glowing breach ring as the focused hero signal punches through!
    const stage2StaticCanopyGeo = new THREE.PlaneGeometry(24, 18, 1, 1);
    stage2StaticCanopyGeo.rotateX(-Math.PI * 0.34);
    stage2Disposables.push(stage2StaticCanopyGeo);
    const stage2StaticCanopyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSignalPos: { value: new THREE.Vector3() },
        uFade: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSignalPos;
        uniform float uFade;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          if (uFade < 0.004) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float edgeMask = 1.0 - smoothstep(0.42, 0.98, length(c));

          // 3D distance from hero signal to carve a crisp breach tunnel through the static
          float sigDist = length(vWorldPos - uSignalPos);
          float breachHole = smoothstep(0.65, 1.85, sigDist);
          float breachRim = exp(-pow((sigDist - 1.18) / 0.14, 2.0));

          // Smooth multi-frequency organic storm-static interference waves (zero blocky grid tiles)
          float waveA = sin(vWorldPos.x * 2.4 + vWorldPos.z * 1.5 + uTime * 2.2) * 0.5 + 0.5;
          float waveB = cos(vWorldPos.z * 3.4 - vWorldPos.x * 2.1 - uTime * 2.8) * 0.5 + 0.5;
          float ripple = sin(vWorldPos.x * 5.8 - vWorldPos.z * 4.2 + waveA * 3.0 + uTime * 3.6) * 0.5 + 0.5;
          float scanLine = pow(abs(sin(vWorldPos.z * 4.6 + waveA * 2.4 - uTime * 1.5)), 7.0);
          float fineFilament = pow(waveB * ripple, 3.2);

          float staticEnergy = (scanLine * 0.52 + fineFilament * 0.44 + waveA * waveB * 0.14) * edgeMask * breachHole;
          vec3 noiseCol = mix(vec3(0.42, 0.07, 0.12), vec3(0.84, 0.20, 0.22), waveB * 0.55 + fineFilament * 0.45);
          vec3 breachCol = mix(vec3(0.24, 0.80, 0.98), vec3(0.98, 0.62, 0.22), 0.30) * breachRim * edgeMask;

          vec3 finalCol = noiseCol * staticEnergy * 0.72 + breachCol * 0.44;
          float alpha = clamp(staticEnergy * 0.34 + breachRim * edgeMask * 0.32, 0.0, 0.68) * uFade;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage2Mats.push(stage2StaticCanopyMat);
    const stage2StaticCanopyMesh = new THREE.Mesh(
      stage2StaticCanopyGeo,
      stage2StaticCanopyMat,
    );
    stage2StaticCanopyMesh.position.set(0.0, -1.25, -13.6);
    stage2StaticCanopyMesh.renderOrder = 3;
    stage2StaticCanopyMesh.visible = false;
    stage2WorldGroup.add(stage2StaticCanopyMesh);

    // 5g. Act 1: 18 Forward-Flying Crimson Generic Outreach Streams (10 shown on mobile)
    // that launch upward alongside the hero signal, slam into the storm-static ceiling, flare crimson on impact, and scatter downward!
    const DEFLECT_RADIUS = 0.042;
    const DEFLECT_SEGS = 96;
    const DEFLECT_RADIAL = 12;
    const stage2DeflectedGroup = new THREE.Group();
    stage2DeflectedGroup.visible = false;
    stage2WorldGroup.add(stage2DeflectedGroup);

    const deflectedSpecs: Array<{
      startP: number;
      endP: number;
      pts: [number, number, number][];
    }> = [];
    const s2NoiseCount = 18;
    const s2SampleBase = new THREE.Vector3();
    for (let i = 0; i < s2NoiseCount; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2); // 0..8 depth progression
      const laneFrac = lane / 8;
      // Sample hero curve point in Act 1 corridor (u in [0.08, 0.44]) so noise surrounds the hero's flight path
      const heroU = 0.07 + laneFrac * 0.35;
      stage2Curve.getPointAt(heroU, s2SampleBase);

      const spreadX = side * (0.62 + ((i * 37) % 10) * 0.14);
      const startY = s2SampleBase.y - 1.35 - (i % 3) * 0.28;
      const startZ = s2SampleBase.z + 1.85 - (i % 2) * 0.4;

      // Impact knee: climbs up toward the static barrier near the hero, then gets rejected outward & downward!
      const kneeX = s2SampleBase.x + spreadX * 1.15;
      const kneeY = s2SampleBase.y + 0.18 + ((i * 19) % 5) * 0.14;
      const kneeZ = s2SampleBase.z - 2.4;

      const midX = kneeX + side * (1.25 + (i % 3) * 0.38);
      const midY = kneeY - 0.52 - (i % 2) * 0.22;
      const midZ = kneeZ - 2.2;

      const endX = midX + side * (1.45 + (i % 4) * 0.26);
      const endY = midY - 1.25 - (i % 3) * 0.25;
      const endZ = midZ - 1.9;

      const startP = 0.0 + laneFrac * 0.21 + (i % 2) * 0.012;
      const endP = Math.min(0.45, startP + 0.22);

      deflectedSpecs.push({
        startP,
        endP,
        pts: [
          [s2SampleBase.x + spreadX * 0.45, startY, startZ],
          [kneeX, kneeY, kneeZ],
          [midX, midY, midZ],
          [endX, endY, endZ],
        ],
      });
    }

    const s2ImpactRingGeo = new THREE.RingGeometry(0.088, 0.104, 32);
    stage2Disposables.push(s2ImpactRingGeo);

    const stage2DeflectedTrails = deflectedSpecs.map((spec) => {
      const curve = new THREE.CatmullRomCurve3(
        spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        false,
        'centripetal',
        0.5,
      );
      const geo = new THREE.TubeGeometry(
        curve,
        DEFLECT_SEGS,
        DEFLECT_RADIUS,
        DEFLECT_RADIAL,
        false,
      );
      geo.setDrawRange(0, 0);
      stage2Disposables.push(geo);

      const mat = new THREE.ShaderMaterial({
        vertexShader: DEFLECT_TAIL_VERTEX,
        fragmentShader: DEFLECT_TAIL_FRAGMENT,
        uniforms: {
          uTip: { value: 0 },
          uTime: { value: 0 },
          uFade: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage2Mats.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      mesh.visible = false;
      stage2DeflectedGroup.add(mesh);

      const headMat = new THREE.SpriteMaterial({
        map: softMoteTex,
        color: new THREE.Color('#FB7185'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
      });
      stage2Mats.push(headMat);
      const head = new THREE.Sprite(headMat);
      head.scale.set(0.145, 0.145, 1);
      head.renderOrder = 5;
      head.visible = false;
      stage2DeflectedGroup.add(head);

      // Expanding crimson impact rejection ring at the deflection knee point (pts[1])
      const impactMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F43F5E'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      stage2Mats.push(impactMat);
      const impactRing = new THREE.Mesh(s2ImpactRingGeo, impactMat);
      impactRing.position.set(spec.pts[1][0], spec.pts[1][1], spec.pts[1][2]);
      impactRing.rotation.x = -Math.PI * 0.34;
      impactRing.renderOrder = 5;
      impactRing.visible = false;
      stage2DeflectedGroup.add(impactRing);

      return {
        startP: spec.startP,
        endP: spec.endP,
        curve,
        geo,
        mat,
        mesh,
        head,
        headMat,
        impactRing,
        impactMat,
      };
    });
    const s2DeflectTmp = new THREE.Vector3();
    const s2BowLookTmp = new THREE.Vector3();

    // 5h. Act 3: Inside Glass Gateway — Us (cool cyan) arrives, harmonic bridge arcs across, dormant Buyer wakes (warm gold)
    const gatewayDuetGroup = new THREE.Group();
    gatewayDuetGroup.position.set(0, 0.58, 0.06);
    gatewayDuetGroup.visible = false;
    gatewayGroup.add(gatewayDuetGroup);

    // Left node: Us
    const duetUsNode = new THREE.Group();
    duetUsNode.position.set(-0.36, 0, 0);
    gatewayDuetGroup.add(duetUsNode);
    const duetUsCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.34, 1.05, 1.52),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage2Mats.push(duetUsCoreMat);
    const duetUsCore = new THREE.Mesh(coreBallGeo, duetUsCoreMat);
    duetUsCore.scale.setScalar(1.35);
    duetUsCore.renderOrder = 7;
    duetUsNode.add(duetUsCore);

    const duetUsHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#38BDF8'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage2Mats.push(duetUsHaloMat);
    const duetUsHalo = new THREE.Sprite(duetUsHaloMat);
    duetUsHalo.scale.set(0.26, 0.26, 1);
    duetUsHalo.renderOrder = 7;
    duetUsNode.add(duetUsHalo);

    // Right node: Buyer (starts dormant amber ember, wakes warm gold)
    const duetBuyerNode = new THREE.Group();
    duetBuyerNode.position.set(0.36, 0, 0);
    gatewayDuetGroup.add(duetBuyerNode);
    const duetBuyerCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.42, 0.26, 0.09),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    stage2Mats.push(duetBuyerCoreMat);
    const duetBuyerCore = new THREE.Mesh(coreBallGeo, duetBuyerCoreMat);
    duetBuyerCore.scale.setScalar(1.35);
    duetBuyerCore.renderOrder = 7;
    duetBuyerNode.add(duetBuyerCore);

    const duetBuyerHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#F59E0B'),
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage2Mats.push(duetBuyerHaloMat);
    const duetBuyerHalo = new THREE.Sprite(duetBuyerHaloMat);
    duetBuyerHalo.scale.set(0.13, 0.13, 1);
    duetBuyerHalo.renderOrder = 7;
    duetBuyerNode.add(duetBuyerHalo);

    // Harmonic bridge arc connecting Us -> Buyer inside the upper gateway arch
    const DUET_BRIDGE_SEGS = 48;
    const DUET_BRIDGE_RADIAL = 12;
    const DUET_BRIDGE_RADIUS = TAIL_BASE_RADIUS * 0.42;
    const duetBridgeCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.36, 0, 0),
        new THREE.Vector3(0, 0.15, 0.03),
        new THREE.Vector3(0.36, 0, 0),
      ],
      false,
      'centripetal',
      0.5,
    );
    const duetBridgeGeo = new THREE.TubeGeometry(
      duetBridgeCurve,
      DUET_BRIDGE_SEGS,
      DUET_BRIDGE_RADIUS,
      DUET_BRIDGE_RADIAL,
      false,
    );
    duetBridgeGeo.setDrawRange(0, 0);
    stage2Disposables.push(duetBridgeGeo);

    const duetBridgeMat = new THREE.ShaderMaterial({
      vertexShader: DUET_BRIDGE_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0 },
        uTime: { value: 0 },
        uHeroU: { value: 0.45 },
        uFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage2Mats.push(duetBridgeMat);

    const duetBridgeMesh = new THREE.Mesh(duetBridgeGeo, duetBridgeMat);
    duetBridgeMesh.renderOrder = 7;
    duetBridgeMesh.visible = false;
    gatewayDuetGroup.add(duetBridgeMesh);


    // 6. NEW UNIVERSE — Stage 03: Convert (Option A: Sweeping Foreground-to-Ring Embrace, 1 Slow Scroll-Driven Turn, Warm Golden-Dusk Studio)
    const stage3WorldGroup = new THREE.Group();
    stage3WorldGroup.visible = false;
    scene.add(stage3WorldGroup);

    const stage3Disposables: THREE.BufferGeometry[] = [];
    const stage3Mats: THREE.Material[] = [];
    const lockCenterPos = new THREE.Vector3(0.0, 3.35, -52.0);

    // Local studio lighting scoped strictly to stage3WorldGroup (toggled off outside Stage 03)
    const stage3KeyLight = new THREE.PointLight('#FBBF24', 3.6, 20, 1.4);
    stage3KeyLight.position.set(2.6, 5.4, -48.4);
    stage3WorldGroup.add(stage3KeyLight);

    const stage3FillLight = new THREE.PointLight('#93C5FD', 1.4, 18, 1.5);
    stage3FillLight.position.set(-3.0, 2.2, -49.0);
    stage3WorldGroup.add(stage3FillLight);

    // 6a. Calm dark-glass specular reflection pool + soft diagonal golden-dusk light shaft behind the timepiece
    const convertFloorGeo = new THREE.PlaneGeometry(42, 48);
    stage3Disposables.push(convertFloorGeo);
    const convertFloorMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: CONVERT_FLOOR_FRAGMENT,
      uniforms: {
        uLock: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(convertFloorMat);
    const convertFloorMesh = new THREE.Mesh(convertFloorGeo, convertFloorMat);
    convertFloorMesh.position.set(0, 1.48, -52.0);
    convertFloorMesh.rotation.x = -Math.PI * 0.5;
    convertFloorMesh.renderOrder = 1;
    stage3WorldGroup.add(convertFloorMesh);

    const stage3SunbeamGeo = new THREE.PlaneGeometry(16, 12);
    stage3Disposables.push(stage3SunbeamGeo);
    const stage3SunbeamMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: SUNBEAM_FRAGMENT,
      uniforms: {
        uAltitude: { value: 1.0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(stage3SunbeamMat);
    const stage3SunbeamMesh = new THREE.Mesh(stage3SunbeamGeo, stage3SunbeamMat);
    stage3SunbeamMesh.position.set(0.35, 3.25, -53.8);
    stage3SunbeamMesh.rotation.z = -0.26;
    stage3SunbeamMesh.renderOrder = 1;
    stage3WorldGroup.add(stage3SunbeamMesh);

    // 6b. 28 Slowly drifting warm golden sunlight motes inside the dusk studio
    const s3DustCount = 28;
    const s3DustArr = new Float32Array(s3DustCount * 3);
    const s3DustBase = new Float32Array(s3DustCount * 3);
    for (let i = 0; i < s3DustCount; i += 1) {
      const rx = ((Math.sin(i * 53.7 + 12.1) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 97.3 + 29.5) * 28461.123) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 131.9 + 41.7) * 19384.712) % 1 + 1) % 1;
      const x = (rx - 0.5) * 18;
      const y = 1.9 + ry * 3.4;
      const z = -37.0 - rz * 34.0;
      s3DustArr[i * 3] = x;
      s3DustArr[i * 3 + 1] = y;
      s3DustArr[i * 3 + 2] = z;
      s3DustBase[i * 3] = x;
      s3DustBase[i * 3 + 1] = y;
      s3DustBase[i * 3 + 2] = z;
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

    // 6c. Option A: Local conversation group centered at lockCenterPos (scaled cleanly on mobile!)
    const stage3ConversationGroup = new THREE.Group();
    stage3ConversationGroup.position.copy(lockCenterPos);
    stage3WorldGroup.add(stage3ConversationGroup);

    const s3ThreadRadius = 0.024;
    const s3HoldTmp = new THREE.Vector3();
    const usCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-1.15, -1.30, 14.4),
        new THREE.Vector3(-1.75, -0.58, 8.6),
        new THREE.Vector3(-1.86, 0.16, 3.2),
        new THREE.Vector3(-1.46, 0.98, 0.35),
        new THREE.Vector3(-0.64, 0.32, 0.08),
        new THREE.Vector3(0.0, 0.0, 0.0),
      ],
      false,
      'centripetal',
      0.5,
    );
    const buyerCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.15, -1.30, 14.4),
        new THREE.Vector3(1.75, -0.58, 8.6),
        new THREE.Vector3(1.86, -0.16, 3.2),
        new THREE.Vector3(1.46, -0.98, 0.35),
        new THREE.Vector3(0.64, -0.32, 0.08),
        new THREE.Vector3(0.0, 0.0, 0.0),
      ],
      false,
      'centripetal',
      0.5,
    );

    // Precompute exact orbital hold parameter u where each curve hits its outer ring station
    const usTargetHold = new THREE.Vector3(-1.46, 0.98, 0.35);
    const buyerTargetHold = new THREE.Vector3(1.46, -0.98, 0.35);
    let usHoldU = 0.72;
    let buyerHoldU = 0.72;
    let bestUsDist = Infinity;
    let bestBuyerDist = Infinity;
    for (let i = 0; i <= 256; i += 1) {
      const u = i / 256;
      usCurve.getPointAt(u, s3HoldTmp);
      const du = s3HoldTmp.distanceTo(usTargetHold);
      if (du < bestUsDist) {
        bestUsDist = du;
        usHoldU = u;
      }
      buyerCurve.getPointAt(u, s3HoldTmp);
      const db = s3HoldTmp.distanceTo(buyerTargetHold);
      if (db < bestBuyerDist) {
        bestBuyerDist = db;
        buyerHoldU = u;
      }
    }

    const s3StreamSegs = 240;
    const usRibbonGeo = new THREE.TubeGeometry(usCurve, s3StreamSegs, s3ThreadRadius, 20, false);
    stage3Disposables.push(usRibbonGeo);
    const usRibbonMat = new THREE.ShaderMaterial({
      vertexShader: CONVERSATION_THREAD_VERTEX,
      fragmentShader: CONVERSATION_THREAD_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uBaseRadius: { value: s3ThreadRadius },
        uRole: { value: 0.0 },
        uHarmonize: { value: 0 },
        uReluctance: { value: 0 },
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
    stage3ConversationGroup.add(usRibbonMesh);

    const buyerRibbonGeo = new THREE.TubeGeometry(buyerCurve, s3StreamSegs, s3ThreadRadius, 20, false);
    stage3Disposables.push(buyerRibbonGeo);
    const buyerRibbonMat = new THREE.ShaderMaterial({
      vertexShader: CONVERSATION_THREAD_VERTEX,
      fragmentShader: CONVERSATION_THREAD_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uBaseRadius: { value: s3ThreadRadius },
        uRole: { value: 1.0 },
        uHarmonize: { value: 0 },
        uReluctance: { value: 0 },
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
    stage3ConversationGroup.add(buyerRibbonMesh);

    // Spark 1: Us (warm amber-gold)
    const usSparkGroup = new THREE.Group();
    usSparkGroup.renderOrder = 8;
    stage3ConversationGroup.add(usSparkGroup);
    const usCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.42, 0.96, 0.44),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(usCoreMat);
    const usCoreMesh = new THREE.Mesh(coreBallGeo, usCoreMat);
    usCoreMesh.scale.setScalar(0.72);
    usSparkGroup.add(usCoreMesh);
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
    usHalo.scale.set(0.13, 0.13, 1);
    usSparkGroup.add(usHalo);

    // Spark 2: Buyer (soft warm champagne-ivory, shifts to guarded frost-slate with 3D resistance barrier during reluctance)
    const buyerSparkGroup = new THREE.Group();
    buyerSparkGroup.renderOrder = 8;
    stage3ConversationGroup.add(buyerSparkGroup);
    const buyerCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.28, 1.18, 1.04),
      transparent: true,
      opacity: 0,
    });
    stage3Mats.push(buyerCoreMat);
    const buyerCoreMesh = new THREE.Mesh(coreBallGeo, buyerCoreMat);
    buyerCoreMesh.scale.setScalar(0.76);
    buyerSparkGroup.add(buyerCoreMesh);
    const buyerHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#F5EFE6'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage3Mats.push(buyerHaloMat);
    const buyerHalo = new THREE.Sprite(buyerHaloMat);
    buyerHalo.scale.set(0.145, 0.145, 1);
    buyerSparkGroup.add(buyerHalo);

    // 3D Fresnel glass-barrier shield + 3-axis counter-rotating tension rings around the retreating Buyer
    const buyerShieldGroup = new THREE.Group();
    buyerShieldGroup.visible = false;
    buyerSparkGroup.add(buyerShieldGroup);

    const buyerShieldShellGeo = new THREE.SphereGeometry(0.28, 36, 28);
    stage3Disposables.push(buyerShieldShellGeo);
    const buyerShieldShellMat = new THREE.ShaderMaterial({
      uniforms: {
        uAlpha: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = normalize(position);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha;
        uniform float uTime;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          float ndv = abs(dot(N, V));
          float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.35);
          // Delicate latitude interference bands so the sphere reads clearly in 3D space
          float band = 0.72 + 0.28 * sin(vLocalPos.y * 22.0 - uTime * 2.2);
          float rimSpec = pow(max(0.0, dot(N, normalize(vec3(-0.45, 0.65, 0.6)))), 12.0) * 0.45;
          vec3 baseCol = mix(vec3(0.32, 0.56, 0.92), vec3(0.72, 0.89, 1.0), fresnel * band);
          vec3 col = baseCol + vec3(0.85, 0.94, 1.0) * rimSpec;
          float alpha = (0.04 + fresnel * 0.76 * band + rimSpec * 0.4) * uAlpha;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    stage3Mats.push(buyerShieldShellMat);
    const buyerShieldShellMesh = new THREE.Mesh(
      buyerShieldShellGeo,
      buyerShieldShellMat,
    );
    buyerShieldShellMesh.renderOrder = 7;
    buyerShieldGroup.add(buyerShieldShellMesh);

    const buyerShieldRingAGeo = new THREE.TorusGeometry(0.26, 0.006, 12, 64);
    const buyerShieldRingBGeo = new THREE.TorusGeometry(0.34, 0.0045, 12, 64);
    const buyerShieldRingCGeo = new THREE.TorusGeometry(0.21, 0.0035, 10, 56);
    stage3Disposables.push(
      buyerShieldRingAGeo,
      buyerShieldRingBGeo,
      buyerShieldRingCGeo,
    );
    const buyerShieldRingAMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#7DD3FC'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const buyerShieldRingBMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#CBD5E1'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const buyerShieldRingCMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#93C5FD'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage3Mats.push(
      buyerShieldRingAMat,
      buyerShieldRingBMat,
      buyerShieldRingCMat,
    );
    const buyerShieldRingA = new THREE.Mesh(
      buyerShieldRingAGeo,
      buyerShieldRingAMat,
    );
    buyerShieldRingA.renderOrder = 7;
    buyerShieldGroup.add(buyerShieldRingA);
    const buyerShieldRingB = new THREE.Mesh(
      buyerShieldRingBGeo,
      buyerShieldRingBMat,
    );
    buyerShieldRingB.renderOrder = 7;
    buyerShieldGroup.add(buyerShieldRingB);
    const buyerShieldRingC = new THREE.Mesh(
      buyerShieldRingCGeo,
      buyerShieldRingCMat,
    );
    buyerShieldRingC.renderOrder = 7;
    buyerShieldGroup.add(buyerShieldRingC);

    // 6d. 3 tip-to-tip 3D Z-bowed orbital reply pulses sweeping in front of and behind the timepiece
    const usHoldPt = usCurve.getPointAt(usHoldU);
    const buyerHoldPt = buyerCurve.getPointAt(buyerHoldU);
    const exchangeArcSpecs = [
      {
        pts: [
          usHoldPt,
          new THREE.Vector3(-0.18, 1.75, 0.85),
          new THREE.Vector3(1.18, 1.30, 1.25),
          new THREE.Vector3(1.75, 0.12, 0.85),
          buyerHoldPt,
        ],
        radius: 0.019,
        warmth: 1.0,
        startP: 0.21,
        endP: 0.31,
      },
      {
        pts: [
          buyerHoldPt,
          new THREE.Vector3(0.18, -1.75, -0.45),
          new THREE.Vector3(-1.18, -1.30, -0.85),
          new THREE.Vector3(-1.75, -0.12, -0.45),
          usHoldPt,
        ],
        radius: 0.019,
        warmth: 0.0,
        startP: 0.29,
        endP: 0.39,
      },
      {
        pts: [
          usHoldPt,
          new THREE.Vector3(-0.18, 1.75, 0.85),
          new THREE.Vector3(1.18, 1.30, 1.25),
          new THREE.Vector3(1.75, 0.12, 0.85),
          buyerHoldPt,
        ],
        radius: 0.022,
        warmth: 1.0,
        startP: 0.37,
        endP: 0.47,
      },
    ];
    const exchangeArcs = exchangeArcSpecs.map((spec) => {
      const curve = new THREE.CatmullRomCurve3(spec.pts, false, 'centripetal', 0.5);
      const geo = new THREE.TubeGeometry(curve, 84, spec.radius, 14, false);
      stage3Disposables.push(geo);
      const mat = new THREE.ShaderMaterial({
        vertexShader: EXCHANGE_PULSE_VERTEX,
        fragmentShader: EXCHANGE_PULSE_FRAGMENT,
        uniforms: {
          uProgress: { value: 0 },
          uWarmth: { value: spec.warmth },
          uFade: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage3Mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 6;
      mesh.visible = false;
      stage3ConversationGroup.add(mesh);
      return { mesh, mat, startP: spec.startP, endP: spec.endP };
    });

    // 6e. Dual counter-rotating gyro-spinning golden-crystal timepiece with recessed 3D dial cavity & 3rd gimbal ring (at 0, 3.35, -52.0)
    const stage3LockGroup = new THREE.Group();
    stage3LockGroup.position.copy(lockCenterPos);
    stage3LockGroup.visible = false;
    stage3WorldGroup.add(stage3LockGroup);

    const outerLockGroup = new THREE.Group();
    stage3LockGroup.add(outerLockGroup);

    const outerLockGeo = buildChamferedRingGeometry(1.48, 0.098, 0.26);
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

    // 3rd tilted orbital gimbal ring settling flush as clarity locks
    const gimbalRingGroup = new THREE.Group();
    stage3LockGroup.add(gimbalRingGroup);
    const gimbalGeo = new THREE.TorusGeometry(1.27, 0.014, 16, 96);
    stage3Disposables.push(gimbalGeo);
    const gimbalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D8A85A'),
      emissive: new THREE.Color('#8A5A1C'),
      emissiveIntensity: 0.28,
      metalness: 0.9,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(gimbalMat);
    const gimbalMesh = new THREE.Mesh(gimbalGeo, gimbalMat);
    gimbalMesh.renderOrder = 4;
    gimbalRingGroup.add(gimbalMesh);

    const innerLockGroup = new THREE.Group();
    stage3LockGroup.add(innerLockGroup);

    const innerLockGeo = buildChamferedRingGeometry(1.06, 0.078, 0.20);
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

    // Recessed dark brushed-obsidian 3D dial plate giving real cavity depth
    const dialPlateGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.04, 64);
    dialPlateGeo.rotateX(Math.PI * 0.5);
    stage3Disposables.push(dialPlateGeo);
    const dialPlateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14110F'),
      metalness: 0.72,
      roughness: 0.36,
      transparent: true,
      opacity: 0,
      depthWrite: true,
    });
    stage3Mats.push(dialPlateMat);
    const dialPlateMesh = new THREE.Mesh(dialPlateGeo, dialPlateMat);
    dialPlateMesh.position.z = -0.11;
    dialPlateMesh.renderOrder = 3;
    innerLockGroup.add(dialPlateMesh);

    // Stepped brushed-gold chapter bezel ring framing the recessed cavity
    const chapterBezelGeo = new THREE.TorusGeometry(0.93, 0.018, 16, 96);
    stage3Disposables.push(chapterBezelGeo);
    const chapterBezelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D4A359'),
      emissive: new THREE.Color('#7C4E18'),
      emissiveIntensity: 0.2,
      metalness: 0.9,
      roughness: 0.22,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(chapterBezelMat);
    const chapterBezelMesh = new THREE.Mesh(chapterBezelGeo, chapterBezelMat);
    chapterBezelMesh.position.z = -0.04;
    chapterBezelMesh.renderOrder = 5;
    innerLockGroup.add(chapterBezelMesh);

    const innerGoldTrimGeo = new THREE.TorusGeometry(0.96, 0.006, 10, 120);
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

    const tickGeoNormal = new THREE.BoxGeometry(0.015, 0.064, 0.042);
    const tickGeoBooked = new THREE.BoxGeometry(0.024, 0.098, 0.056);
    stage3Disposables.push(tickGeoNormal, tickGeoBooked);
    const normalTickMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E3BE86'),
      emissive: new THREE.Color('#9A6A28'),
      emissiveIntensity: 0.22,
      metalness: 0.88,
      roughness: 0.22,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const bookedTickMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FDE68A'),
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.55,
      metalness: 0.88,
      roughness: 0.18,
      transparent: true,
      opacity: 0,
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
      tickMesh.position.set(
        Math.cos(ang) * 0.84,
        Math.sin(ang) * 0.84,
        isBooked ? -0.01 : -0.018,
      );
      tickMesh.rotation.z = ang - Math.PI * 0.5;
      tickMesh.renderOrder = 5;
      innerLockGroup.add(tickMesh);
    }

    // Highlighted 2 o'clock booked time-slot arc & sector
    const bookedSlotGroup = new THREE.Group();
    innerLockGroup.add(bookedSlotGroup);

    const bookedArcGeo = new THREE.TorusGeometry(0.84, 0.022, 12, 36, Math.PI / 6);
    const bookedSectorGeo = new THREE.RingGeometry(
      0.66,
      0.88,
      28,
      1,
      Math.PI / 12,
      Math.PI / 6,
    );
    stage3Disposables.push(bookedArcGeo, bookedSectorGeo);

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
    bookedArcMesh.position.z = -0.012;
    bookedArcMesh.renderOrder = 6;
    bookedSlotGroup.add(bookedArcMesh);

    const bookedSectorMesh = new THREE.Mesh(bookedSectorGeo, bookedSectorMat);
    bookedSectorMesh.position.z = -0.02;
    bookedSectorMesh.renderOrder = 5;
    bookedSlotGroup.add(bookedSectorMesh);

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
    lockVeilMesh.position.z = -0.075;
    lockVeilMesh.renderOrder = 5;
    innerLockGroup.add(lockVeilMesh);

    // 6f. Sculpted 3D Hesitating Watch Mechanism inside innerLockGroup (recessed above -0.11 dial, beneath convex crystal!)
    const dialMechanismGroup = new THREE.Group();
    innerLockGroup.add(dialMechanismGroup);

    // 1) Deeper convex smoked-glass watch crystal dome catching specular studio highlights
    const smokedLensGeo = new THREE.SphereGeometry(
      0.86,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.5,
    );
    smokedLensGeo.rotateX(Math.PI * 0.5);
    smokedLensGeo.scale(1, 1, 0.28);
    smokedLensGeo.computeVertexNormals();
    stage3Disposables.push(smokedLensGeo);
    const smokedLensMat = new THREE.ShaderMaterial({
      vertexShader: SMOKED_DIAL_LENS_VERTEX,
      fragmentShader: SMOKED_DIAL_LENS_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uClear: { value: 0 },
        uSceneFade: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    stage3Mats.push(smokedLensMat);
    const smokedLensMesh = new THREE.Mesh(smokedLensGeo, smokedLensMat);
    smokedLensMesh.position.z = 0.08;
    smokedLensMesh.renderOrder = 7;
    dialMechanismGroup.add(smokedLensMesh);

    // 2) Brushed-gold metallic spindle + sculpted tapered 3D chronograph watch hands + center jewel
    const spindleRingGeo = new THREE.TorusGeometry(0.072, 0.018, 16, 40);
    stage3Disposables.push(spindleRingGeo);
    const spindleRingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E8B968'),
      emissive: new THREE.Color('#9A641E'),
      emissiveIntensity: 0.3,
      metalness: 0.9,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(spindleRingMat);
    const spindleRingMesh = new THREE.Mesh(spindleRingGeo, spindleRingMat);
    spindleRingMesh.position.z = 0.02;
    spindleRingMesh.renderOrder = 6;
    dialMechanismGroup.add(spindleRingMesh);

    const hourHandGroup = new THREE.Group();
    hourHandGroup.position.z = 0.03;
    dialMechanismGroup.add(hourHandGroup);
    const hourHandGeo = new THREE.CylinderGeometry(0.008, 0.030, 0.48, 16);
    stage3Disposables.push(hourHandGeo);
    const hourHandMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F3C872'),
      emissive: new THREE.Color('#A86B1A'),
      emissiveIntensity: 0.36,
      metalness: 0.9,
      roughness: 0.18,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(hourHandMat);
    const hourHandMesh = new THREE.Mesh(hourHandGeo, hourHandMat);
    hourHandMesh.position.y = 0.20;
    hourHandMesh.renderOrder = 6;
    hourHandGroup.add(hourHandMesh);

    const minuteHandGroup = new THREE.Group();
    minuteHandGroup.position.z = 0.055;
    dialMechanismGroup.add(minuteHandGroup);
    const minuteHandGeo = new THREE.CylinderGeometry(0.006, 0.023, 0.72, 16);
    stage3Disposables.push(minuteHandGeo);
    const minuteHandMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F6E4C4'),
      emissive: new THREE.Color('#A67B3E'),
      emissiveIntensity: 0.3,
      metalness: 0.88,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(minuteHandMat);
    const minuteHandMesh = new THREE.Mesh(minuteHandGeo, minuteHandMat);
    minuteHandMesh.position.y = 0.31;
    minuteHandMesh.renderOrder = 6;
    minuteHandGroup.add(minuteHandMesh);

    const centerJewelGeo = new THREE.SphereGeometry(0.04, 24, 24);
    stage3Disposables.push(centerJewelGeo);
    const centerJewelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FEF3C7'),
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 0.56,
      metalness: 0.85,
      roughness: 0.12,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage3Mats.push(centerJewelMat);
    const centerJewelMesh = new THREE.Mesh(centerJewelGeo, centerJewelMat);
    centerJewelMesh.position.z = 0.072;
    centerJewelMesh.renderOrder = 6;
    dialMechanismGroup.add(centerJewelMesh);

    // 6g. Beat 4: Fused steady golden-white beam shooting forward along -Z toward Stage 04
    const fusedCurve = new THREE.LineCurve3(
      new THREE.Vector3(0, 3.35, -52.0),
      new THREE.Vector3(0, 3.35, -74.0),
    );
    const fusedSegs = 140;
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

    // 7. NEW UNIVERSE — Stage 04: Grow (3D Kinetic Flywheel + Obsidian-to-Emerald Crystal Growth -> Closing Evolved Obsidian Bubble Door)
    const stage4WorldGroup = new THREE.Group();
    stage4WorldGroup.visible = false;
    scene.add(stage4WorldGroup);

    const stage4Disposables: THREE.BufferGeometry[] = [];
    const stage4Mats: THREE.Material[] = [];
    const growCenterPos = new THREE.Vector3(0.0, 3.35, -82.0);

    // Local grazing studio rim lights scoped strictly to stage4WorldGroup (toggled off outside Stage 04)
    const s4KeyLight = new THREE.PointLight('#FBBF24', 1.15, 22, 1.5);
    s4KeyLight.position.set(3.2, 5.2, -82.4);
    stage4WorldGroup.add(s4KeyLight);

    const s4JadeLight = new THREE.PointLight('#34D399', 0.85, 20, 1.5);
    s4JadeLight.position.set(-3.6, 2.2, -82.6);
    stage4WorldGroup.add(s4JadeLight);

    const s4AmberRimLight = new THREE.PointLight('#F97316', 0.65, 18, 1.5);
    s4AmberRimLight.position.set(0.8, 1.4, -83.2);
    stage4WorldGroup.add(s4AmberRimLight);

    // Helper to build a centered beveled metallic/obsidian flywheel ring
    function createBeveledRingGeo(
      innerR: number,
      outerR: number,
      depth: number,
      bevelThickness: number,
      bevelSize: number,
    ): THREE.ExtrudeGeometry {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize,
        bevelSegments: 3,
        curveSegments: 64,
      });
      geo.translate(0, 0, -depth * 0.5);
      return geo;
    }

    // 7a. 26 Slowly rising warm-champagne & soft-jade bokeh motes
    const s4DustCount = 26;
    const s4DustArr = new Float32Array(s4DustCount * 3);
    const s4DustBase = new Float32Array(s4DustCount * 3);
    for (let i = 0; i < s4DustCount; i += 1) {
      const rx = ((Math.sin(i * 61.3 + 7.4) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 103.7 + 19.2) * 28461.123) % 1 + 1) % 1;
      const rz = ((Math.sin(i * 149.1 + 33.8) * 19384.712) % 1 + 1) % 1;
      const x = (rx - 0.5) * 18;
      const y = 1.7 + ry * 3.5;
      const z = -58.0 - rz * 36.0;
      s4DustArr[i * 3] = x;
      s4DustArr[i * 3 + 1] = y;
      s4DustArr[i * 3 + 2] = z;
      s4DustBase[i * 3] = x;
      s4DustBase[i * 3 + 1] = y;
      s4DustBase[i * 3 + 2] = z;
    }
    const stage4DustGeo = new THREE.BufferGeometry();
    stage4DustGeo.setAttribute('position', new THREE.BufferAttribute(s4DustArr, 3));
    stage4Disposables.push(stage4DustGeo);
    const stage4DustMat = new THREE.PointsMaterial({
      color: new THREE.Color('#A7F3D0'),
      map: softMoteTex,
      size: 0.062,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage4Mats.push(stage4DustMat);
    const stage4DustPoints = new THREE.Points(stage4DustGeo, stage4DustMat);
    stage4DustPoints.renderOrder = 2;
    stage4WorldGroup.add(stage4DustPoints);

    // 7b. Unbroken incoming stem continuing Stage 03's steady exiting beam (0, 3.35, -52 -> -74) into Loop 0's 6 o'clock entry
    const s4StemCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 3.35, -52.0),
        new THREE.Vector3(0.0, 3.35, -63.0),
        new THREE.Vector3(0.0, 3.35, -74.0),
        new THREE.Vector3(0.10, 3.10, -78.4),
        new THREE.Vector3(0.0, 3.35 - 0.56, -82.0),
      ],
      false,
      'centripetal',
      0.5,
    );
    const s4StemHoldTarget = new THREE.Vector3(0.0, 3.35, -74.0);
    const s4StemTmp = new THREE.Vector3();
    let s4StemHoldU = 0.72;
    let s4BestStemDist = Infinity;
    for (let i = 0; i <= 256; i += 1) {
      const u = i / 256;
      s4StemCurve.getPointAt(u, s4StemTmp);
      const d = s4StemTmp.distanceTo(s4StemHoldTarget);
      if (d < s4BestStemDist) {
        s4BestStemDist = d;
        s4StemHoldU = u;
      }
    }
    const s4StemSegs = 180;
    const s4StemGeo = new THREE.TubeGeometry(s4StemCurve, s4StemSegs, 0.036, 20, false);
    stage4Disposables.push(s4StemGeo);
    const s4StemMat = new THREE.ShaderMaterial({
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
    stage4Mats.push(s4StemMat);
    const s4StemMesh = new THREE.Mesh(s4StemGeo, s4StemMat);
    s4StemMesh.renderOrder = 6;
    s4StemGeo.setDrawRange(0, 0);
    stage4WorldGroup.add(s4StemMesh);

    // 7c. Centered compounding flywheel + crystal growth system at (0, 3.35, -82.0)
    const stage4SystemGroup = new THREE.Group();
    stage4SystemGroup.position.copy(growCenterPos);
    stage4WorldGroup.add(stage4SystemGroup);

    const growLoopSpecs = [
      {
        radius: 0.56,
        tubeR: 0.022,
        jadeMix: 0.04,
        baseEnergy: 0.82,
        tiltX: -0.22,
        tiltY: 0.18,
        startP: 0.08,
        endP: 0.20,
      },
      {
        radius: 0.92,
        tubeR: 0.023,
        jadeMix: 0.28,
        baseEnergy: 0.98,
        tiltX: -0.16,
        tiltY: -0.15,
        startP: 0.19,
        endP: 0.29,
      },
      {
        radius: 1.32,
        tubeR: 0.024,
        jadeMix: 0.58,
        baseEnergy: 1.12,
        tiltX: 0.14,
        tiltY: 0.13,
        startP: 0.29,
        endP: 0.39,
      },
      {
        radius: 1.76,
        tubeR: 0.026,
        jadeMix: 0.86,
        baseEnergy: 1.30,
        tiltX: -0.11,
        tiltY: -0.10,
        startP: 0.39,
        endP: 0.48,
      },
    ] as const;

    const growLoopSegs = 160;
    const growLoops = growLoopSpecs.map((spec) => {
      const group = new THREE.Group();
      stage4SystemGroup.add(group);
      const pts: THREE.Vector3[] = [];
      const steps = 48;
      for (let k = 0; k <= steps; k += 1) {
        const ang = -Math.PI * 0.5 + (k / steps) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(ang) * spec.radius,
            Math.sin(ang) * spec.radius,
            0,
          ),
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      const geo = new THREE.TubeGeometry(curve, growLoopSegs, spec.tubeR, 18, false);
      stage4Disposables.push(geo);
      const mat = new THREE.ShaderMaterial({
        vertexShader: CONVERSATION_THREAD_VERTEX,
        fragmentShader: GROW_LOOP_FRAGMENT,
        uniforms: {
          uTip: { value: 0 },
          uBaseRadius: { value: spec.tubeR },
          uJadeMix: { value: spec.jadeMix },
          uEnergy: { value: spec.baseEnergy },
          uClosed: { value: 0 },
          uFade: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage4Mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 5;
      geo.setDrawRange(0, 0);
      group.add(mesh);
      return { spec, group, curve, geo, mat, mesh };
    });

    // 7c-2. Central Faceted Obsidian-to-Emerald Crystal Cluster (Option 3)
    const s4CrystalGroup = new THREE.Group();
    s4CrystalGroup.position.z = 0.22;
    stage4SystemGroup.add(s4CrystalGroup);

    const s4SeedGeo = new THREE.OctahedronGeometry(0.26, 0);
    stage4Disposables.push(s4SeedGeo);
    const s4SeedMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#05070B'),
      emissive: new THREE.Color('#451A03'),
      emissiveIntensity: 0.05,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.06,
      flatShading: true,
      envMapIntensity: 0.55,
      transparent: true,
      opacity: 0,
    });
    stage4Mats.push(s4SeedMat);
    const s4SeedMesh = new THREE.Mesh(s4SeedGeo, s4SeedMat);
    s4SeedMesh.renderOrder = 6;
    s4CrystalGroup.add(s4SeedMesh);

    const s4ShardGeo = new THREE.OctahedronGeometry(0.15, 0);
    s4ShardGeo.scale(0.52, 1.5, 0.44);
    stage4Disposables.push(s4ShardGeo);

    const s4ShardAmberMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#140B04'),
      emissive: new THREE.Color('#78350F'),
      emissiveIntensity: 0.09,
      metalness: 0.32,
      roughness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.05,
      flatShading: true,
      envMapIntensity: 0.55,
      transparent: true,
      opacity: 0,
    });
    const s4ShardEmeraldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#041612'),
      emissive: new THREE.Color('#065F46'),
      emissiveIntensity: 0.1,
      metalness: 0.32,
      roughness: 0.08,
      clearcoat: 0.92,
      clearcoatRoughness: 0.05,
      flatShading: true,
      envMapIntensity: 0.6,
      transparent: true,
      opacity: 0,
    });
    stage4Mats.push(s4ShardAmberMat, s4ShardEmeraldMat);

    const s4CrystalShards: {
      pivot: THREE.Group;
      mesh: THREE.Mesh;
      baseDist: number;
      startP: number;
      isEmerald: boolean;
    }[] = [];
    for (let tier = 0; tier < 2; tier += 1) {
      const count = 6;
      for (let j = 0; j < count; j += 1) {
        const ang = (j / count) * Math.PI * 2 + tier * (Math.PI / count);
        const isEmerald = tier === 1 || j % 2 === 1;
        const pivot = new THREE.Group();
        pivot.rotation.z = ang - Math.PI * 0.5;
        pivot.rotation.x = (tier === 0 ? 0.3 : -0.28) * (j % 2 === 0 ? 1 : -1);
        pivot.rotation.y = (tier === 0 ? 0.18 : -0.22) * (j % 2 === 0 ? -1 : 1);

        const mesh = new THREE.Mesh(
          s4ShardGeo,
          isEmerald ? s4ShardEmeraldMat : s4ShardAmberMat,
        );
        const baseDist = tier === 0 ? 0.36 : 0.58;
        mesh.position.set(0, baseDist, tier === 0 ? 0.08 : -0.06);
        mesh.renderOrder = 6;
        pivot.add(mesh);
        s4CrystalGroup.add(pivot);

        const idx = tier * count + j;
        s4CrystalShards.push({
          pivot,
          mesh,
          baseDist,
          startP: 0.1 + (idx / 11) * 0.36,
          isEmerald,
        });
      }
    }

    // 7c-3. 3-Tier Slim, Deeply Extruded 3D Beveled Kinetic Flywheel (Option 1)
    const fwInnerRingGeo = createBeveledRingGeo(0.68, 0.745, 0.16, 0.02, 0.015);
    const fwInnerSpokeGeo = new THREE.BoxGeometry(0.026, 0.38, 0.055);
    const fwMidRingGeo = createBeveledRingGeo(1.13, 1.21, 0.22, 0.024, 0.018);
    const fwMidLugGeo = new THREE.BoxGeometry(0.055, 0.15, 0.18);
    const fwOuterRingGeo = createBeveledRingGeo(1.60, 1.69, 0.26, 0.026, 0.02);
    const fwOuterFinGeo = new THREE.BoxGeometry(0.038, 0.2, 0.2);
    stage4Disposables.push(
      fwInnerRingGeo,
      fwInnerSpokeGeo,
      fwMidRingGeo,
      fwMidLugGeo,
      fwOuterRingGeo,
      fwOuterFinGeo,
    );

    const fwInnerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9A7434'),
      emissive: new THREE.Color('#3D2104'),
      emissiveIntensity: 0.06,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 0.65,
      transparent: true,
      opacity: 0,
    });
    const fwMidMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#12161E'),
      emissive: new THREE.Color('#451A03'),
      emissiveIntensity: 0.06,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 0.6,
      transparent: true,
      opacity: 0,
    });
    const fwOuterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#081C16'),
      emissive: new THREE.Color('#064E3B'),
      emissiveIntensity: 0.08,
      metalness: 0.9,
      roughness: 0.18,
      envMapIntensity: 0.6,
      transparent: true,
      opacity: 0,
    });
    stage4Mats.push(fwInnerMat, fwMidMat, fwOuterMat);

    const fwTier1 = new THREE.Group();
    fwTier1.position.z = 0.16;
    const fwTier1Ring = new THREE.Mesh(fwInnerRingGeo, fwInnerMat);
    fwTier1Ring.renderOrder = 4;
    fwTier1.add(fwTier1Ring);
    for (let k = 0; k < 3; k += 1) {
      const ang = (k / 3) * Math.PI * 2;
      const spoke = new THREE.Mesh(fwInnerSpokeGeo, fwInnerMat);
      spoke.position.set(Math.cos(ang) * 0.49, Math.sin(ang) * 0.49, 0);
      spoke.rotation.z = ang - Math.PI * 0.5;
      spoke.renderOrder = 4;
      fwTier1.add(spoke);
    }
    stage4SystemGroup.add(fwTier1);

    const fwTier2 = new THREE.Group();
    const fwTier2Ring = new THREE.Mesh(fwMidRingGeo, fwMidMat);
    fwTier2Ring.renderOrder = 4;
    fwTier2.add(fwTier2Ring);
    for (let k = 0; k < 4; k += 1) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const lug = new THREE.Mesh(fwMidLugGeo, fwMidMat);
      lug.position.set(Math.cos(ang) * 1.17, Math.sin(ang) * 1.17, 0);
      lug.rotation.z = ang - Math.PI * 0.5;
      lug.renderOrder = 4;
      fwTier2.add(lug);
    }
    stage4SystemGroup.add(fwTier2);

    const fwTier3 = new THREE.Group();
    fwTier3.position.z = -0.18;
    const fwTier3Ring = new THREE.Mesh(fwOuterRingGeo, fwOuterMat);
    fwTier3Ring.renderOrder = 4;
    fwTier3.add(fwTier3Ring);
    for (let k = 0; k < 6; k += 1) {
      const ang = (k / 6) * Math.PI * 2;
      const fin = new THREE.Mesh(fwOuterFinGeo, fwOuterMat);
      fin.position.set(Math.cos(ang) * 1.645, Math.sin(ang) * 1.645, 0);
      fin.rotation.z = ang - Math.PI * 0.5;
      fin.rotation.y = 0.28;
      fin.renderOrder = 4;
      fwTier3.add(fin);
    }
    stage4SystemGroup.add(fwTier3);

    const s4FlywheelTiers = [
      {
        group: fwTier1,
        mat: fwInnerMat,
        startP: 0.08,
        endP: 0.22,
        dir: 1,
        speedMul: 1.35,
        tiltX: -0.22,
        tiltY: 0.18,
      },
      {
        group: fwTier2,
        mat: fwMidMat,
        startP: 0.2,
        endP: 0.34,
        dir: -1,
        speedMul: 0.92,
        tiltX: -0.15,
        tiltY: -0.16,
      },
      {
        group: fwTier3,
        mat: fwOuterMat,
        startP: 0.34,
        endP: 0.48,
        dir: 1,
        speedMul: 0.68,
        tiltX: 0.12,
        tiltY: 0.14,
      },
    ];

    // 7d. 3 delicate step-out curl bridges connecting consecutive loops into one repeating path
    const growBridgeSegs = 40;
    const growStepBridges = [0, 1, 2].map((i) => {
      const inner = growLoopSpecs[i];
      const outer = growLoopSpecs[i + 1];
      const bridgeCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(
            Math.cos(-1.85) * inner.radius,
            Math.sin(-1.85) * inner.radius,
            0,
          ),
          new THREE.Vector3(0, -(inner.radius + outer.radius) * 0.5, 0.04),
          new THREE.Vector3(
            Math.cos(-1.25) * outer.radius,
            Math.sin(-1.25) * outer.radius,
            0,
          ),
        ],
        false,
        'centripetal',
        0.5,
      );
      const geo = new THREE.TubeGeometry(bridgeCurve, growBridgeSegs, 0.013, 12, false);
      stage4Disposables.push(geo);
      const mat = new THREE.ShaderMaterial({
        vertexShader: CONVERSATION_THREAD_VERTEX,
        fragmentShader: GROW_LOOP_FRAGMENT,
        uniforms: {
          uTip: { value: 0 },
          uBaseRadius: { value: 0.013 },
          uJadeMix: { value: (inner.jadeMix + outer.jadeMix) * 0.5 },
          uEnergy: { value: 0.9 },
          uClosed: { value: 0 },
          uFade: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage4Mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      geo.setDrawRange(0, 0);
      stage4SystemGroup.add(mesh);
      return {
        geo,
        mat,
        mesh,
        startP: inner.endP - 0.02,
        endP: outer.startP + 0.02,
      };
    });

    // 7e. 6 faceted 3D tangential feeder crystal sparks spiraling into the flywheel (p4: 0.40 -> 0.60)
    const feederSpecs = [
      { loopIdx: 1, baseAng: 0.22 * Math.PI, jadeMix: 0.35, startP: 0.40, endP: 0.50 },
      { loopIdx: 2, baseAng: 1.16 * Math.PI, jadeMix: 0.58, startP: 0.42, endP: 0.52 },
      { loopIdx: 1, baseAng: 1.38 * Math.PI, jadeMix: 0.42, startP: 0.44, endP: 0.54 },
      { loopIdx: 3, baseAng: 0.08 * Math.PI, jadeMix: 0.85, startP: 0.46, endP: 0.56 },
      { loopIdx: 2, baseAng: 0.66 * Math.PI, jadeMix: 0.64, startP: 0.48, endP: 0.58 },
      { loopIdx: 3, baseAng: 0.92 * Math.PI, jadeMix: 0.88, startP: 0.50, endP: 0.60 },
    ] as const;
    const feederNodeGeo = new THREE.OctahedronGeometry(0.052, 0);
    stage4Disposables.push(feederNodeGeo);
    const feederSegs = 48;
    const feederColorA = new THREE.Color('#FDE68A');
    const feederColorB = new THREE.Color('#34D399');
    const growFeeders = feederSpecs.map((spec) => {
      const host = growLoops[spec.loopIdx];
      const R = host.spec.radius;
      const th = spec.baseAng;
      const entryCurve = new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(
            (R + 0.72) * Math.cos(th - 0.52),
            (R + 0.72) * Math.sin(th - 0.52),
            0.55,
          ),
          new THREE.Vector3(
            (R + 0.24) * Math.cos(th - 0.20),
            (R + 0.24) * Math.sin(th - 0.20),
            0.18,
          ),
          new THREE.Vector3(R * Math.cos(th), R * Math.sin(th), 0),
        ],
        false,
        'centripetal',
        0.5,
      );
      const trailGeo = new THREE.TubeGeometry(entryCurve, feederSegs, 0.013, 12, false);
      stage4Disposables.push(trailGeo);
      const trailMat = new THREE.ShaderMaterial({
        vertexShader: CONVERSATION_THREAD_VERTEX,
        fragmentShader: GROW_LOOP_FRAGMENT,
        uniforms: {
          uTip: { value: 0 },
          uBaseRadius: { value: 0.013 },
          uJadeMix: { value: spec.jadeMix },
          uEnergy: { value: 0.98 },
          uClosed: { value: 0 },
          uFade: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      stage4Mats.push(trailMat);
      const trailMesh = new THREE.Mesh(trailGeo, trailMat);
      trailMesh.renderOrder = 5;
      trailGeo.setDrawRange(0, 0);
      host.group.add(trailMesh);

      const nodeGroup = new THREE.Group();
      nodeGroup.renderOrder = 8;
      nodeGroup.visible = false;
      host.group.add(nodeGroup);
      const tint = feederColorA.clone().lerp(feederColorB, spec.jadeMix);
      const coreMat = new THREE.MeshBasicMaterial({
        color: tint.clone().multiplyScalar(1.38),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      stage4Mats.push(coreMat);
      nodeGroup.add(new THREE.Mesh(feederNodeGeo, coreMat));

      const haloMat = new THREE.SpriteMaterial({
        map: softMoteTex,
        color: tint,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      });
      stage4Mats.push(haloMat);
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(0.145, 0.145, 1);
      nodeGroup.add(halo);

      return {
        spec,
        radius: R,
        entryCurve,
        trailGeo,
        trailMat,
        trailMesh,
        nodeGroup,
        coreMat,
        haloMat,
      };
    });

    // 7f. Leading momentum spark tracing the stem and compounding loops (fades cleanly after Beat 2)
    const growSparkGroup = new THREE.Group();
    growSparkGroup.renderOrder = 9;
    growSparkGroup.visible = false;
    stage4WorldGroup.add(growSparkGroup);
    const growSparkCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 1.05, 0.56),
      transparent: true,
      opacity: 0,
    });
    stage4Mats.push(growSparkCoreMat);
    growSparkGroup.add(new THREE.Mesh(coreBallGeo, growSparkCoreMat));
    const growSparkHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#FBBF24'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage4Mats.push(growSparkHaloMat);
    const growSparkHalo = new THREE.Sprite(growSparkHaloMat);
    growSparkHalo.scale.set(0.24, 0.24, 1);
    growSparkGroup.add(growSparkHalo);

    // 7g. Compressed singularity point (mounted directly on stage4WorldGroup so it does not shrink during collapse!)
    const steadyMarkGroup = new THREE.Group();
    steadyMarkGroup.position.copy(growCenterPos);
    steadyMarkGroup.visible = false;
    stage4WorldGroup.add(steadyMarkGroup);

    const aureoleGeo = new THREE.PlaneGeometry(4.2, 4.2);
    stage4Disposables.push(aureoleGeo);
    const aureoleMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: GROW_AUREOLE_FRAGMENT,
      uniforms: {
        uSettle: { value: 0 },
        uFade: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage4Mats.push(aureoleMat);
    const aureoleMesh = new THREE.Mesh(aureoleGeo, aureoleMat);
    aureoleMesh.position.z = -0.04;
    aureoleMesh.renderOrder = 4;
    steadyMarkGroup.add(aureoleMesh);

    const sealRingGeo = new THREE.TorusGeometry(0.24, 0.012, 14, 72);
    stage4Disposables.push(sealRingGeo);
    const sealRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FDE68A'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stage4Mats.push(sealRingMat);
    const sealRingMesh = new THREE.Mesh(sealRingGeo, sealRingMat);
    sealRingMesh.renderOrder = 7;
    steadyMarkGroup.add(sealRingMesh);

    const markCoreGeo = new THREE.SphereGeometry(0.085, 28, 28);
    stage4Disposables.push(markCoreGeo);
    const markCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.42, 1.18, 0.72),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    stage4Mats.push(markCoreMat);
    const markCoreMesh = new THREE.Mesh(markCoreGeo, markCoreMat);
    markCoreMesh.renderOrder = 8;
    steadyMarkGroup.add(markCoreMesh);

    const markHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#34D399'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    stage4Mats.push(markHaloMat);
    const markHaloSprite = new THREE.Sprite(markHaloMat);
    markHaloSprite.scale.set(0.32, 0.32, 1);
    steadyMarkGroup.add(markHaloSprite);

    // 7h. Closing Sequence — Evolved glossy obsidian bubble door reusing obsidianGeo (NOT added to stage4Disposables!)
    const s4ObsidianDoorGroup = new THREE.Group();
    s4ObsidianDoorGroup.position.copy(growCenterPos);
    s4ObsidianDoorGroup.visible = false;
    stage4WorldGroup.add(s4ObsidianDoorGroup);

    const s4DoorUniforms = {
      uPull: { value: 0 },
      uEvolved: { value: 1 },
      uOpacity: { value: 0 },
    };
    const s4ObsidianMat = new THREE.ShaderMaterial({
      uniforms: s4DoorUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vS4ObsNorm;
        varying vec3 vS4ObsViewDir;
        varying vec3 vS4ObsLocalPos;
        void main() {
          vS4ObsLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vS4ObsViewDir = normalize(-mvPos.xyz);
          vS4ObsNorm = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uPull;
        uniform float uEvolved;
        uniform float uOpacity;
        varying vec3 vS4ObsNorm;
        varying vec3 vS4ObsViewDir;
        varying vec3 vS4ObsLocalPos;
        void main() {
          if (uOpacity < 0.004) discard;
          vec3 N = normalize(vS4ObsNorm);
          vec3 V = normalize(vS4ObsViewDir);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);

          vec3 pCoord = vS4ObsLocalPos;
          float angTwist = uPull * 4.4 * ndotv;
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
          float fineVein = smoothstep(0.36, 0.94, wispA * 0.48 + wispB * 0.34 + wispC * 0.18);
          float velvetShift = smoothstep(0.18, 0.84, 0.52 + pSpiral.y * 0.34 - pSpiral.x * 0.32 + (wispA - 0.5) * 0.28);

          // Deep jet-black liquid obsidian body
          vec3 baseBody = vec3(0.010, 0.011, 0.018);
          // Subtle internal velvet mineral veins evolved to warm amber-orange & deep emerald
          vec3 amberVein = mix(vec3(0.05, 0.018, 0.004), vec3(0.28, 0.10, 0.018), fineVein);
          vec3 jadeVein = mix(vec3(0.006, 0.036, 0.026), vec3(0.035, 0.17, 0.115), fineVein);
          vec3 evolvedInternal = mix(amberVein, jadeVein, velvetShift * 0.54);

          // Vortex singularity doorway opening during scroll-through zoom
          float vortexRadius = 1.0 - ndotv;
          float ringRadius = uPull * 0.72;
          float outerClear = smoothstep(ringRadius - 0.04, ringRadius + 0.16, vortexRadius);
          float outsideSingularity = mix(1.0, outerClear, uPull);

          float ringDist = (vortexRadius - ringRadius) / 0.046;
          float ringBand = exp(-ringDist * ringDist) * smoothstep(0.04, 0.30, uPull);
          vec3 ringLight = mix(vec3(0.95, 0.44, 0.10), vec3(0.18, 0.78, 0.54), 0.32 + 0.38 * wispA);

          // Glossy curved studio glass specular highlights (controlled below bloom blowout)
          vec3 L1 = normalize(vec3(-0.48, 0.62, 0.62));
          vec3 H1 = normalize(L1 + V);
          float specSharp = pow(max(0.0, dot(N, H1)), 96.0) * 0.46;
          float specSoft = pow(max(0.0, dot(N, H1)), 14.0) * 0.07;

          vec3 L2 = normalize(vec3(0.68, -0.35, 0.64));
          vec3 H2 = normalize(L2 + V);
          float specWarm = pow(max(0.0, dot(N, H2)), 42.0) * 0.14;

          // Distinct warm orange-amber Fresnel rim with a whisper of emerald
          float rimEdge = pow(1.0 - ndotv, 4.6);
          float innerGlow = pow(1.0 - ndotv, 2.6) * 0.09;
          vec3 rimTint = mix(vec3(0.96, 0.42, 0.08), vec3(0.18, 0.72, 0.48), 0.24 * velvetShift);
          rimTint = mix(rimTint, vec3(1.0, 0.84, 0.64), rimEdge * 0.24);

          float sheenMask = fineVein * (0.25 + 0.75 * pow(ndotv, 0.9)) * outsideSingularity * uEvolved;
          vec3 col = mix(vec3(0.004, 0.005, 0.008), baseBody, outsideSingularity);
          col += evolvedInternal * sheenMask * 0.62;
          col += (vec3(0.95, 0.97, 1.0) * specSharp + vec3(0.82, 0.88, 0.92) * specSoft + vec3(0.98, 0.56, 0.22) * specWarm) * outsideSingularity;
          col += rimTint * (rimEdge * 0.92 + innerGlow) * outsideSingularity;
          col += ringLight * ringBand * 0.95;

          gl_FragColor = vec4(col, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: true,
    });
    stage4Mats.push(s4ObsidianMat);
    const s4ObsidianDoorMesh = new THREE.Mesh(obsidianGeo, s4ObsidianMat);
    s4ObsidianDoorMesh.renderOrder = 8;
    s4ObsidianDoorGroup.add(s4ObsidianDoorMesh);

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
    const s4SparkVec = new THREE.Vector3();
    const portalEndLookVec = new THREE.Vector3(0, 0, -2.2);
    const overheadStartPos = new THREE.Vector3();
    const pullCenterPos = new THREE.Vector3();
    const breachEntryPos = new THREE.Vector3(0, 0, -0.2);
    const restRimColor = new THREE.Color('#9333EA');
    const pullRimColor = new THREE.Color('#0284C7');
    const starStage1Color = new THREE.Color('#E2F2FF');
    let prevWorldId = 0;

    // 2460vh total spacer: 1500vh Stages 00-02 + 480vh Stage 03 Convert + 480vh Stage 04 Grow (identical pixel speed!)
    const STAGE1_SCROLL_SCALE = 2460 / 1320;
    const STAGE2_END_P = 1500 / 2460;
    const STAGE3_END_P = 1980 / 2460;
    const OPEN_SHARE = 0.303;

    function sampleOrbitAndBreachCamera(
      p1: number,
      p2: number,
      p3: number,
      p4: number,
      inStage2: boolean,
      inStage3: boolean,
      inStage4: boolean,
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
        const passU = Math.max(0, Math.min(1, (p2 - 0.86) / 0.14));
        const passThrough = 0.5 * passU * passU * (3 - passU);
        const startBack = isMobile ? 11.4 : 10.4;
        const viewBack = startBack * (1 - passThrough) - 0.8 * passThrough;

        stage2DwellPosVec.set(
          0,
          gatewayCenterPos.y,
          gatewayCenterPos.z + viewBack,
        );
        stage2DwellLookVec.set(
          0,
          gatewayCenterPos.y,
          gatewayCenterPos.z - 14.8 * passThrough,
        );

        outPos.lerpVectors(stage2ChasePosVec, stage2DwellPosVec, gateHoldBlend);
        outLook.lerpVectors(stage2ChaseLookVec, stage2DwellLookVec, gateHoldBlend);

        return -stage2TanVec.x * 0.12 * (1 - gateHoldBlend);
      }

      // STAGE 03 — CONVERT: 3D three-quarter studio camera arc peaking through hesitation & clarity, returning flush to optical axis by p3 = 0.76
      if (inStage3) {
        const w = Math.min(1, p3 / 0.56);
        const glideOut = 1 - Math.pow(1 - w, 2.8);
        const lockBack = isMobile ? 9.0 : 7.4;
        const camZ = -34.8 + (-52.0 + lockBack - -34.8) * glideOut;
        const exitPass = Math.pow(smoothstep(0.84, 1.0, p3), 1.75);

        const orbitArc = Math.sin(smoothstep(0.06, 0.76, p3) * Math.PI);
        const hesFocus =
          smoothstep(0.20, 0.30, p3) * (1 - smoothstep(0.46, 0.58, p3));
        const camX =
          (isMobile ? 0.92 : 1.55) * orbitArc +
          (isMobile ? 0.18 : 0.32) * hesFocus;
        const camY =
          3.35 + (isMobile ? 0.42 : 0.62) * orbitArc - 0.14 * hesFocus;

        outPos.set(camX, camY, camZ - (lockBack + 3.2) * exitPass);
        outLook.set(
          0.22 * hesFocus,
          3.35 - 0.14 * hesFocus,
          -48.8 + (-52.0 - -48.8) * glideOut - 15.0 * exitPass,
        );
        return 0;
      }

      // STAGE 04 — GROW: Seamless optical-axis entry -> 3/4 flywheel & crystal orbit -> flush center -> obsidian bubble door dive
      if (inStage4) {
        const approachW = easeInOutCubic(Math.min(1, p4 / 0.42));
        const growBack = isMobile ? 9.8 : 7.8;
        const targetZ = -82.0 + growBack;
        const baseCamZ = -55.2 + (targetZ - -55.2) * approachW;

        const orbitArc = Math.sin(smoothstep(0.05, 0.74, p4) * Math.PI);
        const camX = (isMobile ? -1.35 : -2.45) * orbitArc;
        const camY = 3.35 + (isMobile ? 0.68 : 1.05) * orbitArc;

        const diveRaw = Math.max(0, Math.min(1, (p4 - 0.87) / 0.126));
        const diveT = diveRaw * diveRaw * diveRaw;
        const camZ = baseCamZ + (-82.0 + 0.45 - baseCamZ) * diveT;
        const lookZ = -67.0 + (-82.0 - -67.0) * approachW - 3.0 * diveT;

        outPos.set(camX, camY, camZ);
        outLook.set(0, 3.35, lookZ);
        return Math.sin(smoothstep(0.05, 0.74, p4) * Math.PI) * 0.025;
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
        Math.min(1, (p - STAGE2_END_P) / (STAGE3_END_P - STAGE2_END_P)),
      );
      const p4 = Math.max(
        0,
        Math.min(1, (p - STAGE3_END_P) / (1 - STAGE3_END_P)),
      );

      const pullStrength = smoothstep(0.5, 0.59, pOpen);
      vortexUniforms.uPull.value = pullStrength;
      rimCool.color.lerpColors(restRimColor, pullRimColor, pullStrength);

      const accelRaw = Math.max(0, Math.min(1, (pOpen - 0.55) / 0.08));
      const accelEase = accelRaw * accelRaw * accelRaw;
      const bubbleZoomScale = 1 + accelEase * 2.2;
      const obsidianFadeOut = 1 - smoothstep(0.595, 0.635, pOpen);

      const inStage4 = p >= STAGE3_END_P;
      const inStage3 = p >= STAGE2_END_P && !inStage4;
      const inStage2 = p1Raw >= 0.855 && !inStage3 && !inStage4;
      const inUniverse = pOpen >= 0.605 && !inStage2 && !inStage3 && !inStage4;
      const inAnyPostBreach = pOpen >= 0.605;
      const curWorldId = inStage2 || inStage3 || inStage4 ? 2 : inUniverse ? 1 : 0;
      const universeAppear = inAnyPostBreach ? 1 : 0;

      universeWorldGroup.visible = inUniverse;
      stage2WorldGroup.visible = inStage2;
      stage3WorldGroup.visible = inStage3;
      stage4WorldGroup.visible = inStage4;
      starField.visible = !inStage2 && !inStage3 && !inStage4;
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
          const passU2 = Math.max(0, Math.min(1, (p2 - 0.86) / 0.14));
          const exitLin = 0.5 * passU2 * passU2 * (3 - passU2);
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
          stage2SkyMat.uniforms.uPortalWash.value = 0;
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
          // Signal has passed this candidate: it was checked and rejected.
          const passed = ballPosVec.z < cn.group.position.z - 1.5;
          const target = passed ? 1 : 0;
          const cur = cn.mat.uniforms.uRejected.value as number;
          cn.mat.uniforms.uRejected.value =
            cur + (target - cur) * (s.reducedMotion ? 1 : 0.06);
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
        const portalOpen = s.reducedMotion ? 0 : smoothstep(0.855, 0.925, p2);
        const cloudExit = s.reducedMotion ? 1 : 1 - smoothstep(0.9, 0.972, p2);
        const gatePassFade = s.reducedMotion ? 1 : 1 - smoothstep(0.974, 0.995, p2);
        const convertSkyMix = s.reducedMotion
          ? 0
          : smoothstep(0.955, 0.992, p2);
        const portalWash2 = 0;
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
        const passOpen = portalOpen;

        stage2SkyMat.uniforms.uTime.value = elapsedSec;
        stage2SkyMat.uniforms.uAltitude.value = altitude;
        stage2SkyMat.uniforms.uSceneFade.value = 1.0;
        stage2SkyMat.uniforms.uFlash.value = flash;
        stage2SkyMat.uniforms.uEntryBurst.value = entryBurst;
        stage2SkyMat.uniforms.uConvertMix.value = convertSkyMix;
        stage2SkyMat.uniforms.uConvertLock.value = 0;
        stage2SkyMat.uniforms.uGrowMix.value = 0;
        stage2SkyMat.uniforms.uGrowSettle.value = 0;
        stage2SkyMat.uniforms.uPortalWash.value = portalWash2;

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
        gatewayGroup.scale.setScalar(
          isMobile ? 0.8 + 0.2 * smoothstep(0.86, 0.94, p2) : 1.0,
        );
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

        gatewayPortalBackdropMesh.visible = portalOpen > 0.004 && gatewayReveal > 0.006;
        gatewayPortalBackdropMat.uniforms.uPortalOpen.value = portalOpen;
        gatewayPortalBackdropMat.uniforms.uSceneFade.value = gatewayReveal;

        gatewayVeilMat.uniforms.uTime.value = elapsedSec;
        gatewayVeilMat.uniforms.uActivate.value = gatewayActivate;
        gatewayVeilMat.uniforms.uRipple.value = veilRipple;
        gatewayVeilMat.uniforms.uPassOpen.value = passOpen;
        gatewayVeilMat.uniforms.uSceneFade.value = gatewayReveal;

        sunbeamMat.uniforms.uAltitude.value = altitude;
        sunbeamMat.uniforms.uSceneFade.value = gatewayReveal;

        // Hero signal spark cross-fades cleanly into the gateway's Us node as it arrives (p2 = 0.64 -> 0.70)
        stage2SparkGroup.position.copy(stage2SparkVec);
        const s2ArrivalLockout = s.reducedMotion ? 0 : smoothstep(0.64, 0.7, p2);
        const s2DotAlpha = s.reducedMotion
          ? 1
          : s2EnterFade * (1 - s2ArrivalLockout) * (1 - smoothstep(0.92, 0.985, p2));
        stage2SparkGroup.visible = s2DotAlpha > 0.005;
        stage2CoreMat.color.setRGB(
          0.32 + altitude * 1.02,
          1.02 - altitude * 0.14,
          1.55 - altitude * 1.2,
        );
        stage2CoreMat.opacity = s2DotAlpha;
        stage2HaloMat.opacity = s2DotAlpha * 0.58;

        // Focused 3D Fresnel bow-wave cone & harmonic pulse ring oriented along flight tangent during storm climb
        const bowAlpha =
          s.reducedMotion
            ? 0
            : s2DotAlpha * (1 - smoothstep(0.42, 0.58, p2));
        stage2BowGroup.visible = bowAlpha > 0.005;
        if (stage2BowGroup.visible) {
          stage2Curve.getPointAt(Math.min(0.995, stage2RunT + 0.012), s2BowLookTmp);
          stage2BowGroup.lookAt(s2BowLookTmp);
          stage2BowConeMat.uniforms.uTime.value = elapsedSec;
          stage2BowConeMat.uniforms.uOpacity.value = bowAlpha * 0.88;
          stage2BowConeMat.uniforms.uWarmth.value = altitude;
          const ringPulse = (elapsedSec * 1.6) % 1;
          stage2BowRingMesh.position.z = -0.1 - ringPulse * 0.48;
          stage2BowRingMesh.scale.setScalar(0.68 + ringPulse * 0.95);
          stage2BowRingMat.opacity =
            bowAlpha * (1 - ringPulse) * 0.72;
        }

        // 3D Storm-Static Interference Canopy that drowns noise and parts open around the hero signal
        const staticCanopyFade =
          s.reducedMotion
            ? 0
            : s2EnterFade * (1 - smoothstep(0.28, 0.37, p2)) * cloudExit;
        stage2StaticCanopyMesh.visible = staticCanopyFade > 0.005;
        if (stage2StaticCanopyMesh.visible) {
          stage2StaticCanopyMat.uniforms.uTime.value = elapsedSec;
          (stage2StaticCanopyMat.uniforms.uSignalPos.value as THREE.Vector3).copy(
            stage2SparkVec,
          );
          stage2StaticCanopyMat.uniforms.uFade.value = staticCanopyFade;
        }

        const s2Draw = Math.floor(stage2RunT * stage2Segs);
        stage2RibbonGeo.setDrawRange(0, s2Draw * 24 * 6);
        stage2RibbonMat.uniforms.uTip.value = stage2RunT;
        stage2RibbonMat.uniforms.uWarmth.value = altitude * 0.92;
        stage2RibbonMat.uniforms.uTime.value = elapsedSec;
        stage2RibbonMat.uniforms.uFade.value = s2EnterFade * cloudExit;
        stage2RibbonMesh.visible =
          stage2RunT > 0.004 && s2EnterFade * cloudExit > 0.02;

        // Act 1: 18 Forward-Flying Crimson Generic Outreach Streams (10 on mobile) slamming into storm static & scattering
        const activeDeflectedCount = isMobile ? 10 : stage2DeflectedTrails.length;
        stage2DeflectedGroup.visible = !s.reducedMotion && p2 < 0.44;
        if (stage2DeflectedGroup.visible) {
          for (let i = 0; i < stage2DeflectedTrails.length; i += 1) {
            const dtItem = stage2DeflectedTrails[i];
            if (i >= activeDeflectedCount) {
              dtItem.mesh.visible = false;
              dtItem.head.visible = false;
              dtItem.impactRing.visible = false;
              continue;
            }
            const tip = smoothstep(dtItem.startP, dtItem.endP, p2);
            const trailFade =
              s2EnterFade *
              (1 - smoothstep(dtItem.endP - 0.01, dtItem.endP + 0.08, p2)) *
              (1 - smoothstep(0.32, 0.41, p2));

            const drawSegs = Math.floor(tip * DEFLECT_SEGS);
            dtItem.geo.setDrawRange(0, drawSegs * DEFLECT_RADIAL * 6);
            dtItem.mat.uniforms.uTip.value = tip;
            dtItem.mat.uniforms.uTime.value = elapsedSec;
            dtItem.mat.uniforms.uFade.value = trailFade;
            dtItem.mesh.visible = tip > 0.005 && trailFade > 0.005;

            const headAlive =
              smoothstep(0.02, 0.1, tip) *
              (1 - smoothstep(0.66, 0.96, tip)) *
              trailFade;
            dtItem.head.visible = headAlive > 0.005;
            if (dtItem.head.visible) {
              dtItem.curve.getPointAt(Math.min(0.995, tip), s2DeflectTmp);
              dtItem.head.position.copy(s2DeflectTmp);
              dtItem.headMat.opacity = 0.85 * headAlive;
            }

            // Crisp crimson impact rejection ripple as each noise stream hits its deflection knee (tip ~ 0.28 -> 0.70)
            const hitProg = Math.max(0, Math.min(1, (tip - 0.28) / 0.42));
            const hitAlpha =
              Math.sin(hitProg * Math.PI) *
              (1 - hitProg * 0.45) *
              trailFade;
            dtItem.impactRing.visible = hitProg > 0.01 && hitProg < 0.99 && hitAlpha > 0.006;
            if (dtItem.impactRing.visible) {
              dtItem.impactRing.scale.setScalar(0.55 + hitProg * 2.2);
              dtItem.impactMat.opacity = hitAlpha * 0.52;
            }
          }
        }

        // Act 3: Inside Glass Gateway — Us arrives (cyan), harmonic bridge connects, dormant Buyer wakes (warm gold)
        const duetExit = (1 - smoothstep(0.89, 0.95, p2)) * gatewayReveal;
        const duetShow = !s.reducedMotion && p2 > 0.5 && duetExit > 0.006;
        gatewayDuetGroup.visible = duetShow;
        if (duetShow) {
          const usArrive = smoothstep(0.63, 0.69, p2) * duetExit;
          const bridgeTip = smoothstep(0.67, 0.76, p2);
          const buyerWake = easeInOutCubic(smoothstep(0.73, 0.81, p2));
          const buyerBreath = 1 + Math.sin(elapsedSec * 2.8) * 0.06 * buyerWake;

          duetUsCoreMat.opacity = usArrive;
          duetUsHaloMat.opacity = usArrive * 0.72;
          duetUsHalo.scale.setScalar(0.24 + 0.04 * buyerWake);

          const dormantFade = smoothstep(0.52, 0.58, p2) * duetExit;
          duetBuyerCoreMat.color.setRGB(
            0.42 + (1.38 - 0.42) * buyerWake,
            0.26 + (0.92 - 0.26) * buyerWake,
            0.09 + (0.3 - 0.09) * buyerWake,
          );
          duetBuyerCoreMat.opacity = (0.24 + 0.76 * buyerWake) * dormantFade;
          duetBuyerHaloMat.opacity = (0.18 + 0.68 * buyerWake) * dormantFade;
          duetBuyerHalo.scale.setScalar((0.13 + 0.17 * buyerWake) * buyerBreath);

          const bridgeDraw = Math.floor(bridgeTip * DUET_BRIDGE_SEGS);
          duetBridgeGeo.setDrawRange(0, bridgeDraw * DUET_BRIDGE_RADIAL * 6);
          duetBridgeMat.uniforms.uTip.value = bridgeTip;
          duetBridgeMat.uniforms.uWarmth.value = buyerWake;
          duetBridgeMat.uniforms.uTime.value = elapsedSec;
          duetBridgeMat.uniforms.uFade.value = duetExit * smoothstep(0.66, 0.7, p2);
          duetBridgeMesh.visible = bridgeTip > 0.008 && duetExit > 0.01;
        }
      }

      // Stage 03 Convert (v3 gyro-spinning dual golden timepiece rings, architectural reflection floor, 2 signals & smooth hesitating watch mechanism)
      if (stage3WorldGroup.visible) {
        const effP3 = p3;
        const s3EnterFade = smoothstep(0.008, 0.13, effP3);
        const s3ExitFade = 1 - smoothstep(0.93, 0.996, effP3);
        const s3Vis = s3EnterFade * s3ExitFade;

        const clearProg = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.35, 0.56, effP3));
        const lockFlash = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.54, 0.72, effP3));
        const slotSettle = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.52, 0.70, effP3));
        const lockRipple = Math.max(0, Math.min(1, (effP3 - 0.58) / 0.22));
        const s3PassOpen = smoothstep(0.84, 0.95, effP3);

        stage2SkyMesh.visible = true;
        stage2SkyMesh.renderOrder = -100;
        stage2SkyMat.uniforms.uTime.value = elapsedSec;
        stage2SkyMat.uniforms.uAltitude.value = 1;
        stage2SkyMat.uniforms.uConvertMix.value = 1;
        stage2SkyMat.uniforms.uConvertLock.value = lockFlash;
        stage2SkyMat.uniforms.uGrowMix.value = 0;
        stage2SkyMat.uniforms.uGrowSettle.value = 0;
        stage2SkyMat.uniforms.uPortalWash.value = 0;
        stage2SkyMat.uniforms.uSceneFade.value = 1.0;
        s.stage2Altitude = 1;

        convertFloorMat.uniforms.uLock.value = lockFlash;
        convertFloorMat.uniforms.uSceneFade.value = s3Vis;
        stage3SunbeamMat.uniforms.uSceneFade.value = 0.46 * s3Vis;
        stage3DustMat.opacity = 0.26 * s3Vis;
        if (!s.reducedMotion) {
          const s3DustAttr = stage3DustGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < s3DustCount; i += 1) {
            s3DustAttr.setXY(
              i,
              s3DustBase[i * 3] + Math.sin(elapsedSec * 0.22 + i * 1.3) * 0.16,
              s3DustBase[i * 3 + 1] + Math.cos(elapsedSec * 0.18 + i * 0.9) * 0.18,
            );
          }
          s3DustAttr.needsUpdate = true;
        }

        // Option A: Scale conversation group symmetrically for mobile width (< 640px)
        stage3ConversationGroup.scale.set(
          isMobile ? 0.48 : 1.0,
          isMobile ? 0.48 : 1.0,
          1.0,
        );

        // Beat 1 & 2: Sweeping Foreground-to-Ring Embrace with prominent Buyer reluctance & 3D retreat
        const approachT = easeInOutCubic(smoothstep(0.01, 0.22, effP3));
        const closeT = easeInOutCubic(smoothstep(0.45, 0.58, effP3));
        const hesHoldMask =
          smoothstep(0.20, 0.26, effP3) * (1 - smoothstep(0.45, 0.53, effP3));
        const hesAttempt = s.reducedMotion
          ? 0
          : Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 1.45), 2.0);
        const hesTremble = s.reducedMotion
          ? 0
          : Math.sin(elapsedSec * 13.5) * 0.014 * hesAttempt;
        const buyerHesBreath =
          (-0.11 * hesAttempt + hesTremble) * hesHoldMask;

        const usTip = Math.min(
          1,
          approachT * usHoldU + closeT * (1 - usHoldU),
        );
        const buyerTip = Math.max(
          0,
          Math.min(
            1,
            approachT * buyerHoldU + buyerHesBreath + closeT * (1 - buyerHoldU),
          ),
        );

        const usDraw = Math.floor(usTip * s3StreamSegs);
        const buyerDraw = Math.floor(buyerTip * s3StreamSegs);
        const sparkHandoff = (1 - smoothstep(0.54, 0.58, effP3)) * s3Vis;

        usRibbonGeo.setDrawRange(0, usDraw * 20 * 6);
        usRibbonMat.uniforms.uTip.value = usTip;
        usRibbonMat.uniforms.uRole.value = 0.0;
        usRibbonMat.uniforms.uHarmonize.value = clearProg;
        usRibbonMat.uniforms.uReluctance.value = 0.0;
        usRibbonMat.uniforms.uFade.value = s3Vis;
        usRibbonMesh.visible = usTip > 0.005 && s3Vis > 0.006;

        usCurve.getPointAt(usTip, s3UsSparkVec);
        usSparkGroup.position.copy(s3UsSparkVec);
        usSparkGroup.visible = sparkHandoff > 0.006;
        usCoreMat.opacity = sparkHandoff;
        usHaloMat.opacity = sparkHandoff * 0.68;

        buyerRibbonGeo.setDrawRange(0, buyerDraw * 20 * 6);
        buyerRibbonMat.uniforms.uTip.value = buyerTip;
        buyerRibbonMat.uniforms.uRole.value = 1.0;
        buyerRibbonMat.uniforms.uHarmonize.value = clearProg;
        buyerRibbonMat.uniforms.uReluctance.value = hesHoldMask;
        buyerRibbonMat.uniforms.uFade.value = s3Vis;
        buyerRibbonMesh.visible = buyerTip > 0.005 && s3Vis > 0.006;

        // Prominent 3D retreat/recoil offset pulling Buyer outward & forward during hesitation
        const retreatWave = 0.62 + 0.38 * hesAttempt;
        const buyerRetreat = hesHoldMask * retreatWave;
        const trembleX = s.reducedMotion
          ? 0
          : Math.sin(elapsedSec * 14.0) * 0.032 * hesHoldMask;
        const trembleY = s.reducedMotion
          ? 0
          : Math.cos(elapsedSec * 11.5) * 0.022 * hesHoldMask;

        buyerCurve.getPointAt(buyerTip, s3BuyerSparkVec);
        s3BuyerSparkVec.x += buyerRetreat * 0.72 + trembleX;
        s3BuyerSparkVec.y += buyerRetreat * -0.18 + trembleY;
        s3BuyerSparkVec.z += buyerRetreat * 0.76;
        buyerSparkGroup.position.copy(s3BuyerSparkVec);
        buyerSparkGroup.visible = sparkHandoff > 0.006;

        // Shift Buyer unmistakably to cool guarded frost-slate during reluctance, warming to amber-gold on clarity
        const coolMix = hesHoldMask * (1 - clearProg * 0.85);
        const warmR = 1.28 + 0.14 * clearProg;
        const warmG = 1.18 - 0.22 * clearProg;
        const warmB = 1.04 - 0.60 * clearProg;
        buyerCoreMat.color.setRGB(
          warmR + (0.68 - warmR) * coolMix,
          warmG + (0.86 - warmG) * coolMix,
          warmB + (1.22 - warmB) * coolMix,
        );
        buyerHaloMat.color.setRGB(
          0.96 + (0.49 - 0.96) * coolMix,
          0.94 + (0.83 - 0.94) * coolMix,
          0.90 + (0.99 - 0.90) * coolMix,
        );
        buyerCoreMat.opacity = sparkHandoff * (0.92 + 0.08 * clearProg);
        buyerHaloMat.opacity =
          sparkHandoff * (0.62 + 0.16 * coolMix) *
          (s.reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(elapsedSec * 8.0) * hesHoldMask);

        // 3D Fresnel glass-barrier shell & 3-axis counter-rotating tension rings that expand & dissolve as doubt clears
        const dissolveT = smoothstep(0.45, 0.60, effP3);
        const shieldShow =
          smoothstep(0.19, 0.25, effP3) * (1 - dissolveT) * sparkHandoff;
        const shieldAlpha = shieldShow * (0.56 + 0.34 * hesAttempt);
        buyerShieldGroup.visible = shieldAlpha > 0.006;
        if (buyerShieldGroup.visible) {
          const expandScale =
            (0.95 + 0.13 * hesAttempt) * (1 + dissolveT * 1.35);
          const spinMul = s.reducedMotion ? 0 : 1;
          buyerShieldGroup.scale.setScalar(expandScale);
          buyerShieldShellMat.uniforms.uAlpha.value = shieldAlpha * 0.85;
          buyerShieldShellMat.uniforms.uTime.value = elapsedSec;
          buyerShieldRingAMat.opacity = shieldAlpha * 0.78;
          buyerShieldRingBMat.opacity = shieldAlpha * 0.54;
          buyerShieldRingCMat.opacity = shieldAlpha * 0.42;
          buyerShieldRingA.rotation.set(
            0.62 + elapsedSec * 1.35 * spinMul,
            -0.55 + elapsedSec * 0.8 * spinMul,
            0.35,
          );
          buyerShieldRingB.rotation.set(
            -0.48 - elapsedSec * 1.05 * spinMul,
            0.72 - elapsedSec * 1.8 * spinMul,
            -0.25,
          );
          buyerShieldRingC.rotation.set(
            1.15 - elapsedSec * 0.9 * spinMul,
            0.25 + elapsedSec * 1.55 * spinMul,
            0.85,
          );
        }

        // 3 tip-to-tip 3D bowed orbital reply pulses
        for (let i = 0; i < exchangeArcs.length; i += 1) {
          const arc = exchangeArcs[i];
          const prog = ((effP3 - arc.startP) / (arc.endP - arc.startP)) * 1.34;
          const active = prog > 0.002 && prog < 1.36 && s3Vis > 0.006;
          arc.mesh.visible = active;
          arc.mat.uniforms.uProgress.value = prog;
          arc.mat.uniforms.uFade.value = s3Vis;
        }

        // 1 slow gyro turn driven strictly by scroll (p3: 0.0 -> 0.38) + subtle hesitation tilt, settling flush at lock!
        const ringVis = s3Vis;
        stage3LockGroup.visible = ringVis > 0.005;
        const ringScale = (isMobile ? 0.48 : 1.0) * (0.92 + 0.08 * s3EnterFade);
        stage3LockGroup.scale.setScalar(ringScale);

        const spinPhase = s.reducedMotion
          ? 0
          : 1 - easeInOutCubic(smoothstep(0.0, 0.38, effP3));
        const hesTilt = s.reducedMotion
          ? 0
          : Math.sin(elapsedSec * 4.5) * 0.045 * hesHoldMask;

        outerLockGroup.rotation.set(
          0.26 * Math.sin(spinPhase * Math.PI) + hesTilt * 0.55,
          Math.PI * 2.0 * spinPhase - hesTilt * 0.65,
          hesTilt,
        );
        innerLockGroup.rotation.set(
          -0.22 * spinPhase - hesTilt * 0.5,
          -0.88 * spinPhase + hesTilt * 0.5,
          -hesTilt * 0.7,
        );
        // 3rd tilted orbital gimbal ring settles smoothly flush into the timepiece as clarity locks
        const gimbalUnsettled = 1 - clearProg;
        gimbalRingGroup.rotation.set(
          0.58 * gimbalUnsettled + hesTilt * 0.85,
          -0.42 * gimbalUnsettled + (s.reducedMotion ? 0 : elapsedSec * 0.35 * gimbalUnsettled),
          0.18 * gimbalUnsettled,
        );
        gimbalMat.opacity = (0.58 + 0.42 * lockFlash) * ringVis;
        gimbalMat.emissiveIntensity = 0.24 + 0.58 * lockFlash;

        outerLockMat.uniforms.uActivate.value = lockFlash;
        outerLockMat.uniforms.uTime.value = elapsedSec;
        outerLockMat.uniforms.uSceneFade.value = ringVis;
        innerLockMat.uniforms.uActivate.value = lockFlash;
        innerLockMat.uniforms.uTime.value = elapsedSec;
        innerLockMat.uniforms.uSceneFade.value = ringVis;

        innerGoldTrimMat.opacity = (0.30 + 0.44 * lockFlash) * ringVis;
        dialPlateMat.opacity = 0.94 * ringVis;
        chapterBezelMat.opacity = (0.72 + 0.28 * lockFlash) * ringVis;
        chapterBezelMat.emissiveIntensity = 0.2 + 0.48 * lockFlash;
        normalTickMat.opacity = (0.55 + 0.40 * lockFlash) * ringVis;
        normalTickMat.emissiveIntensity = 0.18 + 0.42 * lockFlash;
        bookedTickMat.opacity = (0.72 + 0.28 * lockFlash) * ringVis;
        bookedTickMat.emissiveIntensity = 0.42 + 0.95 * lockFlash;

        bookedSlotGroup.rotation.z = (1 - slotSettle) * -0.62;
        bookedArcMat.opacity =
          smoothstep(0.48, 0.62, effP3) * (0.45 + 0.55 * lockFlash) * ringVis;
        bookedSectorMat.opacity =
          smoothstep(0.52, 0.68, effP3) * 0.28 * lockFlash * ringVis;

        lockVeilMat.uniforms.uTime.value = elapsedSec;
        lockVeilMat.uniforms.uActivate.value = lockFlash;
        lockVeilMat.uniforms.uRipple.value = lockRipple;
        lockVeilMat.uniforms.uPassOpen.value = s3PassOpen;
        lockVeilMat.uniforms.uSceneFade.value = ringVis;

        // Convex smoked-glass crystal dome + sculpted metallic 3D watch hands visibly straining & slipping back until 2:00 lock
        smokedLensMat.uniforms.uTime.value = elapsedSec;
        smokedLensMat.uniforms.uClear.value = clearProg;
        smokedLensMat.uniforms.uSceneFade.value = s3Vis;
        smokedLensMesh.visible = clearProg < 0.995 && s3Vis > 0.005;

        const hesAmp = s.reducedMotion
          ? 0
          : 1 - easeInOutCubic(smoothstep(0.45, 0.59, effP3));
        const dialPartFade = (1 - smoothstep(0.81, 0.90, effP3)) * s3Vis;
        const reachWave = 0.5 + 0.5 * Math.sin(elapsedSec * 1.15 - 0.5);
        const pausePull = 0.68 - 0.48 * Math.pow(reachWave, 1.45);
        const tickSlip = s.reducedMotion
          ? 0
          : (Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 1.45 + 0.6), 2.4) * -0.34 +
              Math.sin(elapsedSec * 14.0) * 0.024) *
            hesHoldMask;
        const hourHesOffset = pausePull * hesAmp + tickSlip * 0.58;
        const minHesOffset =
          (-0.88 + 0.62 * Math.pow(reachWave, 1.35)) * hesAmp + tickSlip;

        hourHandGroup.rotation.z = -Math.PI / 3 + hourHesOffset;
        minuteHandGroup.rotation.z = minHesOffset;

        spindleRingMat.opacity = (0.78 + 0.22 * lockFlash) * dialPartFade;
        spindleRingMat.emissiveIntensity = 0.28 + 0.52 * lockFlash;
        hourHandMat.opacity = (0.88 + 0.12 * lockFlash) * dialPartFade;
        hourHandMat.emissiveIntensity = 0.34 + 0.68 * lockFlash;
        minuteHandMat.opacity = (0.86 + 0.14 * lockFlash) * dialPartFade;
        minuteHandMat.emissiveIntensity = 0.28 + 0.58 * lockFlash;
        centerJewelMat.opacity = (0.9 + 0.1 * lockFlash) * dialPartFade;
        centerJewelMat.emissiveIntensity = 0.52 + 0.85 * lockFlash;

        // Beat 4 fused steady golden-white beam shooting forward along -Z seamlessly into Stage 04
        const fusedTip = easeInOutCubic(smoothstep(0.56, 0.97, effP3));
        const fusedDraw = Math.floor(fusedTip * fusedSegs);
        const fusedFade = smoothstep(0.54, 0.57, effP3);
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

      // Stage 04 Grow (3D Kinetic Flywheel + Obsidian-to-Emerald Crystal -> Collapse to Singularity -> Evolved Obsidian Bubble Door)
      if (stage4WorldGroup.visible) {
        const s4ExitFade = 1 - smoothstep(0.945, 0.996, p4);
        const growMix = easeInOutCubic(smoothstep(0.10, 0.56, p4));
        const settleT = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.68, 0.84, p4));
        const momentumProg = s.reducedMotion
          ? 1
          : smoothstep(0.08, 0.62, p4);
        const collapseT = s.reducedMotion
          ? 0
          : easeInOutCubic(smoothstep(0.64, 0.76, p4));
        const reformT = s.reducedMotion
          ? 1
          : easeInOutCubic(smoothstep(0.75, 0.87, p4));
        const doorDiveRaw = s.reducedMotion
          ? 0
          : Math.max(0, Math.min(1, (p4 - 0.87) / 0.125));
        const doorDiveEase = doorDiveRaw * doorDiveRaw * doorDiveRaw;
        const doorFadeOut = 1 - smoothstep(0.95, 0.996, p4);

        stage2SkyMesh.visible = true;
        stage2SkyMesh.renderOrder = -100;
        stage2SkyMat.uniforms.uTime.value = elapsedSec;
        stage2SkyMat.uniforms.uAltitude.value = 1;
        stage2SkyMat.uniforms.uConvertMix.value = 1;
        stage2SkyMat.uniforms.uConvertLock.value = 1;
        stage2SkyMat.uniforms.uGrowMix.value = growMix * (1 - 0.45 * reformT);
        stage2SkyMat.uniforms.uGrowSettle.value = settleT;
        stage2SkyMat.uniforms.uPortalWash.value = 0;
        stage2SkyMat.uniforms.uSceneFade.value = s4ExitFade;
        s.stage2Altitude = 1;

        // Grazing rim lights stay restrained during flywheel growth and dim as the custom-shader obsidian bubble emerges
        s4AmberRimLight.intensity = 0.65 * (1 - 0.65 * reformT) * s4ExitFade;
        s4KeyLight.intensity = 1.15 * (1 - 0.75 * reformT) * s4ExitFade;
        s4JadeLight.intensity = 0.85 * (1 - 0.75 * reformT) * s4ExitFade;

        stage4DustMat.opacity = 0.24 * s4ExitFade * (1 - 0.4 * reformT);
        if (!s.reducedMotion) {
          const s4DustAttr = stage4DustGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < s4DustCount; i += 1) {
            const by = s4DustBase[i * 3 + 1] + ((elapsedSec * 0.08 + i * 0.37) % 1.4) - 0.7;
            s4DustAttr.setXY(
              i,
              s4DustBase[i * 3] + Math.sin(elapsedSec * 0.24 + i * 1.1) * 0.14,
              by,
            );
          }
          s4DustAttr.needsUpdate = true;
        }

        const baseSysScale = isMobile ? 0.62 : 1.0;
        const sysScale = baseSysScale * Math.max(0.001, 1 - collapseT * 0.985);
        stage4SystemGroup.visible = collapseT < 0.992 && s4ExitFade > 0.005;
        stage4SystemGroup.scale.setScalar(sysScale);
        stage4SystemGroup.rotation.z = collapseT * Math.PI * 1.4;
        stage4SystemGroup.updateMatrixWorld(true);

        // Phase 1: incoming unbroken stem continuing Stage 03's steady beam into Loop 0
        const stemProg = easeInOutCubic(smoothstep(0.0, 0.09, p4));
        const s4StemTip = s4StemHoldU + (1 - s4StemHoldU) * stemProg;
        const s4StemFade = (1 - smoothstep(0.14, 0.24, p4)) * s4ExitFade;
        const stemDraw = Math.floor(s4StemTip * s4StemSegs);
        s4StemGeo.setDrawRange(0, stemDraw * 20 * 6);
        s4StemMat.uniforms.uTip.value = s4StemTip;
        s4StemMat.uniforms.uTime.value = elapsedSec;
        s4StemMat.uniforms.uFade.value = s4StemFade;
        s4StemMesh.visible = s4StemTip > 0.005 && s4StemFade > 0.005;

        // Phase 1: 4 widening, brightening compounding loops
        const sysVis = (1 - smoothstep(0.90, 0.995, collapseT)) * s4ExitFade;
        for (let i = 0; i < growLoops.length; i += 1) {
          const loop = growLoops[i];
          const loopTip = easeInOutCubic(
            smoothstep(loop.spec.startP, loop.spec.endP, p4),
          );
          const loopDraw = Math.floor(loopTip * growLoopSegs);
          const closed = smoothstep(0.97, 0.998, loopTip);
          const compoundLift =
            1 +
            0.16 * smoothstep(loop.spec.endP, 0.64, p4) +
            0.2 * collapseT;

          loop.geo.setDrawRange(0, loopDraw * 18 * 6);
          loop.mat.uniforms.uTip.value = loopTip;
          loop.mat.uniforms.uClosed.value = closed;
          loop.mat.uniforms.uEnergy.value = loop.spec.baseEnergy * compoundLift;
          loop.mat.uniforms.uFade.value = sysVis;
          loop.mesh.visible = loopTip > 0.004 && sysVis > 0.005;

          const tiltKeep = 1 - collapseT;
          loop.group.rotation.set(
            loop.spec.tiltX * tiltKeep,
            loop.spec.tiltY * tiltKeep,
            s.reducedMotion
              ? 0
              : (elapsedSec * (0.06 - i * 0.009) + momentumProg * 0.55) * (1 - collapseT * 0.5),
          );
        }

        // Phase 1: 3-tier beveled kinetic flywheel spinning with compounding momentum
        const flywheelSpeed = 0.22 + 0.85 * momentumProg;
        const spinActive = s.reducedMotion ? 0 : 1;
        for (let i = 0; i < s4FlywheelTiers.length; i += 1) {
          const tier = s4FlywheelTiers[i];
          const tierIn = easeInOutCubic(smoothstep(tier.startP, tier.endP, p4));
          const tierOp = tierIn * sysVis;
          tier.group.visible = tierOp > 0.005;
          if (!tier.group.visible) continue;
          tier.group.scale.setScalar(0.84 + 0.16 * tierIn);
          const tiltKeep = 1 - collapseT;
          tier.group.rotation.set(
            tier.tiltX * tiltKeep,
            tier.tiltY * tiltKeep,
            (elapsedSec * flywheelSpeed * tier.speedMul * spinActive +
              momentumProg * 2.2 * tier.speedMul) *
              tier.dir,
          );
          tier.mat.opacity = tierOp * (i === 0 ? 0.94 : i === 1 ? 0.9 : 0.88);
          tier.mat.emissiveIntensity =
            (i === 0 ? 0.05 : i === 1 ? 0.05 : 0.07) +
            0.09 * momentumProg +
            0.16 * collapseT;
        }

        // Phase 1: Central obsidian seed + 12 nucleating obsidian-emerald/amber crystal shards
        const seedIn = easeInOutCubic(smoothstep(0.06, 0.18, p4));
        const seedOp = seedIn * sysVis;
        s4SeedMesh.visible = seedOp > 0.005;
        s4SeedMesh.scale.setScalar(0.18 + 0.82 * seedIn + 0.08 * momentumProg);
        s4SeedMat.opacity = seedOp * 0.96;
        s4SeedMat.emissiveIntensity = 0.05 + 0.12 * momentumProg + 0.25 * collapseT;
        if (!s.reducedMotion) {
          s4CrystalGroup.rotation.set(
            Math.sin(elapsedSec * 0.45) * 0.18 * (1 - collapseT),
            elapsedSec * 0.38 + momentumProg * 1.1,
            elapsedSec * 0.12,
          );
        }

        let maxAmberShard = 0;
        let maxEmeraldShard = 0;
        for (let i = 0; i < s4CrystalShards.length; i += 1) {
          const sh = s4CrystalShards[i];
          const growT = easeInOutCubic(
            smoothstep(sh.startP, sh.startP + 0.12, p4),
          );
          sh.mesh.visible = growT > 0.006 && sysVis > 0.005;
          if (!sh.mesh.visible) continue;
          sh.mesh.scale.setScalar(0.001 + 0.999 * growT);
          sh.mesh.position.y = sh.baseDist * (0.55 + 0.45 * growT);
          if (sh.isEmerald) {
            if (growT > maxEmeraldShard) maxEmeraldShard = growT;
          } else if (growT > maxAmberShard) {
            maxAmberShard = growT;
          }
        }
        s4ShardAmberMat.opacity = maxAmberShard * sysVis * 0.96;
        s4ShardEmeraldMat.opacity = maxEmeraldShard * sysVis * 0.96;
        s4ShardAmberMat.emissiveIntensity = 0.08 + 0.11 * momentumProg;
        s4ShardEmeraldMat.emissiveIntensity = 0.09 + 0.13 * momentumProg;

        // 3 delicate step-out curl bridges connecting each pass into the next
        for (let i = 0; i < growStepBridges.length; i += 1) {
          const br = growStepBridges[i];
          const brTip = easeInOutCubic(smoothstep(br.startP, br.endP, p4));
          const brDraw = Math.floor(brTip * growBridgeSegs);
          const brAlpha =
            (1 - 0.78 * smoothstep(br.endP, br.endP + 0.14, p4)) * sysVis;
          br.geo.setDrawRange(0, brDraw * 12 * 6);
          br.mat.uniforms.uTip.value = brTip;
          br.mat.uniforms.uFade.value = brAlpha;
          br.mesh.visible = brTip > 0.005 && brAlpha > 0.005;
        }

        // 6 faceted 3D tangential feeder crystal sparks spiraling into the flywheel
        for (let k = 0; k < growFeeders.length; k += 1) {
          const f = growFeeders[k];
          const joinT = easeInOutCubic(
            smoothstep(f.spec.startP, f.spec.endP, p4),
          );
          if (joinT <= 0.004 || sysVis <= 0.005) {
            f.trailMesh.visible = false;
            f.nodeGroup.visible = false;
            continue;
          }

          const trailOp = Math.sin(joinT * Math.PI) * 0.82 * sysVis;
          const trailDraw = Math.floor(joinT * feederSegs);
          f.trailGeo.setDrawRange(0, trailDraw * 12 * 6);
          f.trailMat.uniforms.uTip.value = joinT;
          f.trailMat.uniforms.uFade.value = trailOp;
          f.trailMesh.visible = joinT < 0.996 && trailOp > 0.005;

          if (joinT < 0.999) {
            f.entryCurve.getPointAt(joinT, s4SparkVec);
            f.nodeGroup.position.copy(s4SparkVec);
          } else {
            const postDockCarry =
              smoothstep(f.spec.endP, 0.72, p4) * 0.75;
            const ang = f.spec.baseAng + postDockCarry;
            f.nodeGroup.position.set(
              Math.cos(ang) * f.radius,
              Math.sin(ang) * f.radius,
              0,
            );
          }
          if (!s.reducedMotion) {
            f.nodeGroup.rotation.set(elapsedSec * 1.4 + k, elapsedSec * 1.8, 0);
          }

          const nodeAlpha = smoothstep(0.0, 0.25, joinT) * sysVis;
          f.nodeGroup.visible = nodeAlpha > 0.005;
          f.coreMat.opacity = nodeAlpha * (0.88 + 0.12 * momentumProg);
          f.haloMat.opacity = nodeAlpha * (0.6 + 0.16 * momentumProg);
        }

        // Leading momentum spark riding seamlessly from Stage 03's exit through Loop 0 -> Loop 3
        const sparkFade = (1 - smoothstep(0.48, 0.54, p4)) * sysVis;
        growSparkGroup.visible = sparkFade > 0.005;
        if (growSparkGroup.visible) {
          stage4SystemGroup.updateMatrixWorld(true);
          let jadeAmt = 0;
          if (p4 < 0.085) {
            s4StemCurve.getPointAt(s4StemTip, s4SparkVec);
            jadeAmt = 0;
          } else {
            let chosen = growLoops[growLoops.length - 1];
            for (let i = 0; i < growLoops.length; i += 1) {
              const cand = growLoops[i];
              if (p4 <= cand.spec.endP || i === growLoops.length - 1) {
                chosen = cand;
                break;
              }
            }
            const lt = easeInOutCubic(
              smoothstep(chosen.spec.startP, chosen.spec.endP, p4),
            );
            chosen.curve.getPointAt(lt, s4SparkVec);
            chosen.group.localToWorld(s4SparkVec);
            jadeAmt = chosen.spec.jadeMix;
          }
          growSparkGroup.position.copy(s4SparkVec);
          growSparkCoreMat.color.setRGB(
            1.45 - 0.83 * jadeAmt,
            1.05 + 0.31 * jadeAmt,
            0.56 + 0.42 * jadeAmt,
          );
          growSparkHaloMat.color
            .copy(feederColorA)
            .lerp(feederColorB, jadeAmt);
          growSparkCoreMat.opacity = sparkFade;
          growSparkHaloMat.opacity = sparkFade * 0.64;
        }

        // Phase 2: Compressed singularity point igniting at (0, 3.35, -82) right before the obsidian bubble blooms
        const singIn = easeInOutCubic(smoothstep(0.68, 0.76, p4));
        const singOut = 1 - smoothstep(0.76, 0.82, p4);
        const markAppear = singIn * singOut * s4ExitFade;
        steadyMarkGroup.visible = markAppear > 0.005;
        steadyMarkGroup.scale.setScalar(0.7 + 0.45 * singIn);
        aureoleMat.uniforms.uSettle.value = markAppear;
        aureoleMat.uniforms.uFade.value = s4ExitFade;
        sealRingMat.opacity = markAppear * 0.9;
        markCoreMat.opacity = markAppear;
        markHaloMat.opacity = markAppear * 0.78;

        // Phase 3: Re-formed glossy evolved obsidian bubble with warm orange-amber rim & closing vortex door dive
        s4ObsidianDoorGroup.visible = reformT > 0.004 && doorFadeOut > 0.005;
        if (s4ObsidianDoorGroup.visible) {
          const doorScale =
            (isMobile ? 0.68 : 0.8) *
            (0.04 + 0.96 * reformT) *
            (1 + doorDiveEase * 2.55);
          s4ObsidianDoorGroup.scale.setScalar(doorScale);
          if (!s.reducedMotion) {
            s4ObsidianDoorGroup.rotation.set(
              Math.sin(elapsedSec * 0.6) * 0.05,
              elapsedSec * 0.16 + reformT * 1.4,
              0,
            );
          }
          s4DoorUniforms.uPull.value = smoothstep(0.85, 0.96, p4);
          s4DoorUniforms.uOpacity.value = smoothstep(0.75, 0.8, p4) * doorFadeOut;
        }
      }

      if (!inUniverse && !inStage2 && !inStage3 && !inStage4) {
        stage2SkyMesh.visible = false;
        s.stage2Altitude = 0;
      }

      const targetBank = sampleOrbitAndBreachCamera(
        p1,
        p2,
        p3,
        p4,
        inStage2,
        inStage3,
        inStage4,
        runT,
        stage2RunT,
        isMobile,
        camPosVec,
        lookTargetVec,
      );

      // Calm handheld drift during Target orbital callouts, Stage 02 Gateway lock, Stage 03 ring alignment, & Stage 04 steady mark!
      const s1Calm =
        smoothstep(0.56, 0.59, p1) * (1 - smoothstep(0.81, 0.84, p1));
      const s2Calm = inStage2 ? smoothstep(0.7, 0.76, p2) : 0;
      const s3Calm = inStage3
        ? smoothstep(0.56, 0.64, p3) * (1 - smoothstep(0.85, 0.89, p3))
        : 0;
      const s4Calm = inStage4 ? smoothstep(0.72, 0.80, p4) : 0;
      const closeCalm = 1 - Math.max(s1Calm, s2Calm, s3Calm, s4Calm) * 0.85;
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
      stage4Disposables.forEach((g) => g.dispose());
      stage4Mats.forEach((m) => m.dispose());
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
