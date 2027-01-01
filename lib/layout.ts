import { DISTRICTS, type DistrictId, type Place } from '@/lib/places';

/** Pure greybox layout: where each district slab and building block sits. x is right, z is towards the viewer. */

export const CELL = 2.4; // footprint of one grid cell inside a district
export const PAD = 1; // slab margin around the cells
export const GAP = 2; // space between slabs
const MIN_SLAB = 5;

export type Slab = { id: DistrictId; x: number; z: number; w: number; d: number };
export type Block = { id: string; kind: Place['kind']; district: DistrictId; x: number; z: number; w: number; d: number; h: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number };

const DIMS: Record<Exclude<Place['kind'], 'district'>, { w: number; d: number; h: number }> = {
  project: { w: 1.6, d: 1.6, h: 1.5 },
  achievement: { w: 1.2, d: 1.2, h: 0.7 },
  education: { w: 1.6, d: 1.6, h: 1 },
  about: { w: 2, d: 2, h: 1.4 },
};

// Slabs are packed in rows, in this order, centred on x = 0.
const ROWS: DistrictId[][] = [['cloud', 'stadium', 'arcade'], ['campus', 'workshop']];

export function layoutCity(places: Place[]): { slabs: Slab[]; blocks: Block[]; bounds: Bounds } {
  const kids = (id: DistrictId) => places.filter((p) => p.district === id && p.kind !== 'district');
  const size = new Map<DistrictId, { w: number; d: number; cols: number }>();
  for (const d of DISTRICTS) {
    const n = kids(d.id).length;
    if (n === 0) continue;
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    size.set(d.id, { cols, w: Math.max(MIN_SLAB, cols * CELL + PAD * 2), d: Math.max(MIN_SLAB, rows * CELL + PAD * 2) });
  }

  const slabs: Slab[] = [];
  let zCursor = 0;
  for (const row of ROWS) {
    const present = row.filter((id) => size.has(id));
    if (present.length === 0) continue;
    const rowW = present.reduce((s, id) => s + size.get(id)!.w, 0) + GAP * (present.length - 1);
    const rowD = Math.max(...present.map((id) => size.get(id)!.d));
    let x = -rowW / 2;
    for (const id of present) {
      const s = size.get(id)!;
      slabs.push({ id, x: x + s.w / 2, z: zCursor + rowD / 2, w: s.w, d: s.d });
      x += s.w + GAP;
    }
    zCursor += rowD + GAP;
  }

  const blocks: Block[] = [];
  for (const slab of slabs) {
    const { cols } = size.get(slab.id)!;
    kids(slab.id).forEach((p, i) => {
      const dims = DIMS[p.kind as keyof typeof DIMS];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const n = kids(slab.id).length;
      const rows = Math.ceil(n / cols);
      // Centre the grid inside the slab.
      const x = slab.x + (col - (cols - 1) / 2) * CELL;
      const z = slab.z + (row - (rows - 1) / 2) * CELL;
      blocks.push({ id: p.id, kind: p.kind, district: slab.id, x, z, ...dims });
    });
  }

  const bounds: Bounds = {
    minX: Math.min(...slabs.map((s) => s.x - s.w / 2)),
    maxX: Math.max(...slabs.map((s) => s.x + s.w / 2)),
    minZ: Math.min(...slabs.map((s) => s.z - s.d / 2)),
    maxZ: Math.max(...slabs.map((s) => s.z + s.d / 2)),
    maxH: Math.max(...blocks.map((b) => b.h)),
  };
  return { slabs, blocks, bounds };
}

/* ---- Camera: true-isometric style (45 degrees around Y, ~35 degrees down) ---- */

export const TILT = Math.atan(1 / Math.SQRT2); // 35.264 degrees
export const YAW = Math.PI / 4;
export const CAMERA_DISTANCE = 60;

type V3 = [number, number, number];
const right: V3 = [Math.cos(YAW), 0, -Math.sin(YAW)];
const up: V3 = [-Math.sin(TILT) * Math.sin(YAW), Math.cos(TILT), -Math.sin(TILT) * Math.cos(YAW)];
/** Unit vector from the target towards the camera. */
export const CAMERA_DIR: V3 = [Math.cos(TILT) * Math.sin(YAW), Math.sin(TILT), Math.cos(TILT) * Math.cos(YAW)];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Camera target and orthographic zoom (pixels per world unit) that frame a box of the world inside a viewport. */
export function frameBox(box: { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number }, viewW: number, viewH: number, margin = 1.12) {
  const corners: V3[] = [];
  for (const x of [box.minX, box.maxX]) for (const z of [box.minZ, box.maxZ]) for (const y of [0, box.maxH]) corners.push([x, y, z]);
  const xs = corners.map((c) => dot(c, right));
  const ys = corners.map((c) => dot(c, up));
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const zoom = Math.min(viewW / (w * margin), viewH / (h * margin));
  // Any world point with screen coordinates (cx, cy) works as the look-at target.
  const target: V3 = [right[0] * cx + up[0] * cy, right[1] * cx + up[1] * cy, right[2] * cx + up[2] * cy];
  return { target, zoom };
}
