import { expect, test } from '@playwright/test';
import { PALETTE } from '../../lib/palette';
import { hexToHsl } from '../../lib/colors';
import { gotoCity, pixelHsl } from './helpers';

// Needs the test-hook build: `npm run build:e2e`. Reads real rendered pixels from the canvas.
type Api = { screenOf(id: string): { x: number; y: number } | null; slabScreen(id: string): { x: number; y: number } | null };
const point = <K extends 'screenOf' | 'slabScreen'>(page: import('@playwright/test').Page, fn: K, id: string) =>
  page.evaluate(([f, i]) => (window as unknown as { __cityTest: Record<string, (i: string) => { x: number; y: number } | null> }).__cityTest[f!]!(i!), [fn, id] as const);

const SAMPLES = [
  { district: 'cloud', block: 'autoguard-loop' },
  { district: 'arcade', block: 'eco-city-cleanup' },
  { district: 'stadium', block: 'reconcileops-agent' },
  { district: 'campus', block: 'sathyabama' },
  { district: 'workshop', block: 'about' },
] as const;

test('rendered colours are rich, not pastel: saturated buildings on a deeper slab of the same hue', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('portfolio-city-hint-seen', '1')); // no hint overlay on the canvas
  await gotoCity(page);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest);
  await page.waitForTimeout(300);
  await page.mouse.move(2, 2); // nothing hovered
  for (const { district, block } of SAMPLES) {
    const top = (await point(page, 'screenOf', block))!;
    const slab = (await point(page, 'slabScreen', district))!;
    const b = await pixelHsl(page, top.x, top.y + 1);
    const g = await pixelHsl(page, slab.x, slab.y);
    const want = hexToHsl(PALETTE[district].block);
    expect(b.s, `${district} building saturation`).toBeGreaterThan(0.55);
    expect(b.l, `${district} building lightness`).toBeGreaterThan(0.3);
    expect(b.l, `${district} building lightness`).toBeLessThan(0.72);
    const dh = Math.abs(b.h - want.h);
    expect(Math.min(dh, 1 - dh), `${district} building hue`).toBeLessThan(0.05);
    expect(g.s, `${district} slab saturation`).toBeGreaterThan(0.45);
    expect(g.l, `${district} slab is deeper than its buildings`).toBeLessThan(b.l - 0.08);
  }
});
