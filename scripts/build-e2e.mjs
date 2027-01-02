// Builds the static export WITH the test-only city hook (window.__cityTest) for Playwright.
// The normal `npm run build` never contains it (see scripts/check-prod-clean.mjs).
import { spawnSync } from 'node:child_process';

const r = spawnSync('npx', ['next', 'build'], { stdio: 'inherit', shell: true, env: { ...process.env, NEXT_PUBLIC_E2E: '1', NEXT_PUBLIC_SAMPLE: '1' } });
process.exit(r.status ?? 1);
