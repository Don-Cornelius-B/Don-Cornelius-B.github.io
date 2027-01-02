/** Lays out the sample city: a street grid of blocks around the Cloud Harbour plot. Pure data, deterministic. */
import { box, flat, hipRoof, newMesh, panel, segment, tube, type Mesh } from './builder';
import * as M from './models';

export const PITCH = 12.6; // block + road
export const BLOCK = 10.6;
const ROAD = PITCH - BLOCK;

/* Screen space of the fixed camera: u to the right, v up, in world units. */
export const SIN = Math.sin(Math.atan(1 / Math.SQRT2));
export const COS = Math.cos(Math.atan(1 / Math.SQRT2));
export const toScreen = (x: number, y: number, z: number) => ({ u: (x - z) / Math.SQRT2, v: y * COS - ((x + z) / Math.SQRT2) * SIN });
export const toGround = (u: number, v: number) => {
  const diff = u * Math.SQRT2;
  const sum = (-v / SIN) * Math.SQRT2;
  return { x: (sum + diff) / 2, z: (sum - diff) / 2 };
};

/** The widest and tallest slice of the city (screen units) a viewport may ever show: overviewZoom never goes below this. */
export const MAX_VIEW = { u: 48, v: 34 };
/** How far the view centre may be panned from the start. */
export const PAN = { u: 22, v: 16 };
/** The furthest any view reaches: half a screen past the pan limit, plus a little slack. */
export const COVER = { u: PAN.u + MAX_VIEW.u / 2 + 1, v: PAN.v + MAX_VIEW.v / 2 + 1 };
/** A building below the screen can stick up into it by about this much (screen units). */
const TALLEST = 10;

/** Pixels per world unit of the overview: never so far out that the screen could show past the generated city. */
export const overviewZoom = (width: number, height: number) => Math.max(width / MAX_VIEW.u, height / MAX_VIEW.v, 17);
/** Screen height the opening view is centred on: raised just enough to show the whole tower behind the projects. */
export const homeHeight = (height: number, zoom: number) => Math.max(2, Math.min(7, toScreen(-PITCH, M.TOWER_TOP, -PITCH).v + 0.5 - height / zoom / 2));

export type Project = { x: number; z: number; h: number; mesh: Mesh };

/** Filler in front of the plot (towards the camera) stays low enough not to hide the project buildings. */
export function heightCap(x: number, z: number): number {
  const depth = (x + z) / Math.SQRT2;
  const side = Math.abs(x - z) / Math.SQRT2;
  if (depth <= 0 || side > 12) return 99;
  return Math.max(1.3, (depth - 6) * 0.62);
}

function ground(m: Mesh, r: M.Rand, cx: number, cz: number) {
  const s = BLOCK / 2;
  // sidewalk slab with a kerb, then the inner ground
  box(m, cx, 0, cz, BLOCK, 0.08, BLOCK, '#cfd2d6');
  for (let i = -s + 0.7; i < s; i += 0.7) {
    segment(m, [cx + i, 0.085, cz + s - 0.7], [cx + i, 0.085, cz + s]);
    segment(m, [cx + s - 0.7, 0.085, cz + i], [cx + s, 0.085, cz + i]);
  }
  // markings on the two roads that belong to this block (its +z and +x sides)
  const road = s + ROAD / 2;
  for (let i = -s; i < s - 1.4; i += 1) {
    flat(m, cx + i + 0.5, 0.012, cz + road, 0.46, 0.06, '#f3f1e6');
    flat(m, cx + road, 0.012, cz + i + 0.5, 0.06, 0.46, '#f3f1e6');
  }
  // zebra crossings next to the junction
  for (let i = 0; i < 5; i++) {
    const t = -ROAD / 2 + 0.2 + i * 0.4;
    flat(m, cx + s - 0.6, 0.014, cz + road + t, 0.9, 0.2, '#f7f6ee');
    flat(m, cx + road + t, 0.014, cz + s - 0.6, 0.2, 0.9, '#f7f6ee');
  }
  // street life along the camera-facing pavements
  const kerb = s - 0.2;
  for (const onX of [true, false])
    for (let i = -s + 0.6; i < s - 0.4; i += 0.72) {
      const [px, pz] = onX ? [cx + i, cz + kerb] : [cx + kerb, cz + i];
      const roll = r();
      if (roll < 0.17) M.tree(m, r, px, pz, r() < 0.4, 0.66);
      else if (roll < 0.23) M.lamp(m, px, pz);
      else if (roll < 0.29) M.bench(m, px, pz);
      else if (roll < 0.36) M.vending(m, r, px, pz - 0.15);
      else if (roll < 0.44) M.bike(m, r, px, pz);
      else if (roll < 0.52) M.planter(m, r, px, pz);
      else if (roll < 0.58) M.aboard(m, r, px, pz);
      else if (roll < 0.61) M.postbox(m, px, pz);
      else if (roll < 0.66) for (let k = 0; k < 3; k++) tube(m, px + k * 0.18, 0.08, pz, 0.04, 0.04, 0.24, '#6b7280', 5, false);
    }
  for (let i = 0; i < 26; i++) {
    const along = (r() - 0.5) * BLOCK;
    const off = s - 0.5 + r() * 0.42;
    if (r() < 0.5) M.person(m, r, cx + along, cz + off);
    else M.person(m, r, cx + off, cz + along);
  }
  // people on the crossings
  for (let i = 0; i < 6; i++) {
    const t = (r() - 0.5) * (ROAD - 0.3);
    if (i % 2) M.person(m, r, cx + s - 0.9 + r() * 0.6, cz + road + t);
    else M.person(m, r, cx + road + t, cz + s - 0.9 + r() * 0.6);
  }
  M.trafficLight(m, cx + s - 0.1, cz + s - 0.1);
  // cars, in their lanes
  for (let i = 0; i < 4; i++) {
    const along = -s + 0.8 + i * 2.35 + r() * 0.4;
    const lane = i % 2 ? 0.5 : -0.5;
    if (along > s - 2) continue;
    if (r() < 0.65) M.car(m, r, cx + along, cz + road + lane, 'x');
    if (r() < 0.65) M.car(m, r, cx + road + lane, cz + along, 'z');
  }
  // poles and wires down the +x pavement
  M.pole(m, cx + s - 0.15, cz - s + 0.8);
  M.pole(m, cx + s - 0.15, cz + 1.5);
  for (const dz of [-0.22, 0.22]) {
    segment(m, [cx + s - 0.15, 2.34, cz - s + 0.8 + dz], [cx + s - 0.15, 2.2, cz - 1.5 + dz]);
    segment(m, [cx + s - 0.15, 2.2, cz - 1.5 + dz], [cx + s - 0.15, 2.34, cz + 1.5 + dz]);
  }
}

/** An ordinary block: lots packed with shops, offices and Japanese houses. */
function cityBlock(m: Mesh, r: M.Rand, cx: number, cz: number) {
  const inner = BLOCK - 1.3;
  const [nx, nz] = ([[3, 3], [3, 3], [3, 2], [2, 3], [2, 2]] as const)[Math.floor(r() * 5)]!;
  const [lw, ld] = [inner / nx, inner / nz];
  // Keep the buildings near the tower low enough that it still reads as the tallest thing around.
  const nearTower = Math.hypot(cx + PITCH, cz + PITCH) < PITCH * 1.6;
  // back lots first, so nearer ones are drawn over them
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = cx - inner / 2 + lw * (i + 0.5) - 0.1;
      const z = cz - inner / 2 + ld * (j + 0.5) - 0.1;
      const [w, d] = [lw - 0.24 - r() * 0.22, ld - 0.24 - r() * 0.22];
      const cap = Math.min(heightCap(x, z), nearTower ? 4.6 : 99);
      const roll = r();
      if (roll < 0.03) {
        flat(m, x, 0.09, z, lw - 0.1, ld - 0.1, '#9cc77c');
        for (let k = 0; k < 3; k++) M.tree(m, r, x + (r() - 0.5) * (lw - 0.8), z + (r() - 0.5) * (ld - 0.8), r() < 0.6, 0.85);
      } else if (roll < 0.06) {
        M.stall(m, r, x - 0.4, z - 0.4);
        M.stall(m, r, x + 0.4, z + 0.5);
        for (let k = 0; k < 5; k++) M.person(m, r, x + (r() - 0.5) * 2, z + (r() - 0.5) * 2);
      } else if (roll < 0.34 || cap < 2.6) M.machiya(m, r, x, z, w - 0.25, d - 0.25);
      else M.office(m, r, x, z, w, d, cap);
    }
}

function park(m: Mesh, r: M.Rand, cx: number, cz: number, gate: 'x' | 'z') {
  const s = BLOCK / 2 - 0.9;
  flat(m, cx, 0.09, cz, s * 2, s * 2, '#a8cf86', true);
  flat(m, cx, 0.095, cz, gate === 'z' ? 2.4 : s * 2, gate === 'z' ? s * 2 : 2.4, '#e6dcc4', true);
  M.torii(m, cx + (gate === 'x' ? 2.6 : 0), cz + (gate === 'z' ? 2.6 : 0), gate, 0.85);
  for (let i = 0; i < 16; i++) {
    const a = (r() - 0.5) * s * 1.8;
    const b = (r() < 0.5 ? -1 : 1) * (1.8 + r() * (s - 2.2));
    M.tree(m, r, cx + (gate === 'z' ? b : a), cz + (gate === 'z' ? a : b), r() < 0.65);
  }
  for (let i = 0; i < 3; i++) M.stall(m, r, cx - 2.6 + i * 1.3, cz - (gate === 'z' ? 2.8 - i : 2.1));
  for (let i = 0; i < 10; i++) M.person(m, r, cx + (r() - 0.5) * (gate === 'z' ? 2 : 7), cz + (r() - 0.5) * (gate === 'z' ? 7 : 2));
  for (const d of [-1.5, 0.8]) tube(m, cx + (gate === 'z' ? -1.5 : d), 0.09, cz + (gate === 'z' ? d : -1.5), 0.14, 0.08, 0.6, '#b9bec8', 6);
}

function templeYard(m: Mesh, r: M.Rand, cx: number, cz: number, kind: 'temple' | 'pagoda' | 'tower') {
  const s = BLOCK / 2 - 0.9;
  flat(m, cx, 0.09, cz, s * 2, s * 2, kind === 'tower' ? '#c3c6cc' : '#ddd3bb', true);
  if (kind === 'temple') M.temple(m, cx - 0.6, cz - 0.8);
  if (kind === 'pagoda') M.pagoda(m, cx - 0.8, cz - 0.8);
  if (kind === 'tower') M.latticeTower(m, cx, cz);
  if (kind !== 'tower') M.torii(m, cx - 0.6, cz + s - 0.5, 'z', 0.62);
  for (let i = 0; i < 9; i++) {
    const side = r() < 0.5;
    const t = (r() - 0.5) * s * 1.9;
    M.tree(m, r, side ? cx + s - 0.6 : cx + t, side ? cz + t : cz - s + 0.5, r() < 0.55);
  }
  for (let i = 0; i < 6; i++) M.person(m, r, cx + (r() - 0.5) * 4, cz + s - 1.3 - r());
}

/** The Cloud Harbour plot: paving in the district colour, a quay with containers and a crane, and clear space. */
function plot(m: Mesh, r: M.Rand) {
  const s = BLOCK / 2;
  flat(m, 0, 0.09, 0, BLOCK - 0.5, BLOCK - 0.5, '#14b8a6', true);
  flat(m, 0, 0.095, 0, BLOCK - 1.1, BLOCK - 1.1, '#e4f6f3', true);
  for (let i = -s + 1.5; i < s - 0.8; i += 1) {
    segment(m, [i, 0.1, -s + 0.6], [i, 0.1, s - 0.6]);
    segment(m, [-s + 0.6, 0.1, i], [s - 0.6, 0.1, i]);
  }
  // canal with a small boat along the front-left edge
  flat(m, -0.4, 0.11, s - 1.05, BLOCK - 2.4, 0.9, '#5fb4e0', true);
  box(m, 1.6, 0.11, s - 1.05, 1.5, 0.24, 0.46, '#33435f');
  box(m, 1.3, 0.35, s - 1.05, 0.46, 0.32, 0.34, '#f7f3ea');
  tube(m, 1.3, 0.67, s - 1.05, 0.08, 0.08, 0.24, '#e0723a', 6);
  for (const [x, z, c] of [[-4.4, -0.3, '#e0723a'], [-4.4, 0.65, '#0f766e'], [-4.4, 1.6, '#f2c14e']] as const) {
    box(m, x, 0.1, z, 0.55, 0.45, 0.85, c);
    for (let i = 0; i < 4; i++) panel(m, 'x', x + 0.285, z - 0.3 + i * 0.2, 0.16, 0.05, 0.33, '#3b4254', false);
  }
  box(m, -4.4, 0.55, 0.2, 0.55, 0.45, 0.85, '#f7f3ea');
  // crane
  for (const dz of [-0.35, 0.35]) box(m, -4.4, 0.1, -2.6 + dz, 0.12, 2.1, 0.12, '#f59e0b');
  box(m, -4.4, 2.2, -2.6, 0.2, 0.14, 0.9, '#f59e0b');
  box(m, -4.4, 2.34, -1.9, 0.14, 0.12, 2.3, '#f59e0b');
  segment(m, [-4.4, 2.34, -1.0], [-4.4, 1.35, -1.0]);
  box(m, -4.4, 1.2, -1.0, 0.3, 0.16, 0.3, '#33435f');
  for (let i = 0; i < 7; i++) M.person(m, r, -0.3 + (r() - 0.5) * 1, (r() - 0.5) * 7);
  for (const [x, z] of [[4.4, -4.4], [4.4, -1.4], [4.4, 1.6], [-1.4, -4.5], [1.6, -4.5]] as const) M.tree(m, r, x, z, false, 0.75);
}

function glassBand(m: Mesh, x: number, z: number, w: number, d: number, y: number, h: number) {
  panel(m, 'z', z + d / 2 + 0.014, x, y, w - 0.3, h, '#0b4f6c');
  panel(m, 'x', x + w / 2 + 0.014, z, y, d - 0.3, h, '#0b4f6c');
  for (let i = 1; i < 6; i++) {
    panel(m, 'z', z + d / 2 + 0.02, x - (w - 0.3) / 2 + (i * (w - 0.3)) / 6, y, 0.05, h, '#bdf3ea', false);
    panel(m, 'x', x + w / 2 + 0.02, z - (d - 0.3) / 2 + (i * (d - 0.3)) / 6, y, 0.05, h, '#bdf3ea', false);
  }
}

/** The four project buildings: bigger, richer teal, with a ring on the ground and a marker overhead. */
function project(variant: number): { h: number; mesh: Mesh } {
  const m = newMesh();
  const [teal, deep, pale, dark] = ['#22e0c8', '#10b3a1', '#eafffb', '#1d4560'];
  flat(m, 0, 0.12, 0, 3.5, 3.5, '#ffd23f', true);
  flat(m, 0, 0.125, 0, 3.1, 3.1, '#e4f6f3', true);
  let h = 4;
  if (variant === 0) {
    // harbour office: three glazed floors under a teal tiled roof
    box(m, 0, 0.1, 0, 2.7, 3.1, 2.3, teal);
    for (let f = 0; f < 3; f++) glassBand(m, 0, 0, 2.7, 2.3, 1.15 + f * 0.7, 0.42);
    panel(m, 'z', 1.17, -0.5, 0.1, 0.75, 0.8, dark);
    panel(m, 'z', 1.17, 0.6, 0.1, 0.75, 0.8, dark);
    for (let i = 1; i < 5; i++) for (const u of [-0.5, 0.6]) panel(m, 'z', 1.176, u, 0.1 + i * 0.15, 0.75, 0.02, '#8fb6c9', false);
    hipRoof(m, 0, 3.2, 0, 2.7, 2.3, 1.1, deep, 0.3);
    h = 4.4;
  } else if (variant === 1) {
    // stacked containers made into studios
    const stack = [[0, 0.1, 2.8, teal], [0.2, 1.25, 2.5, '#e0723a'], [-0.15, 2.4, 2.6, pale], [0.1, 3.55, 2.2, teal]] as const;
    for (const [dx, y, w, c] of stack) {
      box(m, dx, y, 0, w, 1.1, 1.9, c);
      for (let i = 0; i < 9; i++) panel(m, 'x', dx + w / 2 + 0.012, -0.75 + i * 0.19, y + 0.1, 0.04, 0.9, dark, false);
      for (let i = 0; i < 3; i++) panel(m, 'z', 0.965, dx - w / 3 + (i * w) / 3, y + 0.28, 0.55, 0.55, '#bfe8f2');
    }
    box(m, 0.1, 4.65, 0, 0.8, 0.4, 0.7, dark);
    tube(m, 0.1, 5.05, 0, 0.04, 0.02, 0.8, pale, 5);
    h = 5.2;
  } else if (variant === 2) {
    // control tower
    box(m, 0, 0.1, 0, 2.7, 1.2, 2.4, pale);
    glassBand(m, 0, 0, 2.7, 2.4, 0.35, 0.6);
    box(m, -0.2, 1.3, -0.1, 1.25, 3.4, 1.25, teal);
    for (let f = 0; f < 6; f++) panel(m, 'z', 0.54, -0.2, 1.55 + f * 0.5, 0.4, 0.28, pale);
    box(m, -0.2, 4.7, -0.1, 2.1, 0.2, 2.1, deep);
    box(m, -0.2, 4.9, -0.1, 1.85, 0.85, 1.85, '#0b4f6c');
    for (let i = 1; i < 4; i++) {
      panel(m, 'z', 0.835, -1.12 + i * 0.46, 4.9, 0.05, 0.85, pale, false);
      panel(m, 'x', 0.735, -1.02 + i * 0.46, 4.9, 0.05, 0.85, pale, false);
    }
    box(m, -0.2, 5.75, -0.1, 2.2, 0.18, 2.2, deep);
    tube(m, -0.2, 5.93, -0.1, 0.05, 0.03, 1.1, pale, 5);
    tube(m, 0.4, 5.93, 0.4, 0.34, 0.06, 0.16, pale, 8);
    h = 6.9;
  } else {
    // data hall with cooling towers
    box(m, 0, 0.1, 0, 2.8, 2.4, 2.5, deep);
    for (let f = 0; f < 4; f++)
      for (let i = 0; i < 6; i++) {
        panel(m, 'z', 1.264, -1.1 + i * 0.44, 0.35 + f * 0.52, 0.3, 0.34, '#0b2f3f');
        panel(m, 'z', 1.27, -1.16 + i * 0.44, 0.4 + f * 0.52, 0.06, 0.06, (i + f) % 3 ? '#5ff2c8' : '#ffd23f', false);
        panel(m, 'x', 1.414, -0.95 + i * 0.38, 0.35 + f * 0.52, 0.24, 0.34, '#0b2f3f');
      }
    box(m, 0, 2.5, 0, 3.0, 0.16, 2.7, pale);
    for (const [x, z] of [[-0.7, -0.55], [0.7, -0.55], [-0.7, 0.6]] as const) {
      tube(m, x, 2.66, z, 0.5, 0.38, 1.1, teal, 10);
      tube(m, x, 3.76, z, 0.42, 0.42, 0.14, pale, 10);
    }
    box(m, 0.75, 2.66, 0.65, 0.9, 0.5, 0.7, pale);
    h = 3.9;
  }
  // marker: a yellow diamond above the roof
  tube(m, 0, h + 0.55, 0, 0.02, 0.55, 0.65, '#ffd23f', 4);
  tube(m, 0, h + 1.2, 0, 0.55, 0.02, 0.65, '#ffd23f', 4);
  return { h, mesh: m };
}

/** Which corner of the plot each project stands on (front-right ones are the lowest). */
const SPOTS: [number, number][] = [[-2.3, -2.4], [2.3, -2.4], [-2.3, 1.5], [2.3, 1.5]];
const ORDER = [2, 1, 0, 3];

export function buildProjects(count: number): Project[] {
  return Array.from({ length: Math.min(count, 4) }, (_, i) => {
    const spot = SPOTS[i]!;
    return { x: spot[0], z: spot[1], ...project(ORDER[i]!) };
  });
}

const SPECIAL: Record<string, 'temple' | 'pagoda' | 'tower' | 'park-x' | 'park-z'> = {
  '0,-1': 'temple', // straight behind the plot, up and to the right
  '-1,0': 'pagoda',
  '-1,-1': 'tower',
  '1,0': 'park-x', // in front: low, so the projects stay visible
  '0,1': 'park-z',
  '2,-1': 'temple',
  '-1,2': 'pagoda',
};

/**
 * Grid positions of every block that can ever be seen: its diamond on screen touches the area the camera can reach
 * (extended downwards, because tall buildings below the screen still show).
 */
export function blockList(): [number, number][] {
  const list: [number, number][] = [];
  const reach = Math.ceil((COVER.u + (COVER.v + TALLEST) / SIN) / PITCH) + 1;
  // Half-width and half-height of one block's cell on screen.
  const [cellU, cellV] = [PITCH / Math.SQRT2, (PITCH / Math.SQRT2) * SIN];
  for (let i = -reach; i <= reach; i++)
    for (let j = -reach; j <= reach; j++) {
      const s = toScreen(i * PITCH, 0, j * PITCH);
      const beyondU = Math.max(0, Math.abs(s.u) - COVER.u);
      const beyondV = Math.max(0, s.v - COVER.v, -s.v - COVER.v - TALLEST);
      if (beyondU / cellU + beyondV / cellV <= 1) list.push([i, j]);
    }
  return list;
}

/** The static city as a handful of chunks (so off-screen parts are skipped when drawing). */
export function buildWorld(onProgress?: (done: number, total: number) => void): Mesh[] {
  const chunks = new Map<string, Mesh>();
  const blocks = blockList();
  for (const [index, [i, j]] of blocks.entries()) {
      if (index % 8 === 0) onProgress?.(index, blocks.length);
      const [cx, cz] = [i * PITCH, j * PITCH];
      const key = `${Math.floor(i / 2)},${Math.floor(j / 2)}`;
      let m = chunks.get(key);
      if (!m) chunks.set(key, (m = newMesh()));
      const r = M.seeded((i + 97) * 7919 + (j + 131) * 104729);
      ground(m, r, cx, cz);
      const special = i === 0 && j === 0 ? 'plot' : SPECIAL[`${i},${j}`];
      if (special === 'plot') plot(m, r);
      else if (special === 'park-x' || special === 'park-z') park(m, r, cx, cz, special === 'park-x' ? 'x' : 'z');
      else if (special) templeYard(m, r, cx, cz, special);
      else cityBlock(m, r, cx, cz);
    }
  return [...chunks.values()];
}
