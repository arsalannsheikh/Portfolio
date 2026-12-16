import { useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import * as THREE from 'three';
import {
  CAMERA_PATH_POINTS,
  FILM_CHAPTERS,
  LOOKAT_PATH_POINTS,
} from '../../data/filmChapters';
import { PALETTES } from '../../data/palettes';
import type { PaletteId } from '../../data/palettes';

export interface FilmScrollState {
  targetP: number;
  smoothP: number;
  reducedMotion: boolean;
}

interface FilmCanvasProps {
  palette: PaletteId;
  scrollStateRef: MutableRefObject<FilmScrollState>;
  onReady: () => void;
  onWebglError: () => void;
}

function buildLiquidObsidianGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(1.48, 96, 72);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const swellA = Math.sin(dir.x * 1.45 + dir.y * 1.15) * 0.12;
    const swellB = Math.cos(dir.z * 1.35 - dir.x * 1.05) * 0.095;
    const r = 1.48 * (1 + swellA + swellB);
    v.set(dir.x * r * 1.08, dir.y * r * 0.95, dir.z * r * 0.92);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createLiquidObsidianEnvMap(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
    baseGrad.addColorStop(0, '#070212');
    baseGrad.addColorStop(0.5, '#010004');
    baseGrad.addColorStop(1, '#090318');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.save();
    ctx.filter = 'blur(9px)';
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.65)';
    ctx.lineWidth = 38;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(50, 59);
    ctx.bezierCurveTo(142, 21, 260, 26, 355, 67);
    ctx.stroke();

    ctx.filter = 'blur(2px)';
    ctx.strokeStyle = 'rgba(250, 245, 255, 0.96)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(64, 55);
    ctx.bezierCurveTo(142, 22, 255, 27, 341, 64);
    ctx.stroke();

    ctx.filter = 'blur(2px)';
    ctx.strokeStyle = 'rgba(243, 232, 255, 0.85)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(215, 80);
    ctx.bezierCurveTo(237, 122, 196, 170, 224, 215);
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

function ObsidianMonolith() {
  const { gl } = useThree();
  const meshRef = useRef<THREE.Mesh>(null);

  const envTex = useMemo(() => createLiquidObsidianEnvMap(gl), [gl]);
  const geometry = useMemo(() => buildLiquidObsidianGeometry(), []);
  const material = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090314'),
      emissive: new THREE.Color('#130529'),
      emissiveIntensity: 0.35,
      metalness: 0.06,
      roughness: 0.012,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      ior: 1.54,
      iridescence: 0.4,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [180, 420],
      envMapIntensity: 4.2,
    });

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vObsNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vObsNorm = normalize(normalMatrix * normal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vObsNorm;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float ndotv = clamp(abs(dot(normalize(vObsNorm), normalize(vViewPosition))), 0.0, 1.0);
           float rim = pow(1.0 - ndotv, 4.4);
           vec3 rimTint = mix(vec3(0.55, 0.22, 0.96), vec3(0.94, 0.8, 1.0), rim);
           totalEmissiveRadiance += rimTint * rim * 3.4;`,
        );
    };

    return mat;
  }, []);

  useEffect(() => {
    return () => {
      envTex.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, [envTex, geometry, material]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.y += Math.min(0.05, delta) * 0.22;
  });

  return (
    <>
      <primitive object={envTex} attach="environment" />
      <mesh ref={meshRef} geometry={geometry} material={material} />
    </>
  );
}

function PlaceholderChapterBoxes() {
  const chapters = FILM_CHAPTERS.slice(1);
  return (
    <group>
      {chapters.map((ch) => (
        <group key={ch.code} position={ch.boxPos}>
          <mesh rotation={[0.25, ch.index * 0.45, 0.1]}>
            <boxGeometry args={[2.1, 2.1, 2.1]} />
            <meshPhysicalMaterial
              color={ch.accentHex}
              emissive={ch.accentHex}
              emissiveIntensity={0.28}
              roughness={0.18}
              metalness={0.25}
              transparent
              opacity={0.34}
            />
          </mesh>
          <mesh rotation={[0.25, ch.index * 0.45, 0.1]} scale={1.06}>
            <boxGeometry args={[2.1, 2.1, 2.1]} />
            <meshBasicMaterial
              color={ch.accentHex}
              wireframe
              transparent
              opacity={0.75}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CameraPathRig({
  scrollStateRef,
  lineColorHex,
}: {
  scrollStateRef: MutableRefObject<FilmScrollState>;
  lineColorHex: string;
}) {
  const camCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        CAMERA_PATH_POINTS.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        false,
        'centripetal',
        0.5,
      ),
    [],
  );

  const lookCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        LOOKAT_PATH_POINTS.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        false,
        'centripetal',
        0.5,
      ),
    [],
  );

  const guideLine = useMemo(() => {
    const pts = camCurve.getPoints(120);
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: lineColorHex,
      transparent: true,
      opacity: 0.22,
    });
    return new THREE.Line(geo, mat);
  }, [camCurve, lineColorHex]);

  useEffect(() => {
    return () => {
      guideLine.geometry.dispose();
      if (guideLine.material instanceof THREE.Material) {
        guideLine.material.dispose();
      }
    };
  }, [guideLine]);

  const posVec = useMemo(() => new THREE.Vector3(), []);
  const lookVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const s = scrollStateRef.current;
    const dt = Math.min(0.05, delta);
    const lerp = s.reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt);
    s.smoothP += (s.targetP - s.smoothP) * lerp;
    const p = Math.max(0, Math.min(1, s.smoothP));

    camCurve.getPointAt(p, posVec);
    lookCurve.getPointAt(p, lookVec);

    // Subtle handheld drift noise
    const t = state.clock.elapsedTime;
    const driftX = s.reducedMotion ? 0 : Math.sin(t * 0.65) * 0.06;
    const driftY = s.reducedMotion ? 0 : Math.cos(t * 0.55) * 0.04;

    const cam = state.camera;
    cam.position.set(posVec.x + driftX, posVec.y + driftY, posVec.z);
    cam.lookAt(lookVec);

    if (cam instanceof THREE.PerspectiveCamera) {
      const targetFov = 42 - Math.sin(p * Math.PI) * 6;
      if (Math.abs(cam.fov - targetFov) > 0.05) {
        cam.fov += (targetFov - cam.fov) * 0.12;
        cam.updateProjectionMatrix();
      }
    }
  });

  return <primitive object={guideLine} />;
}

export function FilmCanvas({
  palette,
  scrollStateRef,
  onReady,
  onWebglError,
}: FilmCanvasProps) {
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    function onVisChange() {
      setTabHidden(document.hidden);
    }
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  const pal = PALETTES[palette].three;

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={tabHidden ? 'never' : 'always'}
      camera={{ position: [0, 0.15, 7.6], fov: 42, near: 0.1, far: 140 }}
      gl={{
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      }}
      onCreated={() => {
        onReady();
      }}
      onError={() => {
        onWebglError();
      }}
      className="h-full w-full"
    >
      <ambientLight color="#190E2E" intensity={0.35} />
      <directionalLight color="#FAF5FF" position={[4, 5, 5]} intensity={3.2} />
      <directionalLight color="#C084FC" position={[-5, -2, -2]} intensity={2.2} />
      <directionalLight color={pal.midHex} position={[3, -4, -30]} intensity={1.8} />

      <Stars
        radius={40}
        depth={70}
        count={900}
        factor={2.4}
        saturation={0.25}
        fade
        speed={0.4}
      />

      <ObsidianMonolith />
      <PlaceholderChapterBoxes />
      <CameraPathRig scrollStateRef={scrollStateRef} lineColorHex={pal.midHex} />
    </Canvas>
  );
}
