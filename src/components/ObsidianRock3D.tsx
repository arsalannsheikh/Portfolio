import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import * as THREE from 'three';
import { PALETTES } from '../data/palettes';
import type { PaletteId } from '../data/palettes';
import type { RouterInteractionState } from './SpaceStarfield';

interface ObsidianRock3DProps {
  palette: PaletteId;
  interactionRef: MutableRefObject<RouterInteractionState>;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createLiquidObsidianEnvMap(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pure pitch-black obsidian void so dark areas read as deep volcanic glass
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 1024, 512);

    ctx.save();
    // Crisp high-contrast curved studio softbox ribbons (pure white & warm champagne silver, zero blue blotches!)
    ctx.filter = 'blur(3px)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(130, 108);
    ctx.bezierCurveTo(285, 42, 510, 52, 680, 126);
    ctx.stroke();

    // Sweeping vertical S-ribbon reflection across the obsidian belly
    ctx.strokeStyle = 'rgba(248, 246, 240, 0.86)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(430, 160);
    ctx.bezierCurveTo(475, 245, 392, 340, 448, 430);
    ctx.stroke();

    // Soft sculpted studio bounce window on upper right
    const patchGrad = ctx.createRadialGradient(785, 195, 8, 785, 195, 86);
    patchGrad.addColorStop(0, 'rgba(255, 250, 240, 0.95)');
    patchGrad.addColorStop(0.45, 'rgba(255, 224, 178, 0.42)');
    patchGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = patchGrad;
    ctx.beginPath();
    ctx.arc(785, 195, 86, 0, Math.PI * 2);
    ctx.fill();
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
  const geo = new THREE.SphereGeometry(1.56, 112, 84);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    // Broad natural conchoidal glass flow folds creating crisp liquid obsidian light ribbons
    const swellA = Math.sin(dir.x * 1.9 + dir.y * 1.3) * 0.14;
    const swellB = Math.cos(dir.z * 1.75 - dir.x * 1.25) * 0.11;
    const ripple = Math.sin(dir.y * 2.8 + dir.z * 2.1 + dir.x * 1.4) * 0.055;
    const r = 1.56 * (1 + swellA + swellB + ripple);
    v.set(dir.x * r * 1.07, dir.y * r * 0.95, dir.z * r * 0.91);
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
}: ObsidianRock3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paletteRef = useRef<PaletteId>(palette);

  useEffect(() => {
    paletteRef.current = palette;
  }, [palette]);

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
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.08, 8.8);

    const envMap = createLiquidObsidianEnvMap(renderer);
    scene.environment = envMap;

    const pinpointTex = createPinpointTexture();
    const glowSpriteTex = createGlowSpriteTexture();

    // 1. 3D Parallax Pinpoint Starfield extending deep across the entire pipeline tunnel
    const starCount = 820;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const ry = (Math.sin(i * 78.233) * 28461.123) % 1;
      const rz = (Math.sin(i * 45.164) * 19384.712) % 1;
      starPos[i * 3] = (Math.abs(rx) - 0.5) * 44;
      starPos[i * 3 + 1] = (Math.abs(ry) - 0.5) * 34 - 2.5;
      starPos[i * 3 + 2] = (Math.abs(rz) - 0.5) * 38 - 9;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: new THREE.Color('#E2F2FF'),
      map: pinpointTex,
      size: 0.09,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 2. Wormhole Warp Streaks during black-hole breach (p = 0.30 -> 0.45)
    const warpCount = 72;
    const warpPositions = new Float32Array(warpCount * 6);
    for (let i = 0; i < warpCount; i += 1) {
      const ang = (i / warpCount) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = 0.45 + (i % 7) * 0.24;
      const z = -((i % 12) * 0.65);
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      warpPositions[i * 6] = x;
      warpPositions[i * 6 + 1] = y;
      warpPositions[i * 6 + 2] = z;
      warpPositions[i * 6 + 3] = x;
      warpPositions[i * 6 + 4] = y;
      warpPositions[i * 6 + 5] = z - 1.4;
    }
    const warpGeo = new THREE.BufferGeometry();
    warpGeo.setAttribute('position', new THREE.BufferAttribute(warpPositions, 3));
    const warpMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#7DD3FC'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const warpLines = new THREE.LineSegments(warpGeo, warpMat);
    scene.add(warpLines);

    // 3. True Pitch Volcanic Obsidian Glass + Warm Molten-Amber / Ice Rim Edge (no blue patch in stone!)
    const monolithGroup = new THREE.Group();
    scene.add(monolithGroup);

    const obsidianGeo = buildLiquidObsidianGeometry();
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#020203'),
      emissive: new THREE.Color('#000000'),
      metalness: 0.04,
      roughness: 0.01,
      clearcoat: 1.0,
      clearcoatRoughness: 0.008,
      ior: 1.54,
      reflectivity: 1.0,
      iridescence: 0.26,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [110, 320],
      envMapIntensity: 4.0,
      transparent: true,
      opacity: 1,
    });

    obsidianMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vLiqNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vLiqNorm = normalize(normalMatrix * normal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vLiqNorm;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float ndotv = clamp(abs(dot(normalize(vLiqNorm), normalize(vViewPosition))), 0.0, 1.0);
           // Crisp glowing warm amber-gold obsidian rim outline matching wularstudio volcanic glass
           float rimEdge = pow(1.0 - ndotv, 4.6);
           vec3 rimTint = mix(vec3(1.0, 0.56, 0.14), vec3(1.0, 0.92, 0.72), rimEdge);
           totalEmissiveRadiance += rimTint * rimEdge * 3.8;`,
        );
    };

    const obsidianMesh = new THREE.Mesh(obsidianGeo, obsidianMat);
    monolithGroup.add(obsidianMesh);

    // 4. New Universe Apache Tears scattered all along the pipeline universe
    const apacheGeo = buildApacheTearGeometry();
    const apacheMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#060912'),
      emissive: new THREE.Color('#071429'),
      emissiveIntensity: 0.24,
      metalness: 0.1,
      roughness: 0.025,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      envMapIntensity: 3.8,
      transparent: true,
      opacity: 0,
    });

    const universeTearsGroup = new THREE.Group();
    scene.add(universeTearsGroup);

    const tearCount = 52;
    const universeTears = Array.from({ length: tearCount }, (_, i) => {
      const mesh = new THREE.Mesh(apacheGeo, apacheMat);
      const scale = 0.08 + (i % 5) * 0.042;
      mesh.scale.setScalar(scale);

      const angle = (i / tearCount) * Math.PI * 2 + (i % 3) * 0.45;
      const rad = 1.65 + (i % 7) * 0.78;
      const depthZ = -2.2 - (i % 14) * 1.15;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * rad,
        Math.sin(angle) * rad * 0.78 - (i % 5) * 0.9,
        depthZ,
      );
      mesh.position.copy(basePos);
      universeTearsGroup.add(mesh);

      return {
        mesh,
        basePos,
        floatPhase: i * 0.81,
        rotSpeed: new THREE.Vector3(
          0.35 + (i % 3) * 0.2,
          0.45 + (i % 4) * 0.18,
          0.25 + (i % 2) * 0.2,
        ),
      };
    });

    // 5. Pipeline Trajectory inside the Apache Tears Universe:
    // Small dot starts near (0, -0.3, -4.5) -> runs through Capture -> Qualify -> Validate -> Route -> enters About!
    const pipelineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, -0.2, -4.4),    // Start in new universe
      new THREE.Vector3(1.55, -0.65, -5.8),  // Stage 01: Capture (rightward intake)
      new THREE.Vector3(-0.95, -1.35, -7.8), // Stage 02: Qualify (threads filter gate)
      new THREE.Vector3(1.2, -2.05, -9.8),   // Stage 03: Validate (schema orbital arcs)
      new THREE.Vector3(-0.6, -2.95, -11.6), // Stage 04: Route & CRM (branching toward About)
      new THREE.Vector3(-0.6, -4.15, -12.4), // Exits down seamlessly into About
    ]);

    const tubularSegments = 160;
    const radialSegments = 8;

    // Razor-thin hairline 3D line matching the strokeWidth="2.5" About curve!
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

    // 6. Stage-Specific 3D Background Structures Positioned Directly Along the Pipeline Milestones!
    const stagePropsGroup = new THREE.Group();
    scene.add(stagePropsGroup);

    // Stage 01 (Capture): Swarm of subtle converging intake motes around point t = 0.20
    const capturePt = pipelineCurve.getPointAt(0.2);
    const captureMoteCount = 56;
    const capturePos = new Float32Array(captureMoteCount * 3);
    const captureSeeds = Array.from({ length: captureMoteCount }, (_, i) => ({
      ang: (i / captureMoteCount) * Math.PI * 2,
      rad: 0.35 + (i % 7) * 0.26,
      zOff: ((i % 5) - 2) * 0.25,
      speed: 0.5 + (i % 4) * 0.25,
    }));
    const captureGeo = new THREE.BufferGeometry();
    captureGeo.setAttribute('position', new THREE.BufferAttribute(capturePos, 3));
    const captureMat = new THREE.PointsMaterial({
      color: new THREE.Color('#60A5FA'),
      map: pinpointTex,
      size: 0.08,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const capturePoints = new THREE.Points(captureGeo, captureMat);
    capturePoints.position.copy(capturePt);
    stagePropsGroup.add(capturePoints);

    // Stage 02 (Qualify): Twin crisp filter threshold rings around point t = 0.44
    const qualifyPt = pipelineCurve.getPointAt(0.44);
    const qualifyTangent = pipelineCurve.getTangentAt(0.44);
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

    // Stage 03 (Validate): Concentric tilted schema verification orbital arcs around t = 0.68
    const validatePt = pipelineCurve.getPointAt(0.68);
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

    // Stage 04 (Route & CRM): Branching luminous output threads splitting off t = 0.86
    const routePt = pipelineCurve.getPointAt(0.86);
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

    // 7. Tiny Crisp Pinpoint Glowing Signal Dot (identical size to the About curve dot!)
    const signalDotGroup = new THREE.Group();
    scene.add(signalDotGroup);

    const coreBallGeo = new THREE.SphereGeometry(0.028, 20, 20);
    const coreBallMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F0FDFF'),
      transparent: true,
      opacity: 0,
    });
    const coreBallMesh = new THREE.Mesh(coreBallGeo, coreBallMat);
    signalDotGroup.add(coreBallMesh);

    const innerGlowGeo = new THREE.SphereGeometry(0.048, 20, 20);
    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22D3EE'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerGlowMesh = new THREE.Mesh(innerGlowGeo, innerGlowMat);
    signalDotGroup.add(innerGlowMesh);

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

    const blueLight = new THREE.PointLight('#22D3EE', 0, 8, 2);
    signalDotGroup.add(blueLight);

    // 8. Movie Camera Flight Curve:
    // Rest -> Zoom RIGHT closer -> Move LEFT closer -> Plunge IN (black hole warp) -> Follow small dot sideways/deep through Capture -> Qualify -> Validate -> Route -> About!
    const camPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.08, 8.8),    // p = 0.00: rest liquid Obsidian
      new THREE.Vector3(2.45, 0.42, 5.15),  // p = 0.14: zoom RIGHT closer
      new THREE.Vector3(-1.75, -0.22, 2.85),// p = 0.28: sweep LEFT closer
      new THREE.Vector3(0.0, 0.0, 0.2),     // p = 0.40: black-hole entry
      new THREE.Vector3(0.15, -0.1, -2.2),  // p = 0.50: enter new universe, spot small dot
      new THREE.Vector3(1.15, -0.5, -3.7),  // p = 0.60: follow dot sideways through Capture
      new THREE.Vector3(-0.7, -1.15, -5.7), // p = 0.72: follow through Qualify gates
      new THREE.Vector3(0.95, -1.85, -7.7), // p = 0.84: pan around Validate arcs
      new THREE.Vector3(-0.6, -3.3, -10.0), // p = 1.00: follow Route downward toward About
    ]);

    const ambient = new THREE.AmbientLight('#181A22', 0.16);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFFDF8', 3.6);
    keyLight.position.set(3.4, 5.2, 5.4);
    scene.add(keyLight);

    const rimLeft = new THREE.DirectionalLight('#FFCC88', 1.8);
    rimLeft.position.set(-5.2, -1.6, -2.0);
    scene.add(rimLeft);

    const rimCool = new THREE.DirectionalLight('#E2E8F0', 1.1);
    rimCool.position.set(2.8, -4.5, -2.5);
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
    const camPosVec = new THREE.Vector3();
    const lookTargetVec = new THREE.Vector3();
    const ballPosVec = new THREE.Vector3();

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
        rimCool.color.set(pal.midHex);
      }

      const p = s.scrollProgress;

      // Breach window: 0.30 -> 0.45
      const warpPeak =
        smoothstep(0.3, 0.38, p) * (1 - smoothstep(0.38, 0.46, p));
      const obsidianFadeOut = 1 - smoothstep(0.33, 0.42, p);
      const universeAppear = smoothstep(0.4, 0.5, p);
      const dotAppear = smoothstep(0.42, 0.52, p);
      // Small signal starts running through pipeline stages from p = 0.48 -> 1.00!
      const runT = smoothstep(0.48, 1.0, p);

      if (!s.reducedMotion) {
        spinY += dt * (0.2 + s.charge * 1.1 + s.recoil * 1.3);
      }

      monolithGroup.visible = obsidianFadeOut > 0.01;
      obsidianMat.opacity = obsidianFadeOut;
      if (monolithGroup.visible) {
        const targetRotX = -s.pointerY * 0.25 + Math.sin(elapsedSec * 0.8) * 0.05;
        const targetRotY = spinY + s.pointerX * 0.35;
        monolithGroup.rotation.x += (targetRotX - monolithGroup.rotation.x) * 0.09;
        monolithGroup.rotation.y += (targetRotY - monolithGroup.rotation.y) * 0.09;
        const pressScale = 1 - s.charge * 0.06 + s.recoil * 0.08;
        monolithGroup.scale.setScalar(pressScale);
      }

      warpMat.opacity = warpPeak * 0.85;
      warpLines.visible = warpPeak > 0.02;
      if (warpLines.visible) {
        warpLines.position.set(0, 0, ((elapsedSec * 8) % 2) - 1);
      }

      const tearsOpacity = universeAppear * (1 - smoothstep(0.96, 1.0, p) * 0.25);
      universeTearsGroup.visible = tearsOpacity > 0.01;
      stagePropsGroup.visible = universeAppear > 0.02;
      apacheMat.opacity = tearsOpacity;
      if (universeTearsGroup.visible) {
        for (let i = 0; i < universeTears.length; i += 1) {
          const t = universeTears[i];
          const floatY = s.reducedMotion
            ? 0
            : Math.sin(elapsedSec * 1.1 + t.floatPhase) * 0.14;
          t.mesh.position.set(
            t.basePos.x,
            t.basePos.y + floatY,
            t.basePos.z,
          );
          if (!s.reducedMotion) {
            t.mesh.rotation.x += dt * t.rotSpeed.x;
            t.mesh.rotation.y += dt * t.rotSpeed.y;
          }
        }
      }

      // Animate stage backdrops gently
      if (stagePropsGroup.visible) {
        const cAttr = captureGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < captureMoteCount; i += 1) {
          const cs = captureSeeds[i];
          const pull = 1 - ((elapsedSec * cs.speed * 0.35) % 1);
          const ang = cs.ang + elapsedSec * 0.35;
          cAttr.setXYZ(
            i,
            Math.cos(ang) * cs.rad * pull,
            Math.sin(ang) * cs.rad * 0.65 * pull,
            cs.zOff,
          );
        }
        cAttr.needsUpdate = true;

        if (!s.reducedMotion) {
          qualifyGroup.rotation.z = elapsedSec * 0.45;
          validateGroup.rotation.y = elapsedSec * 0.6;
          validateGroup.rotation.x = Math.sin(elapsedSec * 0.5) * 0.25;
        }
      }

      // Small pinpoint luminous signal dot ONLY appears inside new universe AFTER obsidian clears (p >= 0.42)!
      pipelineCurve.getPointAt(runT, ballPosVec);
      signalDotGroup.position.copy(ballPosVec);
      signalDotGroup.visible = p >= 0.41 && dotAppear > 0.01;
      const orbPulse = 1 + Math.sin(elapsedSec * 5.2) * 0.05;
      signalDotGroup.scale.setScalar(orbPulse);
      coreBallMat.opacity = dotAppear;
      innerGlowMat.opacity = dotAppear * 0.72;
      haloMat.opacity = dotAppear * 0.84;
      blueLight.intensity = p >= 0.41 ? dotAppear * 95 : 0;

      const segs = Math.floor(runT * tubularSegments);
      const indexCount = segs * radialSegments * 6;
      tailCoreGeo.setDrawRange(0, indexCount);
      tailHaloGeo.setDrawRange(0, indexCount);
      tailCoreMat.uniforms.uTip.value = runT;
      tailHaloMat.uniforms.uTip.value = runT;
      tailCoreMesh.visible = runT > 0.005;
      tailHaloMesh.visible = runT > 0.005;

      // Camera flight + chasing the running dot sideways through each stage
      camPosCurve.getPointAt(p, camPosVec);
      const isMobile = (container ? container.clientWidth : 1000) < 640;
      if (isMobile && p < 0.3) {
        camPosVec.z *= 1.15;
      }

      const holeShake = !s.reducedMotion ? warpPeak * 0.14 : 0;
      camera.position.set(
        camPosVec.x +
          s.pointerX * 0.22 * (1 - universeAppear) +
          holeShake * Math.sin(now * 0.072),
        camPosVec.y -
          s.pointerY * 0.16 * (1 - universeAppear) +
          holeShake * Math.cos(now * 0.064),
        camPosVec.z,
      );

      if (p < 0.4) {
        lookTargetVec.set(0, 0, 0);
      } else if (p < 0.5) {
        const blend = smoothstep(0.4, 0.5, p);
        lookTargetVec.lerpVectors(
          new THREE.Vector3(0, 0, -4.4),
          ballPosVec,
          blend,
        );
      } else {
        const aheadPt = pipelineCurve.getPointAt(Math.min(1, runT + 0.06));
        lookTargetVec.lerpVectors(ballPosVec, aheadPt, 0.48);
      }
      camera.lookAt(lookTargetVec);

      const bankRoll = !s.reducedMotion
        ? Math.sin(p * Math.PI * 3.0) * 0.07
        : 0;
      camera.rotateZ(bankRoll);

      renderer.render(scene, camera);
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      starGeo.dispose();
      starMat.dispose();
      warpGeo.dispose();
      warpMat.dispose();
      obsidianGeo.dispose();
      obsidianMat.dispose();
      apacheGeo.dispose();
      apacheMat.dispose();
      captureGeo.dispose();
      captureMat.dispose();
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
