import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { Lattice3D } from './lattice3d.js';
import { loadFont, parseFontBuffer, buildTextGeometry } from './textGeometry.js';

const MAX_HISTORY = 40;
const DEFAULT_CAM_POS = new THREE.Vector3(6.8, 3.6, 10.5);

const state = {
  mode: 'edit',
  text: 'LATTICE\nTYPE',
  fontUrl: './fonts/DejaVuSans-Bold.ttf',
  align: 'center',
  materialType: 'studio',
  depth: 0.55,
  bevel: 0.04,
  tracking: 0.04,
  leading: 1.22,
  fg: '#e9e7e1',
  bg: '#1b1c1f',
  subdivide: true,
  interp: 'catmull',
  strength: 1.0,
  symX: false,
  symY: false,
  symZ: false,
  showLattice: true,
  showGhost: false,
  showFloor: true,
  selected: new Set(),
  snapshots: [],
};

const lattice = new Lattice3D(4, 3, 2);
lattice.applyPreset('wave');

let currentFont = null;
let textMesh = null;
let basePositions = null;
let boundsSize = new THREE.Vector3(8, 3, 1.2);
let dragOriginPoints = null;
let dragStartPivot = null;
let pointerDownPos = { x: 0, y: 0 };

// Undo / Redo history
const history = {
  stack: [],
  index: -1,
  push() {
    const snap = {
      resU: lattice.resU,
      resV: lattice.resV,
      resW: lattice.resW,
      points: lattice.clonePoints(),
    };
    this.stack = this.stack.slice(0, this.index + 1);
    this.stack.push(snap);
    if (this.stack.length > MAX_HISTORY) this.stack.shift();
    this.index = this.stack.length - 1;
    updateHistoryButtons();
  },
  undo() {
    if (this.index <= 0) return;
    this.index--;
    applyHistorySnap(this.stack[this.index]);
  },
  redo() {
    if (this.index >= this.stack.length - 1) return;
    this.index++;
    applyHistorySnap(this.stack[this.index]);
  },
};

// DOM References
const mount = document.getElementById('viewport-mount');
const loadingOverlay = document.getElementById('loading-overlay');
const els = {
  modeEdit: document.getElementById('mode-edit'),
  modePreview: document.getElementById('mode-preview'),
  btnUndo: document.getElementById('btn-undo'),
  btnRedo: document.getElementById('btn-redo'),
  btnResetCam: document.getElementById('btn-reset-cam'),
  btnReset: document.getElementById('btn-reset'),
  btnSaveSnap: document.getElementById('btn-save-snapshot'),
  btnExportPng: document.getElementById('btn-export-png'),
  btnExportJson: document.getElementById('btn-export-json'),
  inputText: document.getElementById('input-text'),
  inputFont: document.getElementById('input-font'),
  inputFontFile: document.getElementById('input-font-file'),
  inputAlign: document.getElementById('input-align'),
  inputMaterial: document.getElementById('input-material'),
  inputDepth: document.getElementById('input-depth'),
  inputBevel: document.getElementById('input-bevel'),
  inputTracking: document.getElementById('input-tracking'),
  inputLeading: document.getElementById('input-leading'),
  inputFg: document.getElementById('input-fg'),
  inputBg: document.getElementById('input-bg'),
  inputSubdivide: document.getElementById('input-subdivide'),
  inputResU: document.getElementById('input-res-u'),
  inputResV: document.getElementById('input-res-v'),
  inputResW: document.getElementById('input-res-w'),
  inputInterp: document.getElementById('input-interp'),
  inputStrength: document.getElementById('input-strength'),
  inputSymX: document.getElementById('input-sym-x'),
  inputSymY: document.getElementById('input-sym-y'),
  inputSymZ: document.getElementById('input-sym-z'),
  optShowLattice: document.getElementById('opt-show-lattice'),
  optShowGhost: document.getElementById('opt-show-ghost'),
  optShowFloor: document.getElementById('opt-show-floor'),
  valDepth: document.getElementById('val-depth'),
  valBevel: document.getElementById('val-bevel'),
  valTracking: document.getElementById('val-tracking'),
  valLeading: document.getElementById('val-leading'),
  valResU: document.getElementById('val-res-u'),
  valResV: document.getElementById('val-res-v'),
  valResW: document.getElementById('val-res-w'),
  valStrength: document.getElementById('val-strength'),
  gridSummary: document.getElementById('grid-summary'),
  selectedCount: document.getElementById('selected-count'),
  hudSelection: document.getElementById('hud-selection'),
  hudVerts: document.getElementById('hud-verts'),
  presetGrid: document.getElementById('preset-grid'),
  snapshotList: document.getElementById('snapshot-list'),
};

// Scene Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(state.bg);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 150);
camera.position.copy(DEFAULT_CAM_POS);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
mount.appendChild(renderer.domElement);

// Studio 3-point lighting
const hemiLight = new THREE.HemisphereLight(0xf6f7fa, 0x2a2c32, 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.1);
keyLight.position.set(8, 12, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 38;
const d = 10;
keyLight.shadow.camera.left = -d;
keyLight.shadow.camera.right = d;
keyLight.shadow.camera.top = d;
keyLight.shadow.camera.bottom = -d;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xb8ccf0, 0.9);
fillLight.position.set(-10, 4, 6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffd2a6, 0.8);
rimLight.position.set(-2, 6, -12);
scene.add(rimLight);

// Floor grid + subtle shadow receiver
const floorGroup = new THREE.Group();
const gridHelper = new THREE.GridHelper(24, 24, 0x454852, 0x2a2c32);
gridHelper.position.y = -3.2;
floorGroup.add(gridHelper);

const shadowGeo = new THREE.PlaneGeometry(36, 36);
const shadowMat = new THREE.ShadowMaterial({ opacity: 0.28 });
const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -3.21;
shadowPlane.receiveShadow = true;
floorGroup.add(shadowPlane);
scene.add(floorGroup);

// Controls
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.08;
orbit.target.set(0, 0, 0);

const transformControls = new TransformControls(camera, renderer.domElement);
transformControls.setSize(0.75);
scene.add(transformControls.getHelper());

const gizmoPivot = new THREE.Object3D();
scene.add(gizmoPivot);
transformControls.attach(gizmoPivot);
transformControls.enabled = false;
transformControls.getHelper().visible = false;

// Lattice overlay groups
const latticeGroup = new THREE.Group();
scene.add(latticeGroup);
const handleGeo = new THREE.SphereGeometry(0.115, 16, 12);
const handleMatIdle = new THREE.MeshBasicMaterial({ color: 0xf08030 });
const handleMatSelected = new THREE.MeshBasicMaterial({ color: 0xfff3e6 });
const handleMatIdleRing = new THREE.MeshBasicMaterial({
  color: 0x17181a,
  transparent: true,
  opacity: 0.65,
});

let handleMeshes = [];
let latticeLineObj = null;
let restBoxObj = null;

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const evalOut = { x: 0, y: 0, z: 0 };

function createMaterial(type, colorHex) {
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

function normToWorld(p) {
  return new THREE.Vector3(
    p.x * boundsSize.x,
    p.y * boundsSize.y,
    p.z * boundsSize.z
  );
}

function rebuildTextMesh() {
  if (!currentFont) return;

  const built = buildTextGeometry(currentFont, {
    text: state.text,
    depth: state.depth,
    bevel: state.bevel,
    tracking: state.tracking,
    leading: state.leading,
    align: state.align,
    subdivide: state.subdivide,
  });

  if (textMesh) {
    textMesh.geometry.dispose();
    textMesh.geometry = built.geometry;
  } else {
    textMesh = new THREE.Mesh(built.geometry, createMaterial(state.materialType, state.fg));
    textMesh.castShadow = true;
    textMesh.receiveShadow = true;
    scene.add(textMesh);
  }

  basePositions = built.basePositions;
  boundsSize.copy(built.boundsSize);
  els.hudVerts.textContent = `${(basePositions.length / 3).toLocaleString()} verts`;

  rebuildLatticeHandles();
  applyLatticeDeform();
}

function updateMaterial() {
  if (!textMesh) return;
  textMesh.material.dispose();
  textMesh.material = createMaterial(state.materialType, state.fg);
}

function applyLatticeDeform() {
  if (!textMesh || !basePositions) return;

  const posAttr = textMesh.geometry.getAttribute('position');
  const arr = posAttr.array;
  const sx = boundsSize.x;
  const sy = boundsSize.y;
  const sz = boundsSize.z;
  const invX = 1 / sx;
  const invY = 1 / sy;
  const invZ = 1 / sz;

  for (let i = 0; i < basePositions.length; i += 3) {
    const nx = basePositions[i] * invX;
    const ny = basePositions[i + 1] * invY;
    const nz = basePositions[i + 2] * invZ;
    lattice.evaluate(nx, ny, nz, state.interp, state.strength, evalOut);
    arr[i] = evalOut.x * sx;
    arr[i + 1] = evalOut.y * sy;
    arr[i + 2] = evalOut.z * sz;
  }

  posAttr.needsUpdate = true;
  textMesh.geometry.computeVertexNormals();
  textMesh.geometry.computeBoundingSphere();

  updateLatticeVisuals();
}

function rebuildLatticeHandles() {
  handleMeshes.forEach((m) => latticeGroup.remove(m));
  handleMeshes = [];

  for (let i = 0; i < lattice.points.length; i++) {
    const mesh = new THREE.Mesh(handleGeo, handleMatIdle);
    mesh.userData.index = i;
    const ring = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 12, 8),
      handleMatIdleRing
    );
    ring.userData.index = i;
    ring.visible = false;
    mesh.add(ring);
    mesh.userData.ring = ring;
    latticeGroup.add(mesh);
    handleMeshes.push(mesh);
  }

  if (restBoxObj) {
    latticeGroup.remove(restBoxObj);
    restBoxObj.geometry.dispose();
  }
  const boxGeo = new THREE.BoxGeometry(boundsSize.x, boundsSize.y, boundsSize.z);
  const edges = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();
  restBoxObj = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color: 0x8a8f98,
      transparent: true,
      opacity: 0.35,
    })
  );
  latticeGroup.add(restBoxObj);
  syncGizmoToSelection();
}

function updateLatticeVisuals() {
  const showOverlay = state.mode === 'edit' && state.showLattice;
  latticeGroup.visible = showOverlay || (state.mode === 'edit' && state.showGhost);

  if (restBoxObj) {
    restBoxObj.visible = state.mode === 'edit' && state.showGhost;
  }

  // Update handle positions & selection highlights
  for (let i = 0; i < handleMeshes.length; i++) {
    const m = handleMeshes[i];
    m.visible = showOverlay;
    const wp = normToWorld(lattice.points[i]);
    m.position.copy(wp);
    const sel = state.selected.has(i);
    m.material = sel ? handleMatSelected : handleMatIdle;
    m.scale.setScalar(sel ? 1.32 : 1.0);
    m.userData.ring.visible = sel;
  }

  // Rebuild smooth evaluated lattice cage lines
  if (latticeLineObj) {
    latticeGroup.remove(latticeLineObj);
    latticeLineObj.geometry.dispose();
    latticeLineObj = null;
  }

  if (!showOverlay) return;

  const samples = 14;
  const lineVerts = [];
  const { resU, resV, resW } = lattice;
  const pushEval = (u, v, w) => {
    const nx = resU === 1 ? 0 : u - 0.5;
    const ny = resV === 1 ? 0 : v - 0.5;
    const nz = resW === 1 ? 0 : w - 0.5;
    lattice.evaluate(nx, ny, nz, state.interp, state.strength, evalOut);
    lineVerts.push(evalOut.x * boundsSize.x, evalOut.y * boundsSize.y, evalOut.z * boundsSize.z);
  };

  // Lines along U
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
  // Lines along V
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
  // Lines along W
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

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  latticeLineObj = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({
      color: 0xf08030,
      transparent: true,
      opacity: 0.58,
    })
  );
  latticeGroup.add(latticeLineObj);
}

function syncGizmoToSelection() {
  const show = state.mode === 'edit' && state.showLattice && state.selected.size > 0;
  transformControls.enabled = show;
  transformControls.getHelper().visible = show;
  els.selectedCount.textContent = String(state.selected.size);

  if (!show) return;

  const avg = new THREE.Vector3();
  state.selected.forEach((idx) => {
    avg.add(normToWorld(lattice.points[idx]));
  });
  avg.divideScalar(state.selected.size);
  gizmoPivot.position.copy(avg);
}

function applyDeltaWithSymmetry(originPoints, indices, dx, dy, dz) {
  const next = originPoints.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  const { resU, resV, resW } = lattice;

  indices.forEach((idx) => {
    const { u, v, w } = lattice.coordsOf(idx);
    const signX = state.symX ? [1, -1] : [1];
    const signY = state.symY ? [1, -1] : [1];
    const signZ = state.symZ ? [1, -1] : [1];

    const visited = new Set();
    for (const sx of signX) {
      const tu = sx === 1 ? u : resU - 1 - u;
      for (const sy of signY) {
        const tv = sy === 1 ? v : resV - 1 - v;
        for (const sz of signZ) {
          const tw = sz === 1 ? w : resW - 1 - w;
          const tidx = lattice.index(tu, tv, tw);
          if (visited.has(tidx)) continue;
          visited.add(tidx);
          next[tidx].x = originPoints[tidx].x + dx * sx;
          next[tidx].y = originPoints[tidx].y + dy * sy;
          next[tidx].z = originPoints[tidx].z + dz * sz;
        }
      }
    }
  });

  lattice.points = next;
}

// TransformControls events
transformControls.addEventListener('dragging-changed', (event) => {
  orbit.enabled = !event.value;
  if (event.value) {
    dragOriginPoints = lattice.clonePoints();
    dragStartPivot = gizmoPivot.position.clone();
  } else {
    if (dragOriginPoints) {
      history.push();
    }
    dragOriginPoints = null;
    dragStartPivot = null;
  }
});

transformControls.addEventListener('objectChange', () => {
  if (!dragOriginPoints || !dragStartPivot || state.selected.size === 0) return;
  const deltaWorld = gizmoPivot.position.clone().sub(dragStartPivot);
  const dx = deltaWorld.x / boundsSize.x;
  const dy = deltaWorld.y / boundsSize.y;
  const dz = deltaWorld.z / boundsSize.z;
  applyDeltaWithSymmetry(dragOriginPoints, state.selected, dx, dy, dz);
  applyLatticeDeform();
});

// Raycasting control point selection on click
renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.mode !== 'edit' || !state.showLattice) return;
  if (transformControls.dragging) return;
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moved > 5) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);

  const hits = raycaster.intersectObjects(handleMeshes, false);
  if (hits.length > 0) {
    const idx = hits[0].object.userData.index;
    if (e.shiftKey) {
      if (state.selected.has(idx)) state.selected.delete(idx);
      else state.selected.add(idx);
    } else {
      state.selected.clear();
      state.selected.add(idx);
    }
  } else if (!e.shiftKey) {
    state.selected.clear();
  }
  syncGizmoToSelection();
  updateLatticeVisuals();
});

function updateHistoryButtons() {
  els.btnUndo.disabled = history.index <= 0;
  els.btnRedo.disabled = history.index >= history.stack.length - 1;
}

function syncResControls() {
  els.inputResU.value = String(lattice.resU);
  els.inputResV.value = String(lattice.resV);
  els.inputResW.value = String(lattice.resW);
  els.valResU.textContent = String(lattice.resU);
  els.valResV.textContent = String(lattice.resV);
  els.valResW.textContent = String(lattice.resW);
  els.gridSummary.textContent = `${lattice.resU} × ${lattice.resV} × ${lattice.resW}`;
}

function applyHistorySnap(s) {
  lattice.loadPoints(s.points, s.resU, s.resV, s.resW);
  syncResControls();
  state.selected.clear();
  rebuildLatticeHandles();
  applyLatticeDeform();
  updateHistoryButtons();
}

function setMode(mode) {
  state.mode = mode;
  els.modeEdit.classList.toggle('active', mode === 'edit');
  els.modePreview.classList.toggle('active', mode === 'preview');
  els.hudSelection.style.opacity = mode === 'edit' ? '1' : '0';
  syncGizmoToSelection();
  updateLatticeVisuals();
}

// UI Bindings
els.modeEdit.addEventListener('click', () => setMode('edit'));
els.modePreview.addEventListener('click', () => setMode('preview'));
els.btnUndo.addEventListener('click', () => history.undo());
els.btnRedo.addEventListener('click', () => history.redo());

els.btnResetCam.addEventListener('click', () => {
  camera.position.copy(DEFAULT_CAM_POS);
  orbit.target.set(0, 0, 0);
  orbit.update();
});

els.btnReset.addEventListener('click', () => {
  lattice.reset();
  syncGizmoToSelection();
  applyLatticeDeform();
  history.push();
});

let textRebuildTimer = null;
function scheduleTextRebuild() {
  clearTimeout(textRebuildTimer);
  textRebuildTimer = setTimeout(() => rebuildTextMesh(), 60);
}

els.inputText.addEventListener('input', () => {
  state.text = els.inputText.value;
  scheduleTextRebuild();
});

els.inputFont.addEventListener('change', async () => {
  state.fontUrl = els.inputFont.value;
  loadingOverlay.classList.remove('hidden');
  try {
    currentFont = await loadFont(state.fontUrl);
    rebuildTextMesh();
  } finally {
    loadingOverlay.classList.add('hidden');
  }
});

els.inputFontFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  loadingOverlay.classList.remove('hidden');
  try {
    const buf = await file.arrayBuffer();
    currentFont = parseFontBuffer(buf);
    rebuildTextMesh();
  } catch (err) {
    alert('フォントファイルの読み込みに失敗しました: ' + err.message);
  } finally {
    loadingOverlay.classList.add('hidden');
  }
});

els.inputAlign.addEventListener('change', () => {
  state.align = els.inputAlign.value;
  rebuildTextMesh();
});

els.inputMaterial.addEventListener('change', () => {
  state.materialType = els.inputMaterial.value;
  updateMaterial();
});

els.inputDepth.addEventListener('input', () => {
  state.depth = parseFloat(els.inputDepth.value);
  els.valDepth.textContent = state.depth.toFixed(2);
  scheduleTextRebuild();
});

els.inputBevel.addEventListener('input', () => {
  state.bevel = parseFloat(els.inputBevel.value);
  els.valBevel.textContent = state.bevel.toFixed(3);
  scheduleTextRebuild();
});

els.inputTracking.addEventListener('input', () => {
  state.tracking = parseFloat(els.inputTracking.value);
  els.valTracking.textContent = state.tracking.toFixed(2);
  scheduleTextRebuild();
});

els.inputLeading.addEventListener('input', () => {
  state.leading = parseFloat(els.inputLeading.value);
  els.valLeading.textContent = state.leading.toFixed(2);
  scheduleTextRebuild();
});

els.inputFg.addEventListener('input', () => {
  state.fg = els.inputFg.value;
  if (textMesh && state.materialType !== 'clay' && state.materialType !== 'normal') {
    textMesh.material.color.set(state.fg);
  }
});

els.inputBg.addEventListener('input', () => {
  state.bg = els.inputBg.value;
  scene.background = new THREE.Color(state.bg);
});

els.inputSubdivide.addEventListener('change', () => {
  state.subdivide = els.inputSubdivide.checked;
  rebuildTextMesh();
});

function handleResChange() {
  const newU = parseInt(els.inputResU.value, 10);
  const newV = parseInt(els.inputResV.value, 10);
  const newW = parseInt(els.inputResW.value, 10);
  lattice.resample(newU, newV, newW, state.interp);
  state.selected.clear();
  syncResControls();
  rebuildLatticeHandles();
  applyLatticeDeform();
}

[els.inputResU, els.inputResV, els.inputResW].forEach((el) => {
  el.addEventListener('input', handleResChange);
  el.addEventListener('change', () => history.push());
});

els.inputInterp.addEventListener('change', () => {
  state.interp = els.inputInterp.value;
  applyLatticeDeform();
});

els.inputStrength.addEventListener('input', () => {
  state.strength = parseFloat(els.inputStrength.value);
  els.valStrength.textContent = state.strength.toFixed(2);
  applyLatticeDeform();
});

els.inputSymX.addEventListener('change', () => { state.symX = els.inputSymX.checked; });
els.inputSymY.addEventListener('change', () => { state.symY = els.inputSymY.checked; });
els.inputSymZ.addEventListener('change', () => { state.symZ = els.inputSymZ.checked; });

els.optShowLattice.addEventListener('change', () => {
  state.showLattice = els.optShowLattice.checked;
  syncGizmoToSelection();
  updateLatticeVisuals();
});

els.optShowGhost.addEventListener('change', () => {
  state.showGhost = els.optShowGhost.checked;
  updateLatticeVisuals();
});

els.optShowFloor.addEventListener('change', () => {
  state.showFloor = els.optShowFloor.checked;
  floorGroup.visible = state.showFloor;
});

els.presetGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.preset-btn');
  if (!btn) return;
  lattice.applyPreset(btn.dataset.preset);
  if (state.strength === 0) {
    state.strength = 1;
    els.inputStrength.value = '1';
    els.valStrength.textContent = '1.00';
  }
  syncGizmoToSelection();
  applyLatticeDeform();
  history.push();
});

// Clean render helper for PNG & snapshot thumbnails
function captureCleanDataUrl() {
  const prevLatticeVis = latticeGroup.visible;
  const prevGizmoVis = transformControls.getHelper().visible;
  latticeGroup.visible = false;
  transformControls.getHelper().visible = false;
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  latticeGroup.visible = prevLatticeVis;
  transformControls.getHelper().visible = prevGizmoVis;
  return url;
}

els.btnExportPng.addEventListener('click', () => {
  const url = captureCleanDataUrl();
  const a = document.createElement('a');
  a.download = `lattice-type-3d-${Date.now()}.png`;
  a.href = url;
  a.click();
});

function renderSnapshots() {
  els.snapshotList.innerHTML = '';
  if (!state.snapshots.length) {
    const p = document.createElement('p');
    p.className = 'empty-hint';
    p.textContent = '「+ Snapshot」でカメラ視点・変形案を保存し、クリックで切り替え比較できます。';
    els.snapshotList.appendChild(p);
    return;
  }
  state.snapshots.forEach((snap, idx) => {
    const card = document.createElement('div');
    card.className = 'snapshot-card';
    card.innerHTML = `
      <img class="snapshot-thumb" src="${snap.thumb}" alt="Snapshot ${idx + 1}">
      <div class="snapshot-meta">
        <span>#${idx + 1} · ${snap.resU}×${snap.resV}×${snap.resW}</span>
        <button class="snapshot-del" type="button" title="削除">×</button>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.snapshot-del')) {
        state.snapshots.splice(idx, 1);
        renderSnapshots();
        return;
      }
      lattice.loadPoints(snap.points, snap.resU, snap.resV, snap.resW);
      state.interp = snap.interp;
      state.strength = snap.strength;
      els.inputInterp.value = snap.interp;
      els.inputStrength.value = String(snap.strength);
      els.valStrength.textContent = snap.strength.toFixed(2);
      camera.position.set(...snap.camPos);
      orbit.target.set(...snap.camTarget);
      orbit.update();
      syncResControls();
      rebuildLatticeHandles();
      applyLatticeDeform();
      history.push();
    });
    els.snapshotList.appendChild(card);
  });
}

els.btnSaveSnap.addEventListener('click', () => {
  state.snapshots.unshift({
    thumb: captureCleanDataUrl(),
    resU: lattice.resU,
    resV: lattice.resV,
    resW: lattice.resW,
    interp: state.interp,
    strength: state.strength,
    camPos: camera.position.toArray(),
    camTarget: orbit.target.toArray(),
    points: lattice.clonePoints(),
  });
  renderSnapshots();
});

els.btnExportJson.addEventListener('click', () => {
  const payload = {
    version: 2,
    engine: 'three-lattice-3d',
    text: state.text,
    depth: state.depth,
    bevel: state.bevel,
    interp: state.interp,
    strength: state.strength,
    resU: lattice.resU,
    resV: lattice.resV,
    resW: lattice.resW,
    camPos: camera.position.toArray(),
    camTarget: orbit.target.toArray(),
    points: lattice.clonePoints(),
    snapshots: state.snapshots.map(({ thumb, ...rest }) => rest),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lattice-type-3d-study.json';
  a.click();
  URL.revokeObjectURL(url);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement ? document.activeElement.tagName : '';
  const isTyping = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT';

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    if (isTyping) return;
    e.preventDefault();
    if (e.shiftKey) history.redo();
    else history.undo();
    return;
  }
  if (isTyping) return;

  if (e.key === 'Tab') {
    e.preventDefault();
    setMode(state.mode === 'edit' ? 'preview' : 'edit');
  } else if (e.key.toLowerCase() === 'a') {
    if (state.selected.size === lattice.points.length) state.selected.clear();
    else lattice.points.forEach((_, idx) => state.selected.add(idx));
    syncGizmoToSelection();
    updateLatticeVisuals();
  } else if (e.key.toLowerCase() === 'r') {
    camera.position.copy(DEFAULT_CAM_POS);
    orbit.target.set(0, 0, 0);
    orbit.update();
  } else if (e.altKey && e.key.toLowerCase() === 'g') {
    e.preventDefault();
    lattice.reset();
    syncGizmoToSelection();
    applyLatticeDeform();
    history.push();
  }
});

// Resize
function resize() {
  const rect = mount.getBoundingClientRect();
  const w = Math.max(100, rect.width);
  const h = Math.max(100, rect.height);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
resize();

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  orbit.update();
  renderer.render(scene, camera);
}
animate();

// Boot
async function boot() {
  syncResControls();
  try {
    currentFont = await loadFont(state.fontUrl);
    rebuildTextMesh();
    history.push();
  } catch (err) {
    loadingOverlay.textContent = `Font load error: ${err.message}`;
    return;
  }
  loadingOverlay.classList.add('hidden');
}
boot();
