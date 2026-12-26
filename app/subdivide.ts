import * as THREE from 'three';

/**
 * Subdivide triangles whose longest edge exceeds maxEdge.
 * Ensures extruded TextGeometry bends smoothly under 3D lattice deformation.
 */
export function subdivideLongEdges(
  geometry: THREE.BufferGeometry,
  maxEdge = 0.22,
  maxTriangles = 36000,
): THREE.BufferGeometry {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const posAttr = nonIndexed.getAttribute('position');

  let tris: number[] = [];
  for (let i = 0; i < posAttr.count; i += 3) {
    tris.push(
      posAttr.getX(i),
      posAttr.getY(i),
      posAttr.getZ(i),
      posAttr.getX(i + 1),
      posAttr.getY(i + 1),
      posAttr.getZ(i + 1),
      posAttr.getX(i + 2),
      posAttr.getY(i + 2),
      posAttr.getZ(i + 2),
    );
  }

  const maxEdgeSq = maxEdge * maxEdge;
  let pass = 0;

  while (pass < 4 && tris.length / 9 < maxTriangles) {
    let splitAny = false;
    const next: number[] = [];

    for (let i = 0; i < tris.length; i += 9) {
      const ax = tris[i],
        ay = tris[i + 1],
        az = tris[i + 2];
      const bx = tris[i + 3],
        by = tris[i + 4],
        bz = tris[i + 5];
      const cx = tris[i + 6],
        cy = tris[i + 7],
        cz = tris[i + 8];

      const d0 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
      const d1 = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
      const d2 = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;

      const maxD = Math.max(d0, d1, d2);
      if (maxD <= maxEdgeSq || next.length / 9 + (tris.length - i) / 9 > maxTriangles) {
        next.push(ax, ay, az, bx, by, bz, cx, cy, cz);
        continue;
      }

      splitAny = true;
      if (d0 >= d1 && d0 >= d2) {
        const mx = (ax + bx) * 0.5,
          my = (ay + by) * 0.5,
          mz = (az + bz) * 0.5;
        next.push(ax, ay, az, mx, my, mz, cx, cy, cz, mx, my, mz, bx, by, bz, cx, cy, cz);
      } else if (d1 >= d0 && d1 >= d2) {
        const mx = (bx + cx) * 0.5,
          my = (by + cy) * 0.5,
          mz = (bz + cz) * 0.5;
        next.push(ax, ay, az, bx, by, bz, mx, my, mz, ax, ay, az, mx, my, mz, cx, cy, cz);
      } else {
        const mx = (cx + ax) * 0.5,
          my = (cy + ay) * 0.5,
          mz = (cz + az) * 0.5;
        next.push(ax, ay, az, bx, by, bz, mx, my, mz, mx, my, mz, bx, by, bz, cx, cy, cz);
      }
    }

    tris = next;
    pass++;
    if (!splitAny) break;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  out.computeVertexNormals();
  return out;
}
