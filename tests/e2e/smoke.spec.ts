import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test('home renders and has no console errors', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Tailwind actually loaded: the body-level main has a dark background.
  const bg = await page.locator('main').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase0-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
