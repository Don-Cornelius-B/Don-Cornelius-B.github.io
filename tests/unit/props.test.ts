import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { buildingSpec } from '@/lib/buildings';
import { CAMERA_DIR, layoutCity, projectPoint, type Block, type Slab } from '@/lib/layout';
import { buildPlaces } from '@/lib/places';
import { CLEARANCE, districtProps, type Prop } from '@/lib/props';

const places = buildPlaces(publicContent(content));
const dot = (a: number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

type Box = { x: number; z: number; hw: number; hd: number; y0: number; y1: number };
const propBox = (slab: Slab, p: Prop): Box => {
  const round = p.shape === 'cyl' || p.shape === 'cone' || p.shape === 'dome';
  return { x: slab.x + p.x, z: slab.z + p.z, hw: p.w / 2, hd: (round ? p.w : p.d) / 2, y0: p.y, y1: p.y + p.h };
};
const blockBox = (b: Block): Box => ({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, y0: 0, y1: b.h });
/** Screen bounding box of a world box, and how near the camera its centre is. */
const screen = (b: Box) => {
  const pts = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [b.y0, b.y1].map((y) => projectPoint([b.x + sx * b.hw, y, b.z + sz * b.hd], [0, 0, 0], 1, 0, 0))));
  return { minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)), depth: dot([b.x, (b.y0 + b.y1) / 2, b.z], CAMERA_DIR) };
};
const overlapArea = (a: ReturnType<typeof screen>, b: ReturnType<typeof screen>) => Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)) * Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));

for (const orientation of ['landscape', 'portrait'] as const) {
  const { slabs, blocks } = layoutCity(places, orientation);
  describe(`district props (${orientation})`, () => {
    for (const slab of slabs) {
      const props = districtProps(slab, blocks);
      const mine = blocks.filter((b) => b.district === slab.id);
      const tallBuildings = mine.filter((b) => b.kind !== 'achievement');

      it(`${slab.id}: has props, sparse, all on the slab`, () => {
        expect(props.length).toBeGreaterThanOrEqual(8);
        expect(props.length).toBeLessThanOrEqual(40);
        for (const p of props) {
          const b = propBox(slab, p);
          expect(Math.abs(p.x) + b.hw, `${slab.id} ${p.role} x`).toBeLessThanOrEqual(slab.w / 2);
          expect(Math.abs(p.z) + b.hd, `${slab.id} ${p.role} z`).toBeLessThanOrEqual(slab.d / 2);
        }
        const covered = props.reduce((sum, p) => sum + p.w * (p.shape === 'box' ? p.d : p.w), 0);
        expect(covered / (slab.w * slab.d), `${slab.id} ground covered by props`).toBeLessThan(0.16);
      });

      it(`${slab.id}: clearly smaller than the buildings`, () => {
        const shortest = Math.min(...tallBuildings.map((b) => b.h));
        const tallestProp = Math.max(...props.map((p) => p.y + p.h));
        expect(tallestProp, `${slab.id} tallest prop vs shortest building ${shortest.toFixed(2)}`).toBeLessThanOrEqual(0.65 * shortest);
        expect(tallestProp).toBeLessThanOrEqual(1.1);
      });

      it(`${slab.id}: keeps open ground around every building`, () => {
        for (const p of props) {
          const pb = propBox(slab, p);
          for (const b of mine) {
            const gapX = Math.abs(pb.x - b.x) - pb.hw - b.w / 2;
            const gapZ = Math.abs(pb.z - b.z) - pb.hd - b.d / 2;
            expect(Math.max(gapX, gapZ), `${slab.id} ${p.role} near ${b.id}`).toBeGreaterThanOrEqual(CLEARANCE - 1e-6);
          }
        }
      });

      it(`${slab.id}: no prop hides a building from the camera`, () => {
        for (const p of props) {
          if (p.h <= 0.06) continue; // flat strips (water, path, lights on the ground) cannot hide anything
          const ps = screen(propBox(slab, p));
          for (const b of mine) {
            const bs = screen(blockBox(b));
            if (ps.depth <= bs.depth) continue; // behind the building: cannot hide it
            const share = overlapArea(ps, bs) / ((bs.maxX - bs.minX) * (bs.maxY - bs.minY));
            expect(share, `${slab.id} ${p.role} in front of ${b.id}`).toBeLessThan(0.06);
          }
        }
      });
    }
  });
}

describe('district character', () => {
  const { slabs, blocks } = layoutCity(places);
  const roles = (id: string) => new Set(districtProps(slabs.find((s) => s.id === id)!, blocks).map((p) => p.role));

  it('Cloud Harbour reads as a harbour: water, a ship, cranes and crates', () => {
    const props = districtProps(slabs.find((s) => s.id === 'cloud')!, blocks);
    expect(roles('cloud').has('water')).toBe(true);
    expect(roles('cloud').has('hull')).toBe(true);
    expect(props.filter((p) => p.role === 'cargo' && p.h >= 0.8).length, 'crane legs').toBeGreaterThanOrEqual(4);
    expect(props.filter((p) => p.role === 'cargo' && p.h <= 0.35).length, 'crates').toBeGreaterThanOrEqual(2);
  });

  it('Arcade has several neon signs in more than one neon colour', () => {
    const neon = districtProps(slabs.find((s) => s.id === 'arcade')!, blocks).filter((p) => p.role.startsWith('neon'));
    expect(neon.length).toBeGreaterThanOrEqual(8);
    expect(new Set(neon.map((p) => p.role)).size).toBeGreaterThanOrEqual(3);
  });

  it('Campus has trees and a path', () => {
    expect(roles('campus').has('leaf')).toBe(true);
    expect(roles('campus').has('path')).toBe(true);
  });

  it('the building specs still scale with the layout (props read the real block sizes)', () => {
    for (const b of blocks) expect(b.h).toBe(buildingSpec(b.kind as 'project', b.district, b.variant, b.w, b.d).height);
  });
});
