import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { CAMERA_DIR, CELL, MIN_TAP_PX, cityPoints, frameBox, hitSide, layoutCity, projectPoint, type Orientation } from '@/lib/layout';
import { buildPlaces } from '@/lib/places';

const places = buildPlaces(publicContent(content));
const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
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
    const a = frameBox(bounds, 1440, 800, { margin: 1.12 });
    const b = frameBox(bounds, 720, 400, { margin: 1.12 });
    expect(a.zoom).toBeCloseTo(b.zoom * 2, 6);
    const small = frameBox({ ...bounds, maxX: bounds.minX + 5 }, 1440, 800);
    expect(small.zoom).toBeGreaterThan(a.zoom);
    expect(frameBox(bounds, 390, 500).zoom).toBeLessThan(frameBox(bounds, 1440, 500).zoom);
  });
});

describe.each(ORIENTATIONS)('layoutCity (%s)', (o) => {
  const l = layoutCity(places, o);
  it('has no overlapping slabs or blocks, and every place has a block', () => {
    for (let i = 0; i < l.slabs.length; i++) for (let j = i + 1; j < l.slabs.length; j++) expect(overlap(l.slabs[i]!, l.slabs[j]!)).toBe(false);
    for (let i = 0; i < l.blocks.length; i++) for (let j = i + 1; j < l.blocks.length; j++) expect(overlap(l.blocks[i]!, l.blocks[j]!)).toBe(false);
    expect(l.blocks.length).toBe(places.filter((p) => p.kind !== 'district').length);
    for (const b of l.blocks) {
      const sl = l.slabs.find((x) => x.id === b.district)!;
      expect(Math.abs(b.x - sl.x) + b.w / 2).toBeLessThanOrEqual(sl.w / 2);
      expect(Math.abs(b.z - sl.z) + b.d / 2).toBeLessThanOrEqual(sl.d / 2);
    }
  });
});

describe('frameBox with insets', () => {
  const insets = { top: 68, right: 12, bottom: 12, left: 12 };
  for (const [o, w, h] of [['landscape', 1440, 900], ['portrait', 390, 844]] as const) {
    it(`keeps the whole ${o} city inside the free area and fills it`, () => {
      const l = layoutCity(places, o);
      const { target, zoom } = frameBox(cityPoints(l.slabs, l.blocks), w, h, { insets });
      const px = l.slabs.flatMap((sl) =>
        [-1, 1].flatMap((dx) => [-1, 1].flatMap((dz) => projectPoint([sl.x + dx * (sl.w / 2), 0, sl.z + dz * (sl.d / 2)], target, zoom, w, h))),
      );
      const minX = Math.min(...px.map((p) => p.x));
      const maxX = Math.max(...px.map((p) => p.x));
      const minY = Math.min(...px.map((p) => p.y));
      const maxY = Math.max(...px.map((p) => p.y));
      expect(minX).toBeGreaterThanOrEqual(insets.left - 0.5);
      expect(maxX).toBeLessThanOrEqual(w - insets.right + 0.5);
      expect(minY).toBeGreaterThanOrEqual(insets.top - 0.5);
      expect(maxY).toBeLessThanOrEqual(h - insets.bottom + 0.5);
      const fill = Math.max((maxX - minX) / (w - insets.left - insets.right), (maxY - minY) / (h - insets.top - insets.bottom));
      expect(fill).toBeGreaterThan(0.85);
    });
  }

  it('a tall layout fills a phone better than the wide one would', () => {
    const pts = (o: Orientation) => {
      const l = layoutCity(places, o);
      return cityPoints(l.slabs, l.blocks);
    };
    const tall = frameBox(pts('portrait'), 390, 844, { insets }).zoom;
    const wide = frameBox(pts('landscape'), 390, 844, { insets }).zoom;
    expect(tall).toBeGreaterThan(wide);
  });
});

describe('hitSide', () => {
  it('never shrinks below the block, and never reaches the next cell', () => {
    for (const zoom of [5, 15, 30, 60, 200]) {
      const side = hitSide(1.6, zoom);
      expect(side).toBeGreaterThanOrEqual(1.6);
      expect(side).toBeLessThan(CELL);
    }
  });
  it('gives a 44px-tall target when there is room, and grows as the camera zooms out', () => {
    const zoom = 30;
    const side = hitSide(1.6, zoom);
    expect(side * Math.SQRT2 * Math.sin(Math.atan(1 / Math.SQRT2)) * zoom).toBeGreaterThanOrEqual(MIN_TAP_PX - 0.01);
    expect(hitSide(1.6, 20)).toBeGreaterThanOrEqual(hitSide(1.6, 40));
  });
});
