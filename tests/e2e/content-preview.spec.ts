import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test('content preview shows TODOs, AutoGuard-Loop, and no phone number', async ({ page }, info) => {
  await page.goto('/content-preview/');
  await expect(page.getByRole('heading', { name: 'AutoGuard-Loop' })).toContainText('in-progress');
  await expect(page.locator('mark').first()).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/phase1-${info.project.name}.png`, fullPage: true });
});
