import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { choose, gotoCity, openPlaces, placeItem } from './helpers';

// Needs the test-hook build: `npm run build:e2e`.
// Headless Chromium draws with a software GL renderer, so frame times here are a rough guide (they are
// usually WORSE than a real phone GPU). CPU throttling adds the slow phone CPU on top.
type Api = { gliding(): boolean; camera(): { zoom: number }; drawCalls(): number; frames(): number; dpr(): number; loseContext(): boolean };
const ready = async (page: Page, url = '/city/') => {
  await gotoCity(page, url);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: Api }).__cityTest);
  await settle(page);
};
const settle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __cityTest: Api }).__cityTest.gliding(), undefined, { timeout: 15_000 });
const api = <T,>(page: Page, expr: string) => page.evaluate(`(() => { const t = window.__cityTest; return ${expr}; })()`) as Promise<T>;
const throttle = async (page: Page, rate: number) => (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate });

const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))]!;

/**
 * Runs `action` (which starts a camera glide) and samples every animation frame. Only frames that fall
 * inside the glide count: each one records the gap since the previous frame and whether the scene
 * actually drew a new frame (three.js render count went up).
 */
async function measureGlide(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const w = window as unknown as { __s: { gap: number; drew: boolean }[]; __stop: boolean };
    const t = () => (window as unknown as { __cityTest: Api }).__cityTest;
    w.__s = [];
    w.__stop = false;
    let last = performance.now();
    let lastFrames = t().frames();
    const tick = (now: number) => {
      const f = t().frames();
      if (t().gliding()) w.__s.push({ gap: now - last, drew: f > lastFrames });
      last = now;
      lastFrames = f;
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await action();
  await settle(page);
  await page.waitForTimeout(100);
  return page.evaluate(() => {
    const w = window as unknown as { __s: { gap: number; drew: boolean }[]; __stop: boolean };
    w.__stop = true;
    return w.__s;
  });
}

for (const rate of [1, 4, 6]) {
  test(`camera glide frame times at ${rate}x CPU slowdown`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await ready(page);
    await throttle(page, rate);
    await openPlaces(page);
    const run1 = await measureGlide(page, () => placeItem(page, 'arcade').click());
    await page.getByRole('button', { name: 'Back to city' }).click();
    await settle(page);
    await openPlaces(page);
    const run2 = await measureGlide(page, () => placeItem(page, 'smart-rental-tracking').click());
    const samples = [...run1, ...run2];
    const gaps = samples.map((x) => x.gap);
    const summary = {
      project: info.project.name,
      cpuSlowdown: rate,
      glideFrames: samples.length,
      drawnShare: +(samples.filter((x) => x.drew).length / samples.length).toFixed(2),
      medianMs: +pct(gaps, 50).toFixed(1),
      p95Ms: +pct(gaps, 95).toFixed(1),
      maxMs: +Math.max(...gaps).toFixed(1),
      over50ms: gaps.filter((g) => g > 50).length,
    };
    console.log('GLIDE', JSON.stringify(summary));
    info.annotations.push({ type: 'glide', description: JSON.stringify(summary) });
    // Generous bounds: catch a glide that stalls, not the speed of the GPU of whatever runs the tests.
    expect(samples.length).toBeGreaterThan(3); // a slow machine draws fewer frames in the same 0.9s glide
    expect(samples.filter((x) => x.drew).length / samples.length).toBeGreaterThan(0.8); // the glide draws (nearly) every frame
    expect(pct(gaps, 50)).toBeLessThan(rate === 1 ? 150 : 400); // very loose: tests run in parallel on a software renderer
    expect(Math.max(...gaps)).toBeLessThan(2500);
  });
}

test('draw calls stay under 100 in every state', async ({ page }) => {
  await ready(page);
  const calls = async () => api<number>(page, 't.drawCalls()');
  const seen: Record<string, number> = { overview: await calls() };
  await choose(page, 'cloud');
  await settle(page);
  seen.district = await calls();
  await choose(page, 'autoguard-loop');
  await settle(page);
  seen.building = await calls();
  await page.getByRole('button', { name: 'Back to city' }).click();
  await settle(page);
  await openPlaces(page);
  await placeItem(page, 'arcade').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  seen.preview = await calls();
  console.log('DRAWCALLS', JSON.stringify(seen));
  for (const [state, n] of Object.entries(seen)) expect(n, state).toBeLessThan(100);
  for (const [state, n] of Object.entries(seen)) expect(n, state).toBeGreaterThan(5);
  // One merged mesh per building plus one props mesh per district: 21 (Phase 4) + 5. A bigger jump means something was split.
  expect(seen.overview!, 'overview draw calls: Phase 4 baseline 21, plus 5 props meshes').toBeLessThanOrEqual(27);
});

test('rendering is on demand: no frames are drawn while nothing changes', async ({ page }) => {
  await ready(page);
  const a = await api<number>(page, 't.frames()');
  await page.waitForTimeout(1500);
  const b = await api<number>(page, 't.frames()');
  expect(b - a).toBeLessThanOrEqual(1); // idle = no rendering, so no battery drain
});

test('pixel ratio is capped (2 on desktop, 1.5 on touch phones)', async ({ page, isMobile }) => {
  await ready(page);
  const dpr = await api<number>(page, 't.dpr()');
  expect(dpr).toBeLessThanOrEqual(isMobile ? 1.5 : 2);
});

test('if the WebGL context is lost the city falls back to the list, with a notice', async ({ page }) => {
  await ready(page);
  expect(await api<boolean>(page, 't.loseContext()')).toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'WebGL' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await placeItem(page, 'autoguard-loop').click();
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
});

test('hiding the tab and coming back leaves the scene working', async ({ page }, info) => {
  await ready(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const before = await api<number>(page, 't.camera().zoom');
  await choose(page, 'eco-city-cleanup');
  await expect.poll(() => api<number>(page, 't.camera().zoom')).toBeGreaterThan(before * 1.3);
  expect(errors).toEqual([]);
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4e-after-visibility-${info.project.name}.png` });
});

test('final screenshots: overview, district, building, drawer', async ({ page }, info) => {
  await ready(page);
  // SHOTS=5a-after (etc.) names the files, so before/after sets can sit side by side.
  const prefix = process.env.SHOTS ?? 'phase4e';
  const shot = (name: string) => page.screenshot({ path: `screenshots/${prefix}-${name}-${info.project.name}.png` });
  mkdirSync('screenshots', { recursive: true });
  await shot('overview');
  await openPlaces(page);
  await shot('drawer');
  await placeItem(page, 'cloud').click();
  await settle(page);
  await page.waitForTimeout(400);
  await shot('district');
  await choose(page, 'autoguard-loop');
  await settle(page);
  await page.waitForTimeout(400);
  await shot('building');
  await page.getByRole('button', { name: 'Back to city' }).click();
  await settle(page);
  await choose(page, 'arcade');
  await settle(page);
  await page.waitForTimeout(400);
  await shot('district-arcade');
});
