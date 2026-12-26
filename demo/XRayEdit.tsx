import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Lattice3D } from '../app/lattice3d.ts';
import { useStudio, type MaterialType } from '../app/context/StudioContext.tsx';
import {
  DemoLights,
  applyLatticeToGeometry,
  buildCageVertices,
  createDemoMaterial,
  useBuiltText,
} from './demoUtils.tsx';

function XRayScene({
  xrayActive,
  xrayMaterial,
}: {
  xrayActive: boolean;
  xrayMaterial: MaterialType;
}) {
  const { currentFont, text } = useStudio();
  const built = useBuiltText(currentFont, text, { depth: 0.48, bevel: 0.035, leading: 1.18 });
  const lattice = useMemo(() => {
    const l = new Lattice3D(4, 3, 2);
    l.applyPreset('twist');
    return l;
  }, []);

  useEffect(() => {
    if (!built) return;
    applyLatticeToGeometry(
      built.geometry,
      built.basePositions,
      built.boundsSize,
      lattice,
      'catmull',
      0.9,
    );
  }, [built, lattice]);

  const material = useMemo(
    () => createDemoMaterial(xrayActive ? xrayMaterial : 'studio', '#eceae4'),
    [xrayActive, xrayMaterial],
  );

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const cageGeo = useMemo(() => {
    const bounds = built?.boundsSize ?? new THREE.Vector3(8, 3, 1);
    const verts = buildCageVertices(lattice, bounds, 'catmull', 0.9, 10);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    return geo;
  }, [built, lattice]);

  useEffect(() => {
    return () => {
      cageGeo.dispose();
    };
  }, [cageGeo]);

  const handlePositions = useMemo(() => {
    const bounds = built?.boundsSize ?? new THREE.Vector3(8, 3, 1);
    return lattice.points.map(
      (p) => [p.x * bounds.x, p.y * bounds.y, p.z * bounds.z] as [number, number, number],
    );
  }, [built, lattice]);

  return (
    <>
      <color attach="background" args={[xrayActive ? '#121316' : '#1b1c1f']} />
      <DemoLights />
      {built && <mesh geometry={built.geometry} material={material} />}
      {xrayActive && (
        <group>
          <lineSegments geometry={cageGeo}>
            <lineBasicMaterial color={0xf08030} transparent opacity={0.78} />
          </lineSegments>
          {handlePositions.map((pos, idx) => (
            <mesh key={idx} position={pos}>
              <sphereGeometry args={[0.1, 14, 10]} />
              <meshBasicMaterial color={0xf08030} />
            </mesh>
          ))}
        </group>
      )}
      <OrbitControls enableDamping dampingFactor={0.08} />
    </>
  );
}

export default function XRayEdit() {
  const { loadingFont } = useStudio();
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [xrayMaterial, setXrayMaterial] = useState<MaterialType>('wire');
  const active = pinned || hovered;

  return (
    <main className="demo-page">
      <div className="demo-bar">
        <div className="demo-bar-left">
          <Link to="/demo" className="text-link">
            ← Demos
          </Link>
          <span className="badge-mono">Case C</span>
          <strong>X-Ray / Edit</strong>
        </div>
        <div className="demo-bar-controls">
          <select
            className="demo-select"
            value={xrayMaterial}
            onChange={(e) => setXrayMaterial(e.target.value as MaterialType)}
          >
            <option value="wire">Wireframe</option>
            <option value="clay">Clay</option>
            <option value="normal">Normal</option>
          </select>
          <button
            type="button"
            className={pinned ? 'primary-btn' : 'ghost-btn'}
            onClick={() => setPinned((v) => !v)}
          >
            {pinned ? 'X-Ray: ON' : 'Lock X-Ray'}
          </button>
        </div>
      </div>

      <section
        className="demo-hero-stage"
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <Canvas dpr={[1, 1.5]} camera={{ position: [4.5, 2.2, 10.6], fov: 35 }}>
          <XRayScene xrayActive={active} xrayMaterial={xrayMaterial} />
        </Canvas>
        <div className="demo-hero-copy">
          <p className="demo-kicker">
            {active
              ? `X-Ray Active · ${xrayMaterial} + Lattice Cage`
              : 'Hover stage or tap "Lock X-Ray"'}
          </p>
          <p className="demo-lead">
            普段は完成形だけを見せ、ホバー／切替で裏側の Lattice ケージとメッシュ構造を露出します。
          </p>
        </div>
        {loadingFont && <div className="loading-overlay">Loading 3D font…</div>}
      </section>
    </main>
  );
}
