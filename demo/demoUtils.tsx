import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Font } from 'opentype.js';
import { Lattice3D, type InterpMode, type Vec3 } from '../app/lattice3d.ts';
import { buildTextGeometry } from '../app/textGeometry.ts';
import type { MaterialType } from '../app/context/StudioContext.tsx';

export function useReducedMotion(): boolean {
  const prefers =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return prefers;
}

export function createDemoMaterial(type: MaterialType, colorHex: string): THREE.Material {
  switch (type) {
    case 'clay':
      return new THREE.MeshStandardMaterial({
        color: 0xc9b19c,
        roughness: 0.82,
        metalness: 0.04,
      });
    case 'chrome':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.14,
        metalness: 0.92,
      });
    case 'normal':
      return new THREE.MeshNormalMaterial({ flatShading: false });
    case 'wire':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        wireframe: true,
        roughness: 0.5,
      });
    case 'studio':
    default:
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.34,
        metalness: 0.12,
      });
  }
}

export function lerpPoints(a: readonly Vec3[], b: readonly Vec3[], t: number, out: Vec3[]): void {
  const len = Math.min(a.length, b.length, out.length);
  for (let i = 0; i < len; i++) {
    out[i].x = a[i].x + (b[i].x - a[i].x) * t;
    out[i].y = a[i].y + (b[i].y - a[i].y) * t;
    out[i].z = a[i].z + (b[i].z - a[i].z) * t;
  }
}

export function applyLatticeToGeometry(
  geometry: THREE.BufferGeometry,
  basePositions: Float32Array,
  boundsSize: THREE.Vector3,
  lattice: Lattice3D,
  interp: InterpMode,
  strength: number,
): void {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const sx = boundsSize.x;
  const sy = boundsSize.y;
  const sz = boundsSize.z;
  const invX = 1 / sx;
  const invY = 1 / sy;
  const invZ = 1 / sz;
  const out: Vec3 = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < basePositions.length; i += 3) {
    lattice.evaluate(
      basePositions[i] * invX,
      basePositions[i + 1] * invY,
      basePositions[i + 2] * invZ,
      interp,
      strength,
      out,
    );
    arr[i] = out.x * sx;
    arr[i + 1] = out.y * sy;
    arr[i + 2] = out.z * sz;
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
}

export function buildCageVertices(
  lattice: Lattice3D,
  boundsSize: THREE.Vector3,
  interp: InterpMode,
  strength: number,
  samples = 12,
): Float32Array {
  const lineVerts: number[] = [];
  const out: Vec3 = { x: 0, y: 0, z: 0 };
  const { resU, resV, resW } = lattice;
  const pushEval = (u: number, v: number, w: number) => {
    const nx = resU === 1 ? 0 : u - 0.5;
    const ny = resV === 1 ? 0 : v - 0.5;
    const nz = resW === 1 ? 0 : w - 0.5;
    lattice.evaluate(nx, ny, nz, interp, strength, out);
    lineVerts.push(out.x * boundsSize.x, out.y * boundsSize.y, out.z * boundsSize.z);
  };

  for (let k = 0; k < resW; k++) {
    const w = resW === 1 ? 0.5 : k / (resW - 1);
    for (let j = 0; j < resV; j++) {
      const v = resV === 1 ? 0.5 : j / (resV - 1);
      for (let s = 0; s < samples; s++) {
        pushEval(s / samples, v, w);
        pushEval((s + 1) / samples, v, w);
      }
    }
  }
  for (let k = 0; k < resW; k++) {
    const w = resW === 1 ? 0.5 : k / (resW - 1);
    for (let i = 0; i < resU; i++) {
      const u = resU === 1 ? 0.5 : i / (resU - 1);
      for (let s = 0; s < samples; s++) {
        pushEval(u, s / samples, w);
        pushEval(u, (s + 1) / samples, w);
      }
    }
  }
  for (let j = 0; j < resV; j++) {
    const v = resV === 1 ? 0.5 : j / (resV - 1);
    for (let i = 0; i < resU; i++) {
      const u = resU === 1 ? 0.5 : i / (resU - 1);
      for (let s = 0; s < samples; s++) {
        pushEval(u, v, s / samples);
        pushEval(u, v, (s + 1) / samples);
      }
    }
  }

  return new Float32Array(lineVerts);
}

export function useBuiltText(
  font: Font | null,
  text: string,
  options?: {
    depth?: number;
    bevel?: number;
    leading?: number;
    tracking?: number;
    subdivide?: boolean;
  },
) {
  const depth = options?.depth ?? 0.45;
  const bevel = options?.bevel ?? 0.035;
  const leading = options?.leading ?? 1.18;
  const tracking = options?.tracking ?? 0.04;
  const subdivide = options?.subdivide ?? true;

  const built = useMemo(() => {
    if (!font) return null;
    return buildTextGeometry(font, {
      text,
      depth,
      bevel,
      leading,
      tracking,
      align: 'center',
      subdivide,
    });
  }, [font, text, depth, bevel, leading, tracking, subdivide]);

  useEffect(() => {
    return () => {
      built?.geometry.dispose();
    };
  }, [built]);

  return built;
}

export function DemoLights() {
  return (
    <>
      <hemisphereLight args={[0xf6f7fa, 0x2a2c32, 0.85]} />
      <directionalLight position={[8, 12, 10]} intensity={2.1} color={0xfff4e6} />
      <directionalLight position={[-10, 4, 6]} intensity={0.95} color={0xb8ccf0} />
      <directionalLight position={[-2, 6, -12]} intensity={0.8} color={0xffd2a6} />
    </>
  );
}
