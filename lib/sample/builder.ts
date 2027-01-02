/**
 * Flat-shaded mesh builder for the Japanese city sample. No three.js: it fills plain arrays of triangles and
 * outline segments. The camera angle is fixed (looking towards -x,-z), so only faces it can see are emitted and
 * lighting is baked into the vertex colours.
 */

export type Vec = [number, number, number];

/**
 * A growable array of xyz triples held directly in a Float32Array, so a large city is built without millions of
 * boxed numbers and the finished data can be handed to the GPU (or to another thread) without copying.
 */
export class Triples {
  data = new Float32Array(3 * 1024);
  /** Number of floats used. */
  length = 0;

  push(v: Vec | readonly number[], x = 0, y = 0, z = 0) {
    if (this.length + 3 > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
    }
    this.data[this.length++] = v[0]! + x;
    this.data[this.length++] = v[1]! + y;
    this.data[this.length++] = v[2]! + z;
  }

  /** The used part, as a view on the same memory. */
  view() {
    return this.data.subarray(0, this.length);
  }

  /** The used part in a buffer of exactly that size (drops the spare capacity). */
  trimmed() {
    return this.data.slice(0, this.length);
  }
}

export type Mesh = { pos: Triples; col: Triples; line: Triples };

export const newMesh = (): Mesh => ({ pos: new Triples(), col: new Triples(), line: new Triples() });

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Face brightness: top, the wall facing +z (left on screen), the wall facing +x (right on screen). */
export const TOP = 1;
export const LEFT = 0.88;
export const RIGHT = 0.74;

const cache = new Map<string, Vec>();
function rgb(hex: string, shade: number): Vec {
  const key = hex + shade;
  let c = cache.get(key);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => linear(Math.min(1, (v / 255) * shade))) as Vec;
    cache.set(key, c);
  }
  return c;
}

export function segment(m: Mesh, a: Vec, b: Vec) {
  m.line.push(a);
  m.line.push(b);
}

export function tri(m: Mesh, a: Vec, b: Vec, c: Vec, hex: string, shade = TOP, outline = false) {
  const k = rgb(hex, shade);
  m.pos.push(a);
  m.pos.push(b);
  m.pos.push(c);
  m.col.push(k);
  m.col.push(k);
  m.col.push(k);
  if (outline) {
    segment(m, a, b);
    segment(m, b, c);
    segment(m, c, a);
  }
}

export function quad(m: Mesh, a: Vec, b: Vec, c: Vec, d: Vec, hex: string, shade = TOP, outline = true) {
  tri(m, a, b, c, hex, shade);
  tri(m, a, c, d, hex, shade);
  if (outline) {
    segment(m, a, b);
    segment(m, b, c);
    segment(m, c, d);
    segment(m, d, a);
  }
}

/** A box standing on y, centred on (x, z). */
export function box(m: Mesh, x: number, y: number, z: number, w: number, h: number, d: number, hex: string, outline = true, topHex = hex) {
  const [x0, x1, z0, z1, y1] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
  quad(m, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], topHex, TOP, outline);
  quad(m, [x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], hex, LEFT, outline);
  quad(m, [x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], hex, RIGHT, outline);
}

/** A flat patch on the ground (roads, paving, markings). */
export function flat(m: Mesh, x: number, y: number, z: number, w: number, d: number, hex: string, outline = false) {
  quad(m, [x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], hex, TOP, outline);
}

/** A rectangle on the +z wall (axis 'z') or the +x wall (axis 'x'); `u` runs along the wall. */
export function panel(m: Mesh, axis: 'x' | 'z', at: number, u: number, y: number, w: number, h: number, hex: string, outline = true) {
  const [a, b] = [u - w / 2, u + w / 2];
  if (axis === 'z') quad(m, [a, y, at], [b, y, at], [b, y + h, at], [a, y + h, at], hex, LEFT, outline);
  else quad(m, [at, y, b], [at, y, a], [at, y + h, a], [at, y + h, b], hex, RIGHT, outline);
}

/** Round (n-sided) column or cone: r0 at the bottom, r1 at the top. */
export function tube(m: Mesh, x: number, y: number, z: number, r0: number, r1: number, h: number, hex: string, sides = 8, outline = true) {
  const ring = (r: number, yy: number, i: number): Vec => [x + Math.cos((i / sides) * Math.PI * 2) * r, yy, z + Math.sin((i / sides) * Math.PI * 2) * r];
  for (let i = 0; i < sides; i++) {
    const mid = ((i + 0.5) / sides) * Math.PI * 2;
    const facing = Math.cos(mid) + Math.sin(mid);
    if (facing > -0.5) {
      const shade = 0.72 + 0.2 * Math.max(0, Math.sin(mid));
      const [a, b, c, d] = [ring(r0, y, i), ring(r0, y, i + 1), ring(r1, y + h, i + 1), ring(r1, y + h, i)];
      quad(m, a, b, c, d, hex, shade, false);
      if (outline) {
        segment(m, a, b);
        if (r1 > 0.02) segment(m, d, c);
      }
    }
    if (r1 > 0.02) {
      tri(m, [x, y + h, z], ring(r1, y + h, i), ring(r1, y + h, i + 1), hex, TOP);
      if (outline) segment(m, ring(r1, y + h, i), ring(r1, y + h, i + 1));
    }
  }
  // silhouette edges
  if (outline) {
    const s = Math.round((sides * 3) / 8) + sides / 2;
    for (const i of [s, s + sides / 2]) segment(m, ring(r0, y, i), ring(r1, y + h, i));
  }
}

/**
 * A tiled hip roof over a w by d rectangle, with eaves hanging over by `over`. The ridge runs along the longer side.
 * `rows` draws the tile lines.
 */
export function hipRoof(m: Mesh, x: number, y: number, z: number, w: number, d: number, h: number, hex: string, over = 0.35, rows = true) {
  const [W, D] = [w / 2 + over, d / 2 + over];
  const alongX = w >= d;
  const r = Math.abs(w - d) / 2;
  const ridge: [Vec, Vec] = alongX ? [[x - r, y + h, z], [x + r, y + h, z]] : [[x, y + h, z - r], [x, y + h, z + r]];
  const e: Record<'a' | 'b' | 'c' | 'd', Vec> = { a: [x - W, y, z - D], b: [x + W, y, z - D], c: [x + W, y, z + D], d: [x - W, y, z + D] };
  const face = (p: Vec, q: Vec, s: Vec, t: Vec, shade: number) => {
    // p,q along the eave; s,t along the ridge (s above q)
    quad(m, p, q, s, t, hex, shade);
    if (rows) {
      const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.34));
      for (let i = 1; i < n; i++) {
        const f = i / n;
        segment(m, [p[0] + (q[0] - p[0]) * f, p[1] + 0.012, p[2] + (q[2] - p[2]) * f], [t[0] + (s[0] - t[0]) * f, t[1] + 0.012, t[2] + (s[2] - t[2]) * f]);
      }
    }
  };
  if (alongX) {
    face(e.b, e.a, ridge[0], ridge[1], 0.9);
    face(e.d, e.c, ridge[1], ridge[0], 1);
    tri(m, e.c, e.b, ridge[1], hex, 0.8, true);
    tri(m, e.a, e.d, ridge[0], hex, 0.8, true);
  } else {
    face(e.c, e.b, ridge[0], ridge[1], 0.84);
    face(e.a, e.d, ridge[1], ridge[0], 0.9);
    tri(m, e.d, e.c, ridge[1], hex, 1, true);
    tri(m, e.b, e.a, ridge[0], hex, 0.9, true);
  }
  box(m, (ridge[0][0] + ridge[1][0]) / 2, y + h - 0.04, (ridge[0][2] + ridge[1][2]) / 2, alongX ? 2 * r + 0.25 : 0.16, 0.14, alongX ? 0.16 : 2 * r + 0.25, '#3b4254');
}
