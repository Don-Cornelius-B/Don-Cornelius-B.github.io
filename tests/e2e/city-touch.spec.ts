import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';
import { gotoCity, routerIdle } from './helpers';

// Needs the test-hook build: `npm run build:e2e`. Phone project only: it has touch.
const places = buildPlaces(publicContent(content));
const blocks = places.filter((p) => p.kind !== 'district');
const districts = ['cloud', 'arcade', 'stadium', 'campus', 'workshop'];

type Api = {
  gliding(): boolean;
  camera(): { zoom: number };
  screenOf(id: string): { x: number; y: number } | null;
  slabExtent(id: string): { minX: number; maxX: number; minY: number; maxY: number } | null;
  hitBox(id: string): { w: number; h: number } | null;
};
const api = <T,>(page: Page, expr: string, arg?: unknown) => page.evaluate(`((a) => { const t = window.__cityTest; return ${expr}; })(${JSON.stringify(arg ?? null)})`) as Promise<T>;
const settle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __cityTest: Api }).__cityTest.gliding(), undefined, { timeout: 10_000 });

async function ready(page: Page, url = '/city/') {
  await gotoCity(page, url);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest);
  await settle(page);
}
const tap = async (page: Page, at: { x: number; y: number }) => {
  const box = (await page.locator('canvas').boundingBox())!;
  await page.touchscreen.tap(box.x + at.x, box.y + at.y);
};
const tipHidden = async (page: Page) => expect(await page.locator('[data-city-tooltip]').evaluate((el) => getComputedStyle(el).display)).toBe('none');

test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'touch behaviour is tested in the phone project'));

test('first tap on a building zooms its district, second tap opens the building, and no tooltip ever shows', async ({ page }, info) => {
  await ready(page);
  const overview = await api<number>(page, 't.camera().zoom');
  await tap(page, (await api<{ x: number; y: number }>(page, 't.screenOf(a)', 'autoguard-loop'))!);
  await expect(page).toHaveURL(/\?place=cloud$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  await expect.poll(() => api<number>(page, 't.camera().zoom')).toBeGreaterThan(overview * 1.3);
  await settle(page);
  await tipHidden(page);
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4d-district-tapped-${info.project.name}.png` });

  await tap(page, (await api<{ x: number; y: number }>(page, 't.screenOf(a)', 'autoguard-loop'))!);
  await expect(page).toHaveURL(/\?place=autoguard-loop$/);
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
  await tipHidden(page);
});

test('tapping a building in another district first focuses that district', async ({ page }) => {
  await ready(page);
  await tap(page, (await api<{ x: number; y: number }>(page, 't.screenOf(a)', 'eco-city-cleanup'))!);
  await expect(page).toHaveURL(/\?place=arcade$/);
});

test('every building in a focused district opens with one tap', async ({ page }) => {
  test.setTimeout(120_000);
  for (const d of districts) {
    await ready(page, `/city/?place=${d}`);
    for (const b of blocks.filter((x) => x.district === d)) {
      await tap(page, (await api<{ x: number; y: number }>(page, 't.screenOf(a)', b.id))!);
      await expect(page).toHaveURL(new RegExp(`\\?place=${b.id}$`));
      await expect(page.getByRole('button', { name: 'Back to city' })).toBeVisible();
      await routerIdle(page);
      const before = await page.evaluate(() => JSON.stringify({ i: (navigation as unknown as { currentEntry: { index: number } }).currentEntry.index, e: (navigation as unknown as { entries(): { url: string }[] }).entries().map((x) => x.url.replace(location.origin, '')), st: Object.keys(history.state ?? {}) }));
      await page.goBack(); // panel closes, back on the focused district's overview
      await expect(page, `history before back: ${before}`).toHaveURL(/\/city\/$/);
      await ready(page, `/city/?place=${d}`);
    }
  }
});

test('a focused district fills most of the phone width, and stays on screen', async ({ page }, info) => {
  const vp = page.viewportSize()!;
  for (const d of districts) {
    await ready(page, `/city/?place=${d}`);
    const e = (await api<{ minX: number; maxX: number; minY: number; maxY: number }>(page, 't.slabExtent(a)', d))!;
    expect((e.maxX - e.minX) / vp.width, `${d} width share`).toBeGreaterThan(0.85);
    expect(e.minX, d).toBeGreaterThanOrEqual(0);
    expect(e.maxX, d).toBeLessThanOrEqual(vp.width);
    expect(e.minY, d).toBeGreaterThanOrEqual(60); // below the floating top bar
    if (d === 'cloud') await page.screenshot({ path: `screenshots/phase4d-district-${info.project.name}.png` });
  }
});

test('every building has a tap area of at least 44px once its district is focused', async ({ page }) => {
  for (const d of districts) {
    await ready(page, `/city/?place=${d}`);
    for (const b of blocks.filter((x) => x.district === d)) {
      const hit = (await api<{ w: number; h: number }>(page, 't.hitBox(a)', b.id))!;
      expect(hit.h, `${b.id} tap height`).toBeGreaterThanOrEqual(43.5);
      expect(hit.w, `${b.id} tap width`).toBeGreaterThanOrEqual(43.5);
    }
  }
});

test('the switch button is short on a narrow screen but keeps its full accessible name', async ({ page }) => {
  await ready(page);
  const link = page.getByRole('link', { name: 'Switch to Recruiter view' });
  await expect(link).toBeVisible();
  expect(await link.innerText()).toBe('Recruiter view'); // the visible text; the long label is display:none
  await page.goto('/resume/');
  const back = page.getByRole('link', { name: 'Switch to Explorer' });
  await expect(back).toBeVisible();
  expect(await back.innerText()).toBe('Explorer');
});
