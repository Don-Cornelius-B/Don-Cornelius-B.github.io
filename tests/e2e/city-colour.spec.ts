import { expect, test } from '@playwright/test';
import { PALETTE } from '../../lib/palette';
import { hexToHsl } from '../../lib/colors';
import { gotoCity, pixelHsl, pixelsHsl } from './helpers';

// Needs the test-hook build: `npm run build:e2e`. Reads real rendered pixels from the canvas.
type Api = { screenOf(id: string): { x: number; y: number } | null; slabScreen(id: string): { x: number; y: number } | null; bodyPoints(id: string): { x: number; y: number }[] };
const point = (page: import('@playwright/test').Page, fn: 'screenOf' | 'slabScreen' | 'bodyPoints' | 'groundPoint', id: string) =>
  page.evaluate(([f, i]) => (window as unknown as { __cityTest: Record<string, (i: string) => unknown> }).__cityTest[f!]!(i!), [fn, id] as const) as Promise<{ x: number; y: number } | null>;

const SAMPLES = [
  { district: 'cloud', block: 'autoguard-loop' },
  { district: 'arcade', block: 'eco-city-cleanup' },
  { district: 'stadium', block: 'reconcileops-agent' },
  { district: 'campus', block: 'sathyabama' },
  { district: 'workshop', block: 'about' },
] as const;

test('rendered colours are rich, not pastel: most of each building is saturated in its district hue, on a slab of the same hue', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('portfolio-city-hint-seen', '1')); // no hint overlay on the canvas
  await gotoCity(page);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest);
  await page.waitForTimeout(300);
  await page.mouse.move(2, 2); // nothing hovered
  const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
  for (const { district, block } of SAMPLES) {
    const pts = (await point(page, 'bodyPoints', block)) as unknown as { x: number; y: number }[];
    const slab = (await point(page, 'groundPoint', district))!;
    const want = hexToHsl(PALETTE[district].block);
    // A grid over the building's footprint: some points are gaps, doors, trim or the slab, so judge the share:
    // of the points that are not the slab/background, most must be rich and in the district's hue.
    const samples = await pixelsHsl(page, pts);
    const richPixel = (c: { h: number; s: number; l: number }) => c.s > 0.5 && c.l > 0.2 && c.l < 0.78 && hueGap(c.h, want.h) < 0.05;
    const rich = samples.filter(richPixel).length;
    expect(rich / samples.length, `${district} ${block}: share of rich pixels`).toBeGreaterThan(0.4);
    const offHue = samples.filter((c) => c.s > 0.5 && hueGap(c.h, want.h) >= 0.05).length;
    expect(offHue / samples.length, `${district} ${block}: pixels in a foreign hue`).toBeLessThan(0.1);
    const g = await pixelHsl(page, slab.x, slab.y);
    expect(g.s, `${district} slab saturation`).toBeGreaterThan(0.45);
    expect(hueGap(g.h, want.h), `${district} slab hue`).toBeLessThan(0.05);
  }
});
