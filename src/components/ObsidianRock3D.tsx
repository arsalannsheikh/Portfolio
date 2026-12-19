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
 * Watertight, smooth-beveled 3D volcanic-obsidian crescent armor shard / iris blade.
 * jawMode: 'start' highlights u -> 0 tip, 'end' highlights u -> 1 tip, 'inner' highlights inner concave bevel, 'none' = 0.
 */
function buildObsidianShieldShardGeometry(
  startAng: number,
  arcSpan: number,
  innerR: number,
  outerR: number,
  maxThick: number,
  jawMode: 'start' | 'end' | 'inner' | 'none',
): THREE.BufferGeometry {
  const uSegs = 28;
  const vSegs = 20;
  const ringCount = uSegs + 1;
  const totalVerts = ringCount * vSegs + 2;
  const positions = new Float32Array(totalVerts * 3);
  const jaws = new Float32Array(totalVerts);
  const indices: number[] = [];

  const radialMid = 0.5 * (innerR + outerR);
  const radialHalf = 0.5 * (outerR - innerR);

  for (let i = 0; i <= uSegs; i += 1) {
    const uRaw = i / uSegs;
    const uSafe = 0.012 + uRaw * 0.976;
    const ang = startAng + uRaw * arcSpan;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const endProfile = Math.pow(Math.sin(Math.PI * uSafe), 0.36);

    for (let j = 0; j < vSegs; j += 1) {
      const phi = (j / vSegs) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      // Sleek beveled obsidian wing cross-section
      const r = radialMid + cosP * radialHalf * (0.08 + 0.92 * endProfile);
      const z =
        sinP *
        maxThick *
        (0.08 + 0.92 * endProfile) *
        (0.82 + 0.18 * cosP);

      const idx = i * vSegs + j;
      positions[idx * 3] = cosA * r;
      positions[idx * 3 + 1] = sinA * r;
      positions[idx * 3 + 2] = z;

      let jawVal = 0;
      if (jawMode === 'start') {
        jawVal = Math.exp(-uRaw * 4.2);
      } else if (jawMode === 'end') {
        jawVal = Math.exp(-(1.0 - uRaw) * 4.2);
      } else if (jawMode === 'inner') {
        jawVal = Math.pow(Math.max(0, -cosP), 1.6);
      }
      jaws[idx] = jawVal;
    }
  }

  // Smooth sculpted horn apex caps at both ends of the crescent shard
  const capStartIdx = ringCount * vSegs;
  const capStartAng = startAng - 0.014 * arcSpan;
  positions[capStartIdx * 3] = Math.cos(capStartAng) * radialMid;
  positions[capStartIdx * 3 + 1] = Math.sin(capStartAng) * radialMid;
  positions[capStartIdx * 3 + 2] = 0;
  jaws[capStartIdx] = jawMode === 'start' ? 1.0 : jawMode === 'inner' ? 0.5 : 0.0;

  const capEndIdx = capStartIdx + 1;
  const capEndAng = startAng + 1.014 * arcSpan;
  positions[capEndIdx * 3] = Math.cos(capEndAng) * radialMid;
  positions[capEndIdx * 3 + 1] = Math.sin(capEndAng) * radialMid;
  positions[capEndIdx * 3 + 2] = 0;
  jaws[capEndIdx] = jawMode === 'end' ? 1.0 : jawMode === 'inner' ? 0.5 : 0.0;

  for (let i = 0; i < uSegs; i += 1) {
    for (let j = 0; j < vSegs; j += 1) {
      const jNext = (j + 1) % vSegs;
      const a = i * vSegs + j;
      const b = (i + 1) * vSegs + j;
      const c = (i + 1) * vSegs + jNext;
      const d = i * vSegs + jNext;
      indices.push(a, b, d, b, c, d);
    }
  }

  for (let j = 0; j < vSegs; j += 1) {
    const jNext = (j + 1) % vSegs;
    indices.push(capStartIdx, jNext, j);
    const lastRing = uSegs * vSegs;
    indices.push(capEndIdx, lastRing + j, lastRing + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aJaw', new THREE.BufferAttribute(jaws, 1));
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
    col *= envelope;
    col += (hash21(uv * 1024.0 + fract(uTime)) - 0.5) * 0.0003 * envelope;

    gl_FragColor = vec4(max(col, vec3(0.0)), envelope);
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
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = length(vViewDir);
    // Smooth dark-void horizon cutoff at 25.5 units:
    // - eliminates the 140+ distant black pepper specks clumped in the center vanishing point!
    // - rim & specular fade to 0 BEFORE alpha fades (13.5..19.5 vs 19.0..25.5), so distant stones NEVER look like white/transparent bubbles!
    float fadeAlpha = 1.0 - smoothstep(19.0, 25.5, viewDist);
    if (fadeAlpha < 0.008) discard;
    float lightFade = 1.0 - smoothstep(13.5, 19.5, viewDist);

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
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = length(vViewDir);
    float fadeAlpha = 1.0 - smoothstep(21.0, 28.0, viewDist);
    if (fadeAlpha < 0.008) discard;
    float lightFade = 1.0 - smoothstep(16.0, 22.0, viewDist);

    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 3.6);
    float razorRim = pow(1.0 - ndotv, 6.4);
    vec3 topKey = normalize(vec3(-0.42, 0.76, 0.48));
    float spec = pow(max(dot(reflect(-topKey, N), V), 0.0), 84.0);
    float upperSheen = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    // Brief optical cyan scan wave sweeping across the dark stone as the signal probes & passes it
    float scanBand = exp(-pow((vLocalPos.y - uScanY) / 0.18, 2.0)) * uProbe;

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

const STAGE2_SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAwaken;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec2 c = uv - vec2(0.5, 0.50);

    float flowA = sin((uv.x * 3.1 - uv.y * 2.4) + cos(uv.y * 3.0 + uTime * 0.11) * 0.5) * 0.5 + 0.5;
    float flowB = cos((uv.x * 2.6 + uv.y * 3.3) - sin(uv.x * 2.8 - uTime * 0.09) * 0.45) * 0.5 + 0.5;
    float nebula = smoothstep(0.18, 0.92, flowA * 0.55 + flowB * 0.45);

    float envX = smoothstep(0.02, 0.30, uv.x) * smoothstep(0.98, 0.70, uv.x);
    float envY = smoothstep(0.08, 0.36, uv.y) * smoothstep(0.96, 0.68, uv.y);
    float envelope = envX * envY;

    float eclipseHeart = exp(-dot(c * vec2(1.3, 1.4), c * vec2(1.3, 1.4)) * 3.4);
    float r = length(c * vec2(1.25, 1.35));
    float coronaRing = exp(-pow((r - 0.17) / 0.09, 2.0));

    // Distinct Stage 02 Reach atmosphere: deep eclipse twilight indigo-violet + distant solar-amber corona
    vec3 eclipseIndigo = vec3(0.0022, 0.0014, 0.012);
    vec3 twilightViolet = vec3(0.0055, 0.0038, 0.026);
    vec3 solarCorona = vec3(0.014, 0.0052, 0.0012);
    vec3 awakenedGold = vec3(0.032, 0.014, 0.003);
    vec3 awakenedCyan = vec3(0.006, 0.022, 0.038);

    vec3 col =
      eclipseIndigo * (0.35 + 0.65 * nebula) +
      twilightViolet * eclipseHeart * (0.45 + 0.55 * nebula) +
      solarCorona * coronaRing * (0.55 + 0.45 * nebula);
    col += (awakenedGold * coronaRing + awakenedCyan * eclipseHeart * 0.7) * uAwaken;
    col *= envelope;

    gl_FragColor = vec4(max(col, vec3(0.0)), envelope);
  }
`;

const SHIELD_SHARD_VERTEX = /* glsl */ `
  attribute float aJaw;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vJaw;

  void main() {
    vJaw = aJaw;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = -mvPos.xyz;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHIELD_SHARD_FRAGMENT = /* glsl */ `
  uniform float uGapGlow;
  uniform float uAwaken;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vJaw;

  void main() {
    float viewDist = length(vViewDir);
    float fadeAlpha = 1.0 - smoothstep(32.0, 44.0, viewDist);
    if (fadeAlpha < 0.008) discard;
    float lightFade = 1.0 - smoothstep(26.0, 36.0, viewDist);

    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 3.8);
    float razorRim = pow(1.0 - ndotv, 6.6);
    vec3 keyA = normalize(vec3(-0.46, 0.74, 0.48));
    vec3 keyB = normalize(vec3(0.52, -0.44, 0.56));
    float specA = pow(max(dot(reflect(-keyA, N), V), 0.0), 92.0);
    float specB = pow(max(dot(reflect(-keyB, N), V), 0.0), 48.0);
    float upperSheen = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    // Dark glossy eclipse-obsidian armor body
    vec3 bodyCol =
      vec3(0.0005, 0.0005, 0.0022) +
      vec3(0.0024, 0.0022, 0.011) * upperSheen * lightFade;

    vec3 coldEclipseRim = mix(vec3(0.012, 0.016, 0.065), vec3(0.048, 0.09, 0.28), upperSheen);
    vec3 breachPlasma = mix(vec3(0.08, 0.68, 1.0), vec3(1.0, 0.52, 0.08), 0.42 + 0.58 * uAwaken);

    float jawEnergy = clamp(vJaw * (uGapGlow * 1.15 + uAwaken * 0.75), 0.0, 1.35);
    vec3 rimCol = mix(coldEclipseRim, breachPlasma, clamp(jawEnergy, 0.0, 1.0));

    vec3 col =
      bodyCol +
      (rimCol * fresnel * (0.85 + 0.65 * jawEnergy) +
        breachPlasma * razorRim * jawEnergy * 1.15 +
        breachPlasma * vJaw * jawEnergy * 0.16 +
        vec3(0.28, 0.64, 0.98) * specA * 0.72 +
        vec3(0.24, 0.14, 0.06) * specB * (0.35 + 0.55 * uAwaken)) *
        lightFade;

    gl_FragColor = vec4(col, fadeAlpha);
  }
`;

const ATTENTION_CORE_FRAGMENT = /* glsl */ `
  uniform float uAwaken;
  uniform float uExitPortal;
  uniform float uTime;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    float viewDist = distance(cameraPosition, vWorldPos);
    float fadeAlpha = 1.0 - smoothstep(34.0, 46.0, viewDist);
    if (fadeAlpha < 0.008) discard;
    float lightFade = 1.0 - smoothstep(26.0, 38.0, viewDist);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    float fresnel = pow(1.0 - ndotv, 3.4);
    float razorRim = pow(1.0 - ndotv, 6.5);

    vec3 keyCool = normalize(vec3(-0.52, 0.70, 0.48));
    vec3 keyWarm = normalize(vec3(0.48, -0.54, 0.68));
    float specCool = pow(max(dot(reflect(-keyCool, N), V), 0.0), 96.0);
    float specWarm = pow(max(dot(reflect(-keyWarm, N), V), 0.0), 72.0);

    // Internal bioluminescent resonance caustics waking up from the heart of the core when uAwaken -> 1
    vec3 p = vLocalPos * 2.4;
    float waveA = sin(p.x * 2.6 + p.y * 2.2 - uTime * 1.4) * 0.5 + 0.5;
    float waveB = cos(p.y * 2.8 - p.z * 2.4 + uTime * 1.1) * 0.5 + 0.5;
    float caustic = pow(smoothstep(0.22, 0.92, waveA * 0.55 + waveB * 0.45), 1.8);
    float centerHeart = pow(ndotv, 1.65);

    vec3 dormantBody = vec3(0.0006, 0.0006, 0.0024);
    vec3 dormantSheen = vec3(0.005, 0.004, 0.022) * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 solarGold = vec3(1.08, 0.54, 0.08);
    vec3 electricCyan = vec3(0.09, 0.72, 1.05);
    vec3 innerBiolum =
      mix(electricCyan * 0.42, solarGold * 0.85, caustic) *
      (0.35 + 0.85 * centerHeart) *
      uAwaken;

    vec3 dormantRim = vec3(0.022, 0.028, 0.11);
    vec3 awakeRim = mix(electricCyan, solarGold, clamp(-N.y * 0.55 + 0.5, 0.0, 1.0));
    vec3 activeRim = mix(dormantRim, awakeRim, uAwaken);

    vec3 rimLight = activeRim * (fresnel * (0.45 + 0.65 * uAwaken) + razorRim * (0.25 + 1.15 * uAwaken));
    vec3 clearcoat =
      vec3(0.36, 0.82, 1.0) * specCool * (0.6 + 0.5 * uAwaken) +
      solarGold * specWarm * (0.2 + 0.95 * uAwaken);

    // Exit lens iris singularity opening as we dive straight through the awakened Attention Core
    float vortexR = 1.0 - ndotv;
    float portalRad = uExitPortal * 0.82;
    float outsideLens = mix(1.0, smoothstep(portalRad - 0.04, portalRad + 0.14, vortexR), uExitPortal);
    float lensRingDist = (vortexR - portalRad) / 0.048;
    float lensRing = exp(-lensRingDist * lensRingDist) * smoothstep(0.04, 0.32, uExitPortal);
    vec3 lensRingCol = mix(solarGold, electricCyan, 0.5 + 0.5 * sin(uTime * 2.4 + N.y * 3.0)) * 1.65;

    vec3 col =
      (dormantBody + dormantSheen * lightFade + innerBiolum + (rimLight + clearcoat) * lightFade) *
        outsideLens +
      lensRingCol * lensRing;

    gl_FragColor = vec4(col, fadeAlpha);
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

    // Core portal singularity opening when camera finishes its revolutions & dives INSIDE the Target Apache Tear
    float vortexR = 1.0 - ndotv;
    float portalRadius = uPortal * 0.78;
    float outsideCore = mix(1.0, smoothstep(portalRadius - 0.04, portalRadius + 0.14, vortexR), uPortal);
    float portalRingDist = (vortexR - portalRadius) / 0.045;
    float portalRing = exp(-portalRingDist * portalRingDist) * smoothstep(0.05, 0.35, uPortal);
    vec3 portalRingCol = mix(coolRim, goldRim, 0.5 + 0.5 * sin(uTime * 2.0 + N.x * 3.0)) * 1.65;

    vec3 col = (body + (rimRadiance + clearcoatSpec) * lightFade) * outsideCore + portalRingCol * portalRing;

    gl_FragColor = vec4(col, fadeAlpha);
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
    float outerSheath = pow(radial, 1.25);
    float midBody = pow(radial, 2.8);
    float razorCore = pow(radial, 9.5);

    // Intertwined 3D helical energy filaments wrapping around the tube circumference (vUv.y * 2*PI)
    float angle = vUv.y * 6.2831853;
    float helixA = sin(angle * 2.0 + vUv.x * 220.0 - uTime * 3.8) * 0.5 + 0.5;
    float helixB = cos(angle * 1.0 - vUv.x * 150.0 + uTime * 2.6) * 0.5 + 0.5;
    float plasmaDetail = smoothstep(0.22, 0.92, helixA * 0.6 + helixB * 0.4);

    // Extra shooting-star energy concentration near the leading head
    float headEnergy = exp(-distBehind * 24.0);

    float mask = drawn * headSoft * originFade * outerSheath * wakeDecay;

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

    // 5. NEW UNIVERSE — Stage 02: Reach ("The Shielded Eclipse" — entered after plunging inside the Target Apache Tear!)
    const stage2WorldGroup = new THREE.Group();
    stage2WorldGroup.visible = false;
    scene.add(stage2WorldGroup);

    const stage2SkyGeo = new THREE.PlaneGeometry(340, 205);
    const stage2SkyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_BACKDROP_VERTEX,
      fragmentShader: STAGE2_SKY_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uAwaken: { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stage2SkyMesh = new THREE.Mesh(stage2SkyGeo, stage2SkyMat);
    stage2SkyMesh.position.set(0, 0.2, -155);
    stage2SkyMesh.renderOrder = -10;
    stage2WorldGroup.add(stage2SkyMesh);

    // Subtle Eclipse Twilight Motes (crisp pinpoint scale, zero blurry blobs)
    function createStage2Dust(count: number, size: number, colorHex: string, opacity: number) {
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const rx = ((Math.sin(i * 41.3 + size * 19) * 43758.5453) % 1 + 1) % 1;
        const ry = ((Math.sin(i * 67.1 + size * 31) * 28461.123) % 1 + 1) % 1;
        const rz = ((Math.sin(i * 89.7 + size * 47) * 19384.712) % 1 + 1) % 1;
        arr[i * 3] = (rx - 0.5) * 24;
        arr[i * 3 + 1] = (ry - 0.5) * 14;
        arr[i * 3 + 2] = -2.0 - rz * 58.0;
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
    const stage2DustCyan = createStage2Dust(130, 0.09, '#A5B4FC', 0.44);
    const stage2DustGold = createStage2Dust(105, 0.085, '#FCD34D', 0.42);

    // 5a. Stage 02 Main Signal Trajectory Threading the 3 Counter-Rotating Shield Breaches & Striking the Attention Core (-56.0)
    const attentionCorePos = new THREE.Vector3(0.0, 0.0, -56.0);
    const stage2ShieldZ = [-15.0, -29.0, -43.0] as const;

    const stage2Curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.32, -0.16, -1.8),
        new THREE.Vector3(0.55, 0.14, -8.2),
        new THREE.Vector3(1.96, 0.4, -15.0),   // Threads Outer Shield 1 breach (right)
        new THREE.Vector3(0.22, -0.14, -22.0),
        new THREE.Vector3(-1.88, -0.68, -29.0),// Threads Middle Shield 2 breach (lower-left)
        new THREE.Vector3(-0.32, 0.56, -36.0),
        new THREE.Vector3(0.36, 1.97, -43.0),  // Threads Inner Shield 3 breach (upper) -> triggers 3-way split!
        new THREE.Vector3(0.12, 0.68, -49.4),
        new THREE.Vector3(0.0, 0.0, -55.35),   // Converges & strikes Dormant Attention Core!
        new THREE.Vector3(0.0, 0.0, -59.2),    // Dives straight through awakened open iris lens!
      ],
      false,
      'centripetal',
      0.5,
    );

    // Precompute exact u-coordinates for the 3 shield breaches + Attention Core impact + 4x Bullet-Time Slow-Mo LUT!
    const S2_LUT_STEPS = 512;
    const s2GateU = [0.22, 0.48, 0.72];
    const s2GateBest = [Infinity, Infinity, Infinity];
    const s2GateSlotAngles = [0, 0, 0];
    let s2ImpactU = 0.91;
    let s2BestImpact = Infinity;

    for (let i = 0; i <= S2_LUT_STEPS; i += 1) {
      const u = i / S2_LUT_STEPS;
      stage2Curve.getPointAt(u, sampleTmp);
      for (let g = 0; g < 3; g += 1) {
        const dz = Math.abs(sampleTmp.z - stage2ShieldZ[g]);
        if (dz < s2GateBest[g]) {
          s2GateBest[g] = dz;
          s2GateU[g] = u;
          s2GateSlotAngles[g] = Math.atan2(sampleTmp.y, sampleTmp.x);
        }
      }
      const dImp = Math.abs(sampleTmp.z - -55.35);
      if (dImp < s2BestImpact) {
        s2BestImpact = dImp;
        s2ImpactU = u;
      }
    }

    const s2SlowMoCum = new Float32Array(S2_LUT_STEPS + 1);
    s2SlowMoCum[0] = 0;
    for (let i = 1; i <= S2_LUT_STEPS; i += 1) {
      const uMid = ((i - 0.5) / S2_LUT_STEPS) * s2ImpactU;
      let shieldProx = 0;
      for (let g = 0; g < 3; g += 1) {
        const du = (uMid - s2GateU[g]) / 0.032;
        shieldProx = Math.max(shieldProx, Math.exp(-du * du));
      }
      const slowFactor = 0.74 * shieldProx;
      s2SlowMoCum[i] = s2SlowMoCum[i - 1] + 1.0 / (1.0 - slowFactor);
    }
    const s2TotalWeight = s2SlowMoCum[S2_LUT_STEPS];
    for (let i = 1; i <= S2_LUT_STEPS; i += 1) {
      s2SlowMoCum[i] /= s2TotalWeight;
    }

    function warpStage2SlowMo(linearT: number): number {
      const clamped = Math.max(0, Math.min(1, linearT));
      if (clamped <= 0) return 0;
      if (clamped >= 1) return s2ImpactU;
      let lo = 0;
      let hi = S2_LUT_STEPS;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (s2SlowMoCum[mid] <= clamped) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const t0 = s2SlowMoCum[lo];
      const t1 = s2SlowMoCum[hi];
      const frac = t1 > t0 ? (clamped - t0) / (t1 - t0) : 0;
      return ((lo + frac) / S2_LUT_STEPS) * s2ImpactU;
    }

    // 5b. 3 Counter-Rotating Rings of Sculpted Volcanic-Obsidian Armor Shards (each with 1 narrow 52° breach slot + dark eclipse hub blocking dead-center!)
    const shieldDisposables: THREE.BufferGeometry[] = [];
    const shieldMats: THREE.ShaderMaterial[] = [];

    const shardOpenHalf = 0.45; // 51.6° total breach opening centered at local angle 0
    const shardCountPerRing = 6;
    const shardRingArc = Math.PI * 2 - shardOpenHalf * 2;
    const shardGap = 0.048;
    const singleShardSpan = (shardRingArc - shardGap * (shardCountPerRing - 1)) / shardCountPerRing;

    // Shared 6-shard sculpted crescent geometries + smooth biconvex center eclipse hub
    const sharedRingShardGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < shardCountPerRing; k += 1) {
      const sAng = shardOpenHalf + k * (singleShardSpan + shardGap);
      const jawMode =
        k === 0 ? 'start' : k === shardCountPerRing - 1 ? 'end' : 'none';
      const sGeo = buildObsidianShieldShardGeometry(
        sAng,
        singleShardSpan,
        1.06,
        3.46,
        0.2,
        jawMode,
      );
      sharedRingShardGeos.push(sGeo);
      shieldDisposables.push(sGeo);
    }

    const shieldHubGeo = buildSmoothApacheTearGeometry(44, 32);
    shieldHubGeo.setAttribute(
      'aJaw',
      new THREE.BufferAttribute(
        new Float32Array(shieldHubGeo.attributes.position.count),
        1,
      ),
    );
    shieldDisposables.push(shieldHubGeo);

    const shieldRingSpecs = [
      { z: stage2ShieldZ[0], scale: 1.04, dir: 1, slotAngle: s2GateSlotAngles[0], gateU: s2GateU[0] },
      { z: stage2ShieldZ[1], scale: 1.0, dir: -1, slotAngle: s2GateSlotAngles[1], gateU: s2GateU[1] },
      { z: stage2ShieldZ[2], scale: 0.96, dir: 1, slotAngle: s2GateSlotAngles[2], gateU: s2GateU[2] },
    ] as const;

    const shieldRings = shieldRingSpecs.map((sr) => {
      const group = new THREE.Group();
      group.position.set(0, 0, sr.z);
      group.scale.setScalar(sr.scale);
      stage2WorldGroup.add(group);

      const mat = new THREE.ShaderMaterial({
        vertexShader: SHIELD_SHARD_VERTEX,
        fragmentShader: SHIELD_SHARD_FRAGMENT,
        uniforms: {
          uGapGlow: { value: 0 },
          uAwaken: { value: 0 },
        },
        transparent: true,
        depthWrite: true,
        depthTest: true,
      });
      shieldMats.push(mat);

      for (let k = 0; k < sharedRingShardGeos.length; k += 1) {
        const m = new THREE.Mesh(sharedRingShardGeos[k], mat);
        m.renderOrder = 2;
        group.add(m);
      }

      const hubMesh = new THREE.Mesh(shieldHubGeo, mat);
      hubMesh.scale.set(0.92, 0.92, 0.22);
      hubMesh.renderOrder = 2;
      group.add(hubMesh);

      // Subtle razor-thin precision eclipse guide ring tracing the breach radius
      const guideGeo = new THREE.TorusGeometry(2.02, 0.0045, 12, 160);
      shieldDisposables.push(guideGeo);
      const guideMat = new THREE.ShaderMaterial({
        vertexShader: ORBIT_ARC_VERTEX,
        fragmentShader: ORBIT_ARC_FRAGMENT,
        uniforms: {
          uLock: { value: 0.65 },
          uTime: { value: 0 },
          uPhase: { value: sr.dir > 0 ? 0.12 : 0.58 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      shieldMats.push(guideMat);
      const guideMesh = new THREE.Mesh(guideGeo, guideMat);
      guideMesh.renderOrder = 4;
      group.add(guideMesh);

      return { group, mat, guideMat, spec: sr };
    });

    // 5c. 34 Faint Desaturated "Noise Sparks" Drifting In & Fizzling Harmlessly Against the Closed Outer Shields!
    const noiseCount = 34;
    const noiseStreakGeo = new THREE.CylinderGeometry(0.0035, 0.013, 0.52, 6);
    noiseStreakGeo.rotateX(Math.PI * 0.5);
    shieldDisposables.push(noiseStreakGeo);
    const noiseStreakMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#475B78'),
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const noiseInstanced = new THREE.InstancedMesh(
      noiseStreakGeo,
      noiseStreakMat,
      noiseCount,
    );
    noiseInstanced.renderOrder = 4;
    stage2WorldGroup.add(noiseInstanced);

    const noiseDummy = new THREE.Object3D();
    const noiseTargetVec = new THREE.Vector3();
    const noiseSeeds = Array.from({ length: noiseCount }, (_, i) => {
      const ringIdx = i < 20 ? 0 : 1;
      const targetZ = stage2ShieldZ[ringIdx] + 0.28;
      const u = ((Math.sin(i * 23.7) * 43758.5453) % 1 + 1) % 1;
      const v = ((Math.sin(i * 61.9) * 28461.123) % 1 + 1) % 1;
      // Aim at closed armor segments away from the breach angle!
      const localBlockedAng = 0.85 + u * (Math.PI * 2 - 1.7);
      const hitRad = 1.25 + v * 1.95;
      const startSpread = 1.55 + (i % 4) * 0.22;
      return {
        ringIdx,
        localBlockedAng,
        hitRad,
        targetZ,
        startZ: targetZ + 6.2 + (i % 5) * 1.1,
        startSpread,
        speed: 0.34 + (i % 5) * 0.065,
        phase: (i / noiseCount) * 1.0,
      };
    });

    // 5d. 26 Wide Peripheral Eclipse Obsidian Shards Framing Outer Space (strictly outside r >= 6.2 so center stays razor-clean!)
    const stage2OuterCount = 26;
    const stage2OuterInstanced = new THREE.InstancedMesh(
      apacheFieldGeo,
      apacheFieldMat,
      stage2OuterCount,
    );
    stage2OuterInstanced.renderOrder = 1;
    stage2WorldGroup.add(stage2OuterInstanced);

    for (let i = 0; i < stage2OuterCount; i += 1) {
      const ang = i * 2.39996323;
      const rad = 6.2 + (i % 5) * 1.85;
      const z = -4.5 - (i / stage2OuterCount) * 56.0;
      const sc = 0.26 + (i % 4) * 0.07;
      tearDummy.position.set(Math.cos(ang) * rad * 1.32, Math.sin(ang) * rad * 0.86, z);
      tearDummy.rotation.set(0.2 * (i % 3), ang, -0.15);
      tearDummy.scale.set(sc * 0.92, sc * 1.06, sc * 0.84);
      tearDummy.updateMatrix();
      stage2OuterInstanced.setMatrixAt(i, tearDummy.matrix);
    }
    stage2OuterInstanced.instanceMatrix.needsUpdate = true;

    // 5e. Dormant Attention Core + 6 Mechanical Obsidian Iris Aperture Petals + Golden-Cyan Awakening Shockwave (-56.0)
    const attentionCoreGroup = new THREE.Group();
    attentionCoreGroup.position.copy(attentionCorePos);
    stage2WorldGroup.add(attentionCoreGroup);

    const attentionCoreGeo = buildSmoothApacheTearGeometry(88, 64);
    shieldDisposables.push(attentionCoreGeo);
    const attentionCoreMat = new THREE.ShaderMaterial({
      vertexShader: HERO_TEAR_WORLD_VERTEX,
      fragmentShader: ATTENTION_CORE_FRAGMENT,
      uniforms: {
        uAwaken: { value: 0 },
        uExitPortal: { value: 0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    const attentionCoreMesh = new THREE.Mesh(attentionCoreGeo, attentionCoreMat);
    attentionCoreMesh.renderOrder = 2;
    attentionCoreMesh.scale.set(1.04, 1.04, 0.92);
    attentionCoreGroup.add(attentionCoreMesh);

    const irisAssemblyGroup = new THREE.Group();
    irisAssemblyGroup.position.set(0, 0, 0.38);
    attentionCoreGroup.add(irisAssemblyGroup);

    const irisPetalGeo = buildObsidianShieldShardGeometry(
      -0.44,
      0.88,
      0.94,
      1.64,
      0.13,
      'inner',
    );
    shieldDisposables.push(irisPetalGeo);
    const irisPetalMat = new THREE.ShaderMaterial({
      vertexShader: SHIELD_SHARD_VERTEX,
      fragmentShader: SHIELD_SHARD_FRAGMENT,
      uniforms: {
        uGapGlow: { value: 0 },
        uAwaken: { value: 0 },
      },
      transparent: true,
      depthWrite: true,
      depthTest: true,
    });
    shieldMats.push(irisPetalMat);

    const irisPetals = Array.from({ length: 6 }, (_, k) => {
      const baseAng = (k / 6) * Math.PI * 2;
      const carrier = new THREE.Group();
      carrier.rotation.z = baseAng;
      irisAssemblyGroup.add(carrier);

      const mesh = new THREE.Mesh(irisPetalGeo, irisPetalMat);
      mesh.renderOrder = 2;
      carrier.add(mesh);
      return { carrier, mesh, baseAng };
    });

    const shockRingGeo = new THREE.TorusGeometry(1.0, 0.016, 12, 128);
    shieldDisposables.push(shockRingGeo);
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FBBF24'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
    shockRingMesh.position.set(0, 0, 0.45);
    shockRingMesh.renderOrder = 5;
    attentionCoreGroup.add(shockRingMesh);

    // 5f. Stage 02 Main Plasma Stream + 2 Prism-Split Flanking Tributary Streams Converging onto the Attention Core!
    const stage2Segs = 420;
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
        uHeroU: { value: s2GateU[2] },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const stage2RibbonMesh = new THREE.Mesh(stage2RibbonGeo, stage2RibbonMat);
    stage2RibbonMesh.renderOrder = 5;
    stage2RibbonGeo.setDrawRange(0, 0);
    stage2WorldGroup.add(stage2RibbonMesh);

    const splitForkPt = stage2Curve.getPointAt(s2GateU[2]);
    const splitCurveLeft = new THREE.CatmullRomCurve3(
      [
        splitForkPt.clone(),
        new THREE.Vector3(-2.15, 0.72, -47.2),
        new THREE.Vector3(-1.58, -0.52, -51.8),
        new THREE.Vector3(0.0, 0.0, -55.35),
      ],
      false,
      'centripetal',
      0.5,
    );
    const splitCurveRight = new THREE.CatmullRomCurve3(
      [
        splitForkPt.clone(),
        new THREE.Vector3(2.22, 0.48, -47.2),
        new THREE.Vector3(1.56, -0.58, -51.8),
        new THREE.Vector3(0.0, 0.0, -55.35),
      ],
      false,
      'centripetal',
      0.5,
    );

    const splitSegs = 140;
    const splitRibbonLeftGeo = new THREE.TubeGeometry(splitCurveLeft, splitSegs, 0.024, 18, false);
    const splitRibbonRightGeo = new THREE.TubeGeometry(splitCurveRight, splitSegs, 0.024, 18, false);
    shieldDisposables.push(splitRibbonLeftGeo, splitRibbonRightGeo);
    const splitRibbonMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uWarmth: { value: 0.72 },
        uTime: { value: 0 },
        uHeroU: { value: 0.25 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    shieldMats.push(splitRibbonMat);

    const splitMeshLeft = new THREE.Mesh(splitRibbonLeftGeo, splitRibbonMat);
    const splitMeshRight = new THREE.Mesh(splitRibbonRightGeo, splitRibbonMat);
    splitMeshLeft.renderOrder = 5;
    splitMeshRight.renderOrder = 5;
    splitRibbonLeftGeo.setDrawRange(0, 0);
    splitRibbonRightGeo.setDrawRange(0, 0);
    stage2WorldGroup.add(splitMeshLeft, splitMeshRight);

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

    // 2 Tributary Sparks racing along the wide left & right split streams into the Attention Core
    const tribSparkLeft = new THREE.Group();
    const tribSparkRight = new THREE.Group();
    tribSparkLeft.renderOrder = 8;
    tribSparkRight.renderOrder = 8;
    const tribCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.25, 0.86, 0.36),
      transparent: true,
      opacity: 0,
    });
    const tribHaloMat = new THREE.SpriteMaterial({
      map: softMoteTex,
      color: new THREE.Color('#F59E0B'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    tribSparkLeft.add(new THREE.Mesh(coreBallGeo, tribCoreMat));
    const tribHaloL = new THREE.Sprite(tribHaloMat);
    tribHaloL.scale.set(0.095, 0.095, 1);
    tribSparkLeft.add(tribHaloL);

    tribSparkRight.add(new THREE.Mesh(coreBallGeo, tribCoreMat));
    const tribHaloR = new THREE.Sprite(tribHaloMat);
    tribHaloR.scale.set(0.095, 0.095, 1);
    tribSparkRight.add(tribHaloR);
    stage2WorldGroup.add(tribSparkLeft, tribSparkRight);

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
    const stage2ChasePosVec = new THREE.Vector3();
    const stage2ChaseLookVec = new THREE.Vector3();
    const stage2DwellPosVec = new THREE.Vector3();
    const stage2DwellLookVec = new THREE.Vector3();
    const splitLeftVec = new THREE.Vector3();
    const splitRightVec = new THREE.Vector3();
    const portalEndLookVec = new THREE.Vector3(0, 0, -2.2);
    const overheadStartPos = new THREE.Vector3();
    const pullCenterPos = new THREE.Vector3();
    const breachEntryPos = new THREE.Vector3(0, 0, -0.2);
    const restRimColor = new THREE.Color('#9333EA');
    const pullRimColor = new THREE.Color('#0284C7');
    const starStage1Color = new THREE.Color('#E2F2FF');
    const starStage2Color = new THREE.Color('#EDE9FE');
    let prevWorldId = 0;

    // 1950vh total spacer:
    // p1 = p * (1950 / 1320) preserves 100% pixel-identical physical scroll speed for Opening (252vh) + Stage 01 Target (876vh),
    // while giving Stage 02 Reach ("The Shielded Eclipse") a full, cinematic 822vh journey (p2: 0 -> 1)!
    const STAGE1_SCROLL_SCALE = 1950 / 1320;
    const OPEN_SHARE = 0.303;

    function sampleOrbitAndBreachCamera(
      p1: number,
      p2: number,
      inStage2: boolean,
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

      // STAGE 02 — REACH: THE SHIELDED ECLIPSE (inStage2, p2: 0.0 -> 1.0):
      // - p2 0.00 -> 0.74: Bullet-time pursuit camera banking left & right through the 3 narrow rotating Obsidian Shield breaches!
      // - p2 0.74 -> 0.91: Hold hero framing in front of the Attention Core as all 3 split streams strike, the 6 iris petals slide open, & the core ignites!
      // - p2 0.91 -> 1.00: Plunge straight through the awakened open golden-cyan iris lens!
      if (inStage2) {
        const track2U = Math.min(s2ImpactU, Math.max(0.01, stage2RunT));
        const ahead2U = Math.min(s2ImpactU + 0.015, track2U + 0.024);
        stage2Curve.getPointAt(track2U, stage2SparkVec);
        stage2Curve.getPointAt(ahead2U, stage2AheadVec);
        stage2Curve.getTangentAt(track2U, stage2TanVec);

        let gateSlowMo = 0;
        for (let g = 0; g < 3; g += 1) {
          const du = (stage2RunT - s2GateU[g]) / 0.036;
          gateSlowMo = Math.max(gateSlowMo, Math.exp(-du * du));
        }

        const base2Back = isMobile ? 4.35 : 3.55;
        const follow2Back = base2Back - gateSlowMo * 0.52;
        const safe2TanZ = Math.min(-0.45, stage2TanVec.z);

        // Follow closely along the curve tangent so the camera threads right through each narrow 52° breach slot behind the spark!
        stage2ChasePosVec.set(
          stage2SparkVec.x - stage2TanVec.x * follow2Back * 0.88,
          stage2SparkVec.y - stage2TanVec.y * follow2Back * 0.82 + 0.22 * (1 - gateSlowMo * 0.45),
          Math.min(-0.35, stage2SparkVec.z - safe2TanZ * follow2Back),
        );
        stage2ChaseLookVec.lerpVectors(stage2SparkVec, stage2AheadVec, 0.32);

        // Hero hold & final portal plunge at the awakened Attention Core (-56.0)
        const coreHoldBlend = easeInOutCubic(smoothstep(0.68, 0.76, p2));
        const plunge2 = Math.pow(smoothstep(0.9, 1.0, p2), 2.15);
        const heroViewDist = (isMobile ? 5.6 : 4.7) * (1 - plunge2) - 0.35 * plunge2;
        const subtleCreep = smoothstep(0.74, 0.9, p2) * 0.45 * (1 - plunge2);

        stage2DwellPosVec.set(
          0,
          0.08 * (1 - plunge2),
          attentionCorePos.z + heroViewDist - subtleCreep,
        );
        stage2DwellLookVec.set(0, 0, attentionCorePos.z - 0.4 * plunge2);

        outPos.lerpVectors(stage2ChasePosVec, stage2DwellPosVec, coreHoldBlend);
        outLook.lerpVectors(stage2ChaseLookVec, stage2DwellLookVec, coreHoldBlend);

        return -stage2TanVec.x * 0.14 * (1 - coreHoldBlend);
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
      const plungeIn = Math.pow(smoothstep(0.815, 0.855, p1), 2.15);

      const finalDist = isMobile ? 4.35 : 3.55;
      // Match camera azimuth smoothly with the signal's 2.2 revolutions around heroTargetCenter (trailing slightly behind the spark!)
      const camTheta = -0.36 + orbitProgress * Math.PI * 2 * 2.15;
      const orbitRadius = finalDist * (1 - plungeIn) + 0.05 * plungeIn;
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
        const scrollLerp = 1 - Math.exp(-8.0 * dt);
        smoothP += (s.scrollProgress - smoothP) * scrollLerp;
      } else {
        smoothP = 0;
      }
      const p = s.reducedMotion ? 0 : smoothP;
      const p1Raw = p * STAGE1_SCROLL_SCALE;
      const p1 = Math.min(1, p1Raw);
      const pOpen = p1 / OPEN_SHARE;
      const stage2StartP = 0.855 / STAGE1_SCROLL_SCALE;
      const p2 = Math.max(0, Math.min(1, (p - stage2StartP) / (1 - stage2StartP)));

      const pullStrength = smoothstep(0.5, 0.59, pOpen);
      vortexUniforms.uPull.value = pullStrength;
      rimCool.color.lerpColors(restRimColor, pullRimColor, pullStrength);

      const accelRaw = Math.max(0, Math.min(1, (pOpen - 0.55) / 0.08));
      const accelEase = accelRaw * accelRaw * accelRaw;
      const bubbleZoomScale = 1 + accelEase * 2.2;
      const obsidianFadeOut = 1 - smoothstep(0.595, 0.635, pOpen);

      const inStage2 = p1Raw >= 0.855;
      const inUniverse = pOpen >= 0.605 && !inStage2;
      const inAnyPostBreach = pOpen >= 0.605;
      const curWorldId = inStage2 ? 2 : inUniverse ? 1 : 0;
      const universeAppear = inAnyPostBreach ? 1 : 0;

      universeWorldGroup.visible = inUniverse;
      stage2WorldGroup.visible = inStage2;
      starField.visible = true;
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

      const marketLock = s.reducedMotion ? 1 : smoothstep(0.545, 0.6, p1);
      const divePortalRaw = Math.max(0, Math.min(1, (p1 - 0.805) / 0.05));

      // Stage 02 Reach Signal Progress:
      // - p2 0.01 -> 0.74: Bullet-Time Slow-Mo threading the 3 Shield Breaches [0 -> s2ImpactU]
      // - p2 0.74 -> 0.90: Dwell at Attention Core while it awakens & iris unfolds
      // - p2 0.90 -> 0.99: Plunge through open iris [s2ImpactU -> 1.0]
      let stage2RunT = 0;
      if (!s.reducedMotion && inStage2) {
        if (p2 <= 0.74) {
          stage2RunT = warpStage2SlowMo(smoothstep(0.01, 0.74, p2));
        } else {
          const exitLin = smoothstep(0.9, 0.99, p2);
          stage2RunT = s2ImpactU + exitLin * (1.0 - s2ImpactU);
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
        const lockEase = easeInOutCubic(marketLock);

        skyMat.uniforms.uTime.value = elapsedSec;
        skyMat.uniforms.uWarmth.value = lockEase;

        heroTearMat.uniforms.uLock.value = lockEase;
        heroTearMat.uniforms.uTime.value = elapsedSec;
        heroTearMat.uniforms.uPortal.value = smoothstep(0.15, 0.92, divePortalRaw);
        const coreZoomScale =
          0.94 + Math.pow(smoothstep(0.2, 1.0, divePortalRaw), 2.1) * 2.25;
        heroTearMesh.scale.setScalar(coreZoomScale);

        // Keep Hero Target Apache Tear 100% STATUE-STILL in world space (zero spin — WE move around it!)
        heroTearMesh.rotation.set(0.06, 0.34, -0.06);

        orbitArcMatA.uniforms.uLock.value =
          lockEase * (1 - smoothstep(0.25, 0.85, divePortalRaw));
        orbitArcMatA.uniforms.uTime.value = elapsedSec * 0.25;
        orbitArcMatB.uniforms.uLock.value =
          lockEase * (1 - smoothstep(0.25, 0.85, divePortalRaw));
        orbitArcMatB.uniforms.uTime.value = elapsedSec * 0.25;

        // Probe & pass each of the 4 wide left-right Candidate Rocks as the leading signal spark grazes past!
        const probeActive = smoothstep(0.2, 0.225, p1) * (1 - smoothstep(0.54, 0.575, p1));
        for (let c = 0; c < candidateNodes.length; c += 1) {
          const cn = candidateNodes[c];
          const floatY = s.reducedMotion ? 0 : Math.sin(elapsedSec * 0.75 + c * 1.7) * 0.1;
          cn.group.position.set(cn.spec.pos.x, cn.spec.pos.y + floatY, cn.spec.pos.z);
          if (!s.reducedMotion) {
            cn.mesh.rotation.y = cn.spec.rot[1] + elapsedSec * 0.16;
            cn.ring.rotation.z = cn.spec.ringRot[2] + elapsedSec * 0.45;
          }
          const dist = ballPosVec.distanceTo(cn.group.position);
          const probe = s.reducedMotion ? 0 : Math.exp(-(dist * dist) / 4.2) * probeActive;
          const signedDz = (cn.group.position.z - ballPosVec.z) * 0.38;
          cn.mat.uniforms.uProbe.value = probe;
          cn.mat.uniforms.uScanY.value = Math.max(-1.0, Math.min(1.0, signedDz));
          cn.ringMat.opacity = probe * 0.76;
          cn.ring.scale.setScalar(cn.spec.scale * (0.92 + (1 - probe) * 0.18));
        }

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

      // Unified Stage 01 shooting-star spark & plasma ribbon (arrives, revolves 2.2x around stationary Target, & dives straight into its core!)
      signalDotGroup.position.copy(ballPosVec);
      const dotFade = inUniverse
        ? smoothstep(0.194, 0.212, p1) * (1 - smoothstep(0.832, 0.852, p1))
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

      const segs = Math.floor(runT * tubularSegments);
      const indexCount = segs * radialSegments * 6;
      tailRibbonGeo.setDrawRange(0, indexCount);
      tailRibbonMat.uniforms.uTip.value = runT;
      tailRibbonMat.uniforms.uWarmth.value = marketLock;
      tailRibbonMat.uniforms.uTime.value = elapsedSec;
      tailRibbonMesh.visible =
        inUniverse && runT > 0.004 && divePortalRaw < 0.92;

      // Stage 02 Reach ("The Shielded Eclipse") Real-Time Choreography
      if (inStage2) {
        const awakenRaw = smoothstep(0.73, 0.86, p2);
        const awakenEase = easeInOutCubic(awakenRaw);
        const exitPortal = smoothstep(0.9, 0.99, p2);

        stage2SkyMat.uniforms.uTime.value = elapsedSec;
        stage2SkyMat.uniforms.uAwaken.value = awakenEase;

        // 1) Counter-rotating Obsidian Shard Shields align their 52° breach slots right as our signal & camera thread them!
        for (let g = 0; g < shieldRings.length; g += 1) {
          const sr = shieldRings[g];
          const gU = sr.spec.gateU;
          const dir = sr.spec.dir;
          const lockZone =
            smoothstep(gU - 0.055, gU - 0.008, stage2RunT) *
            (1 - smoothstep(gU + 0.115, gU + 0.185, stage2RunT));
          const preSpin = Math.max(0, gU - 0.008 - stage2RunT) * 4.6 * dir;
          const postSpin = Math.max(0, stage2RunT - (gU + 0.115)) * 2.2 * dir;
          const liveOsc = s.reducedMotion
            ? 0
            : Math.sin(elapsedSec * 0.42 * dir + g * 1.4) * 0.28 * (1 - lockZone);

          sr.group.rotation.z = sr.spec.slotAngle + preSpin + postSpin + liveOsc;
          sr.group.scale.setScalar(sr.spec.scale * (1 + awakenEase * 0.16));

          const gapDu = (stage2RunT - gU) / 0.048;
          const gapGlow = Math.exp(-gapDu * gapDu);
          sr.mat.uniforms.uGapGlow.value = gapGlow;
          sr.mat.uniforms.uAwaken.value = awakenEase;
          sr.guideMat.uniforms.uTime.value = elapsedSec * dir;
          sr.guideMat.uniforms.uLock.value = 0.45 + 0.55 * Math.max(gapGlow, awakenEase);
        }

        // 2) Faint grey-slate Noise Sparks drift in & fizzle out harmlessly against the outer obsidian armor plates!
        noiseStreakMat.opacity = 0.34 * (1 - awakenEase * 0.85);
        for (let i = 0; i < noiseCount; i += 1) {
          const ns = noiseSeeds[i];
          const ringRot = shieldRings[ns.ringIdx].group.rotation.z;
          const worldHitAng = ringRot + ns.localBlockedAng;
          const hitX = Math.cos(worldHitAng) * ns.hitRad;
          const hitY = Math.sin(worldHitAng) * ns.hitRad;
          const startX = hitX * ns.startSpread;
          const startY = hitY * ns.startSpread;

          const cyc = s.reducedMotion ? 0.4 : (elapsedSec * ns.speed + ns.phase) % 1.0;
          if (cyc < 0.74) {
            const ft = cyc / 0.74;
            const curX = startX + (hitX - startX) * ft;
            const curY = startY + (hitY - startY) * ft;
            const curZ = ns.startZ + (ns.targetZ - ns.startZ) * ft;
            noiseDummy.position.set(curX, curY, curZ);
            noiseTargetVec.set(hitX, hitY, ns.targetZ);
            noiseDummy.lookAt(noiseTargetVec);
            const fadeEdge = Math.sin(ft * Math.PI);
            noiseDummy.scale.set(1, 1, 0.45 + 0.75 * fadeEdge);
          } else {
            // Impact recoil & fizzle out against the dark obsidian armor
            const bt = (cyc - 0.74) / 0.26;
            const scatter = bt * 0.28;
            noiseDummy.position.set(
              hitX * (1 + scatter * 0.14),
              hitY * (1 + scatter * 0.14),
              ns.targetZ + scatter,
            );
            noiseTargetVec.set(hitX * 1.4, hitY * 1.4, ns.targetZ + 1.0);
            noiseDummy.lookAt(noiseTargetVec);
            const fizzle = Math.max(0.001, 1 - bt);
            noiseDummy.scale.set(fizzle, fizzle, fizzle * 0.35);
          }
          noiseDummy.updateMatrix();
          noiseInstanced.setMatrixAt(i, noiseDummy.matrix);
        }
        noiseInstanced.instanceMatrix.needsUpdate = true;

        // 3) Awakening Attention Core & 6 Mechanical Obsidian Iris Aperture Petals
        attentionCoreMat.uniforms.uAwaken.value = awakenEase;
        attentionCoreMat.uniforms.uExitPortal.value = exitPortal;
        attentionCoreMat.uniforms.uTime.value = elapsedSec;

        // Dormant core starts tilted away & asleep, then physically rotates to face us dead-on as attention locks!
        const sleepTilt = 1 - awakenEase;
        attentionCoreMesh.rotation.set(
          -0.42 * sleepTilt,
          0.68 * sleepTilt,
          0.22 * sleepTilt,
        );
        const coreLensZoom = 1 + Math.pow(exitPortal, 2.0) * 1.85;
        attentionCoreMesh.scale.set(1.04 * coreLensZoom, 1.04 * coreLensZoom, 0.92 * coreLensZoom);

        irisPetalMat.uniforms.uAwaken.value = awakenEase;
        irisPetalMat.uniforms.uGapGlow.value = awakenEase * 0.75;
        irisAssemblyGroup.rotation.z =
          awakenEase * 0.54 + (s.reducedMotion ? 0 : elapsedSec * 0.04 * (1 - awakenEase));
        for (let k = 0; k < irisPetals.length; k += 1) {
          const ip = irisPetals[k];
          const radialSlide = -0.16 + awakenEase * 1.42 + exitPortal * 0.65;
          ip.mesh.position.set(radialSlide, 0, 0);
          ip.mesh.rotation.y = 0.34 * (1 - awakenEase) - 0.12 * awakenEase;
        }

        // Golden-cyan awakening shockwave pulse rippling outward on impact!
        const shockT = Math.max(0, Math.min(1, (p2 - 0.725) / 0.15));
        const shockActive = shockT > 0.002 && shockT < 0.998;
        shockRingMesh.visible = shockActive;
        if (shockActive) {
          const shockEase = 1 - Math.pow(1 - shockT, 2.4);
          shockRingMesh.scale.setScalar(0.55 + shockEase * 7.2);
          shockRingMat.opacity = Math.sin(shockT * Math.PI) * (1 - shockT * 0.45) * 0.82;
        }

        // 4) Main Plasma Stream + 3-Way Prism Split Converging onto the Attention Core!
        stage2Curve.getPointAt(stage2RunT, stage2SparkVec);
        stage2SparkGroup.position.copy(stage2SparkVec);
        const s2DotAlpha =
          smoothstep(0.01, 0.05, p2) *
          (1 - smoothstep(0.735, 0.77, p2) * (1 - smoothstep(0.89, 0.92, p2))) *
          (1 - smoothstep(0.95, 0.985, p2));
        stage2SparkGroup.visible = s2DotAlpha > 0.005;
        stage2CoreMat.color.setRGB(
          0.32 + awakenEase * 0.98,
          1.02 - awakenEase * 0.16,
          1.55 - awakenEase * 1.18,
        );
        stage2CoreMat.opacity = s2DotAlpha;
        stage2HaloMat.opacity = s2DotAlpha * 0.52;

        const s2Draw = Math.floor(stage2RunT * stage2Segs);
        stage2RibbonGeo.setDrawRange(0, s2Draw * 24 * 6);
        stage2RibbonMat.uniforms.uTip.value = stage2RunT;
        stage2RibbonMat.uniforms.uWarmth.value = smoothstep(0.52, 0.78, p2);
        stage2RibbonMat.uniforms.uTime.value = elapsedSec;
        stage2RibbonMesh.visible = stage2RunT > 0.004 && exitPortal < 0.92;

        // Flanking split streams fork at Inner Shield 3 (s2GateU[2]) and slam into the Core with the main spark!
        const splitSpan = Math.max(0.001, s2ImpactU - s2GateU[2]);
        const splitProg = Math.max(0, Math.min(1, (stage2RunT - s2GateU[2]) / splitSpan));
        const splitFadeOut = 1 - smoothstep(0.8, 0.9, p2);
        const splitDraw = Math.floor(splitProg * splitSegs);
        const showSplit = splitProg > 0.006 && splitFadeOut > 0.01;
        splitMeshLeft.visible = showSplit;
        splitMeshRight.visible = showSplit;
        if (showSplit) {
          splitRibbonLeftGeo.setDrawRange(0, splitDraw * 18 * 6);
          splitRibbonRightGeo.setDrawRange(0, splitDraw * 18 * 6);
          splitRibbonMat.uniforms.uTip.value = splitProg;
          splitRibbonMat.uniforms.uTime.value = elapsedSec;
          splitRibbonMat.uniforms.uWarmth.value = 0.55 + 0.45 * splitProg;

          splitCurveLeft.getPointAt(splitProg, splitLeftVec);
          splitCurveRight.getPointAt(splitProg, splitRightVec);
          tribSparkLeft.position.copy(splitLeftVec);
          tribSparkRight.position.copy(splitRightVec);
          const tribSparkVis =
            smoothstep(0.02, 0.12, splitProg) * (1 - smoothstep(0.92, 1.0, splitProg));
          tribSparkLeft.visible = tribSparkVis > 0.01;
          tribSparkRight.visible = tribSparkVis > 0.01;
          tribCoreMat.opacity = tribSparkVis;
          tribHaloMat.opacity = tribSparkVis * 0.5;
        } else {
          tribSparkLeft.visible = false;
          tribSparkRight.visible = false;
        }
      }

      const isMobile = (container ? container.clientWidth : 1000) < 640;
      const targetBank = sampleOrbitAndBreachCamera(
        p1,
        p2,
        inStage2,
        runT,
        stage2RunT,
        isMobile,
        camPosVec,
        lookTargetVec,
      );

      // Calm handheld drift during Target orbital callouts & Stage 02 Attention Core hero lock!
      const s1Calm =
        smoothstep(0.56, 0.59, p1) * (1 - smoothstep(0.81, 0.84, p1));
      const s2Calm = inStage2 ? smoothstep(0.7, 0.76, p2) : 0;
      const closeCalm = 1 - Math.max(s1Calm, s2Calm) * 0.85;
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
        starMat.opacity = 0.55;
        skyDirVec.subVectors(lookSmoothVec, camera.position);
        if (skyDirVec.lengthSq() > 0.0001) {
          skyDirVec.normalize();
        } else {
          skyDirVec.set(0, 0, -1);
        }
        skyMesh.position.copy(camera.position).addScaledVector(skyDirVec, 160.0);
        skyMesh.lookAt(camera.position);
      } else if (inStage2) {
        starField.position.copy(camera.position);
        starMat.color.copy(starStage2Color);
        starMat.opacity = 0.5;
        skyDirVec.subVectors(lookSmoothVec, camera.position);
        if (skyDirVec.lengthSq() > 0.0001) {
          skyDirVec.normalize();
        } else {
          skyDirVec.set(0, 0, -1);
        }
        stage2SkyMesh.position.copy(camera.position).addScaledVector(skyDirVec, 155.0);
        stage2SkyMesh.lookAt(camera.position);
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
      shieldDisposables.forEach((g) => g.dispose());
      shieldMats.forEach((m) => m.dispose());
      noiseStreakMat.dispose();
      attentionCoreMat.dispose();
      shockRingMat.dispose();
      stage2RibbonGeo.dispose();
      stage2RibbonMat.dispose();
      stage2CoreMat.dispose();
      stage2HaloMat.dispose();
      tribCoreMat.dispose();
      tribHaloMat.dispose();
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
