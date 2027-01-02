/** Original low-poly models for the sample: buildings, landmarks, street furniture. All built from code; no text or brands. */
import { box, flat, hipRoof, panel, quad, segment, tri, tube, type Mesh } from './builder';

export type Rand = () => number;
export function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: Rand, list: readonly T[]) => list[Math.floor(r() * list.length)]!;

const WALLS = ['#f2ede2', '#e6d9c3', '#d9dee6', '#e9cfc2', '#f4f4f1', '#c9b8a6', '#b9c3d1', '#e7e0ee', '#c96f52', '#a85a4a', '#e3b956', '#a8c8e0', '#5a6d96', '#cfe0c3', '#e8b4bc', '#d8a47f'] as const;
const ROOFS = ['#3f5a86', '#a9473a', '#4d7a55', '#5b6270', '#b97a45'] as const;
const GLASS = ['#7fa6c9', '#6d8fb4', '#94b8d2', '#5f7f9f'] as const;
const AWNINGS = ['#d1493f', '#2f6f8f', '#3f8f5f', '#e0a33a', '#8a4f7d'] as const;
const SIGNS = ['#d1493f', '#f2c14e', '#2f6f8f', '#f7f3ea', '#3f8f5f', '#37425a'] as const;
export const ROOF_TILE = '#3f5a86';
const RED = '#c8452f';
const WOOD = '#6b4a36';

const FLOOR = 0.72;

/** Rows of windows on both visible walls of a box-shaped block. */
export function windows(m: Mesh, x: number, y: number, z: number, w: number, d: number, floors: number, glass: string, banded = false) {
  for (const [axis, at, mid, span] of [['z', z + d / 2 + 0.012, x, w], ['x', x + w / 2 + 0.012, z, d]] as const) {
    const cols = Math.max(1, Math.floor((span - 0.2) / 0.55));
    for (let f = 0; f < floors; f++) {
      const yy = y + f * FLOOR + 0.2;
      if (banded) {
        panel(m, axis, at, mid, yy, span - 0.24, 0.38, glass);
        for (let c = 1; c < cols; c++) panel(m, axis, at + 0.004, mid - (span - 0.24) / 2 + (c * (span - 0.24)) / cols, yy, 0.04, 0.38, '#3b4254', false);
        continue;
      }
      for (let c = 0; c < cols; c++) {
        const u = mid - span / 2 + ((c + 0.5) * span) / cols;
        panel(m, axis, at, u, yy, Math.min(0.34, span / cols - 0.14), 0.36, glass);
        panel(m, axis, at + 0.004, u, yy - 0.05, Math.min(0.4, span / cols - 0.08), 0.06, '#aab1bd', false);
      }
    }
  }
}

function rooftop(m: Mesh, r: Rand, x: number, y: number, z: number, w: number, d: number) {
  box(m, x, y, z - d / 2 + 0.06, w, 0.14, 0.12, '#b9bec8');
  box(m, x - w / 2 + 0.06, y, z, 0.12, 0.14, d, '#b9bec8');
  box(m, x, y, z + d / 2 - 0.06, w, 0.14, 0.12, '#b9bec8');
  box(m, x + w / 2 - 0.06, y, z, 0.12, 0.14, d, '#b9bec8');
  const spot = () => [x + (r() - 0.5) * (w - 1), z + (r() - 0.5) * (d - 1)] as const;
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
    const [ax, az] = spot();
    box(m, ax, y, az, 0.34, 0.2, 0.28, '#d8dbe0');
    flat(m, ax, y + 0.205, az, 0.2, 0.16, '#8b93a1', true);
  }
  if (r() < 0.5) {
    const [ax, az] = spot();
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) box(m, ax + dx, y, az + dz, 0.05, 0.3, 0.05, '#5b6270', false);
    tube(m, ax, y + 0.3, az, 0.3, 0.3, 0.42, pick(r, ['#c9ced6', '#b98a62', '#8fa3b8']));
    tube(m, ax, y + 0.72, az, 0.33, 0.02, 0.18, '#7b8494');
  } else if (r() < 0.7) {
    const [ax, az] = spot();
    box(m, ax, y, az, 0.75, 0.55, 0.6, '#d5d0c6');
    panel(m, 'z', az + 0.312, ax, y, 0.26, 0.4, '#6b7280');
  }
  if (r() < 0.35) {
    const [ax, az] = spot();
    tube(m, ax, y, az, 0.03, 0.02, 0.9, '#6b7280', 4, false);
    segment(m, [ax - 0.2, y + 0.75, az], [ax + 0.2, y + 0.75, az]);
  }
}

function lights(m: Mesh, x: number, z: number, front: number, w: number, sign: string) {
  // sign board without text: coloured blocks only
  panel(m, 'z', front + 0.02, x, 0.9, w - 0.3, 0.28, sign);
  const ink = sign === '#f7f3ea' ? '#c8452f' : '#f7f3ea';
  const n = Math.max(2, Math.floor((w - 0.6) / 0.3));
  for (let i = 0; i < n; i++) panel(m, 'z', front + 0.028, x - ((n - 1) * 0.28) / 2 + i * 0.28, 0.96, i % 2 ? 0.12 : 0.18, 0.15, ink, false);
}

/** Five kinds of ground floor: striped awning, curtain restaurant, cafe with tables, shuttered shop, lit corner store. */
function shopfront(m: Mesh, r: Rand, x: number, z: number, w: number, d: number) {
  const colour = pick(r, AWNINGS);
  const front = z + d / 2;
  const side = x + w / 2;
  const kind = Math.floor(r() * 5);
  panel(m, 'x', side + 0.015, z, 0.05, d - 0.4, 0.56, '#a9cdda');
  if (kind === 3) {
    panel(m, 'z', front + 0.015, x, 0, w - 0.3, 0.7, '#b9bec8');
    for (let i = 1; i < 7; i++) segment(m, [x - (w - 0.3) / 2, i * 0.1, front + 0.022], [x + (w - 0.3) / 2, i * 0.1, front + 0.022]);
    vending(m, r, x + w / 2 - 0.25, front + 0.17);
    return;
  }
  panel(m, 'z', front + 0.015, x, 0.05, w - 0.25, 0.6, kind === 4 ? '#fff6cf' : '#bfe0ea');
  for (let i = 1; i < 4; i++) panel(m, 'z', front + 0.02, x - (w - 0.25) / 2 + (i * (w - 0.25)) / 4, 0.05, 0.04, 0.6, '#3b4254', false);
  panel(m, 'z', front + 0.025, x + w * 0.2, 0, 0.34, 0.55, WOOD);
  if (kind === 0) {
    const n = Math.max(4, Math.round(w / 0.3));
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + (i * w) / n;
      const b = a + w / n;
      quad(m, [a, 0.86, front], [b, 0.86, front], [b, 0.66, front + 0.34], [a, 0.66, front + 0.34], i % 2 ? '#f7f3ea' : colour);
    }
    if (r() < 0.6) box(m, x - w / 2 + 0.25, 0, front + 0.24, 0.3, 0.24, 0.24, pick(r, ['#c98f4f', '#5f8f6f']));
  } else if (kind === 1) {
    box(m, x, 0.74, front + 0.1, w, 0.1, 0.26, '#6b4a36');
    const n = Math.max(3, Math.round(w / 0.42));
    for (let i = 0; i < n; i++) panel(m, 'z', front + 0.24, x - w / 2 + ((i + 0.5) * w) / n, 0.4, w / n - 0.07, 0.34, colour);
    for (const dx of [-0.46, 0.46]) tube(m, x + dx * w, 0.42, front + 0.34, 0.11, 0.11, 0.28, RED, 6);
  } else if (kind === 2) {
    box(m, x, 0.72, front + 0.18, w, 0.08, 0.4, colour);
    for (const dx of [-0.28, 0.28]) {
      tube(m, x + dx * w, 0, front + 0.55, 0.02, 0.02, 0.5, '#4a5160', 4, false);
      tube(m, x + dx * w, 0.5, front + 0.55, 0.3, 0.02, 0.18, pick(r, ['#f7f3ea', '#f2c14e', '#d1493f']), 8);
    }
  } else {
    box(m, x, 0.68, front + 0.08, w, 0.16, 0.2, '#f7f3ea');
    panel(m, 'z', front + 0.186, x, 0.72, w, 0.07, colour, false);
  }
  lights(m, x, z, front, w, pick(r, SIGNS));
}

function bladeSign(m: Mesh, r: Rand, x: number, y: number, z: number, h: number) {
  const c = pick(r, SIGNS);
  box(m, x, y, z, 0.14, h, 0.34, c);
  for (let i = 0; i < Math.floor(h / 0.32); i++) panel(m, 'x', x + 0.074, z, y + 0.1 + i * 0.32, 0.2, 0.2, c === '#f7f3ea' ? '#37425a' : '#f7f3ea', false);
}

function facade(m: Mesh, r: Rand, x: number, y: number, z: number, w: number, d: number, floors: number, style: number) {
  const glass = pick(r, GLASS);
  if (floors <= 0) return;
  if (style === 0) windows(m, x, y, z, w, d, floors, glass);
  else if (style === 1) windows(m, x, y, z, w, d, floors, glass, true);
  else {
    // tall windows or full-height fins
    for (const [axis, at, mid, span] of [['z', z + d / 2 + 0.012, x, w], ['x', x + w / 2 + 0.012, z, d]] as const) {
      const n = Math.max(2, Math.floor(span / 0.42));
      for (let c = 0; c < n; c++) {
        const u = mid - span / 2 + ((c + 0.5) * span) / n;
        if (style === 2) panel(m, axis, at, u, y + 0.1, 0.18, floors * FLOOR - 0.2, glass);
        else for (let f = 0; f < floors; f++) panel(m, axis, at, u, y + f * FLOOR + 0.1, 0.22, 0.52, glass);
      }
    }
  }
}

function pitched(m: Mesh, x: number, y: number, z: number, w: number, d: number, h: number, c: string, wall: string) {
  // gable with the ridge along x
  const [x0, x1, z0, z1] = [x - w / 2 - 0.1, x + w / 2 + 0.1, z - d / 2 - 0.15, z + d / 2 + 0.15];
  quad(m, [x0, y, z1], [x1, y, z1], [x1, y + h, z], [x0, y + h, z], c, 0.98);
  quad(m, [x1, y, z0], [x0, y, z0], [x0, y + h, z], [x1, y + h, z], c, 0.8);
  tri(m, [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y + h * 0.9, z], wall, 0.74, true);
  for (let i = x0 + 0.3; i < x1; i += 0.3) segment(m, [i, y + 0.012, z1], [i, y + h + 0.012, z]);
}

/** A modern building in one of seven shapes. `max` caps the height. */
export function office(m: Mesh, r: Rand, x: number, z: number, w: number, d: number, max: number) {
  const room = Math.max(1, Math.floor(max / FLOOR) - 2);
  const floors = Math.min(room, 1 + Math.floor(r() ** 1.2 * 9));
  const wall = pick(r, WALLS);
  const base = FLOOR * 1.25;
  const h = base + floors * FLOOR + 0.08;
  const style = Math.floor(r() * 4);
  let shape = Math.floor(r() * 7);
  if (shape === 2 && floors > 5) shape = 0;

  if (shape === 1 && floors > 2) {
    // stepped: a smaller volume set back on top, with a planted terrace
    const low = Math.ceil(floors / 2);
    const mid = base + low * FLOOR + 0.08;
    box(m, x, 0, z, w, mid, d, wall);
    facade(m, r, x, base, z, w, d, low, style);
    const [tw, td] = [w * 0.68, d * 0.68];
    const [tx, tz] = [x - w * 0.14, z - d * 0.14];
    box(m, tx, mid, tz, tw, (floors - low) * FLOOR + 0.06, td, pick(r, WALLS));
    facade(m, r, tx, mid, tz, tw, td, floors - low, style);
    for (let i = 0; i < 3; i++) tube(m, x - w / 2 + 0.25 + i * 0.4, mid, z + d / 2 - 0.22, 0.17, 0.03, 0.34, '#5fa55a', 6);
    rooftop(m, r, tx, h + 0.06, tz, tw, td);
  } else if (shape === 4 && floors > 3) {
    // round tower with window bands
    const rad = Math.min(w, d) / 2;
    box(m, x, 0, z, w, base, d, wall);
    tube(m, x, base, z, rad, rad, floors * FLOOR, wall, 14);
    const glass = pick(r, GLASS);
    for (let f = 0; f < floors; f++) tube(m, x, base + f * FLOOR + 0.18, z, rad + 0.02, rad + 0.02, 0.34, glass, 14);
    tube(m, x, base + floors * FLOOR, z, rad + 0.1, rad + 0.1, 0.14, '#d5d8de', 14);
    tube(m, x, base + floors * FLOOR + 0.14, z, rad * 0.5, 0.05, 0.5, pick(r, ROOFS), 10);
  } else {
    box(m, x, 0, z, w, h, d, wall);
    facade(m, r, x, base, z, w, d, floors, style);
    if (shape === 2) pitched(m, x, h, z, w, d, Math.min(w, d) * 0.34, pick(r, ROOFS), wall);
    else if (shape === 3) hipRoof(m, x, h, z, w, d, 0.6 + r() * 0.4, pick(r, ROOFS), 0.12);
    else if (shape === 5) {
      // curved roof
      const c = pick(r, ROOFS);
      const rise = Math.min(w, 2.4) * 0.28;
      const steps = 6;
      const at = (i: number) => [x - w / 2 + (w * i) / steps, h + Math.sin((i / steps) * Math.PI) * rise] as const;
      for (let i = 0; i < steps; i++) {
        const [a, b] = [at(i), at(i + 1)];
        quad(m, [a[0], a[1], z + d / 2], [b[0], b[1], z + d / 2], [b[0], b[1], z - d / 2], [a[0], a[1], z - d / 2], c, 0.82 + 0.03 * i);
        quad(m, [a[0], h, z + d / 2], [b[0], h, z + d / 2], [b[0], b[1], z + d / 2], [a[0], a[1], z + d / 2], wall, 0.88, false);
      }
    } else if (shape === 6) {
      // sawtooth skylights
      rooftop(m, r, x, h, z, w, d);
      const n = Math.max(2, Math.floor(w / 0.8));
      for (let i = 0; i < n; i++) {
        const a = x - w / 2 + 0.15 + (i * (w - 0.3)) / n;
        const b = a + (w - 0.3) / n - 0.05;
        quad(m, [a, h, z + d / 3], [b, h + 0.36, z + d / 3], [b, h + 0.36, z - d / 3], [a, h, z - d / 3], '#d9dee6', 0.95);
        quad(m, [b, h, z + d / 3], [b, h, z - d / 3], [b, h + 0.36, z - d / 3], [b, h + 0.36, z + d / 3], '#7fa6c9', 0.85);
        tri(m, [a, h, z + d / 3], [b, h, z + d / 3], [b, h + 0.36, z + d / 3], wall, 0.88, true);
      }
    } else rooftop(m, r, x, h, z, w, d);
    if (style === 0 && shape === 0 && floors > 2 && r() < 0.6)
      for (let f = 0; f < floors; f++) {
        const y = base + f * FLOOR + 0.06;
        box(m, x, y, z + d / 2 + 0.1, w, 0.06, 0.2, '#d5d8de');
        box(m, x, y + 0.06, z + d / 2 + 0.19, w, 0.18, 0.03, '#eef0f3');
      }
  }
  shopfront(m, r, x, z, w, d);
  if (r() < 0.5 && floors > 1) bladeSign(m, r, x + w / 2 + 0.08, 1.3, z + d / 2 - 0.35, Math.min(h - 1.5, 0.8 + r() * 1.6));
  if (shape === 0 && r() < 0.25 && floors > 2) {
    // rooftop billboard, blank shapes
    for (const dx of [-0.5, 0.5]) box(m, x + dx, h, z - d / 4, 0.07, 0.4, 0.07, '#5b6270', false);
    box(m, x, h + 0.4, z - d / 4, Math.min(w - 0.4, 1.6), 0.7, 0.08, pick(r, AWNINGS));
    tube(m, x - 0.3, h + 0.5, z - d / 4 + 0.09, 0.22, 0.22, 0.04, '#f2c14e');
  }
}

/** A traditional town house with a tiled roof. */
export function machiya(m: Mesh, r: Rand, x: number, z: number, w: number, d: number) {
  const wall = pick(r, ['#f4efe2', '#e8dcc2', '#d9c6a5']);
  const two = r() < 0.6;
  const h = two ? 1.7 : 1.0;
  box(m, x, 0, z, w, h, d, wall);
  for (let i = 0; i <= 3; i++) panel(m, 'z', z + d / 2 + 0.012, x - w / 2 + 0.06 + (i * (w - 0.12)) / 3, 0, 0.09, h, WOOD, false);
  panel(m, 'z', z + d / 2 + 0.016, x, 0, w * 0.5, 0.65, '#8a6a4f');
  for (let i = 0; i < 6; i++) panel(m, 'z', z + d / 2 + 0.022, x - w * 0.22 + i * w * 0.088, 0, 0.03, 0.65, '#4d3527', false);
  panel(m, 'x', x + w / 2 + 0.012, z, 0.28, d * 0.55, 0.42, '#bfe0ea');
  if (two) {
    windows(m, x, 0.85, z, w, d, 1, '#a9c4d6');
    hipRoof(m, x, 0.84, z, w, d, 0.18, ROOF_TILE, 0.3, false);
  }
  hipRoof(m, x, h, z, w, d, 0.75, pick(r, [ROOF_TILE, '#4a5568', '#2f6b63']));
  // paper lanterns by the door
  for (const dx of [-0.3, 0.3]) if (r() < 0.5) tube(m, x + dx * w, 0.6, z + d / 2 + 0.18, 0.1, 0.1, 0.24, RED, 6);
}

export function temple(m: Mesh, x: number, z: number, w = 6, d = 4.6) {
  box(m, x, 0, z, w + 0.8, 0.32, d + 0.8, '#c9c4b8');
  for (let i = 0; i < 3; i++) box(m, x, 0, z + d / 2 + 0.75 - i * 0.18, 2.2, 0.1 + i * 0.09, 0.2, '#d8d3c7');
  box(m, x, 0.32, z, w - 0.7, 1.35, d - 0.7, '#f1e9d8');
  for (let i = 0; i <= 5; i++) tube(m, x - w / 2 + 0.25 + (i * (w - 0.5)) / 5, 0.32, z + d / 2 - 0.15, 0.11, 0.11, 1.35, RED, 6);
  for (let i = 0; i <= 3; i++) tube(m, x + w / 2 - 0.15, 0.32, z - d / 2 + 0.3 + (i * (d - 0.6)) / 3, 0.11, 0.11, 1.35, RED, 6);
  for (const u of [-1.5, 0, 1.5]) panel(m, 'z', z + (d - 0.7) / 2 + 0.014, x + u, 0.34, 0.9, 1.0, '#6b3a2a');
  hipRoof(m, x, 1.65, z, w, d, 0.85, ROOF_TILE, 0.7);
  box(m, x, 2.2, z, w - 2, 0.95, d - 2, RED);
  windows(m, x, 2.3, z, w - 2, d - 2, 1, '#f1e9d8');
  hipRoof(m, x, 3.15, z, w - 1.6, d - 1.8, 1.35, ROOF_TILE, 0.75);
  for (const dx of [-1, 1]) box(m, x + dx * (w - d - 0.4 + 0.2) * 0.5, 4.45, z, 0.18, 0.42, 0.18, '#e0b34a');
}

export function pagoda(m: Mesh, x: number, z: number) {
  box(m, x, 0, z, 4.4, 0.35, 4.4, '#c9c4b8');
  let y = 0.35;
  for (let i = 0; i < 5; i++) {
    const s = 2.7 - i * 0.32;
    box(m, x, y, z, s, 0.9, s, RED);
    for (const u of [-s / 4, s / 4]) {
      panel(m, 'z', z + s / 2 + 0.012, x + u, y + 0.15, s * 0.2, 0.55, '#f7f1e3');
      panel(m, 'x', x + s / 2 + 0.012, z + u, y + 0.15, s * 0.2, 0.55, '#f7f1e3');
    }
    y += 0.9;
    hipRoof(m, x, y, z, s, s, 0.42, '#a63a2a', 0.62);
    y += 0.34;
  }
  tube(m, x, y, z, 0.07, 0.05, 1.4, '#e0b34a', 6);
  for (let i = 0; i < 4; i++) tube(m, x, y + 0.35 + i * 0.22, z, 0.2, 0.2, 0.06, '#e0b34a', 8);
}

/** A torii gate. `axis` is the direction of the road passing under it. */
export function torii(m: Mesh, x: number, z: number, axis: 'x' | 'z', scale = 1) {
  const s = scale;
  const span = 1.5 * s;
  const at = (u: number): [number, number] => (axis === 'z' ? [x + u, z] : [x, z + u]);
  const beam = (y: number, len: number, h: number, t: number, c: string) => box(m, x, y, z, axis === 'z' ? len : t, h, axis === 'z' ? t : len, c);
  for (const u of [-span, span]) {
    const [px, pz] = at(u);
    tube(m, px, 0, pz, 0.24 * s, 0.24 * s, 0.25 * s, '#2f3340', 8);
    tube(m, px, 0.25 * s, pz, 0.17 * s, 0.14 * s, 3 * s, RED, 8);
  }
  beam(2.45 * s, 3.6 * s, 0.22 * s, 0.2 * s, RED);
  beam(2.95 * s, 0.18 * s, 0.35 * s, 0.18 * s, RED);
  beam(3.25 * s, 4.2 * s, 0.24 * s, 0.34 * s, RED);
  beam(3.49 * s, 4.6 * s, 0.16 * s, 0.42 * s, '#2f3340');
}

/** Height of the tower's very top, used to frame the opening view. */
export const TOWER_HEIGHT = 8.4;
export const TOWER_TOP = TOWER_HEIGHT + 2.2;

/** A red-and-white lattice broadcast tower (a generic design of our own). */
export function latticeTower(m: Mesh, x: number, z: number, height = TOWER_HEIGHT) {
  const levels = 7;
  const half = (t: number) => 2 * (1 - t) ** 1.7 + 0.2;
  for (let i = 0; i < levels; i++) {
    const [t0, t1] = [i / levels, (i + 1) / levels];
    const [a, b, y0, y1] = [half(t0), half(t1), t0 * height, t1 * height];
    const c = i % 2 ? '#f7f3ea' : '#e2512f';
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (let k = 0; k < 4; k++) {
      const [p, q] = [corners[k]!, corners[(k + 1) % 4]!];
      const w = 0.09 + a * 0.05;
      // leg
      quad(m, [x + p[0] * a - w, y0, z + p[1] * a + w], [x + p[0] * a + w, y0, z + p[1] * a - w], [x + p[0] * b + w, y1, z + p[1] * b - w], [x + p[0] * b - w, y1, z + p[1] * b + w], c, 0.9);
      // cross braces and ring
      segment(m, [x + p[0] * a, y0, z + p[1] * a], [x + q[0] * b, y1, z + q[1] * b]);
      segment(m, [x + q[0] * a, y0, z + q[1] * a], [x + p[0] * b, y1, z + p[1] * b]);
      segment(m, [x + p[0] * b, y1, z + p[1] * b], [x + q[0] * b, y1, z + q[1] * b]);
    }
  }
  box(m, x, height * 0.42, z, half(0.42) * 2 + 0.8, 0.45, half(0.42) * 2 + 0.8, '#f7f3ea');
  windows(m, x, height * 0.42 - 0.14, z, half(0.42) * 2 + 0.8, half(0.42) * 2 + 0.8, 1, '#6d8fb4', true);
  box(m, x, height * 0.72, z, 1.1, 0.35, 1.1, '#e2512f');
  tube(m, x, height, z, 0.13, 0.05, 1.5, '#e2512f', 6);
  tube(m, x, height + 1.5, z, 0.04, 0.02, 0.7, '#f7f3ea', 4);
}

const blob = (m: Mesh, x: number, y: number, z: number, s: number, c: string) => {
  tube(m, x, y, z, s * 0.55, s, s * 0.45, c, 8, false);
  tube(m, x, y + s * 0.45, z, s, s * 0.9, s * 0.5, c, 8, false);
  tube(m, x, y + s * 0.95, z, s * 0.9, s * 0.25, s * 0.5, c, 8, false);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    segment(m, [x + Math.cos(a) * s, y + s * 0.45, z + Math.sin(a) * s], [x + Math.cos(b) * s, y + s * 0.45, z + Math.sin(b) * s]);
  }
};

export function tree(m: Mesh, r: Rand, x: number, z: number, cherry = false, s = 1) {
  tube(m, x, 0, z, 0.09 * s, 0.07 * s, 0.6 * s, WOOD, 6);
  const c = cherry ? pick(r, ['#f4a9c4', '#f7bdd2', '#ec93b5']) : pick(r, ['#5fa55a', '#4f9552', '#74b566']);
  blob(m, x, 0.5 * s, z, (0.38 + r() * 0.12) * s, c);
  if (cherry || r() < 0.4) blob(m, x + 0.22 * s, 0.75 * s, z - 0.15 * s, 0.26 * s, c);
}

export function car(m: Mesh, r: Rand, x: number, z: number, axis: 'x' | 'z') {
  const c = pick(r, ['#d1493f', '#f2c14e', '#3f6fa8', '#f4f4f1', '#3b4254', '#63a374']);
  const kind = r();
  const len = kind < 0.15 ? 1.9 : 1.05;
  const dim = (l: number, w: number) => (axis === 'x' ? [l, w] : [w, l]) as [number, number];
  for (const u of [-len * 0.32, len * 0.32]) for (const v of [-0.26, 0.26]) box(m, x + (axis === 'x' ? u : v), 0.02, z + (axis === 'x' ? v : u), 0.18, 0.18, 0.18, '#262a33', false);
  const [w, d] = dim(len, 0.58);
  box(m, x, 0.12, z, w, 0.24, d, c);
  const [cw, cd] = dim(kind < 0.15 ? len - 0.12 : len * 0.55, 0.52);
  box(m, x, 0.36, z, cw, kind < 0.15 ? 0.42 : 0.24, cd, '#bfe0ea', true, c);
}

export function person(m: Mesh, r: Rand, x: number, z: number) {
  const c = pick(r, ['#d1493f', '#2f6f8f', '#f2c14e', '#37425a', '#8a4f7d', '#f4f4f1', '#3f8f5f']);
  box(m, x, 0, z, 0.1, 0.17, 0.08, '#37425a', false);
  box(m, x, 0.17, z, 0.15, 0.2, 0.11, c);
  box(m, x, 0.37, z, 0.11, 0.11, 0.1, '#e8b894');
  box(m, x, 0.47, z, 0.12, 0.04, 0.11, pick(r, ['#2f2a28', '#5a3d2b', '#c9a24a']), false);
}

export function lamp(m: Mesh, x: number, z: number) {
  tube(m, x, 0, z, 0.04, 0.03, 1.5, '#4a5160', 5, false);
  segment(m, [x, 1.5, z], [x + 0.28, 1.56, z]);
  box(m, x + 0.32, 1.46, z, 0.18, 0.08, 0.12, '#f6e7a8');
}

/** A utility pole with a crossbar; wires are drawn by the caller. */
export function pole(m: Mesh, x: number, z: number) {
  tube(m, x, 0, z, 0.06, 0.05, 2.5, '#8a7a68', 5);
  box(m, x, 2.25, z, 0.07, 0.07, 0.6, '#6b5d4f', false);
  box(m, x, 1.7, z, 0.18, 0.32, 0.18, '#9aa0aa');
}

export function trafficLight(m: Mesh, x: number, z: number) {
  tube(m, x, 0, z, 0.04, 0.04, 1.35, '#4a5160', 5, false);
  box(m, x, 1.35, z, 0.16, 0.42, 0.16, '#2f3340');
  for (const [i, c] of ['#e2514a', '#f2c14e', '#55c07a'].entries()) panel(m, 'z', z + 0.084, x, 1.4 + (2 - i) * 0.12, 0.08, 0.08, c, false);
}

export function vending(m: Mesh, r: Rand, x: number, z: number) {
  const c = pick(r, ['#d1493f', '#f4f4f1', '#2f6f8f']);
  box(m, x, 0, z, 0.34, 0.62, 0.24, c);
  panel(m, 'z', z + 0.124, x, 0.28, 0.26, 0.28, '#dff0f5');
  for (let i = 0; i < 6; i++) panel(m, 'z', z + 0.13, x - 0.08 + (i % 3) * 0.08, 0.31 + Math.floor(i / 3) * 0.12, 0.04, 0.07, pick(r, SIGNS), false);
}

export function bench(m: Mesh, x: number, z: number) {
  box(m, x, 0.14, z, 0.6, 0.05, 0.2, '#b07a45');
  box(m, x, 0.24, z - 0.1, 0.6, 0.14, 0.04, '#b07a45');
  for (const dx of [-0.24, 0.24]) box(m, x + dx, 0, z, 0.05, 0.14, 0.16, '#4a5160', false);
}

export function stall(m: Mesh, r: Rand, x: number, z: number) {
  box(m, x, 0, z, 0.9, 0.45, 0.5, '#b07a45');
  for (const dx of [-0.42, 0.42]) tube(m, x + dx, 0, z + 0.22, 0.025, 0.025, 1.0, '#6b4a36', 4, false);
  const c = pick(r, AWNINGS);
  quad(m, [x - 0.55, 1.12, z - 0.3], [x + 0.55, 1.12, z - 0.3], [x + 0.55, 0.92, z + 0.4], [x - 0.55, 0.92, z + 0.4], c);
  for (let i = 0; i < 4; i++) box(m, x - 0.3 + i * 0.2, 0.45, z + 0.1, 0.12, 0.1, 0.12, pick(r, ['#e2514a', '#f2c14e', '#63a374']), false);
}

export function bike(m: Mesh, r: Rand, x: number, z: number) {
  const c = pick(r, ['#d1493f', '#2f6f8f', '#37425a']);
  for (const dx of [-0.14, 0.14]) tube(m, x + dx, 0.08, z, 0.09, 0.09, 0.03, '#262a33', 8);
  box(m, x, 0.14, z, 0.28, 0.04, 0.03, c, false);
  segment(m, [x - 0.06, 0.16, z], [x - 0.08, 0.3, z]);
  segment(m, [x + 0.12, 0.16, z], [x + 0.14, 0.34, z]);
}

export function planter(m: Mesh, r: Rand, x: number, z: number) {
  box(m, x, 0.08, z, 0.42, 0.16, 0.18, '#b9bec8');
  for (const dx of [-0.12, 0.02, 0.14]) tube(m, x + dx, 0.24, z, 0.08, 0.02, 0.16, pick(r, ['#5fa55a', '#f4a9c4', '#f2c14e']), 6, false);
}

export function aboard(m: Mesh, r: Rand, x: number, z: number) {
  box(m, x, 0.08, z, 0.2, 0.34, 0.06, pick(r, ['#37425a', '#d1493f', '#f7f3ea']));
  panel(m, 'z', z + 0.034, x, 0.18, 0.12, 0.16, '#f2c14e', false);
}

export function postbox(m: Mesh, x: number, z: number) {
  tube(m, x, 0.08, z, 0.04, 0.04, 0.16, '#4a5160', 5, false);
  box(m, x, 0.22, z, 0.22, 0.3, 0.2, '#d1493f');
}

export { flat, tri };
