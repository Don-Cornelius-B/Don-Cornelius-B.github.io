import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test.describe('recruiter page (JavaScript disabled)', () => {
  test.use({ javaScriptEnabled: false });

  test('renders in order with clean content and links', async ({ page, request }, info) => {
    await page.goto('/resume/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Don Cornelius B');

    const headings = await page.getByRole('heading', { level: 2 }).allInnerTexts();
    expect(headings.map((h) => h.toLowerCase())).toEqual(['projects', 'skills', 'achievements', 'education', 'contact']);

    const text = await page.locator('body').innerText();
    expect(text).not.toContain('TODO(Don)');
    expect(text).not.toMatch(/\+?\d[\d\s-]{8,}\d/);
    await expect(page.getByRole('heading', { name: 'Game development' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Portfolio v2 (this site)' })).toHaveCount(0);

    // No empty, hash-only, javascript: or non-https external links.
    for (const a of await page.locator('main a').all()) {
      const href = (await a.getAttribute('href')) ?? '';
      expect(href, 'link href').toMatch(/^(https:\/\/|mailto:|\/Don_Cornelius_B_Resume\.pdf$|\/city\/$)/);
      expect((await a.innerText()).trim().length, `link text for ${href}`).toBeGreaterThan(0);
    }

    const download = page.getByRole('link', { name: /download resume/i });
    await expect(download).toHaveAttribute('href', '/Don_Cornelius_B_Resume.pdf');
    expect((await request.get('/Don_Cornelius_B_Resume.pdf')).status()).toBe(200);

    // No horizontal scroll.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    mkdirSync('screenshots', { recursive: true });
    await page.screenshot({ path: `screenshots/phase2-resume-${info.project.name}.png`, fullPage: true });
  });

  test('prints cleanly', async ({ page }, info) => {
    await page.goto('/resume/');
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('link', { name: /download resume/i })).toBeHidden();
    if (info.project.name === 'desktop') {
      mkdirSync('screenshots', { recursive: true });
      await page.pdf({ path: 'screenshots/phase2-resume-print.pdf', format: 'A4' });
    }
  });
});

test('no serious accessibility violations', async ({ page }) => {
  await page.goto('/resume/');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
