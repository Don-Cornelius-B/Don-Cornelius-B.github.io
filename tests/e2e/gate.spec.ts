import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const KEY = 'portfolio-mode';
const stored = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const noWebGL = (page: Page) =>
  page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype as unknown as { getContext: (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown };
    const orig = proto.getContext;
    proto.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : orig.call(this, type, ...rest);
    };
  });
const shot = async (page: Page, name: string) => {
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
};

test.describe('gate', () => {
  test('first visit shows the gate, loads no three.js, big tap targets', async ({ page }, info) => {
    const scripts: string[] = [];
    page.on('response', async (r) => {
      if (r.request().resourceType() === 'script') scripts.push(await r.text().catch(() => ''));
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Here to hire, or here to explore?');
    await expect(page.getByText('Don Cornelius B', { exact: true })).toBeVisible();
    await expect(page.getByText('Cloud, DevOps & AI Engineering', { exact: true })).toBeVisible();
    for (const name of ["I'm recruiting", 'Let me explore']) {
      const box = await page.getByRole('link', { name }).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    await page.waitForLoadState('networkidle');
    expect(scripts.some((s) => s.includes('WebGLRenderer'))).toBe(false);
    await shot(page, `phase3-gate-${info.project.name}`);
  });

  test('recruiting saves the choice and a return visit goes to /resume', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: "I'm recruiting" }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    expect(await stored(page)).toBe('recruiter');
    await page.goto('/');
    await expect(page).toHaveURL(/\/resume\/$/);
  });

  test('exploring saves the choice and a return visit goes to /city', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Let me explore' }).click();
    await expect(page).toHaveURL(/\/city\/$/);
    expect(await stored(page)).toBe('explorer');
    await page.goto('/');
    await expect(page).toHaveURL(/\/city\/$/);
  });

  test('the redirect replaces the gate in history, so Back does not loop', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, 'recruiter'), KEY);
    await page.goto('/');
    await expect(page).toHaveURL(/\/resume\/$/);
    await page.goBack();
    await expect(page).toHaveURL('about:blank');
  });

  test('an invalid saved value is ignored', async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, 'nonsense'), KEY);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('works when localStorage throws', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } }));
    await page.goto('/');
    await page.getByRole('link', { name: "I'm recruiting" }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    expect(errors).toEqual([]);
  });

  test('no WebGL: Explore explains why and offers /resume', async ({ page }) => {
    await noWebGL(page);
    await page.goto('/');
    await page.getByRole('link', { name: 'Let me explore' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('status')).toContainText('WebGL');
    await expect(page.getByRole('link', { name: /recruiter page instead/i })).toHaveAttribute('href', '/resume/');
    expect(await stored(page)).toBeNull();
  });

  test('no WebGL with saved explorer stays on the gate and explains', async ({ page }) => {
    await noWebGL(page);
    await page.addInitScript((k) => localStorage.setItem(k, 'explorer'), KEY);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('WebGL');
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('links still work', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('link', { name: 'Let me explore' }).click();
      await expect(page).toHaveURL(/\/city\/$/);
    });
  });
});

test.describe('switching and direct visits', () => {
  test('switch on /resume goes to the city and updates the saved choice', async ({ page }) => {
    await page.goto('/resume/');
    await page.getByRole('link', { name: 'Switch to Explorer' }).click();
    await expect(page).toHaveURL(/\/city\/$/);
    expect(await stored(page)).toBe('explorer');
  });

  test('switch on /city goes to the resume and updates the saved choice', async ({ page }) => {
    await page.goto('/city/');
    await page.getByRole('link', { name: 'Switch to Recruiter view' }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    expect(await stored(page)).toBe('recruiter');
  });

  test('switching to Explorer without WebGL explains and stays', async ({ page }) => {
    await noWebGL(page);
    await page.goto('/resume/');
    await page.getByRole('link', { name: 'Switch to Explorer' }).click();
    await expect(page).toHaveURL(/\/resume\/$/);
    await expect(page.getByRole('status')).toContainText('WebGL');
  });

  test('direct visits never show the gate or change the saved choice', async ({ page }) => {
    await page.addInitScript((k) => !localStorage.getItem(k) && localStorage.setItem(k, 'recruiter'), KEY);
    await page.goto('/city/');
    await expect(page).toHaveURL(/\/city\/$/);
    expect(await stored(page)).toBe('recruiter');
    await page.addInitScript((k) => localStorage.setItem(k, 'explorer'), KEY);
    await page.goto('/resume/');
    await expect(page).toHaveURL(/\/resume\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Don Cornelius B');
  });
});

test.describe('404', () => {
  test('is themed and links to both experiences', async ({ page }, info) => {
    const res = await page.goto('/no-such-page/');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('does not exist');
    await expect(page.getByRole('link', { name: 'Recruiter page' })).toHaveAttribute('href', '/resume/');
    await expect(page.getByRole('link', { name: 'Explore the city' })).toHaveAttribute('href', '/city/');
    await shot(page, `phase3-404-${info.project.name}`);
  });
});

test('no serious accessibility violations on gate, city and 404', async ({ page }) => {
  for (const url of ['/', '/city/', '/no-such-page/', '/resume/']) {
    await page.goto(url);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${url} ${v.id}`), url).toEqual([]);
  }
});
