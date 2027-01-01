import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';
import { choose, gotoCity, openPlaces, placesButton } from './helpers';

// These tests need the build with the test hook: run `npm run build:e2e` first.
const places = buildPlaces(publicContent(content));
const blocks = places.filter((p) => p.kind !== 'district');

type Extent = { minX: number; maxX: number; minY: number; maxY: number; viewW: number; viewH: number; insets: { top: number; right: number; bottom: number; left: number }; orientation: 'portrait' | 'landscape' };
type Cam = { zoom: number; position: number[]; quaternion: number[] };
type Api = { gliding(): boolean; camera(): Cam; slabScreen(id: string): { x: number; y: number } | null; lift(id: string): number; extent(): Extent; drawCalls(): number; screenOf(id: string): { x: number; y: number } | null; hovered(): string | null; selected(): string | null };
const api = async (page: Page) => {
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest, undefined, { timeout: 5000 }).catch(() => {
    throw new Error('window.__cityTest missing: build with `npm run build:e2e` before running these tests');
  });
};
const screenOf = (page: Page, id: string) => page.evaluate((i) => (window as unknown as { __cityTest: Api }).__cityTest.screenOf(i), id);
const canvasBox = async (page: Page) => (await page.locator('canvas').boundingBox())!;

test('the 3D scene loads, stays within the draw-call budget and has no console errors', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await gotoCity(page);
  await api(page);
  const calls = await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.drawCalls());
  expect(calls).toBeGreaterThan(5);
  expect(calls).toBeLessThan(100);
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4b-scene-${info.project.name}.png` });
  expect(errors).toEqual([]);
});

test('every block is inside the visible canvas (the whole city fits)', async ({ page }) => {
  await gotoCity(page);
  await api(page);
  const box = await canvasBox(page);
  for (const b of blocks) {
    const p = (await screenOf(page, b.id))!;
    expect(p.x, b.id).toBeGreaterThan(0);
    expect(p.x, b.id).toBeLessThan(box.width);
    expect(p.y, b.id).toBeGreaterThan(0);
    expect(p.y, b.id).toBeLessThan(box.height);
  }
});

test('hovering a block shows its name', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'hover is a desktop pointer behaviour; touch is step 4d');
  await gotoCity(page);
  await api(page);
  const box = await canvasBox(page);
  for (const id of ['autoguard-loop', 'eco-city-cleanup', 'gmu-challengex', 'sathyabama', 'about']) {
    const p = (await screenOf(page, id))!;
    await page.mouse.move(box.x + p.x, box.y + p.y + 6);
    await expect(page.locator('[data-city-tooltip]')).toHaveText(places.find((x) => x.id === id)!.title);
    expect(await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.hovered())).toBe(id);
  }
  await page.mouse.move(box.x + 2, box.y + 2);
  await expect(page.locator('[data-city-tooltip]')).toBeHidden();
});

test('choosing a place in the menu highlights its block and opens the panel', async ({ page }) => {
  await gotoCity(page);
  await api(page);
  await choose(page, 'smart-rental-tracking');
  await expect(page.getByRole('heading', { level: 2, name: 'Smart Rental Tracking System' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.selected())).toBe('smart-rental-tracking');
});

test('scene is hidden from assistive tech and the page has no serious a11y violations', async ({ page }) => {
  await gotoCity(page);
  await api(page);
  await expect(page.locator('[data-city-scene-ready]')).toHaveAttribute('aria-hidden', 'true');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});

test('three.js loads only on /city, after the page shell', async ({ page }) => {
  for (const url of ['/', '/resume/', '/no-such-page/']) {
    const bodies: string[] = [];
    const onResponse = async (r: import('@playwright/test').Response) => {
      if (r.request().resourceType() === 'script') bodies.push(await r.text().catch(() => ''));
    };
    page.on('response', onResponse);
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    page.off('response', onResponse);
    expect(bodies.some((b) => b.includes('WebGLRenderer')), url).toBe(false);
  }
  const bodies: string[] = [];
  page.on('response', async (r) => r.request().resourceType() === 'script' && bodies.push(await r.text().catch(() => '')));
  await gotoCity(page);
  await api(page);
  expect(bodies.some((b) => b.includes('WebGLRenderer'))).toBe(true);
});

test('without WebGL there is no canvas, a notice, and the menu and panels still work', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown };
    const orig = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : orig.call(this, type, ...rest);
    };
  });
  await gotoCity(page);
  await expect(page.getByRole('status')).toContainText('WebGL');
  await expect(page.locator('canvas')).toHaveCount(0);
  await choose(page, 'autoguard-loop');
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
});

test('the scene fills the whole viewport and nothing scrolls', async ({ page }) => {
  await gotoCity(page);
  await api(page);
  const vp = page.viewportSize()!;
  const box = await canvasBox(page);
  expect([box.x, box.y, Math.round(box.width), Math.round(box.height)]).toEqual([0, 0, vp.width, vp.height]);
  const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
  expect(overflow.x).toBeLessThanOrEqual(0);
  expect(overflow.y).toBeLessThanOrEqual(0);
});

test('title, Places and switch buttons float over the scene, inside the screen', async ({ page }) => {
  await gotoCity(page);
  await api(page);
  const vp = page.viewportSize()!;
  const items = [page.getByRole('heading', { level: 1, name: 'Explorer' }), placesButton(page), page.getByRole('link', { name: 'Switch to Recruiter view' })];
  for (const [i, loc] of items.entries()) {
    const b = (await loc.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
    expect(b.y + b.height).toBeLessThan(90);
    if (i > 0) expect(b.height).toBeGreaterThanOrEqual(44); // the buttons (not the title) are tap targets
  }
});

test('the city is framed to use most of the screen, with a small margin', async ({ page }, info) => {
  await gotoCity(page);
  await api(page);
  const e = await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.extent());
  expect(e.orientation).toBe(info.project.name === 'phone' ? 'portrait' : 'landscape');
  const freeW = e.viewW - e.insets.left - e.insets.right;
  const freeH = e.viewH - e.insets.top - e.insets.bottom;
  // Inside the free area (1px tolerance)...
  expect(e.minX).toBeGreaterThanOrEqual(e.insets.left - 1);
  expect(e.maxX).toBeLessThanOrEqual(e.viewW - e.insets.right + 1);
  expect(e.minY).toBeGreaterThanOrEqual(e.insets.top - 1);
  expect(e.maxY).toBeLessThanOrEqual(e.viewH - e.insets.bottom + 1);
  // ...and filling it: the limiting dimension is used almost fully, and the other one well.
  const fillW = (e.maxX - e.minX) / freeW;
  const fillH = (e.maxY - e.minY) / freeH;
  expect(Math.max(fillW, fillH)).toBeGreaterThan(0.85);
  expect(Math.min(fillW, fillH)).toBeGreaterThan(0.5);
  await page.screenshot({ path: `screenshots/phase4-layout-${info.project.name}.png` });
});

test.describe('Places drawer', () => {
  test('is closed and out of the tab order at first, opens from the button, and Esc closes it', async ({ page }) => {
    await gotoCity(page);
    await api(page);
    const btn = placesButton(page);
    await expect(btn).toHaveAttribute('aria-controls', 'places-drawer');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('navigation', { name: 'Places' })).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('navigation', { name: 'Places' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('navigation', { name: 'Places' })).toBeHidden();
    await expect(btn).toBeFocused();
  });

  test('closes when the backdrop is clicked, and when a place is chosen', async ({ page }) => {
    await gotoCity(page);
    await api(page);
    await placesButton(page).click();
    await page.mouse.click(page.viewportSize()!.width - 5, page.viewportSize()!.height - 5);
    await expect(page.getByRole('navigation', { name: 'Places' })).toBeHidden();
    await choose(page, 'cloud');
    await expect(page.getByRole('navigation', { name: 'Places' })).toBeHidden();
    await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  });

  test('is accessible with the drawer open', async ({ page }) => {
    await gotoCity(page);
    await api(page);
    await openPlaces(page);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
});
