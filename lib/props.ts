import type { Part } from '@/lib/buildings';
import type { Block, Slab } from '@/lib/layout';
import type { DistrictId } from '@/lib/places';

/**
 * Small static props around the buildings, as plain data. Each district's props are merged into ONE mesh
 * that never takes clicks or taps (see CityScene). Coordinates are relative to the slab centre.
 *
 * Rules, enforced in tests/unit/props.test.ts:
 *  - clearly smaller than the project buildings (never taller than about 0.65 of the shortest one),
 *  - never hide a building from the camera, and keep open ground around every building,
 *  - stay on the slab, and stay sparse.
 */

export type PropRole =
  | 'water' | 'quay' | 'cargo' | 'hull' | 'white' | 'metal' | 'dark'
  | 'neonA' | 'neonB' | 'neonC'
  | 'leaf' | 'trunk' | 'path' | 'wood' | 'gold' | 'flag' | 'wall' | 'trim';
export type Prop = Part<PropRole>;

/** Ground that must stay open around every building footprint. */
export const CLEARANCE = 0.3;
/** Props keep this far from the slab edge. */
export const EDGE_INSET = 0.12;

const box = (x: number, y: number, z: number, w: number, h: number, d: number, role: PropRole): Prop => ({ shape: 'box', x, y, z, w, h, d, role });
const cyl = (x: number, y: number, z: number, dia: number, h: number, role: PropRole): Prop => ({ shape: 'cyl', x, y, z, w: dia, h, d: dia, role });
const cone = (x: number, y: number, z: number, dia: number, h: number, role: PropRole): Prop => ({ shape: 'cone', x, y, z, w: dia, h, d: dia, role });

/** A neon sign on a post. `face` is the direction the board faces ('x' = towards +x, 'z' = towards +z). */
function sign(x: number, z: number, face: 'x' | 'z', neon: PropRole): Prop[] {
  const bw = 0.66;
  const bh = 0.36;
  const y = 0.52;
  const thin = 0.07;
  const [w, d] = face === 'x' ? [thin, bw] : [bw, thin];
  const [iw, id] = face === 'x' ? [thin + 0.03, bw - 0.14] : [bw - 0.14, thin + 0.03];
  return [
    cyl(x, 0, z, 0.06, y, 'metal'),
    box(x, y, z, w, bh, d, neon),
    box(x, y + 0.06, z, iw, bh - 0.12, id, 'dark'),
    box(x, y - 0.05, z, w + 0.01, 0.05, d * 0.6, neon),
  ];
}

function tree(x: number, z: number): Prop[] {
  return [cyl(x, 0, z, 0.1, 0.2, 'trunk'), cone(x, 0.2, z, 0.52, 0.5, 'leaf')];
}

function crane(x: number, z: number): Prop[] {
  // A portal crane whose jib reaches towards +z (the water).
  return [
    box(x - 0.22, 0, z, 0.07, 0.85, 0.07, 'cargo'),
    box(x + 0.22, 0, z, 0.07, 0.85, 0.07, 'cargo'),
    box(x, 0.85, z, 0.52, 0.08, 0.08, 'cargo'),
    box(x, 0.85, z + 0.38, 0.07, 0.07, 0.95, 'cargo'),
    cyl(x, 0.5, z + 0.7, 0.025, 0.35, 'metal'),
    box(x, 0.44, z + 0.7, 0.12, 0.08, 0.12, 'dark'),
  ];
}

function crates(x: number, z: number): Prop[] {
  return [box(x, 0, z, 0.34, 0.3, 0.34, 'cargo'), box(x + 0.05, 0.3, z - 0.02, 0.28, 0.24, 0.3, 'white'), box(x + 0.38, 0, z + 0.05, 0.3, 0.26, 0.3, 'wall')];
}

function cloudProps(hx: number, hz: number): Prop[] {
  const waterLen = 2 * hx - 1.85;
  const waterX = (-hx + 1.5 + hx - 0.35) / 2;
  const waterZ = hz - 0.55;
  return [
    box(waterX, 0, waterZ, waterLen, 0.04, 0.7, 'water'), // the harbour
    box(waterX, 0, waterZ - 0.4, waterLen, 0.06, 0.06, 'quay'), // quay edge
    // a ship moored in the water
    box(hx * 0.3, 0.04, waterZ, 1.3, 0.2, 0.4, 'hull'),
    box(hx * 0.3 - 0.25, 0.24, waterZ, 0.4, 0.24, 0.3, 'white'),
    cyl(hx * 0.3 - 0.25, 0.48, waterZ, 0.12, 0.2, 'cargo'),
    box(hx * 0.3 + 0.35, 0.24, waterZ, 0.3, 0.1, 0.3, 'cargo'),
    ...crane(-hx + 0.5, hz - 1.7),
    ...crane(-hx + 0.5, hz - 3.1),
    ...crates(-hx + 0.95, hz - 0.45),
    ...crates(hx - 0.75, 0.2),
  ];
}

function arcadeProps(hx: number, hz: number): Prop[] {
  const bulbs: PropRole[] = ['neonA', 'neonB', 'neonC'];
  return [
    ...sign(-hx + 0.5, 1.6, 'x', 'neonA'),
    ...sign(-hx + 0.5, -1.1, 'x', 'neonC'),
    ...sign(1.5, -hz + 0.5, 'z', 'neonB'),
    ...sign(-0.9, -hz + 0.5, 'z', 'neonA'),
    // a string of bulbs along the front-right edge, and a glowing strip along the front-left edge
    ...[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((z, i) => box(hx - 0.4, 0, z, 0.1, 0.1, 0.1, bulbs[i % 3]!)),
    box(0, 0, hz - 0.35, 2 * hx - 1.6, 0.03, 0.12, 'neonB'),
  ];
}

function stadiumProps(hx: number, hz: number): Prop[] {
  const flags: PropRole[] = ['flag', 'white', 'gold'];
  return [
    // banner poles along the front-right edge
    ...[-1.8, -0.6, 0.6].flatMap((z, i) => [cyl(hx - 0.4, 0, z, 0.04, 0.8, 'metal'), box(hx - 0.4 - 0.16, 0.6, z, 0.3, 0.16, 0.03, flags[i]!)]),
    // scoreboard at the back-right
    cyl(1.4, 0, -hz + 0.5, 0.05, 0.45, 'metal'),
    cyl(2.5, 0, -hz + 0.5, 0.05, 0.45, 'metal'),
    box(1.95, 0.45, -hz + 0.5, 1.3, 0.4, 0.08, 'dark'),
    box(1.95, 0.55, -hz + 0.55, 1.0, 0.07, 0.02, 'neonC'),
    box(1.95, 0.7, -hz + 0.55, 0.6, 0.07, 0.02, 'neonA'),
    // ticket booth at the left corner
    box(-hx + 0.55, 0, hz - 0.6, 0.5, 0.34, 0.4, 'wall'),
    box(-hx + 0.55, 0.34, hz - 0.6, 0.6, 0.05, 0.5, 'trim'),
  ];
}

function campusProps(hx: number, hz: number): Prop[] {
  return [
    box(0.2, 0, hz - 0.5, 2 * hx - 1.6, 0.03, 0.45, 'path'),
    ...tree(-hx + 0.5, hz - 0.6),
    ...tree(-hx + 0.5, -0.9),
    ...tree(-1.2, -hz + 0.5),
    ...tree(1.6, -hz + 0.5),
    ...tree(hx - 0.5, -hz + 0.6),
  ];
}

function workshopProps(hx: number, hz: number): Prop[] {
  const posts = [-1.8, -1.08, -0.36, 0.36, 1.08, 1.8];
  return [
    ...tree(-hx + 0.55, hz - 0.6),
    ...posts.map((x) => box(x, 0, hz - 0.35, 0.06, 0.3, 0.06, 'wood')),
    box(0, 0.2, hz - 0.35, 3.7, 0.05, 0.04, 'wood'),
    box(0, 0.1, hz - 0.35, 3.7, 0.05, 0.04, 'wood'),
    cyl(hx - 0.55, 0, -hz + 0.7, 0.28, 0.32, 'wood'),
    cyl(hx - 0.55 - 0.32, 0, -hz + 0.62, 0.26, 0.28, 'wood'),
  ];
}

const GENERATORS: Record<DistrictId, (hx: number, hz: number) => Prop[]> = {
  cloud: cloudProps,
  arcade: arcadeProps,
  stadium: stadiumProps,
  campus: campusProps,
  workshop: workshopProps,
};

const extent = (p: Prop) => ({ hw: (p.shape === 'box' || p.shape === 'gable' ? p.w : p.w) / 2, hd: (p.shape === 'box' || p.shape === 'gable' ? p.d : p.w) / 2 });

/**
 * The props for one district slab. Anything that would land on a building's ground (plus CLEARANCE) or off the slab is
 * dropped, so the result stays valid if the content (and with it the layout) changes.
 */
export function districtProps(slab: Slab, blocks: Block[]): Prop[] {
  const hx = slab.w / 2;
  const hz = slab.d / 2;
  const mine = blocks.filter((b) => b.district === slab.id);
  return GENERATORS[slab.id](hx, hz).filter((p) => {
    const { hw, hd } = extent(p);
    if (Math.abs(p.x) + hw > hx - EDGE_INSET || Math.abs(p.z) + hd > hz - EDGE_INSET) return false;
    return mine.every((b) => Math.abs(p.x - (b.x - slab.x)) >= b.w / 2 + CLEARANCE + hw || Math.abs(p.z - (b.z - slab.z)) >= b.d / 2 + CLEARANCE + hd);
  });
}

export const propTop = (props: Prop[]) => Math.max(0, ...props.map((p) => p.y + p.h));
