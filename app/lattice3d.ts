/**
 * 3D Lattice deformation engine (Blender Lattice Modifier style).
 * Coordinates live in centered normalized space [-0.5, 0.5]^3.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type InterpMode = 'catmull' | 'bspline' | 'linear';

export type PresetName =
  | 'twist'
  | 'wave'
  | 'bend'
  | 'arch'
  | 'bulge'
  | 'taper'
  | 'shear'
  | 'jitter'
  | 'identity';

export interface LatticeCoords {
  u: number;
  v: number;
  w: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getExtended(pts: readonly number[], idx: number): number {
  const n = pts.length;
  if (idx < 0) return 2 * pts[0] - pts[1];
  if (idx >= n) return 2 * pts[n - 1] - pts[n - 2];
  return pts[idx];
}

function evalLinear1D(pts: readonly number[], u: number): number {
  const n = pts.length;
  if (n === 1) return pts[0];
  const scaled = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  return lerp(pts[i], pts[i + 1], scaled - i);
}

/**
 * Uniform cubic B-spline with reflected ghost endpoints.
 * Interpolates boundaries cleanly while keeping interior smooth.
 */
function evalBSpline1D(pts: readonly number[], u: number): number {
  const n = pts.length;
  if (n <= 2) return evalLinear1D(pts, u);
  const scaled = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const t = scaled - i;

  const p0 = getExtended(pts, i - 1);
  const p1 = getExtended(pts, i);
  const p2 = getExtended(pts, i + 1);
  const p3 = getExtended(pts, i + 2);

  const t2 = t * t;
  const t3 = t2 * t;
  return (
    ((1 - 3 * t + 3 * t2 - t3) * p0 +
      (4 - 6 * t2 + 3 * t3) * p1 +
      (1 + 3 * t + 3 * t2 - 3 * t3) * p2 +
      t3 * p3) /
    6
  );
}

function evalCatmullRom1D(pts: readonly number[], u: number): number {
  const n = pts.length;
  if (n <= 2) return evalLinear1D(pts, u);
  const scaled = clamp(u, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const t = scaled - i;

  const p0 = getExtended(pts, i - 1);
  const p1 = getExtended(pts, i);
  const p2 = getExtended(pts, i + 1);
  const p3 = getExtended(pts, i + 2);

  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function eval1D(pts: readonly number[], u: number, mode: InterpMode): number {
  if (mode === 'linear') return evalLinear1D(pts, u);
  if (mode === 'catmull') return evalCatmullRom1D(pts, u);
  return evalBSpline1D(pts, u);
}

export class Lattice3D {
  resU: number;
  resV: number;
  resW: number;
  points: Vec3[] = [];

  // Reusable scratch buffers to avoid allocations in hot vertex loops
  private _colX: number[] = [];
  private _colY: number[] = [];
  private _colZ: number[] = [];
  private _rowX: number[] = [];
  private _rowY: number[] = [];
  private _rowZ: number[] = [];
  private _depX: number[] = [];
  private _depY: number[] = [];
  private _depZ: number[] = [];

  constructor(resU = 4, resV = 3, resW = 2) {
    this.resU = resU;
    this.resV = resV;
    this.resW = resW;
    this.reset();
  }

  private _ensureBuffers(): void {
    this._colX.length = this.resU;
    this._colY.length = this.resU;
    this._colZ.length = this.resU;
    this._rowX.length = this.resV;
    this._rowY.length = this.resV;
    this._rowZ.length = this.resV;
    this._depX.length = this.resW;
    this._depY.length = this.resW;
    this._depZ.length = this.resW;
  }

  reset(): void {
    this.points = [];
    for (let w = 0; w < this.resW; w++) {
      const z = this.resW === 1 ? 0 : w / (this.resW - 1) - 0.5;
      for (let v = 0; v < this.resV; v++) {
        const y = this.resV === 1 ? 0 : v / (this.resV - 1) - 0.5;
        for (let u = 0; u < this.resU; u++) {
          const x = this.resU === 1 ? 0 : u / (this.resU - 1) - 0.5;
          this.points.push({ x, y, z });
        }
      }
    }
    this._ensureBuffers();
  }

  index(u: number, v: number, w: number): number {
    return (w * this.resV + v) * this.resU + u;
  }

  coordsOf(idx: number): LatticeCoords {
    const u = idx % this.resU;
    const rem = Math.floor(idx / this.resU);
    const v = rem % this.resV;
    const w = Math.floor(rem / this.resV);
    return { u, v, w };
  }

  clonePoints(): Vec3[] {
    return this.points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  }

  loadPoints(points: readonly Vec3[], resU: number, resV: number, resW: number): void {
    this.resU = resU;
    this.resV = resV;
    this.resW = resW;
    this.points = points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
    this._ensureBuffers();
  }

  /**
   * Evaluate deformed coordinate for normalized (nx, ny, nz) in [-0.5, 0.5]^3.
   */
  evaluate(
    nx: number,
    ny: number,
    nz: number,
    interp: InterpMode = 'bspline',
    strength = 1,
    out: Vec3 = { x: 0, y: 0, z: 0 },
  ): Vec3 {
    const u = nx + 0.5;
    const v = ny + 0.5;
    const w = nz + 0.5;

    const { resU, resV, resW, points } = this;
    const colX = this._colX;
    const colY = this._colY;
    const colZ = this._colZ;
    const rowX = this._rowX;
    const rowY = this._rowY;
    const rowZ = this._rowZ;
    const depX = this._depX;
    const depY = this._depY;
    const depZ = this._depZ;

    for (let k = 0; k < resW; k++) {
      const kOff = k * resV * resU;
      for (let j = 0; j < resV; j++) {
        const jOff = kOff + j * resU;
        for (let i = 0; i < resU; i++) {
          const p = points[jOff + i];
          colX[i] = p.x;
          colY[i] = p.y;
          colZ[i] = p.z;
        }
        rowX[j] = eval1D(colX, u, interp);
        rowY[j] = eval1D(colY, u, interp);
        rowZ[j] = eval1D(colZ, u, interp);
      }
      depX[k] = eval1D(rowX, v, interp);
      depY[k] = eval1D(rowY, v, interp);
      depZ[k] = eval1D(rowZ, v, interp);
    }

    const dx = eval1D(depX, w, interp);
    const dy = eval1D(depY, w, interp);
    const dz = eval1D(depZ, w, interp);

    if (strength === 1) {
      out.x = dx;
      out.y = dy;
      out.z = dz;
    } else {
      out.x = nx + (dx - nx) * strength;
      out.y = ny + (dy - ny) * strength;
      out.z = nz + (dz - nz) * strength;
    }
    return out;
  }

  resample(newU: number, newV: number, newW: number, interp: InterpMode = 'bspline'): void {
    const next: Vec3[] = [];
    for (let k = 0; k < newW; k++) {
      const nz = newW === 1 ? 0 : k / (newW - 1) - 0.5;
      for (let j = 0; j < newV; j++) {
        const ny = newV === 1 ? 0 : j / (newV - 1) - 0.5;
        for (let i = 0; i < newU; i++) {
          const nx = newU === 1 ? 0 : i / (newU - 1) - 0.5;
          next.push(this.evaluate(nx, ny, nz, interp, 1));
        }
      }
    }
    this.resU = newU;
    this.resV = newV;
    this.resW = newW;
    this.points = next;
    this._ensureBuffers();
  }

  applyPreset(name: PresetName): void {
    this.reset();
    for (let k = 0; k < this.resW; k++) {
      for (let j = 0; j < this.resV; j++) {
        for (let i = 0; i < this.resU; i++) {
          const p = this.points[this.index(i, j, k)];
          const x = p.x;
          const y = p.y;
          const z = p.z;

          switch (name) {
            case 'twist': {
              const angle = x * Math.PI * 0.58;
              const ca = Math.cos(angle);
              const sa = Math.sin(angle);
              p.y = y * ca - z * sa * 0.25;
              p.z = y * sa * 0.9 + z * ca;
              break;
            }
            case 'wave': {
              p.y = y + Math.sin((x + 0.5) * Math.PI * 2) * 0.14;
              p.z = z + Math.cos((x + 0.5) * Math.PI * 2) * 0.34;
              break;
            }
            case 'bend': {
              const arc = (1 - 4 * x * x) * 0.42;
              p.z = z + arc;
              p.x = x * (0.9 + 0.12 * (z + 0.5));
              break;
            }
            case 'arch': {
              const lift = (1 - 4 * x * x) * 0.28;
              p.y = y + lift;
              p.x = x + x * (0.35 - y) * 0.14;
              break;
            }
            case 'bulge': {
              const falloff = Math.exp(-(x * x + y * y) * 5.2);
              p.x = x * (1 + falloff * 0.34);
              p.y = y * (1 + falloff * 0.46);
              p.z = z * (1 + falloff * 0.9);
              break;
            }
            case 'taper': {
              const s = 0.55 + (x + 0.5) * 0.85;
              p.y = y * s;
              p.z = z * (0.65 + (x + 0.5) * 0.7);
              break;
            }
            case 'shear': {
              p.x = x + y * 0.42;
              p.z = z + x * 0.26;
              break;
            }
            case 'jitter': {
              const s1 =
                Math.sin((i + 1) * 12.9898 + (j + 1) * 78.233 + (k + 1) * 37.719) * 43758.5453;
              const s2 =
                Math.sin((i + 3) * 39.3468 + (j + 5) * 11.135 + (k + 2) * 52.171) * 24634.6345;
              const s3 =
                Math.sin((i + 7) * 63.7264 + (j + 2) * 24.197 + (k + 4) * 19.483) * 31942.8123;
              const r1 = (s1 - Math.floor(s1)) * 2 - 1;
              const r2 = (s2 - Math.floor(s2)) * 2 - 1;
              const r3 = (s3 - Math.floor(s3)) * 2 - 1;
              p.x = x + r1 * 0.085;
              p.y = y + r2 * 0.14;
              p.z = z + r3 * 0.22;
              break;
            }
            case 'identity':
            default:
              break;
          }
        }
      }
    }
  }
}
