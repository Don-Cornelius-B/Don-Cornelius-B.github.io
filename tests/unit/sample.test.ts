import { describe, expect, it } from 'vitest';
import { CAMERA_DIR } from '@/lib/layout';
import { COVER, MAX_VIEW, PAN, PITCH, blockList, buildProjects, buildWorld, homeHeight, overviewZoom, toGround, toScreen } from '@/lib/sample/world';

const SCREENS = [[1440, 900], [390, 844], [844, 390], [360, 640], [768, 1024], [1920, 1080], [2560, 1080], [3440, 1440], [1280, 500]] as const;

describe('no city edge at any screen size', () => {
  const built = new Set(blockList().map(([i, j]) => `${i},${j}`));

  it.each(SCREENS)('%i x %i: every ground point on screen, at every pan limit, is inside a generated block', (w, h) => {
    const zoom = overviewZoom(w, h);
    expect(w / zoom).toBeLessThanOrEqual(MAX_VIEW.u);
    expect(h / zoom).toBeLessThanOrEqual(MAX_VIEW.v);
    const centres = [[0, homeHeight(h, zoom)], ...[-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a * PAN.u, b * PAN.v]))];
    for (const [u, v] of centres) {
      for (let a = -1; a <= 1; a += 0.25)
        for (let b = -1; b <= 1; b += 0.25) {
          const p = toGround(u! + (a * w) / zoom / 2, v! + (b * h) / zoom / 2);
          expect(built.has(`${Math.round(p.x / PITCH)},${Math.round(p.z / PITCH)}`), `view ${u},${v} point ${a},${b}`).toBe(true);
        }
    }
  });

  it('covers more than the furthest view needs', () => {
    expect(COVER.u).toBeGreaterThan(PAN.u + MAX_VIEW.u / 2);
    expect(COVER.v).toBeGreaterThan(PAN.v + MAX_VIEW.v / 2);
  });

  it('does not generate far more than can ever be seen', () => {
    // The reachable screen area, in units of one block cell.
    const cell = (2 * PITCH) / Math.SQRT2;
    const reachable = (2 * COVER.u * 2 * COVER.v) / ((cell * cell * Math.sin(Math.atan(1 / Math.SQRT2))) / 2);
    expect(built.size).toBeLessThan(reachable * 1.8);
  });

  it('opens with the whole tower on screen on desktop sizes', () => {
    for (const [w, h] of [[1440, 900], [1920, 1080], [390, 844]] as const) {
      const zoom = overviewZoom(w, h);
      const top = homeHeight(h, zoom) + h / zoom / 2;
      expect(toScreen(-PITCH, 10.6, -PITCH).v, `${w}x${h}`).toBeLessThanOrEqual(top);
    }
  });
});

describe('project buildings are not hidden', () => {
  // Every triangle of the static city, and rays from points on each project towards the camera.
  const tris = buildWorld().flatMap((m) => {
    const out: number[][] = [];
    for (let i = 0; i < m.pos.length; i += 9) out.push(Array.from(m.pos.data.subarray(i, i + 9)));
    return out;
  });
  const blocked = (o: number[]) => {
    const d = CAMERA_DIR;
    for (const t of tris) {
      const e1 = [t[3]! - t[0]!, t[4]! - t[1]!, t[5]! - t[2]!];
      const e2 = [t[6]! - t[0]!, t[7]! - t[1]!, t[8]! - t[2]!];
      const p = [d[1] * e2[2]! - d[2] * e2[1]!, d[2] * e2[0]! - d[0] * e2[2]!, d[0] * e2[1]! - d[1] * e2[0]!];
      const det = e1[0]! * p[0]! + e1[1]! * p[1]! + e1[2]! * p[2]!;
      if (Math.abs(det) < 1e-9) continue;
      const s = [o[0]! - t[0]!, o[1]! - t[1]!, o[2]! - t[2]!];
      const a = (s[0]! * p[0]! + s[1]! * p[1]! + s[2]! * p[2]!) / det;
      if (a < 0 || a > 1) continue;
      const q = [s[1]! * e1[2]! - s[2]! * e1[1]!, s[2]! * e1[0]! - s[0]! * e1[2]!, s[0]! * e1[1]! - s[1]! * e1[0]!];
      const b = (d[0] * q[0]! + d[1] * q[1]! + d[2] * q[2]!) / det;
      if (b < 0 || a + b > 1) continue;
      if ((e2[0]! * q[0]! + e2[1]! * q[1]! + e2[2]! * q[2]!) / det > 0.05) return true;
    }
    return false;
  };

  it.each(buildProjects(4).map((p, i) => [i, p] as const))('project %i: its upper half is almost entirely in view', (_i, p) => {
    const points: number[][] = [];
    for (const dx of [-0.9, 0, 0.9]) for (const dz of [-0.9, 0, 0.9]) for (const f of [0.6, 0.8, 1.05]) points.push([p.x + dx * 1.15, p.h * 1.15 * f, p.z + dz * 1.15]);
    const hidden = points.filter(blocked).length;
    expect(hidden / points.length).toBeLessThan(0.1);
  });
});

describe('the sample city', () => {
  it('is deterministic', () => {
    expect(buildWorld().map((m) => m.pos.length)).toEqual(buildWorld().map((m) => m.pos.length));
  });
});
