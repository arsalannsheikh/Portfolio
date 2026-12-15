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

function sculptObsidianGeometry(radius: number): THREE.IcosahedronGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    // Multi-frequency harmonic ridges creating conchoidal volcanic obsidian facets
    const ridgeA = Math.sin(dir.x * 3.4 + dir.y * 2.7) * Math.cos(dir.z * 3.1);
    const ridgeB = Math.abs(Math.sin(dir.y * 4.8 - dir.x * 2.2));
    const shelf = Math.sin(dir.z * 5.6 + dir.x * 3.9) * 0.09;

    const disp = 1 + ridgeA * 0.19 - ridgeB * 0.14 + shelf;
    v.multiplyScalar(disp);
    // Slight vertical sculptural elongation like an unpolished mineral monolith
    v.y *= 1.12;
    v.x *= 0.94;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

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
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.15, 5.1);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Sculpted Obsidian Monolith
    const rockGeo = sculptObsidianGeometry(1.16);
    const rockMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#070b14'),
      emissive: new THREE.Color('#061121'),
      emissiveIntensity: 0.75,
      metalness: 0.34,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      flatShading: true,
    });
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rootGroup.add(rockMesh);

    // Glowing obsidian fracture edges
    const edgesGeo = new THREE.EdgesGeometry(rockGeo, 18);
    const edgesMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(PALETTES[paletteRef.current].three.midHex),
      transparent: true,
      opacity: 0.56,
    });
    const edgesMesh = new THREE.LineSegments(edgesGeo, edgesMat);
    edgesMesh.scale.setScalar(1.004);
    rootGroup.add(edgesMesh);

    // Inner luminous mineral core visible in fracture gaps / recoil
    const innerGeo = new THREE.IcosahedronGeometry(0.68, 1);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(PALETTES[paletteRef.current].three.coreHex),
      transparent: true,
      opacity: 0.34,
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    rootGroup.add(innerMesh);

    // Chipped orbiting obsidian micro-shards
    const shardGeo = new THREE.TetrahedronGeometry(0.085, 0);
    const shardGroup = new THREE.Group();
    rootGroup.add(shardGroup);

    const shards: {
      mesh: THREE.Mesh;
      baseRadius: number;
      angle: number;
      speed: number;
      heightAmp: number;
      phase: number;
    }[] = [];

    for (let i = 0; i < 8; i += 1) {
      const shardMesh = new THREE.Mesh(shardGeo, rockMat);
      shardMesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      shardGroup.add(shardMesh);
      shards.push({
        mesh: shardMesh,
        baseRadius: 1.62 + (i % 3) * 0.2,
        angle: (i / 8) * Math.PI * 2,
        speed: (0.28 + (i % 3) * 0.12) * (i % 2 === 0 ? 1 : -1),
        heightAmp: 0.35 + (i % 2) * 0.25,
        phase: i * 0.9,
      });
    }

    // 3-point obsidian specular lighting
    const ambient = new THREE.AmbientLight('#8fb6ff', 0.45);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(
      PALETTES[paletteRef.current].three.midHex,
      26,
      14,
      1.6,
    );
    keyLight.position.set(2.8, 2.4, 3.4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(
      PALETTES[paletteRef.current].three.fromHex,
      28,
      14,
      1.6,
    );
    rimLight.position.set(-3.2, -1.6, -1.2);
    scene.add(rimLight);

    const bounceLight = new THREE.PointLight(
      PALETTES[paletteRef.current].three.toHex,
      18,
      12,
      1.8,
    );
    bounceLight.position.set(0.4, -3.1, 2.2);
    scene.add(bounceLight);

    function resize() {
      if (!container) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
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

    function renderFrame(now: number) {
      rafId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = interactionRef.current;
      if ((!s.inView || document.hidden) && now > 100) {
        return;
      }

      const pal = PALETTES[paletteRef.current].three;
      edgesMat.color.set(pal.midHex);
      innerMat.color.set(pal.coreHex);
      keyLight.color.set(pal.midHex);
      rimLight.color.set(pal.fromHex);
      bounceLight.color.set(pal.toHex);

      if (!s.reducedMotion) {
        spinY += dt * (0.28 + s.charge * 1.45 + s.recoil * 1.8);
      }

      const targetRotX = -s.pointerY * 0.34 + Math.sin(now * 0.001) * 0.06;
      const targetRotY = spinY + s.pointerX * 0.42;

      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.1;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.1;

      const scaleTarget = 1 - s.charge * 0.09 + s.recoil * 0.13;
      rootGroup.scale.setScalar(scaleTarget);

      edgesMat.opacity = 0.46 + s.charge * 0.48 + s.recoil * 0.35;
      innerMat.opacity = 0.28 + s.charge * 0.5 + s.recoil * 0.42;
      rockMat.emissiveIntensity = 0.65 + s.charge * 0.7 + s.recoil * 0.8;

      for (let i = 0; i < shards.length; i += 1) {
        const sh = shards[i];
        if (!sh) continue;
        if (!s.reducedMotion) {
          sh.angle += dt * sh.speed * (1 + s.charge * 1.8 + s.recoil * 2.2);
        }
        const radial = sh.baseRadius - s.charge * 0.22 + s.recoil * 0.48;
        sh.mesh.position.set(
          Math.cos(sh.angle) * radial,
          Math.sin(now * 0.0012 + sh.phase) * sh.heightAmp,
          Math.sin(sh.angle) * radial,
        );
        sh.mesh.rotation.x += dt * 0.9;
        sh.mesh.rotation.y += dt * 0.7;
      }

      renderer.render(scene, camera);
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      rockGeo.dispose();
      rockMat.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      shardGeo.dispose();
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
