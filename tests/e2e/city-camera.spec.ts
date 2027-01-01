import { expect, test, type Page } from '@playwright/test';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';
import { mkdirSync } from 'node:fs';
import { choose, gotoCity } from './helpers';

// Needs the test-hook build: `npm run build:e2e`.
const places = buildPlaces(publicContent(content));
const buildings = places.filter((p) => p.kind !== 'district');

type Cam = { zoom: number; position: number[]; quaternion: number[] };
type Api = {
  gliding(): boolean;
  camera(): Cam;
  screenOf(id: string): { x: number; y: number } | null;
  slabScreen(id: string): { x: number; y: number } | null;
  lift(id: string): number;
  drawCalls(): number;
  isEmpty(x: number, y: number): boolean;
};
const call = <T,>(page: Page, fn: (a: Api) => T) => page.evaluate(`(${fn.toString()})(window.__cityTest)`) as Promise<T>;

async function ready(page: Page, url = '/city/') {
  await gotoCity(page, url);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest);
  await settle(page);
}
const settle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __cityTest: Api }).__cityTest.gliding(), undefined, { timeout: 10_000 });
const cam = (page: Page) => call(page, (a) => a.camera());
const click = async (page: Page, at: { x: number; y: number }) => {
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + at.x, box.y + at.y);
};
const blockPos = (page: Page, id: string) => page.evaluate((i) => (window as unknown as { __cityTest: Api }).__cityTest.screenOf(i), id);
const slabPos = (page: Page, id: string) => page.evaluate((i) => (window as unknown as { __cityTest: Api }).__cityTest.slabScreen(i), id);
const near = (a: number[], b: number[], eps = 1e-6) => a.every((v, i) => Math.abs(v - b[i]!) < eps);

test('clicking a district glides in; Esc and Back to city glide out; the camera never rotates', async ({ page }, info) => {
  await ready(page);
  const overview = await cam(page);
  await click(page, (await slabPos(page, 'cloud'))!);
  await expect(page).toHaveURL(/\?place=cloud$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  await expect.poll(async () => (await cam(page)).zoom).toBeGreaterThan(overview.zoom * 1.3);
  await settle(page);
  const inDistrict = await cam(page);
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4c-district-${info.project.name}.png` });
  expect(near(inDistrict.quaternion, overview.quaternion, 1e-5)).toBe(true); // same angle: no free rotate
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/city\/$/);
  await expect.poll(async () => Math.abs((await cam(page)).zoom - overview.zoom) / overview.zoom, { timeout: 5000 }).toBeLessThan(0.01);
  await settle(page);

  await click(page, (await slabPos(page, 'arcade'))!);
  await expect(page.getByRole('heading', { level: 2, name: 'Arcade Quarter' })).toBeVisible();
  await settle(page);
  await page.getByRole('button', { name: 'Back to city' }).click();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect.poll(async () => Math.abs((await cam(page)).zoom - overview.zoom) / overview.zoom, { timeout: 5000 }).toBeLessThan(0.01);
});

test('every building opens its panel when clicked, lifts, and drops again on Back', async ({ page }) => {
  test.setTimeout(180_000); // 15 buildings, each with two 0.9s glides
  await ready(page);
  const overview = await cam(page);
  for (const b of buildings) {
    await click(page, (await blockPos(page, b.id))!);
    await expect(page).toHaveURL(new RegExp(`\\?place=${b.id}$`));
    await expect(page.getByRole('heading', { level: 2, name: b.title })).toBeVisible();
    await settle(page);
    expect(await page.evaluate((i) => (window as unknown as { __cityTest: Api }).__cityTest.lift(i), b.id), b.id).toBeGreaterThan(0.3);
    await page.getByRole('button', { name: 'Back to city' }).click();
    await expect(page).toHaveURL(/\/city\/$/);
    await expect.poll(async () => Math.abs((await cam(page)).zoom - overview.zoom) / overview.zoom, { timeout: 5000 }).toBeLessThan(0.01);
    await settle(page);
    await expect.poll(() => page.evaluate((i) => (window as unknown as { __cityTest: Api }).__cityTest.lift(i), b.id)).toBeLessThan(0.02);
  }
});

test('on desktop the opened building stays visible beside the panel', async ({ page, isMobile }, info) => {
  test.skip(!!isMobile, 'on phones the panel fills the screen');
  await ready(page);
  const vp = page.viewportSize()!;
  await click(page, (await blockPos(page, 'smart-rental-tracking'))!);
  await expect(page.getByRole('heading', { level: 2, name: 'Smart Rental Tracking System' })).toBeVisible();
  await settle(page);
  await page.screenshot({ path: `screenshots/phase4c-building-${info.project.name}.png` });
  const siblings = buildings.filter((b) => b.district === 'cloud');
  for (const b of siblings) {
    const p = (await blockPos(page, b.id))!;
    expect(p.x, b.id).toBeGreaterThan(0);
    expect(p.x, b.id).toBeLessThan(vp.width - 26 * 16 - 16); // left of the 26rem panel
  }
});

test('clicking empty space returns to the overview (desktop)', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'on phones the panel covers the scene');
  await ready(page);
  await click(page, (await blockPos(page, 'autoguard-loop'))!);
  await expect(page.getByRole('button', { name: 'Back to city' })).toBeVisible();
  await settle(page);
  // Find a pixel with nothing under it, left of the panel and below the top bar.
  const vp = page.viewportSize()!;
  const spot = await page.evaluate(
    ({ w, h }) => {
      const api = (window as unknown as { __cityTest: Api }).__cityTest;
      for (let y = h - 20; y > 90; y -= 24) for (let x = 20; x < w - 26 * 16 - 40; x += 24) if (api.isEmpty(x, y)) return { x, y };
      return null;
    },
    { w: vp.width, h: vp.height },
  );
  expect(spot).not.toBeNull();
  await click(page, spot!);
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(page.getByRole('button', { name: 'Back to city' })).toHaveCount(0);
});

test('choosing from the Places drawer glides the camera too', async ({ page }) => {
  await ready(page);
  const overview = await cam(page);
  await choose(page, 'eco-city-cleanup');
  await expect.poll(async () => (await cam(page)).zoom).toBeGreaterThan(overview.zoom * 1.3);
  await settle(page);
  expect(await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.lift('eco-city-cleanup'))).toBeGreaterThan(0.3);
});

test('a deep link loads already framed on its district, with no glide', async ({ page }) => {
  await ready(page);
  const overview = await cam(page);
  await ready(page, '/city/?place=eco-city-cleanup');
  expect((await cam(page)).zoom).toBeGreaterThan(overview.zoom * 1.3);
});

test('reduced motion: the camera and lift snap instead of gliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  const overview = await cam(page);
  await choose(page, 'autoguard-loop');
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
  // Never in a glide, and the framing is already final.
  expect(await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.gliding())).toBe(false);
  await expect.poll(async () => (await cam(page)).zoom).toBeGreaterThan(overview.zoom * 1.3);
  expect(await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.lift('autoguard-loop'))).toBeGreaterThan(0.3);
});

test('stays inside the draw-call budget while a building is open', async ({ page }) => {
  await ready(page, '/city/?place=autoguard-loop');
  await settle(page);
  const calls = await page.evaluate(() => (window as unknown as { __cityTest: Api }).__cityTest.drawCalls());
  expect(calls).toBeLessThan(100);
});
