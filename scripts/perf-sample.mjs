// Compares today's /city/ with the Japanese sample (/city/?look=illustrated) on this PC.
//   node scripts/perf-sample.mjs <prodDir> <sampleDir> <e2eDir> [--software]
// prodDir: `npm run build`; sampleDir: same with NEXT_PUBLIC_SAMPLE=1; e2eDir: `npm run build:e2e`.
// Draws on the real GPU (Windows, Direct3D 11) unless --software. Headless Chromium: not a real-phone benchmark.
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const [prodDir, sampleDir, e2eDir] = process.argv.slice(2);
const software = process.argv.includes('--software');
// --load-only: just bytes and first frame (no glide or pan timings).
const loadOnly = process.argv.includes('--load-only');
const REPS = software ? 1 : Number(process.env.REPS ?? 5);
const RATES = software ? [1] : [1, 4, 6];
const servers = [prodDir, sampleDir, e2eDir].map((dir, i) => spawn('npx', ['serve', `"${dir}"`, '-l', String(3401 + i)], { shell: true, stdio: 'ignore' }));
await new Promise((r) => setTimeout(r, 6000));

const VARIANTS = { today: { path: '/city/', load: 3401, hooks: '__cityTest' }, sample: { path: '/city/?look=illustrated', load: 3402, hooks: '__sample' } };
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const browser = await chromium.launch({ channel: 'chromium', args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

// Counts WebGL draws without any hook in the site: first drawn frame, and the calls/triangles of the latest frame.
const probe = (minTris) => {
  localStorage.setItem('portfolio-city-hint-seen', '1');
  const s = (window.__gl = { first: 0, calls: 0, tris: 0, last: { calls: 0, tris: 0 } });
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const original = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (mode, a, b, ...rest) {
      s.calls++;
      if (mode === 4) s.tris += (name.startsWith('drawArrays') ? b : a) / 3;
      return original.call(this, mode, a, b, ...rest);
    };
  }
  const frame = () => {
    if (s.calls) {
      s.last = { calls: s.calls, tris: Math.round(s.tris) };
      // A ground plane or an empty canvas is not "the city": wait for a frame with real geometry in it.
      if (!s.first && s.last.tris >= minTris) s.first = performance.now();
      s.calls = s.tris = 0;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

async function open(variant, device, port, rate) {
  const context = await browser.newContext(DEVICES[device]);
  const page = await context.newPage();
  await page.addInitScript(probe, variant === 'sample' ? 20000 : 500);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  const wire = { bytes: 0 };
  cdp.on('Network.loadingFinished', (e) => (wire.bytes += e.encodedDataLength));
  if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.goto(`http://localhost:${port}${VARIANTS[variant].path}`);
  await page.waitForFunction(() => window.__gl.first > 0, undefined, { timeout: 240000, polling: 100 });
  return { context, page, cdp, wire };
}

const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((a.length * p) / 100))];
const median = (a) => pct(a, 50);
const record = () => {
  window.__gaps = [];
  window.__on = true;
  let last = performance.now();
  const tick = (t) => {
    const hook = window.__sample ?? window.__cityTest;
    if (window.__pan || hook?.gliding()) window.__gaps.push(t - last);
    last = t;
    if (window.__on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
const stop = () => ((window.__on = false), window.__gaps);

async function glide(page, variant) {
  const hooks = VARIANTS[variant].hooks;
  await page.waitForFunction((h) => !!window[h], hooks, { timeout: 120000 });
  await page.locator('[data-city-scene-ready]').waitFor({ timeout: 240000 });
  await page.getByRole('button', { name: 'Places', exact: true }).click();
  await page.evaluate(record);
  await page.locator('nav [data-place="autoguard-loop"]').click();
  await page.waitForTimeout(400);
  await page.waitForFunction((h) => !window[h].gliding(), hooks, { timeout: 240000 });
  const zoomed = await page.evaluate(() => window.__gl.last);
  await page.getByRole('button', { name: 'Back to city' }).click();
  await page.waitForTimeout(400);
  await page.waitForFunction((h) => !window[h].gliding(), hooks, { timeout: 240000 });
  return { gaps: await page.evaluate(stop), zoomed };
}

/** Drags in a circle for a few seconds with pointer events sent outside the animation frame, like a real hand. */
async function pan(page) {
  await page.evaluate(record);
  await page.evaluate(
    () =>
      new Promise((done) => {
        const canvas = document.querySelector('canvas');
        const at = (type, target, x, y) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: 'mouse', clientX: x, clientY: y }));
        const [cx, cy] = [innerWidth / 2, innerHeight / 2];
        at('pointerdown', canvas, cx, cy);
        window.__pan = true;
        const start = performance.now();
        const timer = setInterval(() => {
          const t = (performance.now() - start) / 1000;
          at('pointermove', window, cx + Math.sin(t * 2.2) * 140, cy + (Math.cos(t * 2.2) - 1) * 100);
          if (t > 3) {
            clearInterval(timer);
            window.__pan = false;
            at('pointerup', window, cx, cy);
            done();
          }
        }, 16);
      }),
  );
  return page.evaluate(stop);
}

const results = { software, load: {}, frames: {} };
for (const device of Object.keys(DEVICES)) {
  for (const rate of RATES) {
    for (let rep = 0; rep < REPS; rep++) {
      for (const variant of Object.keys(VARIANTS)) {
        const key = `${device} ${variant} ${rate}x`;
        // first load and bytes: production-like build
        const a = await open(variant, device, VARIANTS[variant].load, rate);
        const first = await a.page.evaluate(() => window.__gl.first);
        await a.page.waitForLoadState('networkidle');
        const worker = await a.page.evaluate(() => window.__sampleWorkerMs ?? 0);
        (results.load[key] ??= []).push({ first, worker, bytes: a.wire.bytes, overview: await a.page.evaluate(() => window.__gl.last) });
        await a.context.close();
        if (loadOnly) {
          console.error('done', key, rep + 1);
          continue;
        }
        // frame times: hook build
        const b = await open(variant, device, 3403, 1);
        await b.page.waitForTimeout(1500);
        if (rate > 1) await b.cdp.send('Emulation.setCPUThrottlingRate', { rate });
        const panGaps = variant === 'sample' ? await pan(b.page) : null;
        const g = await glide(b.page, variant);
        (results.frames[key] ??= []).push({ glide: g.gaps, pan: panGaps, zoomed: g.zoomed });
        await b.context.close();
        console.error('done', key, rep + 1);
      }
    }
  }
}
await browser.close();
servers.forEach((s) => spawn('taskkill', ['/pid', String(s.pid), '/T', '/F'], { shell: true, stdio: 'ignore' }));

const stats = (runs, pick) => {
  const per = runs.map(pick).filter((g) => g?.length);
  if (!per.length) return 'n/a';
  const f = (p) => +median(per.map((g) => (p === 100 ? Math.max(...g) : pct(g, p)))).toFixed(1);
  return `${f(50)} / ${f(95)} / ${f(100)}`;
};
console.log(`renderer: ${software ? 'software' : 'GPU'}, ${REPS} run(s) each; frame ms = median / p95 / worst`);
for (const key of Object.keys(results.load)) {
  const l = results.load[key];
  const fr = results.frames[key];
  if (loadOnly) {
    console.log(`${key.padEnd(18)} KB ${Math.round(median(l.map((x) => x.bytes)) / 1024)}  first-frame ${Math.round(median(l.map((x) => x.first)))}ms  (runs ${l.map((x) => Math.round(x.first)).join(' ')})  worker ${Math.round(median(l.map((x) => x.worker)))}ms  tris ${l[0].overview.tris}`);
    continue;
  }
  console.log(
    `${key.padEnd(18)} KB ${Math.round(median(l.map((x) => x.bytes)) / 1024)}  first-frame ${Math.round(median(l.map((x) => x.first)))}ms  overview calls ${l[0].overview.calls} tris ${l[0].overview.tris}  zoomed calls ${fr[0].zoomed.calls}  glide ${stats(fr, (x) => x.glide)} (${median(fr.map((x) => x.glide.length))} frames)  pan ${stats(fr, (x) => x.pan)}${fr[0].pan ? ` (${median(fr.map((x) => x.pan.length))} frames)` : ''}`,
  );
}
