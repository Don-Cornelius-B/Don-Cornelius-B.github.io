import { expect, test, type Page } from '@playwright/test';
import { cityReady, gotoCity } from './helpers';

const open = (page: Page, id: string) => page.locator(`nav [data-place="${id}"]`).click();
const panelOpen = (page: Page) => page.getByRole('button', { name: 'Back to city' });

/** Starts on /resume/ so there is a real page to fall back to, then switches into the city. */
async function enterCity(page: Page) {
  await page.goto('/resume/');
  await page.getByRole('link', { name: 'Switch to Explorer' }).click();
  await expect(page).toHaveURL(/\/city\/$/);
  await cityReady(page);
}

test('closing with the button adds no history entry: Back does not reopen the panel', async ({ page }) => {
  await enterCity(page);
  await open(page, 'autoguard-loop');
  await expect(panelOpen(page)).toBeVisible();
  await panelOpen(page).click();
  await expect(page).toHaveURL(/\/city\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/resume\/$/); // left the city entirely, panel never came back
});

test('closing with Esc behaves the same', async ({ page }) => {
  await enterCity(page);
  await open(page, 'cloud');
  await page.keyboard.press('Escape');
  await expect(panelOpen(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/resume\/$/);
});

test('Back while a panel is open closes it and stays in the city', async ({ page }) => {
  await enterCity(page);
  await open(page, 'autoguard-loop');
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(panelOpen(page)).toHaveCount(0);
});

test('deep link: Back closes the panel first, and only the second Back leaves the city', async ({ page }) => {
  await page.goto('/resume/');
  await gotoCity(page, '/city/?place=smart-rental-tracking');
  await expect(panelOpen(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(panelOpen(page)).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/resume\/$/);
});

test('reloading a deep link does not stack extra entries', async ({ page }) => {
  await page.goto('/resume/');
  await gotoCity(page, '/city/?place=smart-rental-tracking');
  await expect(panelOpen(page)).toBeVisible(); // wait for hydration: reloading mid-load races the browser, not the app
  await page.reload();
  await expect(panelOpen(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/resume\/$/);
});

test('switching place inside a panel replaces the entry instead of stacking', async ({ page }) => {
  await enterCity(page);
  await open(page, 'cloud');
  await page.getByRole('main').getByRole('button', { name: 'AutoGuard-Loop' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(panelOpen(page)).toHaveCount(0);
});

test('Forward after Back reopens the panel', async ({ page }) => {
  await enterCity(page);
  await open(page, 'autoguard-loop');
  await page.goBack();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeVisible();
});

test('focus returns to the menu item after Back closes the panel', async ({ page }) => {
  await enterCity(page);
  await page.locator('nav [data-place="autoguard-loop"]').focus();
  await page.keyboard.press('Enter');
  await page.goBack();
  await expect(page.locator('nav [data-place="autoguard-loop"]')).toBeFocused();
});
