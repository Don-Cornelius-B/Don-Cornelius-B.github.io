// Performance snapshot for the city: draw calls per state and throttled camera-glide frame times.
// Usage: npm run perf           (builds the test-hook variant first, then measures alone with one worker)
//        npm run perf -- --skip-build
// Compare against the baseline recorded in NOTES.md. Numbers come from headless Chromium with a software
// renderer: good for spotting regressions, NOT a real-phone benchmark.
import { spawnSync } from 'node:child_process';

const run = (cmd, args, env = {}) => spawnSync(cmd, args, { encoding: 'utf8', shell: true, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });

if (!process.argv.includes('--skip-build')) {
  const b = run('npm', ['run', 'build:e2e']);
  if (b.status !== 0) {
    console.error(b.stdout + b.stderr);
    process.exit(b.status ?? 1);
  }
}
const t = run('npx', ['playwright', 'test', 'city-perf', '-g', '"glide|draw calls"', '--workers=1', '--reporter=list']);
const out = t.stdout + t.stderr;
const glide = [...out.matchAll(/GLIDE (\{.*\})/g)].map((m) => JSON.parse(m[1]));
const calls = [...out.matchAll(/DRAWCALLS (\{.*\})/g)].map((m) => JSON.parse(m[1]));

console.log('\nDraw calls (budget 100):');
calls.forEach((c, i) => console.log(`  ${i === 0 ? 'desktop' : 'phone  '}  ` + Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ')));
console.log('\nCamera glide (ms): project, CPU slowdown, median / p95 / worst, share of frames drawn');
for (const g of glide) console.log(`  ${g.project.padEnd(7)} ${String(g.cpuSlowdown).padStart(2)}x  ${String(g.medianMs).padStart(6)} / ${String(g.p95Ms).padStart(6)} / ${String(g.maxMs).padStart(6)}   drawn ${g.drawnShare}`);
if (t.status !== 0) {
  console.error('\nSome perf tests failed:\n' + out.split('\n').filter((l) => /✘|Error|expected|Received/.test(l)).join('\n'));
  process.exit(1);
}
