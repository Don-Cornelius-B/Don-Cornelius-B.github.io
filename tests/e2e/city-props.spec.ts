import { expect, test, type Page } from '@playwright/test';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';
import { gotoCity } from './helpers';

const places = buildPlaces(publicContent(content));

// Needs the test-hook build: `npm run build:e2e`.
const DISTRICTS = ['cloud', 'arcade', 'stadium', 'campus', 'workshop'];
type Pick = { propMesh: boolean; propHits: number; slabHits: number } | null;

async function ready(page: Page) {
  await page.addInitScript(() => localStorage.setItem('portfolio-city-hint-seen', '1'));
  await gotoCity(page);
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 20_000 });
  await page.waitForFunction(() => !!(window as unknown as { __cityTest?: unknown }).__cityTest);
}
const api = <T,>(page: Page, expr: string, arg?: unknown) => page.evaluate(`((a) => { const t = window.__cityTest; return ${expr}; })(${JSON.stringify(arg ?? null)})`) as Promise<T>;

test('props never catch a ray: the props mesh is invisible to pointer events, the slab is not', async ({ page }) => {
  await ready(page);
  for (const id of DISTRICTS) {
    const r = await api<Pick>(page, 't.propPick(a)', id);
    expect(r, id).not.toBeNull();
    expect(r!.propHits, `${id} props mesh`).toBe(0);
    expect(r!.slabHits, `${id} slab mesh (control)`).toBeGreaterThan(0);
  }
});

test('clicking a prop goes through to what is behind it: the district, never nothing and never a prop', async ({ page }, info) => {
  await ready(page);
  const box = (await page.locator('canvas').boundingBox())!;
  for (const [district, role] of [['cloud', 'cargo'], ['cloud', 'water'], ['arcade', 'neonA'], ['campus', 'leaf']] as const) {
    const p = await api<{ x: number; y: number } | null>(page, 't.propPoint(a[0], a[1])', [district, role]);
    expect(p, `${district} ${role}`).not.toBeNull();
    await page.mouse.click(box.x + p!.x, box.y + p!.y);
    // The click goes through the prop: it selects the district's slab, or a building of that district that stands
    // in front of the spot. It is never swallowed by the prop (so never nothing).
    await expect(page, `${district} ${role}`).toHaveURL(/\?place=/);
    const place = new URL(page.url()).searchParams.get('place')!;
    const allowed = places.filter((q) => q.district === district).map((q) => q.id);
    expect(allowed, `${district} ${role} click landed on ${place}`).toContain(place);
    await page.goBack();
    await expect(page).toHaveURL(/\/city\/$/);
    await page.waitForFunction(() => !(window as unknown as { __cityTest: { gliding(): boolean } }).__cityTest.gliding());
  }
  await page.screenshot({ path: `screenshots/5c-after-clicks-${info.project.name}.png` });
});
