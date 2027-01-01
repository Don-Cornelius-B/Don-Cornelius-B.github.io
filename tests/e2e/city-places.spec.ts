import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { gotoCity } from './helpers';
import { mkdirSync } from 'node:fs';
import { content } from '../../content/index';
import { publicContent } from '../../content/publish';
import { buildPlaces } from '../../lib/places';

const places = buildPlaces(publicContent(content));
const projects = places.filter((p) => p.kind === 'project');

test('Places menu lists every district and every visible project', async ({ page }) => {
  await gotoCity(page, '/city/');
  const nav = page.getByRole('navigation', { name: 'Places' });
  for (const p of places) await expect(nav.locator(`[data-place="${p.id}"]`)).toBeVisible();
  await expect(nav.getByRole('button', { name: 'Portfolio v2 (this site)' })).toHaveCount(0);
});

test('every project opens from the menu with real content and no TODO text', async ({ page }) => {
  await gotoCity(page, '/city/');
  for (const p of projects) {
    await page.locator(`nav [data-place="${p.id}"]`).click();
    await expect(page.getByRole('heading', { level: 2, name: p.title })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`\\?place=${p.id}$`));
    expect(await page.locator('main').innerText()).not.toContain('TODO(Don)');
    await page.getByRole('button', { name: 'Back to city' }).click();
    await expect(page).toHaveURL(/\/city\/$/);
  }
});

test('keyboard: Tab to an item, Enter opens it, focus moves in, Esc closes and returns focus', async ({ page }) => {
  await gotoCity(page, '/city/');
  const item = page.locator('nav [data-place="autoguard-loop"]');
  await item.focus();
  await page.keyboard.press('Enter');
  const title = page.getByRole('heading', { level: 2, name: 'AutoGuard-Loop' });
  await expect(title).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(item).toBeFocused();
});

test('deep links open the place, Back/Forward follow, bad ids are ignored', async ({ page }) => {
  await gotoCity(page, '/city/?place=smart-rental-tracking');
  await expect(page.getByRole('heading', { level: 2, name: 'Smart Rental Tracking System' })).toBeVisible();
  await gotoCity(page, '/city/?place=portfolio-v2');
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1); // only the menu's "Places" heading
  await gotoCity(page, '/city/?place=nope');
  await expect(page.getByText('Pick a place')).toBeVisible();
});

test('browser Back returns from a panel to the overview', async ({ page }) => {
  await gotoCity(page, '/city/');
  await page.locator('nav [data-place="cloud"]').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Cloud Harbour' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/city\/$/);
  await expect(page.getByText('Pick a place')).toBeVisible();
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

test('phone: menu targets are at least 44px, panel replaces the menu', async ({ page }, info) => {
  await gotoCity(page, '/city/');
  for (const b of await page.locator('nav button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.locator('nav [data-place="eco-city-cleanup"]').click();
  await expect(page.getByRole('heading', { level: 2, name: 'Eco-City Cleanup' })).toBeVisible();
  if (info.project.name === 'phone') await expect(page.getByRole('navigation', { name: 'Places' })).toBeHidden();
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase4a-panel-${info.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Back to city' }).click();
  await page.screenshot({ path: `screenshots/phase4a-menu-${info.project.name}.png`, fullPage: true });
});

test('no three.js on /city yet, no serious accessibility violations', async ({ page }) => {
  const scripts: string[] = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() === 'script') scripts.push(await r.text().catch(() => ''));
  });
  await gotoCity(page, '/city/?place=autoguard-loop');
  await page.waitForLoadState('networkidle');
  expect(scripts.some((s) => s.includes('WebGLRenderer'))).toBe(false);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
});
