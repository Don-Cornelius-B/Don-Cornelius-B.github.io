import type { DistrictId, Place } from '@/lib/places';

/**
 * Greybox building shapes as plain data (no three.js here): a handful of primitives per building.
 * The scene merges each building's parts into ONE mesh, so a building costs one draw call.
 * Coordinates are local: x/z are offsets from the footprint centre, y is the height of the part's base.
 */

export type Role = 'wall' | 'roof' | 'trim' | 'dark' | 'glow' | 'white' | 'gold';
export type Shape = 'box' | 'cyl' | 'cone' | 'pyramid' | 'gable' | 'dome';
export type Part<R extends string = Role> = {
  shape: Shape;
  x: number;
  y: number;
  z: number;
  /** Extent along x (diameter for cyl, cone, dome; base width for pyramid). */
  w: number;
  h: number;
  /** Extent along z (ignored for cyl, cone, dome: they use w). */
  d: number;
  role: R;
  /** Gable roofs: direction of the ridge. */
  ridge?: 'x' | 'z';
};
export type BuildingSpec = { parts: Part[]; height: number };

type Kind = Exclude<Place['kind'], 'district'>;

const box = (x: number, y: number, z: number, w: number, h: number, d: number, role: Role): Part => ({ shape: 'box', x, y, z, w, h, d, role });
const cyl = (x: number, y: number, z: number, dia: number, h: number, role: Role): Part => ({ shape: 'cyl', x, y, z, w: dia, h, d: dia, role });
const cone = (x: number, y: number, z: number, dia: number, h: number, role: Role): Part => ({ shape: 'cone', x, y, z, w: dia, h, d: dia, role });
const pyramid = (x: number, y: number, z: number, w: number, h: number, role: Role): Part => ({ shape: 'pyramid', x, y, z, w, h, d: w, role });
const dome = (x: number, y: number, z: number, dia: number, role: Role): Part => ({ shape: 'dome', x, y, z, w: dia, h: dia / 2, d: dia, role });
const gable = (x: number, y: number, z: number, w: number, h: number, d: number, ridge: 'x' | 'z', role: Role = 'roof'): Part => ({ shape: 'gable', x, y, z, w, h, d, ridge, role });

const top = (parts: Part[]) => Math.max(...parts.map((p) => p.y + p.h));

/** Cloud Harbour: warehouses, container stacks, a control tower, silos. */
function cloud(v: number, s: number): Part[] {
  switch (v % 4) {
    case 0: // warehouse
      return [box(0, 0, 0, s * 0.95, 0.9, s * 0.75, 'wall'), gable(0, 0.9, 0, s * 0.95, 0.45, s * 0.75, 'x'), box(0, 0, s * 0.38, s * 0.3, 0.5, 0.04, 'dark')];
    case 1: // container stack
      return [
        box(0, 0, 0, s * 0.9, 0.5, s * 0.55, 'wall'),
        box(s * 0.1, 0.5, 0, s * 0.7, 0.5, s * 0.55, 'roof'),
        box(-s * 0.1, 1.0, 0, s * 0.6, 0.5, s * 0.55, 'trim'),
        box(0, 1.5, 0, s * 0.3, 0.18, s * 0.4, 'dark'),
      ];
    case 2: // control tower
      return [
        box(0, 0, 0, s * 0.95, 0.45, s * 0.8, 'wall'),
        box(-s * 0.15, 0.45, 0, s * 0.4, 1.25, s * 0.4, 'roof'),
        box(-s * 0.15, 1.7, 0, s * 0.56, 0.3, s * 0.56, 'dark'),
        cyl(-s * 0.15, 2.0, 0, 0.07, 0.55, 'trim'),
      ];
    default: // silos
      return [
        box(0, 0, 0, s * 0.95, 0.3, s * 0.7, 'trim'),
        cyl(-s * 0.22, 0.3, 0, s * 0.42, 1.0, 'wall'),
        cone(-s * 0.22, 1.3, 0, s * 0.46, 0.3, 'roof'),
        cyl(s * 0.24, 0.3, 0, s * 0.38, 0.75, 'wall'),
        cone(s * 0.24, 1.05, 0, s * 0.42, 0.26, 'roof'),
      ];
  }
}

/** Arcade Quarter: cabinets, neon signs, a dome hall. */
function arcade(v: number, s: number): Part[] {
  switch (v % 4) {
    case 0: // tall cabinet with screen and marquee
      return [
        box(0, 0, -s * 0.05, s * 0.8, 1.25, s * 0.6, 'wall'),
        box(0, 0.55, s * 0.26, s * 0.6, 0.5, 0.05, 'dark'),
        box(0, 1.25, -s * 0.05, s * 0.86, 0.22, s * 0.66, 'glow'),
      ];
    case 1: // neon sign building
      return [
        box(0, 0, 0, s * 0.95, 0.85, s * 0.85, 'wall'),
        box(0, 0.85, -s * 0.2, s * 0.85, 0.6, 0.1, 'glow'),
        box(0, 0.85, -s * 0.2, 0.08, 0.6, 0.12, 'dark'),
      ];
    case 2: // dome hall
      return [cyl(0, 0, 0, s * 0.9, 0.7, 'wall'), dome(0, 0.7, 0, s * 0.82, 'trim'), cyl(0, 1.11, 0, 0.06, 0.4, 'glow')];
    default: // two cabinets side by side
      return [box(-s * 0.22, 0, 0, s * 0.42, 1.15, s * 0.6, 'wall'), box(s * 0.24, 0, 0, s * 0.42, 0.75, s * 0.6, 'roof'), box(-s * 0.22, 1.15, 0, s * 0.46, 0.14, s * 0.64, 'glow'), box(s * 0.24, 0.75, 0, s * 0.46, 0.14, s * 0.64, 'trim')];
  }
}

/** Hackathon Stadium: an arena with floodlights. */
function arena(v: number, s: number): Part[] {
  if (v % 2 === 1) return [box(0, 0, 0, s * 0.95, 0.6, s * 0.7, 'wall'), gable(0, 0.6, 0, s * 0.95, 0.4, s * 0.7, 'x'), box(0, 0.6, 0, s * 0.95, 0.12, 0.1, 'glow')];
  const r = s * 0.9;
  return [
    cyl(0, 0, 0, r, 0.7, 'wall'),
    cyl(0, 0.7, 0, r * 0.66, 0.06, 'trim'),
    // Floodlights stand at the back and the two side corners of the arena, never on the corner facing the camera
    // (+x,+z), where a pole would cross the arena from the camera's point of view.
    ...[[-1, -1], [1, -1], [-1, 1]].flatMap(([sx, sz]) => [cyl(sx! * s * 0.42, 0, sz! * s * 0.42, 0.07, 1.25, 'trim'), box(sx! * s * 0.42, 1.25, sz! * s * 0.42, 0.2, 0.12, 0.2, 'glow')]),
  ];
}

/** Awards: a podium with a flag. The steps are a generic podium shape and say nothing about the placement. */
function podium(v: number, s: number): Part[] {
  const flag: Role = (['glow', 'white', 'gold'] as const)[v % 3]!;
  return [
    box(0, 0, 0, s * 0.42, 0.55, s * 0.6, 'wall'),
    box(-s * 0.34, 0, 0, s * 0.28, 0.38, s * 0.6, 'roof'),
    box(s * 0.34, 0, 0, s * 0.28, 0.28, s * 0.6, 'roof'),
    cyl(0, 0.55, 0, 0.05, 0.6, 'trim'),
    box(s * 0.1, 0.9, 0, s * 0.2, 0.14, 0.04, flag),
  ];
}

/** Campus: a hall with a clock tower, then smaller school buildings. */
function campus(v: number, s: number): Part[] {
  switch (v % 3) {
    case 0: // main hall + clock tower
      return [
        box(0, 0, s * 0.08, s * 0.95, 0.65, s * 0.6, 'wall'),
        gable(0, 0.65, s * 0.08, s * 0.95, 0.38, s * 0.6, 'x'),
        box(-s * 0.3, 0, -s * 0.22, s * 0.3, 1.5, s * 0.3, 'roof'),
        box(-s * 0.3, 1.5, -s * 0.22, s * 0.36, 0.1, s * 0.36, 'trim'),
        pyramid(-s * 0.3, 1.6, -s * 0.22, s * 0.34, 0.4, 'dark'),
        box(-s * 0.3, 1.0, -s * 0.06, s * 0.18, 0.18, 0.03, 'white'),
      ];
    case 1: // school with a gable roof
      return [box(0, 0, 0, s * 0.9, 0.7, s * 0.6, 'wall'), gable(0, 0.7, 0, s * 0.9, 0.35, s * 0.6, 'x'), box(0, 0, s * 0.31, s * 0.18, 0.38, 0.03, 'dark')];
    default: // small school with a bell turret
      return [box(0, 0, 0, s * 0.8, 0.55, s * 0.6, 'wall'), box(0, 0.55, 0, s * 0.86, 0.08, s * 0.66, 'trim'), box(s * 0.2, 0.63, 0, s * 0.24, 0.3, s * 0.24, 'roof'), pyramid(s * 0.2, 0.93, 0, s * 0.3, 0.22, 'dark')];
  }
}

/** Workshop: a house with a chimney and a lit window. */
function workshop(s: number): Part[] {
  return [
    box(0, 0, 0, s * 0.8, 0.75, s * 0.65, 'wall'),
    gable(0, 0.75, 0, s * 0.86, 0.5, s * 0.7, 'x'),
    box(s * 0.22, 0.95, -s * 0.08, s * 0.14, 0.55, s * 0.14, 'trim'),
    box(-s * 0.18, 0.28, s * 0.33, s * 0.2, 0.22, 0.04, 'glow'),
    box(s * 0.2, 0, s * 0.33, s * 0.16, 0.4, 0.04, 'dark'),
  ];
}

/** Footprint each kind's shapes were designed for. Bigger footprints scale the whole building up (heights too). */
const DESIGNED_FOR: Record<Kind, number> = { project: 1.6, achievement: 1.2, education: 1.6, about: 2.0 };

/** `variant` is the building's index inside its district, so neighbours differ. `w` and `d` are its footprint. */
export function buildingSpec(kind: Kind, district: DistrictId, variant: number, w: number, d: number): BuildingSpec {
  const ref = DESIGNED_FOR[kind];
  let parts: Part[];
  if (kind === 'achievement') parts = podium(variant, ref);
  else if (kind === 'education') parts = campus(variant, ref);
  else if (kind === 'about') parts = workshop(ref);
  else if (district === 'arcade') parts = arcade(variant, ref);
  else if (district === 'stadium') parts = arena(variant, ref);
  else parts = cloud(variant, ref);
  const k = Math.min(w, d) / ref;
  parts = parts.map((p) => ({ ...p, x: p.x * k, y: p.y * k, z: p.z * k, w: p.w * k, h: p.h * k, d: p.d * k }));
  return { parts, height: top(parts) };
}
