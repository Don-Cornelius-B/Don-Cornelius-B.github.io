import { buildingSpec } from '@/lib/buildings';
import { DISTRICTS, type DistrictId, type Place } from '@/lib/places';

/** Pure greybox layout: where each district slab and building block sits. x is right, z is towards the viewer. */

export const CELL = 2.4; // footprint of one grid cell inside a district
export const PAD = 1; // slab margin around the cells
export const GAP = 2; // space between slabs
const MIN_SLAB = 5;

export type Slab = { id: DistrictId; x: number; z: number; w: number; d: number };
export type Block = { id: string; kind: Place['kind']; district: DistrictId; x: number; z: number; w: number; d: number; h: number; /** Index inside its district: picks the building's look. */ variant: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number };

const DIMS: Record<Exclude<Place['kind'], 'district'>, { w: number; d: number }> = {
  project: { w: 1.8, d: 1.8 },
  achievement: { w: 1.4, d: 1.4 },
  education: { w: 1.8, d: 1.8 },
  about: { w: 2.2, d: 2.2 },
};

export type Orientation = 'landscape' | 'portrait';

// Landscape: slabs are packed in rows, in this order, centred on x = 0.
const ROWS: DistrictId[][] = [['cloud', 'stadium', 'arcade'], ['campus', 'workshop']];
// Portrait: one chain running along the screen-vertical diagonal of the isometric view.
const CHAIN: DistrictId[] = ['cloud', 'stadium', 'arcade', 'campus', 'workshop'];

/** `orientation` only changes where the slabs sit, so a tall phone screen is filled by a tall city. */
export function layoutCity(places: Place[], orientation: Orientation = 'landscape'): { slabs: Slab[]; blocks: Block[]; bounds: Bounds } {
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
  if (orientation === 'portrait') {
    let p = 0;
    let prev: { w: number; d: number } | null = null;
    for (const id of CHAIN.filter((c) => size.has(c))) {
      const sz = size.get(id)!;
      if (prev) p += Math.max((prev.w + sz.w) / 2, (prev.d + sz.d) / 2) + GAP;
      slabs.push({ id, x: p, z: p, w: sz.w, d: sz.d });
      prev = sz;
    }
  } else {
    let zCursor = 0;
    for (const row of ROWS) {
      const present = row.filter((id) => size.has(id));
      if (present.length === 0) continue;
      const rowW = present.reduce((sum, id) => sum + size.get(id)!.w, 0) + GAP * (present.length - 1);
      const rowD = Math.max(...present.map((id) => size.get(id)!.d));
      let x = -rowW / 2;
      for (const id of present) {
        const sz = size.get(id)!;
        slabs.push({ id, x: x + sz.w / 2, z: zCursor + rowD / 2, w: sz.w, d: sz.d });
        x += sz.w + GAP;
      }
      zCursor += rowD + GAP;
    }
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
      // The shape decides the height, so the camera framing and tap areas follow the real building.
      const h = buildingSpec(p.kind as keyof typeof DIMS, slab.id, i, dims.w, dims.d).height;
      blocks.push({ id: p.id, kind: p.kind, district: slab.id, x, z, w: dims.w, d: dims.d, h, variant: i });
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

/** The outline of what is actually drawn: slab corners on the ground and block top corners. Used to frame the camera tightly. */
export function cityPoints(slabs: Slab[], blocks: Block[]): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (const s of slabs) for (const dx of [-1, 1]) for (const dz of [-1, 1]) pts.push([s.x + (dx * s.w) / 2, -0.2, s.z + (dz * s.d) / 2]);
  for (const b of blocks) for (const dx of [-1, 1]) for (const dz of [-1, 1]) pts.push([b.x + (dx * b.w) / 2, b.h, b.z + (dz * b.d) / 2]);
  return pts;
}

/** Smallest comfortable tap target, in CSS pixels. */
export const MIN_TAP_PX = 44;
/** Vertical squash of a ground square in this isometric view (side * sqrt(2) * sin(tilt)). */
const SQUASH = Math.SQRT2 * Math.sin(Math.atan(1 / Math.SQRT2));

/**
 * Footprint side (world units) of a block's invisible hit area at a given zoom: at least the block's own
 * size, grown so the tap target is about MIN_TAP_PX tall on screen, but never so big it reaches the next cell.
 */
export function hitSide(blockSide: number, zoom: number): number {
  const wanted = MIN_TAP_PX / (SQUASH * zoom);
  return Math.max(blockSide, Math.min(wanted, CELL * 0.95));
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

export type Insets = { top: number; right: number; bottom: number; left: number };

/** Camera target and orthographic zoom (pixels per world unit) that frame a box inside the free part of the viewport. */
export function frameBox(
  shape: { minX: number; maxX: number; minZ: number; maxZ: number; maxH: number } | V3[],
  viewW: number,
  viewH: number,
  opts: { margin?: number; insets?: Insets; maxZoom?: number } = {},
) {
  const { margin = 1.06, insets = { top: 0, right: 0, bottom: 0, left: 0 }, maxZoom = Infinity } = opts;
  // Either an explicit set of points (the real outline of the city) or a world-space box.
  const corners: V3[] = [];
  if (Array.isArray(shape)) corners.push(...shape);
  else for (const x of [shape.minX, shape.maxX]) for (const z of [shape.minZ, shape.maxZ]) for (const y of [0, shape.maxH]) corners.push([x, y, z]);
  const xs = corners.map((c) => dot(c, right));
  const ys = corners.map((c) => dot(c, up));
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const freeW = Math.max(1, viewW - insets.left - insets.right);
  const freeH = Math.max(1, viewH - insets.top - insets.bottom);
  const zoom = Math.min(freeW / (w * margin), freeH / (h * margin), maxZoom);
  // Where the city centre should appear, in pixels from the viewport centre (x right, y up).
  const ox = (insets.left - insets.right) / 2;
  const oy = (insets.bottom - insets.top) / 2;
  const sx = cx - ox / zoom;
  const sy = cy - oy / zoom;
  // Any world point with screen coordinates (sx, sy) works as the look-at target.
  const target: V3 = [right[0] * sx + up[0] * sy, right[1] * sx + up[1] * sy, right[2] * sx + up[2] * sy];
  return { target, zoom };
}

/** Pixel position (origin top-left) of a world point for a camera framed by `frameBox`. */
export function projectPoint(p: V3, target: V3, zoom: number, viewW: number, viewH: number) {
  return { x: viewW / 2 + (dot(p, right) - dot(target, right)) * zoom, y: viewH / 2 - (dot(p, up) - dot(target, up)) * zoom };
}
