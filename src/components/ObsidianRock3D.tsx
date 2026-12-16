import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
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

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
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
    grad.addColorStop(0.18, 'rgba(165, 243, 252, 0.9)');
    grad.addColorStop(0.45, 'rgba(34, 211, 238, 0.35)');
    grad.addColorStop(0.75, 'rgba(59, 130, 246, 0.08)');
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

function buildApacheTearGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 24, 18);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const pinch = 1 - Math.max(0, v.y) * 0.24;
    const ripple = Math.sin(v.x * 4.2 + v.z * 3.4) * 0.04;
    v.x *= 0.86 * pinch + ripple;
    v.y *= 1.18;
    v.z *= 0.82 * pinch - ripple;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const TAIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TAIL_FRAGMENT = /* glsl */ `
  uniform float uTip;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float tailMask = smoothstep(max(0.0, uTip - 0.72), max(0.001, uTip), vUv.x);
    vec3 blueTail = vec3(0.23, 0.51, 0.96);
    vec3 cyanMid = vec3(0.13, 0.83, 0.93);
    vec3 emeraldTip = vec3(0.65, 0.96, 1.0);
    vec3 col = mix(blueTail, cyanMid, smoothstep(0.0, 0.65, tailMask));
    col = mix(col, emeraldTip, smoothstep(0.65, 1.0, tailMask));
    gl_FragColor = vec4(col, (0.35 + 0.65 * tailMask) * uOpacity);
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
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    camera.position.set(0, 0.08, 8.8);

    const envMap = createLiquidObsidianEnvMap(renderer);
    scene.environment = envMap;

    const pinpointTex = createPinpointTexture();
    const glowSpriteTex = createGlowSpriteTexture();

    // 1. Full 360-degree Pinpoint Starfield surrounding obsidian + deep Apache Tears tunnel
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const u = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const v = Math.abs((Math.sin(i * 78.233) * 28461.123) % 1);
      const w = Math.abs((Math.sin(i * 45.164) * 19384.712) % 1);
      if (i < 580) {
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const dist = 12.5 + w * 18.0;
        starPos[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = dist * Math.cos(phi);
        starPos[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);
      } else {
        starPos[i * 3] = (u - 0.5) * 40;
        starPos[i * 3 + 1] = (v - 0.5) * 30 - 3.0;
        starPos[i * 3 + 2] = -3.0 - w * 26;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: new THREE.Color('#E2F2FF'),
      map: pinpointTex,
      size: 0.1,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 2. Velvet Obsidian Hero Monolith (sharp throughout; transitions into teal-black inward spiral vortex during pull)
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
      iridescenceThicknessRange: [220, 460],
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

           // Spiral inward stretch on the stone surface during black-hole pull (uPull 0 -> 1)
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

           // Pure teal & deep blue during vortex pull (suppresses purple smoothly)
           vec3 restingVelvet = mix(royalPlum, emeraldTeal, velvetShift);
           vec3 pullVelvet = mix(deepBluePull, emeraldTeal, velvetShift * 0.72 + 0.28 * fineVein);
           vec3 velvetInternal = mix(restingVelvet, pullVelvet, uPull);

           // Expanding pitch-black singularity + shader-rendered crisp teal photon ring ON the stone itself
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

    // 4. Glossy Black Volcanic Apache Tears: dark scattered field + crisp obsidian Target Market constellation
    const apacheGeo = buildApacheTearGeometry();
    const apacheMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#03050A'),
      emissive: new THREE.Color('#02050C'),
      emissiveIntensity: 0.08,
      metalness: 0.08,
      roughness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0,
    });

    const marketGlowUniform = {
      uLock: { value: 0 },
    };
    const marketTearMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#03050A'),
      emissive: new THREE.Color('#020610'),
      emissiveIntensity: 0.14,
      metalness: 0.1,
      roughness: 0.018,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      envMapIntensity: 3.1,
      transparent: true,
      opacity: 0,
    });
    // Keep core 100% jet-black obsidian glass; ignite ONLY crisp cyan-teal Fresnel edge highlights as ball locks in
    marketTearMat.onBeforeCompile = (shader) => {
      shader.uniforms.uLock = marketGlowUniform.uLock;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vMktNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vMktNorm = normalize(normalMatrix * normal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uLock;
           varying vec3 vMktNorm;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float mNdotV = clamp(abs(dot(normalize(vMktNorm), normalize(vViewPosition))), 0.0, 1.0);
           float mRim = pow(1.0 - mNdotV, 3.6);
           vec3 mGlowCol = mix(vec3(0.08, 0.65, 0.92), vec3(0.18, 0.90, 0.80), mRim);
           totalEmissiveRadiance += mGlowCol * mRim * (0.35 + uLock * 2.4);`,
        );
    };

    const universeTearsGroup = new THREE.Group();
    scene.add(universeTearsGroup);

    // 5. Continuous POV Pipeline Curve:
    // Starts cleanly BELOW bottom of frame (-1.25) so fireball pops up from the bottom as user scrolls ahead,
    // weaves S-curve past dark Apache Tears into Target Market sanctuary (-8.35), then down Stages 02-04!
    const pipelineCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, -1.25, -1.55),  // Starts below bottom edge of screen
        new THREE.Vector3(0.28, -0.35, -2.55), // Pops up smoothly into lower view
        new THREE.Vector3(0.95, 0.08, -4.15),  // Weaves right past scattered dark Apache Tears
        new THREE.Vector3(-0.88, -0.14, -6.25),// Sweeps left through corridor
        new THREE.Vector3(0.0, -0.22, -8.35),  // Target Market sanctuary (end of Stage 01)
        new THREE.Vector3(1.1, -0.82, -10.5),  // Stage 02: Qualify gate
        new THREE.Vector3(-0.82, -1.55, -12.6),// Stage 03: Validate orbital rings
        new THREE.Vector3(0.32, -2.35, -14.4), // Stage 04: Route & CRM branches
        new THREE.Vector3(-0.2, -3.45, -15.6), // Exit down seamlessly into About
      ],
      false,
      'centripetal',
      0.5,
    );

    const tearCount = 54;
    const marketTargetCenter = new THREE.Vector3(0.0, -0.22, -8.35);
    const marketNodes: THREE.Vector3[] = [];
    const universeTears = Array.from({ length: tearCount }, (_, i) => {
      const isMarketRing = i >= 46;
      const mesh = new THREE.Mesh(
        apacheGeo,
        isMarketRing ? marketTearMat : apacheMat,
      );
      const scale = isMarketRing
        ? 0.125 + (i % 3) * 0.028
        : 0.072 + (i % 5) * 0.038;
      mesh.scale.setScalar(scale);

      const basePos = new THREE.Vector3();
      if (isMarketRing) {
        // Intentional symmetric obsidian sanctuary crown framing Target clearing
        const mIdx = i - 46;
        const mAng = (mIdx / 8) * Math.PI * 2 + Math.PI / 8;
        const mRad = 0.88 + (mIdx % 2) * 0.22;
        basePos.set(
          marketTargetCenter.x + Math.cos(mAng) * mRad,
          marketTargetCenter.y + Math.sin(mAng) * mRad * 0.72,
          marketTargetCenter.z - 0.18 + (mIdx % 2) * 0.24,
        );
        marketNodes.push(basePos.clone());
      } else {
        // Chaotic scattered dark stones along corridor walls & depths
        const pathT = 0.08 + (i / 46) * 0.86;
        const spinePt = pipelineCurve.getPointAt(pathT);
        const sideSign = i % 2 === 0 ? 1 : -1;
        const latAngle = i * 1.9 + (sideSign > 0 ? 0.3 : Math.PI - 0.3);
        const rad = 0.85 + (i % 6) * 0.44;
        basePos.set(
          spinePt.x + Math.cos(latAngle) * rad,
          spinePt.y + Math.sin(latAngle) * rad * 0.72,
          spinePt.z - ((i % 3) - 1) * 0.55,
        );
      }

      mesh.position.copy(basePos);
      universeTearsGroup.add(mesh);

      return {
        mesh,
        isMarketRing,
        basePos,
        floatPhase: i * 0.81,
        rotSpeed: isMarketRing
          ? new THREE.Vector3(0.08, 0.14, 0.05)
          : new THREE.Vector3(
              0.32 + (i % 3) * 0.18,
              0.42 + (i % 4) * 0.16,
              0.22 + (i % 2) * 0.18,
            ),
      };
    });

    // Subtle hairline signal filaments connecting arriving ball center out to each Target Market monolith
    const marketThreadGeos: THREE.BufferGeometry[] = [];
    const marketThreadMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#38BDF8'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const marketThreadsGroup = new THREE.Group();
    scene.add(marketThreadsGroup);
    for (let i = 0; i < marketNodes.length; i += 1) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        marketTargetCenter.clone(),
        marketNodes[i],
      ]);
      marketThreadGeos.push(geo);
      marketThreadsGroup.add(new THREE.Line(geo, marketThreadMat));
    }

    const marketLight = new THREE.PointLight('#2DD4BF', 0, 7, 1.5);
    marketLight.position.copy(marketTargetCenter);
    scene.add(marketLight);

    const tubularSegments = 200;
    const radialSegments = 8;

    const tailCoreGeo = new THREE.TubeGeometry(
      pipelineCurve,
      tubularSegments,
      0.0046,
      radialSegments,
      false,
    );
    const tailCoreMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uOpacity: { value: 0.98 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tailCoreMesh = new THREE.Mesh(tailCoreGeo, tailCoreMat);
    tailCoreGeo.setDrawRange(0, 0);
    scene.add(tailCoreMesh);

    const tailHaloGeo = new THREE.TubeGeometry(
      pipelineCurve,
      tubularSegments,
      0.011,
      radialSegments,
      false,
    );
    const tailHaloMat = new THREE.ShaderMaterial({
      vertexShader: TAIL_VERTEX,
      fragmentShader: TAIL_FRAGMENT,
      uniforms: {
        uTip: { value: 0 },
        uOpacity: { value: 0.24 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tailHaloMesh = new THREE.Mesh(tailHaloGeo, tailHaloMat);
    tailHaloGeo.setDrawRange(0, 0);
    scene.add(tailHaloMesh);

    // 6. Stage 02+ 3D Background Structures Along Pipeline (hidden during Stage 01 Target)
    const stagePropsGroup = new THREE.Group();
    scene.add(stagePropsGroup);

    const qualifyPt = pipelineCurve.getPointAt(0.6);
    const qualifyTangent = pipelineCurve.getTangentAt(0.6);
    const qualifyGroup = new THREE.Group();
    qualifyGroup.position.copy(qualifyPt);
    qualifyGroup.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      qualifyTangent,
    );
    const ringGeoA = new THREE.RingGeometry(0.46, 0.48, 64);
    const ringGeoB = new THREE.RingGeometry(0.72, 0.74, 64);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22D3EE'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#3B82F6'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMeshA = new THREE.Mesh(ringGeoA, ringMatA);
    const ringMeshB = new THREE.Mesh(ringGeoB, ringMatB);
    ringMeshB.position.z = -0.35;
    qualifyGroup.add(ringMeshA, ringMeshB);
    stagePropsGroup.add(qualifyGroup);

    const validatePt = pipelineCurve.getPointAt(0.78);
    const validateGroup = new THREE.Group();
    validateGroup.position.copy(validatePt);
    const torusGeo = new THREE.TorusGeometry(0.58, 0.005, 8, 64);
    const torusMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#818CF8'),
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const torusMeshA = new THREE.Mesh(torusGeo, torusMat);
    const torusMeshB = new THREE.Mesh(torusGeo, torusMat);
    torusMeshB.rotation.x = Math.PI / 3;
    torusMeshB.rotation.y = Math.PI / 4;
    validateGroup.add(torusMeshA, torusMeshB);
    stagePropsGroup.add(validateGroup);

    const routePt = pipelineCurve.getPointAt(0.92);
    const branchCurveA = new THREE.CatmullRomCurve3([
      routePt.clone(),
      routePt.clone().add(new THREE.Vector3(-0.75, -0.32, -0.4)),
      routePt.clone().add(new THREE.Vector3(-1.35, -0.65, -0.8)),
    ]);
    const branchCurveB = new THREE.CatmullRomCurve3([
      routePt.clone(),
      routePt.clone().add(new THREE.Vector3(0.85, -0.25, -0.35)),
      routePt.clone().add(new THREE.Vector3(1.5, -0.58, -0.75)),
    ]);
    const branchGeoA = new THREE.TubeGeometry(branchCurveA, 32, 0.004, 6, false);
    const branchGeoB = new THREE.TubeGeometry(branchCurveB, 32, 0.004, 6, false);
    const branchMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#34D399'),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    stagePropsGroup.add(
      new THREE.Mesh(branchGeoA, branchMat),
      new THREE.Mesh(branchGeoB, branchMat),
    );

    // 7. Tiny Crisp Pinpoint Glowing Signal Dot
    const signalDotGroup = new THREE.Group();
    scene.add(signalDotGroup);

    const coreBallGeo = new THREE.SphereGeometry(0.028, 20, 20);
    const coreBallMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F0FDFF'),
      transparent: true,
      opacity: 0,
    });
    signalDotGroup.add(new THREE.Mesh(coreBallGeo, coreBallMat));

    const innerGlowGeo = new THREE.SphereGeometry(0.048, 20, 20);
    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22D3EE'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    signalDotGroup.add(new THREE.Mesh(innerGlowGeo, innerGlowMat));

    const haloMat = new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: new THREE.Color('#22D3EE'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(0.24, 0.24, 1);
    signalDotGroup.add(haloSprite);

    const blueLight = new THREE.PointLight('#22D3EE', 0, 10, 1.8);
    signalDotGroup.add(blueLight);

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
    const ballTangentVec = new THREE.Vector3();
    const povAheadVec = new THREE.Vector3();
    const overheadStartPos = new THREE.Vector3();
    const pullCenterPos = new THREE.Vector3();
    const breachEntryPos = new THREE.Vector3(0, 0, -0.2);
    const restRimColor = new THREE.Color('#9333EA');
    const pullRimColor = new THREE.Color('#0284C7');

    function sampleOrbitAndBreachCamera(
      p: number,
      runT: number,
      isMobile: boolean,
      outPos: THREE.Vector3,
      outLook: THREE.Vector3,
    ): number {
      const mobileMult = isMobile ? 1.22 : 1.0;

      if (p < 0.15) {
        const t = easeInOutCubic(p / 0.15);
        const azimuth = -1.36 * Math.pow(t, 0.78);
        const radius = (8.8 - 3.9 * t) * mobileMult;
        const elevY = 0.08 - 0.14 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(-0.15 * t, 0, 0);
        return Math.sin(t * Math.PI) * 0.035;
      }

      if (p < 0.34) {
        const t = easeInOutCubic((p - 0.15) / 0.19);
        const azimuth = -1.36 + 2.82 * t;
        const dip = Math.sin(t * Math.PI) * 0.45;
        const radius = (4.9 + 0.25 * t - dip) * mobileMult;
        const elevY = -0.06 + 0.22 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(-0.15 + 0.3 * t, 0, 0);
        return -Math.sin(t * Math.PI) * 0.055;
      }

      if (p < 0.48) {
        const t = easeInOutCubic((p - 0.34) / 0.14);
        const azimuth = 1.46 * (1 - t) + 0.16 * t;
        const radius = (5.15 + 0.65 * t) * mobileMult;
        const elevY = 0.16 + 5.1 * t;
        outPos.set(Math.sin(azimuth) * radius, elevY, Math.cos(azimuth) * radius);
        outLook.set(0.15 * (1 - t), 1.38 * t, 0);
        return Math.sin(t * Math.PI) * 0.025;
      }

      if (p < 0.63) {
        const raw = (p - 0.48) / 0.15;
        const alignT = easeInOutCubic(Math.min(1, raw / 0.46));
        const diveRaw = Math.max(0, (raw - 0.44) / 0.56);
        const diveT = diveRaw * diveRaw * diveRaw;

        const endAz = 0.16;
        const endRad = 5.8 * mobileMult;
        overheadStartPos.set(Math.sin(endAz) * endRad, 5.26, Math.cos(endAz) * endRad);
        pullCenterPos.set(0, 0, 5.1 * mobileMult);
        outPos.lerpVectors(overheadStartPos, pullCenterPos, alignT);
        breachEntryPos.set(0, 0.16, -0.2);
        outPos.lerp(breachEntryPos, diveT);

        outLook.set(0, 1.38 * (1 - alignT), -2.2 * diveT);
        return 0;
      }

      // 63 -> 100%: POV camera watches blue fireball rise from bottom edge, then rides gracefully behind it through Market Sanctuary & Stages 02-04
      pipelineCurve.getPointAt(runT, ballPosVec);
      pipelineCurve.getTangentAt(runT, ballTangentVec);
      pipelineCurve.getPointAt(Math.min(1, runT + 0.09), povAheadVec);

      const climbBlend = smoothstep(0.0, 0.16, runT);
      const camFollowY =
        0.16 * (1 - climbBlend) +
        (ballPosVec.y - ballTangentVec.y * 1.45 + 0.24) * climbBlend;
      outPos.set(
        ballPosVec.x - ballTangentVec.x * 1.45,
        camFollowY,
        ballPosVec.z - ballTangentVec.z * 1.45,
      );

      // Keep horizon look steady as ball climbs in from bottom edge, then track curve smoothly ahead
      povAheadVec.y = Math.max(povAheadVec.y, -0.45);
      outLook.set(0, 0.04, -5.0).lerp(povAheadVec, climbBlend);
      return -ballTangentVec.x * 0.12 * climbBlend;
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
        const scrollLerp = 1 - Math.exp(-9.0 * dt);
        smoothP += (s.scrollProgress - smoothP) * scrollLerp;
      } else {
        smoothP = 0;
      }
      const p = s.reducedMotion ? 0 : smoothP;

      // 3D black-hole pull shader ON the centered stone (0.50 -> 0.59), crisp scale past camera (0.55 -> 0.63),
      // then Apache Tears faint -> sharp (0.60 -> 0.69) + small blue fireball in middle (0.61 -> 0.67)
      const pullStrength = smoothstep(0.5, 0.59, p);
      vortexUniforms.uPull.value = pullStrength;
      rimCool.color.lerpColors(restRimColor, pullRimColor, pullStrength);

      const accelRaw = Math.max(0, Math.min(1, (p - 0.55) / 0.08));
      const accelEase = accelRaw * accelRaw * accelRaw;
      const bubbleZoomScale = 1 + accelEase * 2.2;
      const obsidianFadeOut = 1 - smoothstep(0.595, 0.635, p);

      // Apache Tears emerge smoothly from center blackness (0.60 -> 0.67)
      const faintTears = smoothstep(0.6, 0.64, p) * 0.4;
      const sharpTears = smoothstep(0.64, 0.68, p) * 0.6;
      const universeAppear = faintTears + sharpTears;

      // Signal launches along pipelineCurve as soon as we enter the Apache Tears universe (0.62 -> 1.00)
      // Reaching Target market clearing around p ~ 0.75 before continuing smoothly down Stages 02-04
      const propsAppear = smoothstep(0.775, 0.82, p);
      const runT = s.reducedMotion ? 0.42 : smoothstep(0.62, 1.0, p);

      // Hold behind loader until 3 frames render (prevents StrictMode flicker)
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

      // Target Market lock glow & connecting filaments intensify cleanly around market center (0.71 -> 0.77), then taper as leaving
      const marketLock =
        smoothstep(0.7, 0.75, p) * (1 - smoothstep(0.775, 0.83, p));
      marketGlowUniform.uLock.value = s.reducedMotion ? 1 : marketLock;
      marketLight.intensity = universeAppear * (8 + (s.reducedMotion ? 32 : marketLock * 42));
      marketThreadMat.opacity =
        universeAppear * (s.reducedMotion ? 0.55 : marketLock * 0.65);
      marketThreadsGroup.visible = marketThreadMat.opacity > 0.01;

      const tearsOpacity = universeAppear * (1 - smoothstep(0.96, 1.0, p) * 0.25);
      universeTearsGroup.visible = tearsOpacity > 0.01;
      stagePropsGroup.visible = propsAppear > 0.02;
      apacheMat.opacity = tearsOpacity;
      marketTearMat.opacity = tearsOpacity;

      if (universeTearsGroup.visible) {
        for (let i = 0; i < universeTears.length; i += 1) {
          const t = universeTears[i];
          const floatY = s.reducedMotion
            ? 0
            : Math.sin(elapsedSec * 0.9 + t.floatPhase) * 0.12;
          t.mesh.position.set(t.basePos.x, t.basePos.y + floatY, t.basePos.z);
          if (!s.reducedMotion) {
            t.mesh.rotation.x += dt * t.rotSpeed.x;
            t.mesh.rotation.y += dt * t.rotSpeed.y;
          }
        }
      }

      if (stagePropsGroup.visible) {
        ringMatA.opacity = propsAppear * 0.65;
        ringMatB.opacity = propsAppear * 0.38;
        torusMat.opacity = propsAppear * 0.58;
        branchMat.opacity = propsAppear * 0.62;

        if (!s.reducedMotion) {
          qualifyGroup.rotation.z = elapsedSec * 0.45;
          validateGroup.rotation.y = elapsedSec * 0.6;
          validateGroup.rotation.x = Math.sin(elapsedSec * 0.5) * 0.25;
        }
      }

      // Bright blue fireball + razor-thin hairline tail running ahead of POV camera
      pipelineCurve.getPointAt(runT, ballPosVec);
      signalDotGroup.position.copy(ballPosVec);
      const dotFade = smoothstep(0.6, 0.65, p);
      signalDotGroup.visible = dotFade > 0.005;
      signalDotGroup.scale.setScalar(1 + Math.sin(elapsedSec * 5.2) * 0.05);
      coreBallMat.opacity = dotFade;
      innerGlowMat.opacity = dotFade * 0.72;
      haloMat.opacity = dotFade * 0.84;
      blueLight.intensity = dotFade * 95;

      const segs = Math.floor(runT * tubularSegments);
      const indexCount = segs * radialSegments * 6;
      tailCoreGeo.setDrawRange(0, indexCount);
      tailHaloGeo.setDrawRange(0, indexCount);
      tailCoreMat.uniforms.uTip.value = runT;
      tailHaloMat.uniforms.uTip.value = runT;
      tailCoreMesh.visible = runT > 0.004;
      tailHaloMesh.visible = runT > 0.004;

      const isMobile = (container ? container.clientWidth : 1000) < 640;
      const targetBank = sampleOrbitAndBreachCamera(
        p,
        runT,
        isMobile,
        camPosVec,
        lookTargetVec,
      );

      const driftX = s.reducedMotion
        ? 0
        : Math.sin(elapsedSec * 0.55) * 0.045 + Math.cos(elapsedSec * 1.13) * 0.015;
      const driftY = s.reducedMotion
        ? 0
        : Math.cos(elapsedSec * 0.48) * 0.035 + Math.sin(elapsedSec * 0.97) * 0.012;
      const driftRoll = s.reducedMotion ? 0 : Math.sin(elapsedSec * 0.41) * 0.01;

      camera.position.set(
        camPosVec.x +
          driftX +
          (s.reducedMotion ? 0 : s.pointerX * 0.16 * (1 - universeAppear)),
        camPosVec.y +
          driftY -
          (s.reducedMotion ? 0 : s.pointerY * 0.12 * (1 - universeAppear)),
        camPosVec.z,
      );

      const lookDamp = s.reducedMotion ? 1 : 1 - Math.exp(-10.0 * dt);
      lookSmoothVec.lerp(lookTargetVec, lookDamp);
      camera.lookAt(lookSmoothVec);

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
      starGeo.dispose();
      starMat.dispose();
      obsidianGeo.dispose();
      obsidianMat.dispose();
      apacheGeo.dispose();
      apacheMat.dispose();
      marketTearMat.dispose();
      marketThreadGeos.forEach((g) => g.dispose());
      marketThreadMat.dispose();
      ringGeoA.dispose();
      ringGeoB.dispose();
      ringMatA.dispose();
      ringMatB.dispose();
      torusGeo.dispose();
      torusMat.dispose();
      branchGeoA.dispose();
      branchGeoB.dispose();
      branchMat.dispose();
      coreBallGeo.dispose();
      coreBallMat.dispose();
      innerGlowGeo.dispose();
      innerGlowMat.dispose();
      haloMat.dispose();
      tailCoreGeo.dispose();
      tailCoreMat.dispose();
      tailHaloGeo.dispose();
      tailHaloMat.dispose();
      pinpointTex.dispose();
      glowSpriteTex.dispose();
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
