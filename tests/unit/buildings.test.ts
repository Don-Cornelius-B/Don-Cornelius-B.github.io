import { describe, expect, it } from 'vitest';
import { buildBuildingGeometry } from '@/components/city/buildingGeometry';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { buildingSpec } from '@/lib/buildings';
import { layoutCity } from '@/lib/layout';
import { buildPlaces } from '@/lib/places';

const places = buildPlaces(publicContent(content));
const { blocks } = layoutCity(places);
const round = (n: number) => Math.round(n * 20) / 20;

describe('building shapes', () => {
  it('keep every part inside the footprint and under a sensible height', () => {
    for (const b of blocks) {
      const spec = buildingSpec(b.kind as 'project', b.district, b.variant, b.w, b.d);
      expect(spec.height, b.id).toBeGreaterThan(0.7);
      expect(spec.height, b.id).toBeLessThan(3.3);
      expect(spec.parts.length, b.id).toBeLessThanOrEqual(14);
      expect(spec.parts.some((p) => p.role === 'wall' || p.role === 'roof'), `${b.id} has a body`).toBe(true);
      for (const p of spec.parts) {
        const halfW = p.shape === 'cyl' || p.shape === 'cone' || p.shape === 'dome' ? p.w / 2 : p.w / 2;
        const halfD = p.shape === 'cyl' || p.shape === 'cone' || p.shape === 'dome' ? p.w / 2 : p.d / 2;
        expect(Math.abs(p.x) + halfW, `${b.id} ${p.shape} x`).toBeLessThanOrEqual(b.w / 2 + 1e-6);
        expect(Math.abs(p.z) + halfD, `${b.id} ${p.shape} z`).toBeLessThanOrEqual(b.d / 2 + 1e-6);
        expect(p.y).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('puts no floodlight pole in front of the arena (from the camera\'s point of view)', () => {
    const arena = blocks.find((b) => b.district === 'stadium' && b.kind === 'project')!;
    const parts = buildingSpec('project', 'stadium', arena.variant, arena.w, arena.d).parts;
    const radius = parts[0]!.w / 2;
    const poles = parts.filter((p) => p.shape === 'cyl' && p.h > 1);
    expect(poles.length).toBeGreaterThanOrEqual(3);
    for (const p of poles) {
      const depth = (p.x + p.z) / Math.SQRT2; // > 0 = nearer the camera than the arena's centre
      const screenX = (p.x - p.z) / Math.SQRT2; // sideways on screen
      expect(depth <= 1e-9 || Math.abs(screenX) >= radius + p.w / 2, `pole at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(true);
    }
  });

  it('gives the layout the real height of each building', () => {
    for (const b of blocks) expect(b.h).toBe(buildingSpec(b.kind as 'project', b.district, b.variant, b.w, b.d).height);
  });

  it('varies buildings inside a district: different shapes and different heights', () => {
    for (const d of ['cloud', 'arcade', 'campus']) {
      const inD = blocks.filter((b) => b.district === d);
      const shapes = inD.map((b) => JSON.stringify(buildingSpec(b.kind as 'project', b.district, b.variant, b.w, b.d).parts.map((p) => [p.shape, p.role]))); 
      expect(new Set(shapes).size, `${d} shapes`).toBe(inD.length);
      expect(new Set(inD.map((b) => round(b.h))).size, `${d} heights`).toBeGreaterThanOrEqual(Math.min(3, inD.length));
    }
  });

  it('builds one merged geometry per building with vertex colours, and keeps the whole city light', () => {
    let vertices = 0;
    for (const b of blocks) {
      const spec = buildingSpec(b.kind as 'project', b.district, b.variant, b.w, b.d);
      const g = buildBuildingGeometry(spec.parts, b.district, b.variant, spec.height);
      expect(g.getAttribute('color'), b.id).toBeDefined();
      expect(g.getAttribute('position').count, b.id).toBe(g.getAttribute('color').count);
      g.computeBoundingBox();
      // Centred on the building's mid-height, inside its footprint.
      expect(g.boundingBox!.min.y).toBeCloseTo(-spec.height / 2, 5);
      expect(g.boundingBox!.max.y).toBeCloseTo(spec.height / 2, 5);
      vertices += g.getAttribute('position').count;
      g.dispose();
    }
    expect(vertices).toBeLessThan(30000);
  });
});
