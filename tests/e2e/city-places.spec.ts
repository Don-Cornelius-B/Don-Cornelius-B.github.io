import { expect, test } from '@playwright/test';
import { choose, gotoCity, openPlaces, placeItem, placesButton } from './helpers';
import { mkdirSync } from 'node:fs';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';

const places = buildPlaces(publicContent(content));
const projects = places.filter((p) => p.kind === 'project');

test('Places menu lists every district and every visible project', async ({ page }) => {
  await gotoCity(page, '/city/');
  await openPlaces(page);
  const nav = page.getByRole('navigation', { name: 'Places' });
  for (const p of places) await expect(nav.locator(`[data-place="${p.id}"]`)).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Portfolio v2 (this site)' })).toHaveCount(0);
});

test('every project opens from the menu with real content and no TODO text', async ({ page }) => {
  await gotoCity(page, '/city/');
  for (const p of projects) {
    await choose(page, p.id);
    await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`\\?place=${p.id}$`));
    expect(await page.locator('main').innerText()).not.toContain('TODO(Don)');
    await page.getByRole('button', { name: 'Back to city' }).click();
    await expect(page).toHaveURL(/\/city\/$/);
  }
});

test('keyboard: open Places, Enter on an item, focus moves into the panel, Esc closes and focus returns to Places', async ({ page }) => {
  await gotoCity(page, '/city/');
  await placesButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(placesButton(page)).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab'); // first item in the drawer follows the button in tab order
  await expect(page.locator('nav [data-place]').first()).toBeFocused();
  await placeItem(page, 'autoguard-loop').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' })).toBeFocused();
  await expect(placesButton(page)).toHaveAttribute('aria-expanded', 'false'); // choosing closes the drawer
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(placesButton(page)).toBeFocused();
});

test('deep links open the place, Back/Forward follow, bad ids are ignored', async ({ page }) => {
  await gotoCity(page, '/city/?place=smart-rental-tracking');
  await expect(page.getByRole('heading', { level: 2, name: 'Smart Rental Tracking System' })).toBeVisible();
  await gotoCity(page, '/city/?place=portfolio-v2');
  await expect(page.getByRole('button', { name: 'Back to city' })).toHaveCount(0);
  await gotoCity(page, '/city/?place=nope');
  await expect(page.getByRole('button', { name: 'Back to city' })).toHaveCount(0);
});

test('browser Back returns from a panel to the overview', async ({ page }) => {
  await gotoCity(page, '/city/');
  await choose(page, 'cloud');
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(page.getByRole('button', { name: 'Back to city' })).toHaveCount(0);
});

test('awards link to their project, and About shows the profile without a phone number', async ({ page }) => {
  await gotoCity(page, '/city/?place=gmu-challengex');
  await page.getByRole('button', { name: /Open project/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: /SOLARIS/ })).toBeVisible();
  await gotoCity(page, '/city/?place=about');
  const text = await page.locator('main').innerText();
  expect(text).toContain('Don Cornelius B');
  expect(text).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
  expect(text).not.toContain('TODO(Don)');
});

test('menu targets are at least 44px, and the panel fills the phone screen', async ({ page }, info) => {
  await gotoCity(page, '/city/');
  await openPlaces(page);
  for (const b of await page.locator('nav button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await placeItem(page, 'eco-city-cleanup').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Eco-City Cleanup' })).toBeVisible();
  const vp = page.viewportSize()!;
  const panel = (await page.getByRole('region', { name: 'Eco-City Cleanup' }).boundingBox())!;
  if (info.project.name === 'phone') {
    expect(panel.width).toBeGreaterThanOrEqual(vp.width - 1);
    expect(panel.height).toBeGreaterThanOrEqual(vp.height - 1);
  }
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4-panel-${info.project.name}.png` });
  await page.getByRole('button', { name: 'Back to city' }).click();
});
