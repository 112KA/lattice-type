import * as THREE from 'three';
import opentype, { type Font, type Path } from 'opentype.js';
import { subdivideLongEdges } from './subdivide.ts';

export type TextAlign = 'left' | 'center' | 'right';

export interface TextGeometryOptions {
  text?: string;
  depth?: number;
  bevel?: number;
  tracking?: number;
  leading?: number;
  align?: TextAlign;
  subdivide?: boolean;
}

export interface BuiltTextGeometry {
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  boundsSize: THREE.Vector3;
}

const fontCache = new Map<string, Font>();

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function loadFont(url: string): Promise<Font> {
  const cached = fontCache.get(url);
  if (cached) return cached;
  let buffer: ArrayBuffer;
  if (url.startsWith('data:')) {
    buffer = dataUrlToArrayBuffer(url);
  } else {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to load font: ${url}`);
    buffer = await res.arrayBuffer();
  }
  const font = opentype.parse(buffer);
  fontCache.set(url, font);
  return font;
}

export function parseFontBuffer(buffer: ArrayBuffer): Font {
  return opentype.parse(buffer);
}

/**
 * Convert an opentype.js glyph path to Three.js ShapePath contours.
 * Supports nested holes via Three.js ShapePath.toShapes(isCCW) winding heuristics.
 */
function pathToShapes(otPath: Path): THREE.Shape[] {
  const shapePath = new THREE.ShapePath();
  for (const cmd of otPath.commands) {
    switch (cmd.type) {
      case 'M':
        shapePath.moveTo(cmd.x, -cmd.y);
        break;
      case 'L':
        shapePath.lineTo(cmd.x, -cmd.y);
        break;
      case 'Q':
        shapePath.quadraticCurveTo(cmd.x1, -cmd.y1, cmd.x, -cmd.y);
        break;
      case 'C':
        shapePath.bezierCurveTo(cmd.x1, -cmd.y1, cmd.x2, -cmd.y2, cmd.x, -cmd.y);
        break;
      case 'Z':
        if (shapePath.currentPath) {
          shapePath.currentPath.closePath();
        }
        break;
      default:
        break;
    }
  }
  return shapePath.toShapes();
}

/**
 * Build a centered, normalized, subdivided 3D ExtrudeGeometry for multi-line text.
 * Returns { geometry, basePositions, boundsSize } where geometry fits inside a neat world box.
 */
export function buildTextGeometry(font: Font, options: TextGeometryOptions): BuiltTextGeometry {
  const {
    text = 'LATTICE',
    depth = 0.55,
    bevel = 0.04,
    tracking = 0.03,
    leading = 1.05,
    align = 'center',
    subdivide = true,
  } = options;

  const fontSize = 1.6;
  const trackingUnits = tracking * fontSize;
  const lineHeight = leading * fontSize;
  const lines = (text || ' ').replace(/\r/g, '').split('\n');

  const allShapes: THREE.Shape[] = [];
  const lineWidths: number[] = [];

  for (const line of lines) {
    const glyphs = font.stringToGlyphs(line);
    let w = 0;
    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      w += ((g.advanceWidth ?? 0) / font.unitsPerEm) * fontSize;
      if (i < glyphs.length - 1) w += trackingUnits;
    }
    lineWidths.push(w);
  }

  const maxLineWidth = Math.max(0.5, ...lineWidths);
  const totalHeight = (lines.length - 1) * lineHeight;

  lines.forEach((line, lineIdx) => {
    const glyphs = font.stringToGlyphs(line);
    const lineW = lineWidths[lineIdx];
    let cursorX = 0;
    if (align === 'center') cursorX = -lineW * 0.5;
    else if (align === 'right') cursorX = maxLineWidth * 0.5 - lineW;
    else cursorX = -maxLineWidth * 0.5;

    const baselineY = totalHeight * 0.5 - lineIdx * lineHeight;

    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      const otPath = g.getPath(cursorX, -baselineY, fontSize);
      const shapes = pathToShapes(otPath);
      if (shapes.length) allShapes.push(...shapes);
      cursorX += ((g.advanceWidth ?? 0) / font.unitsPerEm) * fontSize + trackingUnits;
    }
  });

  if (allShapes.length === 0) {
    const fallback = new THREE.BoxGeometry(1, 1, Math.max(0.1, depth));
    const basePositions = new Float32Array(fallback.getAttribute('position').array);
    return {
      geometry: fallback,
      basePositions,
      boundsSize: new THREE.Vector3(1, 1, Math.max(0.1, depth)),
    };
  }

  const rawGeo = new THREE.ExtrudeGeometry(allShapes, {
    depth: Math.max(0.05, depth),
    bevelEnabled: bevel > 0.002,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 2,
    curveSegments: 8,
  });

  rawGeo.computeBoundingBox();
  const bb = rawGeo.boundingBox!;
  const center = new THREE.Vector3();
  bb.getCenter(center);
  rawGeo.translate(-center.x, -center.y, -center.z);

  // Normalize overall width so lattice framing stays consistent across texts/fonts
  rawGeo.computeBoundingBox();
  const size = new THREE.Vector3();
  rawGeo.boundingBox!.getSize(size);
  const scale = size.x > 0.01 ? 8.2 / Math.max(size.x, size.y * 1.45) : 1;
  rawGeo.scale(scale, scale, scale);

  const geo = subdivide ? subdivideLongEdges(rawGeo, 0.28, 32000) : rawGeo;
  if (subdivide) rawGeo.dispose();

  geo.computeBoundingBox();
  const boundsSize = new THREE.Vector3();
  geo.boundingBox!.getSize(boundsSize);
  // Pad Z slightly so thin extrusions still have a comfortable 3D lattice cage
  boundsSize.x = Math.max(boundsSize.x, 1.0);
  boundsSize.y = Math.max(boundsSize.y, 1.0);
  boundsSize.z = Math.max(boundsSize.z, 0.9);

  const basePositions = new Float32Array(geo.getAttribute('position').array);
  geo.computeVertexNormals();

  return {
    geometry: geo,
    basePositions,
    boundsSize,
  };
}
