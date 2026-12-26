import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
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

const STAGES: { preset: PresetName; title: string; body: string }[] = [
  {
    preset: 'identity',
    title: '01 / Flat',
    body: '導入は読みやすさ優先。静止した立体組版から始まります。',
  },
  {
    preset: 'bend',
    title: '02 / Bend Z',
    body: 'スクロールに合わせて奥行き方向へ緩やかに湾曲します。',
  },
  {
    preset: 'twist',
    title: '03 / Twist',
    body: '中盤で X 軸方向にひねりを加え、空間的なリズムを作ります。',
  },
  { preset: 'wave', title: '04 / Wave', body: '波状の連続変形で、作品群へ視線を誘導します。' },
  {
    preset: 'arch',
    title: '05 / Arch',
    body: '最後は中央を持ち上げて締めるクラシックなアーチへ。',
  },
];

function ScrollMorphScene({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  const { currentFont, text } = useStudio();
  const reduced = useReducedMotion();
  const { camera } = useThree();
  const built = useBuiltText(currentFont, text, { depth: 0.48, bevel: 0.035, leading: 1.18 });
  const material = useMemo(() => createDemoMaterial('studio', '#eceae4'), []);

  const latticeData = useMemo(() => {
    const l = new Lattice3D(4, 3, 2);
    const keyframes: Vec3[][] = STAGES.map((s) => {
      l.applyPreset(s.preset);
      return l.clonePoints();
    });
    l.reset();
    return { lattice: l, keyframes };
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const lastProgressRef = useRef(-1);

  useEffect(() => {
    lastProgressRef.current = -1;
  }, [built]);

  useFrame(() => {
    if (!built) return;
    const p = reduced ? 0 : Math.max(0, Math.min(1, progressRef.current));
    if (Math.abs(p - lastProgressRef.current) < 0.0005) return;
    lastProgressRef.current = p;

    const scaled = p * (STAGES.length - 1);
    const idx = Math.min(STAGES.length - 2, Math.floor(scaled));
    const localT = scaled - idx;
    const smoothT = localT * localT * (3 - 2 * localT);

    lerpPoints(
      latticeData.keyframes[idx],
      latticeData.keyframes[idx + 1],
      smoothT,
      latticeData.lattice.points,
    );
    applyLatticeToGeometry(
      built.geometry,
      built.basePositions,
      built.boundsSize,
      latticeData.lattice,
      'catmull',
      1,
    );

    const angle = (p - 0.5) * 0.55;
    camera.position.set(
      Math.sin(angle) * 11.4,
      0.9 + Math.cos(p * Math.PI) * 0.8,
      Math.cos(angle) * 11.4,
    );
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <color attach="background" args={['#151619']} />
      <DemoLights />
      {built && <mesh geometry={built.geometry} material={material} />}
    </>
  );
}

export default function ScrollMorph() {
  const { loadingFont } = useStudio();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const [stageIdx, setStageIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  const syncProgress = (p: number) => {
    const clamped = Math.max(0, Math.min(1, p));
    progressRef.current = clamped;
    setProgress(clamped);
    setStageIdx(Math.min(STAGES.length - 1, Math.round(clamped * (STAGES.length - 1))));
  };

  return (
    <main className="demo-page demo-page-scroll">
      <div className="demo-bar">
        <div className="demo-bar-left">
          <Link to="/demo" className="text-link">
            ← Demos
          </Link>
          <span className="badge-mono">Case B</span>
          <strong>Scroll Morph</strong>
        </div>
        <div className="demo-bar-controls">
          <label className="demo-inline-slider">
            <span>{Math.round(progress * 100)}%</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.005"
              value={progress}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                syncProgress(next);
                const el = scrollRef.current;
                if (el) {
                  const max = Math.max(0, el.scrollHeight - el.clientHeight);
                  el.scrollTop = next * max;
                }
              }}
            />
          </label>
          <span className="badge-mono">{STAGES[stageIdx]?.preset}</span>
        </div>
      </div>

      <div className="demo-scroll-body">
        <div className="demo-scroll-canvas">
          <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.8, 11.4], fov: 35 }}>
            <ScrollMorphScene progressRef={progressRef} />
          </Canvas>
          {loadingFont && <div className="loading-overlay">Loading 3D font…</div>}
        </div>

        <div
          ref={scrollRef}
          className="demo-scroll-container"
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = Math.max(1, el.scrollHeight - el.clientHeight);
            syncProgress(el.scrollTop / max);
          }}
        >
          <div className="demo-scroll-sections">
            {STAGES.map((stage) => (
              <section key={stage.preset} className="demo-scroll-step">
                <div className="demo-step-card">
                  <span className="badge-mono">{stage.preset}</span>
                  <h3>{stage.title}</h3>
                  <p>{stage.body}</p>
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
