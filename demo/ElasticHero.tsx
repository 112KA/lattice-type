import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Lattice3D, type Vec3 } from '../app/lattice3d.ts';
import { useStudio } from '../app/context/StudioContext.tsx';
import {
  DemoLights,
  applyLatticeToGeometry,
  buildCageVertices,
  createDemoMaterial,
  useBuiltText,
  useReducedMotion,
} from './demoUtils.tsx';

function ElasticScene({
  pointerRef,
  showCage,
  springStrength,
}: {
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
  showCage: boolean;
  springStrength: number;
}) {
  const { currentFont, text } = useStudio();
  const reduced = useReducedMotion();
  const built = useBuiltText(currentFont, text, { depth: 0.48, bevel: 0.035, leading: 1.18 });
  const material = useMemo(() => createDemoMaterial('studio', '#eceae4'), []);
  const latticeRef = useRef<Lattice3D | null>(null);
  const restPointsRef = useRef<Vec3[]>([]);
  const velocitiesRef = useRef<Vec3[]>([]);
  const cageLineRef = useRef<THREE.LineSegments | null>(null);

  if (!latticeRef.current) {
    const l = new Lattice3D(5, 3, 2);
    latticeRef.current = l;
    restPointsRef.current = l.clonePoints();
    velocitiesRef.current = l.points.map(() => ({ x: 0, y: 0, z: 0 }));
  }

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, rawDelta) => {
    if (!built || !latticeRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const l = latticeRef.current;
    const rest = restPointsRef.current;
    const vel = velocitiesRef.current;
    const ptr = pointerRef.current;

    const stiffness = 68;
    const damping = 9.5;
    let maxMove = 0;

    for (let i = 0; i < l.points.length; i++) {
      const rp = rest[i];
      let tx = rp.x;
      let ty = rp.y;
      let tz = rp.z;

      if (!reduced && ptr.active) {
        const dx = rp.x - ptr.x * 0.55;
        const dy = rp.y - ptr.y * 0.45;
        const distSq = dx * dx + dy * dy;
        const pull = Math.exp(-distSq * 6.5) * springStrength;
        tx += ptr.x * 0.22 * pull;
        ty += ptr.y * 0.2 * pull;
        tz += 0.52 * pull * (rp.z >= 0 ? 1 : 0.45);
      }

      const p = l.points[i];
      const v = vel[i];
      v.x += (tx - p.x) * stiffness * dt;
      v.y += (ty - p.y) * stiffness * dt;
      v.z += (tz - p.z) * stiffness * dt;
      const damp = Math.exp(-damping * dt);
      v.x *= damp;
      v.y *= damp;
      v.z *= damp;

      p.x += v.x * dt;
      p.y += v.y * dt;
      p.z += v.z * dt;

      const m = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z);
      if (m > maxMove) maxMove = m;
    }

    if (maxMove > 0.0004 || ptr.active) {
      applyLatticeToGeometry(
        built.geometry,
        built.basePositions,
        built.boundsSize,
        l,
        'catmull',
        1,
      );
      if (showCage && cageLineRef.current) {
        const verts = buildCageVertices(l, built.boundsSize, 'catmull', 1, 8);
        cageLineRef.current.geometry.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      }
    }
  });

  return (
    <>
      <color attach="background" args={['#151619']} />
      <DemoLights />
      {built && <mesh geometry={built.geometry} material={material} />}
      {showCage && (
        <lineSegments ref={cageLineRef}>
          <bufferGeometry />
          <lineBasicMaterial color={0xf08030} transparent opacity={0.48} />
        </lineSegments>
      )}
    </>
  );
}

export default function ElasticHero() {
  const { loadingFont } = useStudio();
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const [showCage, setShowCage] = useState(false);
  const [springStrength, setSpringStrength] = useState(0.9);

  return (
    <main className="demo-page">
      <div className="demo-bar">
        <div className="demo-bar-left">
          <Link to="/demo" className="text-link">
            ← Demos
          </Link>
          <span className="badge-mono">Case A</span>
          <strong>Elastic Hero</strong>
        </div>
        <div className="demo-bar-controls">
          <label className="demo-inline-slider">
            <span>Pull</span>
            <input
              type="range"
              min="0.2"
              max="1.6"
              step="0.05"
              value={springStrength}
              onChange={(e) => setSpringStrength(parseFloat(e.target.value))}
            />
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showCage}
              onChange={(e) => setShowCage(e.target.checked)}
            />
            <span>Cage</span>
          </label>
        </div>
      </div>

      <section
        className="demo-hero-stage"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          pointerRef.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
          pointerRef.current.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
          pointerRef.current.active = true;
        }}
        onPointerLeave={() => {
          pointerRef.current.active = false;
        }}
      >
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.4, 11.2], fov: 35 }}>
          <ElasticScene
            pointerRef={pointerRef}
            showCage={showCage}
            springStrength={springStrength}
          />
        </Canvas>
        <div className="demo-hero-copy">
          <p className="demo-kicker">Interactive Typography · Move pointer or touch</p>
          <p className="demo-lead">
            カーソルを近づけると近くの制御点だけが引き寄せられ、離すとバネで戻ります。
          </p>
        </div>
        {loadingFont && <div className="loading-overlay">Loading 3D font…</div>}
      </section>
    </main>
  );
}
