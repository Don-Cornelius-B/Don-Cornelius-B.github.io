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
