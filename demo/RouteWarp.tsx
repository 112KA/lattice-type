import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Canvas, useFrame } from '@react-three/fiber';
import { Lattice3D, type PresetName, type Vec3 } from '../app/lattice3d.ts';
import { useStudio } from '../app/context/StudioContext.tsx';
import {
  DemoLights,
  applyLatticeToGeometry,
  createDemoMaterial,
  lerpPoints,
  useBuiltText,
  useReducedMotion,
} from './demoUtils.tsx';

type FakeRoute = 'home' | 'works' | 'about';

const ROUTE_CONTENT: Record<
  FakeRoute,
  { text: string; preset: PresetName; heading: string; desc: string }
> = {
  home: {
    text: 'HOME',
    preset: 'wave',
    heading: 'Overview',
    desc: 'ルート遷移の瞬間に Shear / Taper で奥へ歪んで次の見出しへバトンタッチします。',
  },
  works: {
    text: 'WORKS',
    preset: 'taper',
    heading: 'Selected Works',
    desc: '2024–2026 のデザイン・3D・フロントエンド制作物。',
  },
  about: {
    text: 'ABOUT',
    preset: 'arch',
    heading: 'Profile',
    desc: 'タイポグラフィとインタラクティブ実装を横断する制作スタイル。',
  },
};

function WarpScene({ routeKey }: { routeKey: FakeRoute }) {
  const { currentFont } = useStudio();
  const reduced = useReducedMotion();
  const [displayRoute, setDisplayRoute] = useState<FakeRoute>(routeKey);
  const phaseRef = useRef<'idle' | 'out' | 'in'>('idle');
  const tRef = useRef(0);
  const pendingRef = useRef<FakeRoute>(routeKey);

  const built = useBuiltText(currentFont, ROUTE_CONTENT[displayRoute].text, {
    depth: 0.5,
    bevel: 0.04,
    leading: 1.1,
  });
  const material = useMemo(() => createDemoMaterial('studio', '#eceae4'), []);

  const latticeSet = useMemo(() => {
    const l = new Lattice3D(4, 3, 2);
    const flat = l.clonePoints();
    l.applyPreset('shear');
    const warpOut = l.clonePoints();
    l.applyPreset('taper');
    const warpIn = l.clonePoints();
    l.reset();
    return { lattice: l, flat, warpOut, warpIn };
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    if (routeKey === displayRoute && phaseRef.current === 'idle') return;
    if (reduced) {
      setDisplayRoute(routeKey);
      return;
    }
    pendingRef.current = routeKey;
    phaseRef.current = 'out';
    tRef.current = 0;
  }, [routeKey, displayRoute, reduced]);

  useFrame((_, rawDelta) => {
    if (!built) return;
    const dt = Math.min(rawDelta, 0.05);
    const { lattice, flat, warpOut, warpIn } = latticeSet;

    if (phaseRef.current === 'out') {
      tRef.current = Math.min(1, tRef.current + dt * 4.2);
      const ease = tRef.current * tRef.current;
      lerpPoints(flat, warpOut, ease, lattice.points);
      applyLatticeToGeometry(
        built.geometry,
        built.basePositions,
        built.boundsSize,
        lattice,
        'catmull',
        1.15,
      );
      if (tRef.current >= 1) {
        setDisplayRoute(pendingRef.current);
        phaseRef.current = 'in';
        tRef.current = 0;
      }
    } else if (phaseRef.current === 'in') {
      tRef.current = Math.min(1, tRef.current + dt * 3.4);
      const ease = 1 - (1 - tRef.current) ** 3;
      const tmp: Vec3[] = lattice.points;
      lerpPoints(warpIn, flat, ease, tmp);
      applyLatticeToGeometry(
        built.geometry,
        built.basePositions,
        built.boundsSize,
        lattice,
        'catmull',
        1.0,
      );
      if (tRef.current >= 1) {
        phaseRef.current = 'idle';
      }
    }
  });

  return (
    <>
      <color attach="background" args={['#151619']} />
      <DemoLights />
      {built && <mesh geometry={built.geometry} material={material} />}
    </>
  );
}

export default function RouteWarp() {
  const { loadingFont } = useStudio();
  const [routeKey, setRouteKey] = useState<FakeRoute>('home');
  const info = ROUTE_CONTENT[routeKey];

  return (
    <main className="demo-page">
      <div className="demo-bar">
        <div className="demo-bar-left">
          <Link to="/demo" className="text-link">
            ← Demos
          </Link>
          <span className="badge-mono">Case D</span>
          <strong>Route Warp</strong>
        </div>
        <div className="demo-bar-controls">
          {(['home', 'works', 'about'] as FakeRoute[]).map((key) => (
            <button
              key={key}
              type="button"
              className={routeKey === key ? 'primary-btn' : 'ghost-btn'}
              onClick={() => setRouteKey(key)}
            >
              /{key === 'home' ? '' : key}
            </button>
          ))}
        </div>
      </div>

      <section className="demo-hero-stage">
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.5, 10.6], fov: 35 }}>
          <WarpScene routeKey={routeKey} />
        </Canvas>
        <div className="demo-hero-copy">
          <p className="demo-kicker">{info.heading}</p>
          <p className="demo-lead">{info.desc}</p>
        </div>
        {loadingFont && <div className="loading-overlay">Loading 3D font…</div>}
      </section>
    </main>
  );
}
