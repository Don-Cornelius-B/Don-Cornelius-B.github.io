import { expect, type Locator, type Page } from '@playwright/test';

/** Waits until the city shell has hydrated, so clicks on its buttons are not lost. */
export const cityReady = (page: Page) => expect(page.locator('[data-city-ready]')).toHaveCount(1);

export async function gotoCity(page: Page, url = '/city/') {
  await page.goto(url);
  await cityReady(page);
}

export const placesButton = (page: Page) => page.getByRole('button', { name: 'Places', exact: true });

/** With WebGL the Places list lives in a drawer: open it. Without WebGL the list is already open. */
export async function openPlaces(page: Page) {
  const btn = placesButton(page);
  if ((await btn.count()) > 0 && (await btn.getAttribute('aria-expanded')) === 'false') await btn.click();
  await expect(page.getByRole('navigation', { name: 'Places' })).toBeVisible();
}

export const placeItem = (page: Page, id: string): Locator => page.locator(`nav [data-place="${id}"]`);

/** Opens the list if needed and chooses a place. */
export async function choose(page: Page, id: string) {
  await openPlaces(page);
  await placeItem(page, id).click();
}

/**
 * Lets Next's router finish re-stamping the current history entry after our pushState/replaceState
 * (it does so in a later React transition). Pressing Back within a few milliseconds of a click can make
 * Next write the stale URL onto the entry we just went back to. Real users can't press Back that fast,
 * so tests wait a moment instead of racing it.
 */
export const routerIdle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 120)))));

export type Hsl = { h: number; s: number; l: number };

/** Colour of one rendered pixel (CSS px coordinates, origin top-left of the viewport). */
export async function pixelHsl(page: Page, x: number, y: number): Promise<Hsl> {
  const png = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } });
  const [r, g, b] = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, png.toString('base64'));
  const [R, G, B] = [r! / 255, g! / 255, b! / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === R ? (((G - B) / d) % 6) / 6 : max === G ? ((B - R) / d + 2) / 6 : ((R - G) / d + 4) / 6;
  return { h: (h + 1) % 1, s, l };
}

/** Colours of many rendered pixels from ONE screenshot (CSS px coordinates). */
export async function pixelsHsl(page: Page, points: { x: number; y: number }[]): Promise<Hsl[]> {
  const png = await page.screenshot();
  const rgb = await page.evaluate(
    async ([b64, pts]) => {
      const bytes = Uint8Array.from(atob(b64 as string), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const scale = bmp.width / innerWidth;
      const c = document.createElement('canvas');
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0);
      return (pts as { x: number; y: number }[]).map((p) => Array.from(ctx.getImageData(Math.round(p.x * scale), Math.round(p.y * scale), 1, 1).data.slice(0, 3)));
    },
    [png.toString('base64'), points] as const,
  );
  return rgb.map(([r, g, b]) => {
    const [R, G, B] = [r! / 255, g! / 255, b! / 255];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    const h = d === 0 ? 0 : max === R ? (((G - B) / d) % 6) / 6 : max === G ? ((B - R) / d + 2) / 6 : ((R - G) / d + 4) / 6;
    return { h: (h + 1) % 1, s, l };
  });
}
