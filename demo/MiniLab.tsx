import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Lattice3D, type PresetName } from '../app/lattice3d.ts';
import { useStudio } from '../app/context/StudioContext.tsx';
import {
  DemoLights,
  applyLatticeToGeometry,
  createDemoMaterial,
  useBuiltText,
} from './demoUtils.tsx';

function MiniLabScene({
  text,
  preset,
  strength,
  color,
  captureRef,
}: {
  text: string;
  preset: PresetName;
  strength: number;
  color: string;
  captureRef: React.MutableRefObject<(() => void) | null>;
}) {
  const { currentFont } = useStudio();
  const { gl, scene, camera } = useThree();
  const built = useBuiltText(currentFont, text || ' ', {
    depth: 0.45,
    bevel: 0.035,
    leading: 1.15,
  });
  const material = useMemo(() => createDemoMaterial('studio', color), [color]);

  const lattice = useMemo(() => {
    const l = new Lattice3D(4, 3, 2);
    l.applyPreset(preset);
    return l;
  }, [preset]);

  useEffect(() => {
    if (!built) return;
    applyLatticeToGeometry(
      built.geometry,
      built.basePositions,
      built.boundsSize,
      lattice,
      'catmull',
      strength,
    );
  }, [built, lattice, strength]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useEffect(() => {
    captureRef.current = () => {
      gl.render(scene, camera);
      const a = document.createElement('a');
      a.download = `mini-lab-${Date.now()}.png`;
      a.href = gl.domElement.toDataURL('image/png');
      a.click();
    };
    return () => {
      captureRef.current = null;
    };
  }, [gl, scene, camera, captureRef]);

  return (
    <>
      <color attach="background" args={['#151619']} />
      <DemoLights />
      {built && <mesh geometry={built.geometry} material={material} />}
      <OrbitControls enableDamping dampingFactor={0.08} />
    </>
  );
}

const QUICK_PRESETS: PresetName[] = ['wave', 'twist', 'bend', 'arch', 'bulge', 'taper'];

export default function MiniLab() {
  const { loadingFont } = useStudio();
  const [text, setText] = useState('HELLO\n2026');
  const [preset, setPreset] = useState<PresetName>('wave');
  const [strength, setStrength] = useState(0.95);
  const [color, setColor] = useState('#eceae4');
  const captureRef = useRef<(() => void) | null>(null);

  return (
    <main className="demo-page">
      <div className="demo-bar">
        <div className="demo-bar-left">
          <Link to="/demo" className="text-link">
            ← Demos
          </Link>
          <span className="badge-mono">Case E</span>
          <strong>Mini Lab</strong>
        </div>
        <div className="demo-bar-controls">
          <button type="button" className="primary-btn" onClick={() => captureRef.current?.()}>
            Save PNG
          </button>
        </div>
      </div>

      <div className="demo-minilab-layout">
        <section className="demo-hero-stage demo-minilab-canvas">
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [4.2, 2.0, 10.6], fov: 35 }}
            gl={{ antialias: true, preserveDrawingBuffer: true }}
          >
            <MiniLabScene
              text={text}
              preset={preset}
              strength={strength}
              color={color}
              captureRef={captureRef}
            />
          </Canvas>
          {loadingFont && <div className="loading-overlay">Loading 3D font…</div>}
        </section>

        <footer className="demo-minilab-controls">
          <input
            className="demo-text-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Your text..."
            aria-label="テキスト入力"
          />
          <div className="demo-preset-pills">
            {QUICK_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                className={preset === p ? 'primary-btn' : 'ghost-btn'}
                onClick={() => setPreset(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <label className="demo-inline-slider">
            <span>Strength {strength.toFixed(2)}</span>
            <input
              type="range"
              min="0"
              max="1.5"
              step="0.02"
              value={strength}
              onChange={(e) => setStrength(parseFloat(e.target.value))}
            />
          </label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label="文字色"
          />
        </footer>
      </div>
    </main>
  );
}
