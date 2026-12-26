import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import type { Font } from 'opentype.js';
import { Lattice3D, type InterpMode, type PresetName, type Vec3 } from '../lattice3d.ts';
import { loadFont, parseFontBuffer, type TextAlign } from '../textGeometry.ts';

export type AppMode = 'edit' | 'preview';
export type MaterialType = 'studio' | 'clay' | 'chrome' | 'normal' | 'wire';

export interface HistorySnap {
  resU: number;
  resV: number;
  resW: number;
  points: Vec3[];
}

export interface SnapshotItem extends HistorySnap {
  id: string;
  label: string;
  thumb: string;
  interp: InterpMode;
  strength: number;
  camPos: [number, number, number];
  camTarget: [number, number, number];
}

export interface ViewportActions {
  captureCleanDataUrl: () => string;
  resetCamera: () => void;
  getCameraState: () => { pos: [number, number, number]; target: [number, number, number] };
  setCameraState: (pos: [number, number, number], target: [number, number, number]) => void;
}

export interface PresetMeta {
  id: PresetName;
  label: string;
  desc: string;
}

export const PRESETS: PresetMeta[] = [
  { id: 'twist', label: 'Twist', desc: 'X軸方向にひねる立体ねじり' },
  { id: 'wave', label: 'Wave', desc: '前後・上下にうねる波状変形' },
  { id: 'bend', label: 'Bend Z', desc: '奥行き方向へのアーチ曲げ' },
  { id: 'arch', label: 'Arch', desc: '中央を持ち上げるクラシックアーチ' },
  { id: 'bulge', label: 'Bulge', desc: '中央を3次元的に膨張' },
  { id: 'taper', label: 'Taper', desc: '左から右へ遠近テーパー' },
  { id: 'shear', label: 'Shear', desc: '斜めの傾き・スピード感' },
  { id: 'jitter', label: 'Jitter', desc: '制御点のランダムな揺らぎ' },
  { id: 'identity', label: 'Flat', desc: '制御点をフラットにリセット' },
];

const MAX_HISTORY = 40;
const BASE_URL = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
export const DEFAULT_FONT_URL = `${BASE_URL}fonts/DejaVuSans-Bold.ttf`;
export const FONT_OPTIONS = [
  { label: 'DejaVu Sans Bold', url: `${BASE_URL}fonts/DejaVuSans-Bold.ttf` },
  { label: 'DejaVu Serif Bold', url: `${BASE_URL}fonts/DejaVuSerif-Bold.ttf` },
  { label: 'DejaVu Mono Bold', url: `${BASE_URL}fonts/DejaVuSansMono-Bold.ttf` },
] as const;

function createInitialLattice(): Lattice3D {
  const l = new Lattice3D(4, 3, 2);
  l.applyPreset('wave');
  return l;
}

interface StudioContextValue {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  text: string;
  setText: (text: string) => void;
  fontUrl: string;
  selectFontUrl: (url: string) => Promise<void>;
  loadLocalFont: (file: File) => Promise<void>;
  currentFont: Font | null;
  loadingFont: boolean;
  fontError: string | null;
  align: TextAlign;
  setAlign: (align: TextAlign) => void;
  materialType: MaterialType;
  setMaterialType: (mat: MaterialType) => void;
  depth: number;
  setDepth: (v: number) => void;
  bevel: number;
  setBevel: (v: number) => void;
  tracking: number;
  setTracking: (v: number) => void;
  leading: number;
  setLeading: (v: number) => void;
  fg: string;
  setFg: (hex: string) => void;
  bg: string;
  setBg: (hex: string) => void;
  subdivide: boolean;
  setSubdivide: (v: boolean) => void;
  interp: InterpMode;
  setInterp: (m: InterpMode) => void;
  strength: number;
  setStrength: (v: number) => void;
  symX: boolean;
  setSymX: (v: boolean) => void;
  symY: boolean;
  setSymY: (v: boolean) => void;
  symZ: boolean;
  setSymZ: (v: boolean) => void;
  showLattice: boolean;
  setShowLattice: (v: boolean) => void;
  showGhost: boolean;
  setShowGhost: (v: boolean) => void;
  showFloor: boolean;
  setShowFloor: (v: boolean) => void;
  resU: number;
  resV: number;
  resW: number;
  resampleLattice: (u: number, v: number, w: number, pushHistory?: boolean) => void;
  latticeRef: MutableRefObject<Lattice3D>;
  latticeVersion: number;
  bumpLattice: () => void;
  selected: Set<number>;
  setSelected: (next: Set<number>) => void;
  toggleSelectAll: () => void;
  applyPreset: (name: PresetName) => void;
  resetLattice: () => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  vertCount: number;
  setVertCount: (n: number) => void;
  snapshots: SnapshotItem[];
  saveSnapshot: () => void;
  restoreSnapshot: (snap: SnapshotItem) => void;
  deleteSnapshot: (id: string) => void;
  exportPng: () => void;
  exportJson: () => void;
  viewportActionsRef: MutableRefObject<ViewportActions | null>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: ReactNode }) {
  const latticeRef = useRef<Lattice3D>(createInitialLattice());
  const viewportActionsRef = useRef<ViewportActions | null>(null);
  const historyRef = useRef<{ stack: HistorySnap[]; index: number }>({
    stack: [
      {
        resU: latticeRef.current.resU,
        resV: latticeRef.current.resV,
        resW: latticeRef.current.resW,
        points: latticeRef.current.clonePoints(),
      },
    ],
    index: 0,
  });

  const [mode, setMode] = useState<AppMode>('edit');
  const [text, setText] = useState('LATTICE\nTYPE');
  const [fontUrl, setFontUrl] = useState(DEFAULT_FONT_URL);
  const [currentFont, setCurrentFont] = useState<Font | null>(null);
  const [loadingFont, setLoadingFont] = useState(true);
  const [fontError, setFontError] = useState<string | null>(null);

  const [align, setAlign] = useState<TextAlign>('center');
  const [materialType, setMaterialType] = useState<MaterialType>('studio');
  const [depth, setDepth] = useState(0.55);
  const [bevel, setBevel] = useState(0.04);
  const [tracking, setTracking] = useState(0.04);
  const [leading, setLeading] = useState(1.22);
  const [fg, setFg] = useState('#e9e7e1');
  const [bg, setBg] = useState('#1b1c1f');
  const [subdivide, setSubdivide] = useState(true);

  const [interp, setInterp] = useState<InterpMode>('catmull');
  const [strength, setStrength] = useState(1.0);
  const [symX, setSymX] = useState(false);
  const [symY, setSymY] = useState(false);
  const [symZ, setSymZ] = useState(false);

  const [showLattice, setShowLattice] = useState(true);
  const [showGhost, setShowGhost] = useState(false);
  const [showFloor, setShowFloor] = useState(true);

  const [resU, setResU] = useState(4);
  const [resV, setResV] = useState(3);
  const [resW, setResW] = useState(2);
  const [latticeVersion, setLatticeVersion] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [vertCount, setVertCount] = useState(0);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const [snapshots, setSnapshots] = useState<SnapshotItem[]>([]);
  const pendingCamRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);

  const bumpLattice = useCallback(() => {
    setLatticeVersion((v) => v + 1);
  }, []);

  const syncHistoryMeta = useCallback(() => {
    const h = historyRef.current;
    setHistoryMeta({
      canUndo: h.index > 0,
      canRedo: h.index < h.stack.length - 1,
    });
  }, []);

  const pushHistory = useCallback(() => {
    const l = latticeRef.current;
    const h = historyRef.current;
    h.stack = h.stack.slice(0, h.index + 1);
    h.stack.push({
      resU: l.resU,
      resV: l.resV,
      resW: l.resW,
      points: l.clonePoints(),
    });
    if (h.stack.length > MAX_HISTORY) h.stack.shift();
    h.index = h.stack.length - 1;
    syncHistoryMeta();
  }, [syncHistoryMeta]);

  const applyHistorySnap = useCallback(
    (s: HistorySnap) => {
      latticeRef.current.loadPoints(s.points, s.resU, s.resV, s.resW);
      setResU(s.resU);
      setResV(s.resV);
      setResW(s.resW);
      setSelected(new Set());
      bumpLattice();
      syncHistoryMeta();
    },
    [bumpLattice, syncHistoryMeta],
  );

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.index <= 0) return;
    h.index--;
    applyHistorySnap(h.stack[h.index]);
  }, [applyHistorySnap]);

  const redo = useCallback(() => {
    const h = historyRef.current;
    if (h.index >= h.stack.length - 1) return;
    h.index++;
    applyHistorySnap(h.stack[h.index]);
  }, [applyHistorySnap]);

  const selectFontUrl = useCallback(async (url: string) => {
    setFontUrl(url);
    setLoadingFont(true);
    setFontError(null);
    try {
      const f = await loadFont(url);
      setCurrentFont(f);
    } catch (err) {
      setFontError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingFont(false);
    }
  }, []);

  const loadLocalFont = useCallback(async (file: File) => {
    setLoadingFont(true);
    setFontError(null);
    try {
      const buf = await file.arrayBuffer();
      const f = parseFontBuffer(buf);
      setCurrentFont(f);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFontError(msg);
      alert(`フォントファイルの読み込みに失敗しました: ${msg}`);
    } finally {
      setLoadingFont(false);
    }
  }, []);

  // Load initial font
  useEffect(() => {
    void selectFontUrl(DEFAULT_FONT_URL);
  }, [selectFontUrl]);

  // Apply pending camera state after returning from Snapshots route
  useEffect(() => {
    if (pendingCamRef.current && viewportActionsRef.current) {
      const { pos, target } = pendingCamRef.current;
      viewportActionsRef.current.setCameraState(pos, target);
      pendingCamRef.current = null;
    }
  });

  const resampleLattice = useCallback(
    (u: number, v: number, w: number, record = false) => {
      latticeRef.current.resample(u, v, w, interp);
      setResU(u);
      setResV(v);
      setResW(w);
      setSelected(new Set());
      bumpLattice();
      if (record) pushHistory();
    },
    [interp, bumpLattice, pushHistory],
  );

  const applyPreset = useCallback(
    (name: PresetName) => {
      latticeRef.current.applyPreset(name);
      if (strength === 0) setStrength(1);
      bumpLattice();
      pushHistory();
    },
    [strength, bumpLattice, pushHistory],
  );

  const resetLattice = useCallback(() => {
    latticeRef.current.reset();
    bumpLattice();
    pushHistory();
  }, [bumpLattice, pushHistory]);

  const toggleSelectAll = useCallback(() => {
    setSelected((prev) => {
      const total = latticeRef.current.points.length;
      if (prev.size === total) return new Set();
      return new Set(Array.from({ length: total }, (_, i) => i));
    });
  }, []);

  const saveSnapshot = useCallback(() => {
    const actions = viewportActionsRef.current;
    const cam = actions
      ? actions.getCameraState()
      : {
          pos: [6.8, 3.6, 10.5] as [number, number, number],
          target: [0, 0, 0] as [number, number, number],
        };
    const thumb = actions ? actions.captureCleanDataUrl() : '';
    const l = latticeRef.current;
    setSnapshots((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: `Snapshot #${prev.length + 1}`,
        thumb,
        resU: l.resU,
        resV: l.resV,
        resW: l.resW,
        interp,
        strength,
        camPos: cam.pos,
        camTarget: cam.target,
        points: l.clonePoints(),
      },
      ...prev,
    ]);
  }, [interp, strength]);

  const restoreSnapshot = useCallback(
    (snap: SnapshotItem) => {
      latticeRef.current.loadPoints(snap.points, snap.resU, snap.resV, snap.resW);
      setResU(snap.resU);
      setResV(snap.resV);
      setResW(snap.resW);
      setInterp(snap.interp);
      setStrength(snap.strength);
      setSelected(new Set());
      if (viewportActionsRef.current) {
        viewportActionsRef.current.setCameraState(snap.camPos, snap.camTarget);
      } else {
        pendingCamRef.current = { pos: snap.camPos, target: snap.camTarget };
      }
      bumpLattice();
      pushHistory();
    },
    [bumpLattice, pushHistory],
  );

  const deleteSnapshot = useCallback((id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const exportPng = useCallback(() => {
    const url = viewportActionsRef.current?.captureCleanDataUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.download = `lattice-type-3d-${Date.now()}.png`;
    a.href = url;
    a.click();
  }, []);

  const exportJson = useCallback(() => {
    const l = latticeRef.current;
    const cam = viewportActionsRef.current?.getCameraState();
    const payload = {
      version: 3,
      engine: 'r3f-lattice-3d',
      text,
      depth,
      bevel,
      interp,
      strength,
      resU: l.resU,
      resV: l.resV,
      resW: l.resW,
      camPos: cam?.pos ?? [6.8, 3.6, 10.5],
      camTarget: cam?.target ?? [0, 0, 0],
      points: l.clonePoints(),
      snapshots: snapshots.map(({ thumb: _thumb, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lattice-type-3d-study.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [text, depth, bevel, interp, strength, snapshots]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName ?? '';
      const isTyping = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (isTyping) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        setMode((m) => (m === 'edit' ? 'preview' : 'edit'));
      } else if (e.key.toLowerCase() === 'a') {
        toggleSelectAll();
      } else if (e.key.toLowerCase() === 'r') {
        viewportActionsRef.current?.resetCamera();
      } else if (e.altKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        resetLattice();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, toggleSelectAll, resetLattice]);

  const value = useMemo<StudioContextValue>(
    () => ({
      mode,
      setMode,
      text,
      setText,
      fontUrl,
      selectFontUrl,
      loadLocalFont,
      currentFont,
      loadingFont,
      fontError,
      align,
      setAlign,
      materialType,
      setMaterialType,
      depth,
      setDepth,
      bevel,
      setBevel,
      tracking,
      setTracking,
      leading,
      setLeading,
      fg,
      setFg,
      bg,
      setBg,
      subdivide,
      setSubdivide,
      interp,
      setInterp,
      strength,
      setStrength,
      symX,
      setSymX,
      symY,
      setSymY,
      symZ,
      setSymZ,
      showLattice,
      setShowLattice,
      showGhost,
      setShowGhost,
      showFloor,
      setShowFloor,
      resU,
      resV,
      resW,
      resampleLattice,
      latticeRef,
      latticeVersion,
      bumpLattice,
      selected,
      setSelected,
      toggleSelectAll,
      applyPreset,
      resetLattice,
      pushHistory,
      undo,
      redo,
      canUndo: historyMeta.canUndo,
      canRedo: historyMeta.canRedo,
      vertCount,
      setVertCount,
      snapshots,
      saveSnapshot,
      restoreSnapshot,
      deleteSnapshot,
      exportPng,
      exportJson,
      viewportActionsRef,
    }),
    [
      mode,
      text,
      fontUrl,
      selectFontUrl,
      loadLocalFont,
      currentFont,
      loadingFont,
      fontError,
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
      resU,
      resV,
      resW,
      resampleLattice,
      latticeVersion,
      bumpLattice,
      selected,
      toggleSelectAll,
      applyPreset,
      resetLattice,
      pushHistory,
      undo,
      redo,
      historyMeta,
      vertCount,
      snapshots,
      saveSnapshot,
      restoreSnapshot,
      deleteSnapshot,
      exportPng,
      exportJson,
    ],
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
