import { expect, type Page } from '@playwright/test';

/** Waits until the city shell has hydrated, so clicks on its buttons are not lost. */
export const cityReady = (page: Page) => expect(page.locator('[data-city-ready]')).toHaveCount(1);

export async function gotoCity(page: Page, url = '/city/') {
  await page.goto(url);
  await cityReady(page);
}
