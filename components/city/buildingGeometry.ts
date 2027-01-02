import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hexToHsl } from '@/lib/colors';
import type { Part, Role } from '@/lib/buildings';
import { PALETTE } from '@/lib/palette';
import type { DistrictId } from '@/lib/places';

const WALL_LIGHTNESS = [0, 0.05, -0.04, 0.08]; // neighbours in a district differ a little

/** Colour of a part role for a district. Walls and roofs keep the district hue; trim is a light tint of it. */
export function roleColor(role: Role, district: DistrictId, variant: number): THREE.Color {
  const base = hexToHsl(PALETTE[district].block);
  const hsl = (h: number, s: number, l: number) => new THREE.Color().setHSL(h, Math.max(0, Math.min(1, s)), Math.max(0.08, Math.min(0.9, l)), THREE.SRGBColorSpace);
  switch (role) {
    case 'wall':
      return hsl(base.h, base.s, base.l + WALL_LIGHTNESS[variant % WALL_LIGHTNESS.length]!);
    case 'roof':
      return hsl(base.h, Math.min(1, base.s + 0.05), base.l - 0.1);
    case 'trim':
      return hsl(base.h, base.s * 0.55, 0.82);
    case 'dark':
      return new THREE.Color('#16213f');
    case 'glow':
      return new THREE.Color(PALETTE[district].rim);
    case 'white':
      return new THREE.Color('#f8fafc');
    case 'gold':
      return new THREE.Color('#ffd23f');
  }
}

function gableGeometry<R extends string>(p: Part<R>): THREE.BufferGeometry {
  const ridgeAlongX = p.ridge === 'x';
  const across = ridgeAlongX ? p.d : p.w; // width of the triangle
  const length = ridgeAlongX ? p.w : p.d; // how far the ridge runs
  const tri = new THREE.Shape();
  tri.moveTo(-across / 2, 0);
  tri.lineTo(across / 2, 0);
  tri.lineTo(0, p.h);
  tri.closePath();
  const g = new THREE.ExtrudeGeometry(tri, { depth: length, bevelEnabled: false });
  g.translate(0, 0, -length / 2);
  if (ridgeAlongX) g.rotateY(Math.PI / 2);
  return g.translate(p.x, p.y, p.z);
}

/** Small round parts (poles, trees, barrels) don't need a smooth silhouette: 8 sides is enough and halves their cost. */
const sides = (diameter: number) => (diameter < 0.7 ? 8 : 16);

function partGeometry<R extends string>(p: Part<R>): THREE.BufferGeometry {
  const centred = (g: THREE.BufferGeometry) => g.translate(p.x, p.y + p.h / 2, p.z);
  switch (p.shape) {
    case 'box':
      return centred(new THREE.BoxGeometry(p.w, p.h, p.d));
    case 'cyl':
      return centred(new THREE.CylinderGeometry(p.w / 2, p.w / 2, p.h, sides(p.w)));
    case 'cone':
      return centred(new THREE.ConeGeometry(p.w / 2, p.h, sides(p.w)));
    case 'pyramid':
      return centred(new THREE.ConeGeometry(p.w / Math.SQRT2, p.h, 4).rotateY(Math.PI / 4));
    case 'dome':
      return new THREE.SphereGeometry(p.w / 2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(p.x, p.y, p.z);
    case 'gable':
      return gableGeometry(p);
  }
}

/**
 * Merges parts into ONE geometry with vertex colours (one mesh = one draw call). `boost` may return a factor above 1
 * (used for neon: the lit colour then clips to a bright, saturated glow).
 */
export function mergeParts<R extends string>(parts: Part<R>[], colorOf: (role: R) => THREE.Color, boost: (role: R) => number = () => 1): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    // Non-indexed so extruded and primitive geometries merge; keep only the attributes we use.
    let g = partGeometry(p);
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    const c = colorOf(p.role);
    const k = boost(p.role);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r * k, c.g * k, c.b * k], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

/** A building: one merged geometry whose origin is the middle of its height, like the box it replaces. */
export function buildBuildingGeometry(parts: Part[], district: DistrictId, variant: number, height: number): THREE.BufferGeometry {
  const merged = mergeParts(parts, (role) => roleColor(role, district, variant));
  merged.translate(0, -height / 2, 0);
  merged.computeBoundingSphere();
  return merged;
}
