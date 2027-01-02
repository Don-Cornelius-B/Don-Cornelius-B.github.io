import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { choose, gotoCity, openPlaces } from './helpers';

// The Japanese city sample (/city/?look=illustrated). Needs `npm run build:e2e`.
type View = { u: number; v: number; zoom: number };
type Api = { view(): View; gliding(): boolean; drawCalls(): number; screenOf(i: number): { x: number; y: number } | null };
const LOOK = '/city/?look=illustrated';

async function ready(page: Page, url = LOOK) {
  // CI and local tests draw this dense city in software, which is slow at full desktop size: use a smaller window.
  if (page.viewportSize()!.width > 900) await page.setViewportSize({ width: 960, height: 600 });
  await page.addInitScript(() => localStorage.setItem('portfolio-city-hint-seen', '1'));
  await gotoCity(page, url);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => !!(window as unknown as { __sample?: Api }).__sample, undefined, { timeout: 60_000 });
  await settle(page);
}
const view = (page: Page) => page.evaluate(() => (window as unknown as { __sample: Api }).__sample.view());
const at = async (page: Page, i: number) => (await page.evaluate((n) => (window as unknown as { __sample: Api }).__sample.screenOf(n), i))!;
const settle = async (page: Page) => {
  await page.waitForTimeout(150);
  await page.waitForFunction(() => !(window as unknown as { __sample: Api }).__sample.gliding(), undefined, { timeout: 30_000 });
};
const place = (page: Page) => new URL(page.url()).searchParams.get('place');
/** A real mouse drag, or real touch events in the phone project. */
async function drag(page: Page, mobile: boolean, from: [number, number], by: [number, number]) {
  const to: [number, number] = [from[0] + by[0], from[1] + by[1]];
  if (!mobile) {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 3 });
    await page.mouse.up();
  } else {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: [number, number]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    await send('touchStart', from);
    for (let i = 1; i <= 3; i++) await send('touchMove', [from[0] + (by[0] * i) / 3, from[1] + (by[1] * i) / 3]);
    await send('touchEnd');
    await cdp.detach();
  }
  await page.waitForTimeout(200);
}
const press = async (page: Page, mobile: boolean, p: { x: number; y: number }) => (mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));

test.describe.configure({ timeout: 120_000 });

test('loads without errors and stays within the draw-call budget', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await ready(page);
  const calls = await page.evaluate(() => (window as unknown as { __sample: Api }).__sample.drawCalls());
  expect(calls).toBeGreaterThan(5);
  expect(calls).toBeLessThan(100);
  expect(errors).toEqual([]);
});

test('dragging pans, never selects, and is clamped to the city', async ({ page, isMobile }) => {
  await ready(page);
  const start = await view(page);
  const y = page.viewportSize()!.height - 120;
  await drag(page, !!isMobile, [120, y], [150, -80]);
  const moved = await view(page);
  expect(moved.u).toBeLessThan(start.u - 1);
  expect(moved.v).toBeLessThan(start.v - 1);
  // a drag that starts on a project does not open it
  await drag(page, !!isMobile, [(await at(page, 3)).x, (await at(page, 3)).y], [-90, 60]);
  expect(place(page)).toBeNull();
  for (let i = 0; i < (isMobile ? 7 : 3); i++) await drag(page, !!isMobile, [20, page.viewportSize()!.height - 20], [isMobile ? 340 : 900, -(page.viewportSize()!.height - 60)]);
  const far = await view(page);
  expect(far.u).toBeGreaterThanOrEqual(-22.001);
  expect(far.v).toBeGreaterThanOrEqual(-16.001);
});

test('Back to city returns to where you had panned, not to the opening view', async ({ page, isMobile }) => {
  await ready(page);
  const home = await view(page);
  await drag(page, !!isMobile, [120, page.viewportSize()!.height - 120], [110, -60]);
  const panned = await view(page);
  expect(Math.abs(panned.u - home.u)).toBeGreaterThan(1);
  await press(page, !!isMobile, await at(page, 3));
  await expect(page).toHaveURL(/place=/);
  await settle(page);
  expect((await view(page)).zoom).toBeGreaterThan(panned.zoom * 1.5);
  await page.getByRole('button', { name: 'Back to city' }).click();
  await expect(page).not.toHaveURL(/place=/);
  await expect.poll(async () => Math.abs((await view(page)).zoom - panned.zoom), { timeout: 30_000 }).toBeLessThan(0.05);
  await settle(page);
  const back = await view(page);
  expect(back.u).toBeCloseTo(panned.u, 1);
  expect(back.v).toBeCloseTo(panned.v, 1);
});

test('panning while zoomed in is not remembered; Esc also returns to the earlier spot', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'on phones the panel covers the map while zoomed in');
  await ready(page);
  await drag(page, false, [300, 450], [120, 40]);
  const panned = await view(page);
  await choose(page, 'autoguard-loop');
  await settle(page);
  await drag(page, false, [300, 450], [-200, -100]);
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/place=/);
  await expect.poll(async () => Math.abs((await view(page)).u - panned.u), { timeout: 30_000 }).toBeLessThan(0.05);
  await expect.poll(async () => Math.abs((await view(page)).v - panned.v), { timeout: 30_000 }).toBeLessThan(0.05);
});

test('click or tap a project, and Places, open panels; filler buildings do nothing', async ({ page, isMobile }) => {
  await ready(page);
  await press(page, !!isMobile, { x: 30, y: page.viewportSize()!.height - 40 });
  await page.waitForTimeout(400);
  expect(place(page)).toBeNull();
  await press(page, !!isMobile, await at(page, 3));
  await expect(page).toHaveURL(/place=doc-qa-rag-agent/);
  await expect(page).toHaveURL(/look=illustrated/);
  await page.getByRole('button', { name: 'Back to city' }).click();
  await expect(page).not.toHaveURL(/place=/);
  await choose(page, 'autoguard-loop');
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to city' }).click();
  await choose(page, 'cloud');
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to city' }).click();
  await choose(page, 'arcade'); // not built in the sample: its list panel
  await expect(page.getByRole('button', { name: 'Eco-City Cleanup' })).toBeVisible();
});

test('arrow keys pan', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'keyboard');
  await ready(page);
  const a = await view(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  const b = await view(page);
  expect(b.u).toBeGreaterThan(a.u);
  expect(b.v).toBeGreaterThan(a.v);
});

test('no serious accessibility violations, drawer open', async ({ page }) => {
  await ready(page);
  await openPlaces(page);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});

test('a loading screen with progress and a Recruiter view link shows before any JavaScript bundle arrives', async ({ page }) => {
  await page.route('**/_next/**/*.js', (route) => route.abort());
  await page.goto(LOOK);
  await expect(page.getByRole('status')).toHaveText('Loading the city…');
  await expect(page.locator('#sample-loading-bar')).toBeVisible();
  await page.locator('#sample-loading a', { hasText: 'Recruiter view' }).click();
  await expect(page).toHaveURL(/\/resume\/$/);
  expect(await page.evaluate(() => localStorage.getItem('portfolio-mode'))).toBe('recruiter');
});

test('the loading screen counts up and goes away once the city is drawn; plain /city/ never shows it', async ({ page }) => {
  await ready(page);
  await expect(page.locator('#sample-loading')).toBeHidden();
  await gotoCity(page);
  await expect(page.locator('#sample-loading')).toBeHidden();
});

test('plain /city/ is still the current city', async ({ page }) => {
  await gotoCity(page);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 30_000 });
  expect(await page.evaluate(() => '__sample' in window)).toBe(false);
  expect(await page.evaluate(() => '__cityTest' in window)).toBe(true);
});
