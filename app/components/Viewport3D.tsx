import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import * as THREE from 'three';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, TransformControls } from '@react-three/drei';
import { useStudio } from '../context/StudioContext.tsx';
import { buildTextGeometry } from '../textGeometry.ts';
import type { Vec3 } from '../lattice3d.ts';

const DEFAULT_CAM_POS = new THREE.Vector3(6.8, 3.6, 10.5);

function createMaterial(type: string, colorHex: string): THREE.Material {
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
        roughness: 0.36,
        metalness: 0.12,
      });
  }
}

function LatticeScene() {
  const {
    mode,
    text,
    currentFont,
    align,
    materialType,
    depth,
    bevel,
    tracking,
    leading,
    fg,
    bg,
    subdivide,
    interp,
    strength,
    symX,
    symY,
    symZ,
    showLattice,
    showGhost,
    showFloor,
    latticeRef,
    latticeVersion,
    bumpLattice,
    selected,
    setSelected,
    pushHistory,
    setVertCount,
    viewportActionsRef,
  } = useStudio();

  const { gl, scene, camera } = useThree();
  const orbitRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const latticeGroupRef = useRef<THREE.Group | null>(null);
  const pivotRef = useRef<THREE.Object3D | null>(null);
  const [orbitEnabled, setOrbitEnabled] = useState(true);
  const dragStateRef = useRef<{
    originPoints: Vec3[];
    startPivot: THREE.Vector3;
  } | null>(null);

  // Sync background color
  useEffect(() => {
    scene.background = new THREE.Color(bg);
  }, [scene, bg]);

  // Debounced text input for smooth typing
  const [debouncedText, setDebouncedText] = useState(text);
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedText(text), 60);
    return () => window.clearTimeout(id);
  }, [text]);

  // Build base geometry when font/typography settings change
  const built = useMemo(() => {
    if (!currentFont) return null;
    return buildTextGeometry(currentFont, {
      text: debouncedText,
      depth,
      bevel,
      tracking,
      leading,
      align,
      subdivide,
    });
  }, [currentFont, debouncedText, depth, bevel, tracking, leading, align, subdivide]);

  useEffect(() => {
    if (!built) return;
    setVertCount(built.basePositions.length / 3);
    return () => {
      built.geometry.dispose();
    };
  }, [built, setVertCount]);

  // Material memoization & cleanup
  const material = useMemo(() => createMaterial(materialType, fg), [materialType, fg]);
  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const boundsSize = built?.boundsSize ?? new THREE.Vector3(8, 3, 1.2);

  // Shared handle geometries & materials
  const handleAssets = useMemo(() => {
    return {
      geo: new THREE.SphereGeometry(0.115, 16, 12),
      ringGeo: new THREE.SphereGeometry(0.145, 12, 8),
      matIdle: new THREE.MeshBasicMaterial({ color: 0xf08030 }),
      matSelected: new THREE.MeshBasicMaterial({ color: 0xfff3e6 }),
      matRing: new THREE.MeshBasicMaterial({
        color: 0x17181a,
        transparent: true,
        opacity: 0.65,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      handleAssets.geo.dispose();
      handleAssets.ringGeo.dispose();
      handleAssets.matIdle.dispose();
      handleAssets.matSelected.dispose();
      handleAssets.matRing.dispose();
    };
  }, [handleAssets]);

  // Apply 3D lattice deformation to geometry vertices
  useEffect(() => {
    if (!built) return;
    const posAttr = built.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const base = built.basePositions;
    const sx = boundsSize.x;
    const sy = boundsSize.y;
    const sz = boundsSize.z;
    const invX = 1 / sx;
    const invY = 1 / sy;
    const invZ = 1 / sz;
    const out: Vec3 = { x: 0, y: 0, z: 0 };
    const lattice = latticeRef.current;

    for (let i = 0; i < base.length; i += 3) {
      lattice.evaluate(
        base[i] * invX,
        base[i + 1] * invY,
        base[i + 2] * invZ,
        interp,
        strength,
        out,
      );
      arr[i] = out.x * sx;
      arr[i + 1] = out.y * sy;
      arr[i + 2] = out.z * sz;
    }

    posAttr.needsUpdate = true;
    built.geometry.computeVertexNormals();
    built.geometry.computeBoundingSphere();
  }, [built, boundsSize, latticeRef, latticeVersion, interp, strength]);

  // Build smooth evaluated lattice cage line geometry
  const cageGeometry = useMemo(() => {
    const lattice = latticeRef.current;
    const samples = 14;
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

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    return geo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latticeRef, latticeVersion, interp, strength, boundsSize]);

  useEffect(() => {
    return () => {
      cageGeometry.dispose();
    };
  }, [cageGeometry]);

  // Rest box wireframe geometry
  const restBoxEdges = useMemo(() => {
    const box = new THREE.BoxGeometry(boundsSize.x, boundsSize.y, boundsSize.z);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [boundsSize]);

  useEffect(() => {
    return () => {
      restBoxEdges.dispose();
    };
  }, [restBoxEdges]);

  // Control point world positions
  const handlePositions = useMemo(() => {
    return latticeRef.current.points.map(
      (p) =>
        [p.x * boundsSize.x, p.y * boundsSize.y, p.z * boundsSize.z] as [number, number, number],
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latticeRef, latticeVersion, boundsSize]);

  // Keep gizmo pivot centered at selection centroid
  const showGizmo = mode === 'edit' && showLattice && selected.size > 0;
  useEffect(() => {
    if (!showGizmo || !pivotRef.current || dragStateRef.current) return;
    const avg = new THREE.Vector3();
    selected.forEach((idx) => {
      const p = latticeRef.current.points[idx];
      if (!p) return;
      avg.x += p.x * boundsSize.x;
      avg.y += p.y * boundsSize.y;
      avg.z += p.z * boundsSize.z;
    });
    if (selected.size > 0) avg.divideScalar(selected.size);
    pivotRef.current.position.copy(avg);
  }, [showGizmo, selected, latticeRef, latticeVersion, boundsSize]);

  // Expose imperative actions for PNG export, camera reset, and snapshot restore
  useEffect(() => {
    viewportActionsRef.current = {
      captureCleanDataUrl: () => {
        const prevVis = latticeGroupRef.current?.visible ?? true;
        if (latticeGroupRef.current) latticeGroupRef.current.visible = false;
        gl.render(scene, camera);
        const url = gl.domElement.toDataURL('image/png');
        if (latticeGroupRef.current) latticeGroupRef.current.visible = prevVis;
        gl.render(scene, camera);
        return url;
      },
      resetCamera: () => {
        camera.position.copy(DEFAULT_CAM_POS);
        if (orbitRef.current) {
          orbitRef.current.target.set(0, 0, 0);
          orbitRef.current.update();
        }
      },
      getCameraState: () => {
        const t = orbitRef.current?.target ?? new THREE.Vector3();
        return {
          pos: [camera.position.x, camera.position.y, camera.position.z],
          target: [t.x, t.y, t.z],
        };
      },
      setCameraState: (pos, target) => {
        camera.position.set(...pos);
        if (orbitRef.current) {
          orbitRef.current.target.set(...target);
          orbitRef.current.update();
        }
      },
    };
    return () => {
      viewportActionsRef.current = null;
    };
  }, [gl, scene, camera, viewportActionsRef]);

  const handlePointClick = (idx: number, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (mode !== 'edit' || !showLattice) return;
    if (e.shiftKey) {
      const next = new Set(selected);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      setSelected(next);
    } else {
      setSelected(new Set([idx]));
    }
  };

  const applyGizmoDelta = () => {
    const drag = dragStateRef.current;
    const pivot = pivotRef.current;
    if (!drag || !pivot || selected.size === 0) return;

    const delta = pivot.position.clone().sub(drag.startPivot);
    const dx = delta.x / boundsSize.x;
    const dy = delta.y / boundsSize.y;
    const dz = delta.z / boundsSize.z;

    const lattice = latticeRef.current;
    const next = drag.originPoints.map((p) => ({ x: p.x, y: p.y, z: p.z }));
    const { resU, resV, resW } = lattice;

    selected.forEach((idx) => {
      const { u, v, w } = lattice.coordsOf(idx);
      const signX = symX ? [1, -1] : [1];
      const signY = symY ? [1, -1] : [1];
      const signZ = symZ ? [1, -1] : [1];
      const visited = new Set<number>();

      for (const sx of signX) {
        const tu = sx === 1 ? u : resU - 1 - u;
        for (const sy of signY) {
          const tv = sy === 1 ? v : resV - 1 - v;
          for (const sz of signZ) {
            const tw = sz === 1 ? w : resW - 1 - w;
            const tidx = lattice.index(tu, tv, tw);
            if (visited.has(tidx)) continue;
            visited.add(tidx);
            next[tidx].x = drag.originPoints[tidx].x + dx * sx;
            next[tidx].y = drag.originPoints[tidx].y + dy * sy;
            next[tidx].z = drag.originPoints[tidx].z + dz * sz;
          }
        }
      }
    });

    lattice.points = next;
    bumpLattice();
  };

  const showOverlay = mode === 'edit' && showLattice;

  return (
    <>
      <hemisphereLight args={[0xf6f7fa, 0x2a2c32, 0.85]} />
      <directionalLight
        position={[8, 12, 10]}
        intensity={2.1}
        color={0xfff4e6}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={38}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-10, 4, 6]} intensity={0.9} color={0xb8ccf0} />
      <directionalLight position={[-2, 6, -12]} intensity={0.8} color={0xffd2a6} />

      {showFloor && (
        <group>
          <gridHelper args={[24, 24, 0x454852, 0x2a2c32]} position={[0, -3.2, 0]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.21, 0]} receiveShadow>
            <planeGeometry args={[36, 36]} />
            <shadowMaterial opacity={0.28} />
          </mesh>
        </group>
      )}

      {built && (
        <mesh
          geometry={built.geometry}
          material={material}
          castShadow
          receiveShadow
          onClick={() => {
            if (mode === 'edit' && selected.size > 0) setSelected(new Set());
          }}
        />
      )}

      <group ref={latticeGroupRef}>
        {mode === 'edit' && showGhost && (
          <lineSegments geometry={restBoxEdges}>
            <lineBasicMaterial color={0x8a8f98} transparent opacity={0.35} />
          </lineSegments>
        )}

        {showOverlay && (
          <>
            <lineSegments geometry={cageGeometry}>
              <lineBasicMaterial color={0xf08030} transparent opacity={0.58} />
            </lineSegments>

            {handlePositions.map((pos, idx) => {
              const isSel = selected.has(idx);
              return (
                <mesh
                  key={idx}
                  position={pos}
                  scale={isSel ? 1.32 : 1.0}
                  geometry={handleAssets.geo}
                  material={isSel ? handleAssets.matSelected : handleAssets.matIdle}
                  onClick={(e) => handlePointClick(idx, e)}
                >
                  {isSel && (
                    <mesh geometry={handleAssets.ringGeo} material={handleAssets.matRing} />
                  )}
                </mesh>
              );
            })}
          </>
        )}

        <object3D ref={pivotRef} />
        {showGizmo && pivotRef.current && (
          <TransformControls
            object={pivotRef.current}
            size={0.75}
            onMouseDown={() => {
              setOrbitEnabled(false);
              if (pivotRef.current) {
                dragStateRef.current = {
                  originPoints: latticeRef.current.clonePoints(),
                  startPivot: pivotRef.current.position.clone(),
                };
              }
            }}
            onMouseUp={() => {
              setOrbitEnabled(true);
              if (dragStateRef.current) {
                pushHistory();
              }
              dragStateRef.current = null;
            }}
            onObjectChange={applyGizmoDelta}
          />
        )}
      </group>

      <OrbitControls
        ref={orbitRef}
        makeDefault
        enabled={orbitEnabled}
        enableDamping
        dampingFactor={0.08}
      />
    </>
  );
}

export function Viewport3D() {
  const { loadingFont, fontError, mode, selected, vertCount } = useStudio();

  return (
    <div className="canvas-stage">
      <div className="viewport-mount">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [6.8, 3.6, 10.5], fov: 36, near: 0.1, far: 150 }}
          gl={{
            antialias: true,
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onPointerMissed={() => {
            // Handled nicely by clicking empty canvas
          }}
        >
          <LatticeScene />
        </Canvas>
      </div>

      <div className={`loading-overlay${loadingFont || fontError ? '' : ' hidden'}`}>
        {fontError ? `Font load error: ${fontError}` : 'Loading 3D font…'}
      </div>

      <div className="viewport-hud hud-bottom-left" style={{ opacity: mode === 'edit' ? 1 : 0 }}>
        <span>
          Selected: <strong>{selected.size}</strong>
        </span>
        <span className="hud-sep">·</span>
        <span>Click point · Shift+Click multi · Drag gizmo · Orbit drag empty</span>
      </div>
      <div className="viewport-hud hud-bottom-right">
        <span>{vertCount.toLocaleString()} verts</span>
      </div>
    </div>
  );
}
