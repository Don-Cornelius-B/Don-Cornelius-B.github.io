import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { CAMERA_DIR, frameBox, layoutCity } from '@/lib/layout';
import { buildPlaces } from '@/lib/places';

const places = buildPlaces(publicContent(content));
const { slabs, blocks, bounds } = layoutCity(places);

const overlap = (a: { x: number; z: number; w: number; d: number }, b: { x: number; z: number; w: number; d: number }) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-9 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-9;

describe('layoutCity', () => {
  it('gives every non-district place exactly one block', () => {
    const ids = places.filter((p) => p.kind !== 'district').map((p) => p.id).sort();
    expect(blocks.map((b) => b.id).sort()).toEqual(ids);
  });

  it('has one slab per district that has content, and slabs never overlap', () => {
    expect(slabs.map((s) => s.id).sort()).toEqual(['arcade', 'campus', 'cloud', 'stadium', 'workshop']);
    for (let i = 0; i < slabs.length; i++) for (let j = i + 1; j < slabs.length; j++) expect(overlap(slabs[i]!, slabs[j]!)).toBe(false);
  });

  it('keeps every block inside its slab and blocks apart from each other', () => {
    for (const b of blocks) {
      const s = slabs.find((x) => x.id === b.district)!;
      expect(Math.abs(b.x - s.x) + b.w / 2).toBeLessThanOrEqual(s.w / 2);
      expect(Math.abs(b.z - s.z) + b.d / 2).toBeLessThanOrEqual(s.d / 2);
    }
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) expect(overlap(blocks[i]!, blocks[j]!)).toBe(false);
  });

  it('grows a district with its content', () => {
    const fake = (n: number) =>
      buildPlaces({
        ...publicContent(content),
        featured: publicContent(content).featured.filter((p) => p.district === 'cloud').slice(0, n),
        games: [],
        achievements: [],
        education: [],
      });
    const area = (n: number) => layoutCity(fake(n)).slabs.find((s) => s.id === 'cloud')!;
    expect(area(4).w * area(4).d).toBeGreaterThan(area(1).w * area(1).d);
  });

  it('is deterministic', () => {
    expect(layoutCity(places)).toEqual(layoutCity(places));
  });
});

describe('frameBox', () => {
  it('uses a unit camera direction', () => {
    expect(Math.hypot(...CAMERA_DIR)).toBeCloseTo(1, 10);
  });
  it('zooms in for a smaller city or a bigger viewport, and fits both axes', () => {
    const a = frameBox(bounds, 1440, 800);
    const b = frameBox(bounds, 720, 400);
    expect(a.zoom).toBeCloseTo(b.zoom * 2, 6);
    const small = frameBox({ ...bounds, maxX: bounds.minX + 5 }, 1440, 800);
    expect(small.zoom).toBeGreaterThan(a.zoom);
    expect(frameBox(bounds, 390, 500).zoom).toBeLessThan(frameBox(bounds, 1440, 500).zoom);
  });
});
