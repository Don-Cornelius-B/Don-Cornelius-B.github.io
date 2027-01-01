# Dev notes

## Phase 11 (launch) reminders
- `.github/workflows/main.yml` (the live deploy) still uses **Node 20** and the v1 build. It must be updated to Node 26 (`.nvmrc`) and checked against the v2 build **before** `v2` is merged to `main`.
- Rollback point for the old site: tag `v1`.

## TODO(Don)
- Confirm you have the right to host each audio track in `public/audio/` before they are used again.

## Phase 1 notes
- Content lives in `content/`. `npm run content:report` lists every TODO(Don) and every unconfirmed record.
- `content/CLAIMS_TO_CONFIRM.md` lists every claim carried over from v1.
- Phone number is excluded from all content and from the resume PDF in `public/` (checked 26 Dec 2026).
- Remove the temporary `/content-preview` route (`app/content-preview/`) in Phase 10.

## Phase 2 notes
- `/resume` is a static server component. `content/publish.ts` is the only path from content to the page: it hides anything containing TODO(Don) and any non-https link.
- Build prints a warning (not a failure) listing `confirmed:false` records shown on `/resume`.
- Lighthouse (local, static build): desktop 100/100/96/100 (perf/a11y/best-practices/SEO). Mobile a11y 100, perf 76-91 depending on run; the cost is ~140 KB of Next/React runtime JS (TBT), not content.

## Phase 10 reminder
- Mobile Lighthouse performance on /resume is ~76-91 (accepted for now): the cost is ~140 KB of Next/React runtime JS (TBT). Revisit in Phase 10; do not strip scripts without checking navigation.

## Phase 3 notes
- Saved choice key `portfolio-mode` (`lib/mode.ts`). Only the gate buttons and the switch button save it; direct visits to /city or /resume never change it.
- `/` has a small inline script (redirect for returning visitors, explorer only when WebGL exists). `/city` is a placeholder until Phase 4.

## Phase 4 notes
- Scene tests need the test hook: run `npm run build:e2e` before `npm run test:e2e`. The normal `npm run build` has no hook; `npm run check:prod` fails if `__cityTest` is in `out/`. Mechanism: `city-test-hook` alias in next.config.mjs (real hook only when NEXT_PUBLIC_E2E=1, otherwise `TestHook.stub.tsx`).
- three.js imports are allowed only in `components/city/` (ESLint). R3F 9.8.2 logs a `THREE.Clock deprecated` console warning with three 0.188. Accepted and ignored on purpose (warning only, nothing breaks); revisit when R3F ships a fix. drei pulls a second three (0.170) via stats-gl: never import drei `Stats`.

- 4c: in the 3D scene a district click = camera focus + a small chip (no panel); a building click = lift + panel. Closing always returns to the overview (one history entry per open place). Camera moves are GSAP tweens; reduced motion snaps.
- 4d: touch = first tap on a building/slab focuses its district, second opens the building; blocks have invisible tap areas (about 44px tall once zoomed, never reaching the next cell). Keyboard focus in the Places list previews a place (highlight + camera) without opening it. No tooltips on touch. A focused district gets a rim of its own colour (slab and blocks keep their colours). Note: R3F applies ACES tone mapping, which makes the greybox colours pastel; revisit lighting/tone mapping in the art pass (phase 5) and the day cycle (phase 6).

## Known flake (cause never reproduced)
- `city-touch.spec.ts` "every building in a focused district opens with one tap" failed once in CI (phone project, and on its retry) with Back leaving the building URL in place. It never failed locally, not even with 6x CPU throttling or parallel workers, and passed on the next CI run. The likely cause is a Next router race (it re-stamps the current history entry in a later transition, so a Back within milliseconds of a click can keep the stale URL), but **that was never reproduced or confirmed**. Mitigation: the test waits for the router to settle (`routerIdle` in `tests/e2e/helpers.ts`) before pressing Back. If it flakes again, investigate an app-side guard instead of adding more waits.

## Phase 4e (performance) notes
- Camera glide frames are drawn with R3F `advance()` inside the GSAP tick. Using `invalidate()` there drew only every other frame (the invalidate is served by the next animation frame).
- Rendering is on demand: no frames while idle. Pixel ratio cap: 2 desktop, 1.5 touch. Draw calls: about 11 to 22 in every state (budget 100).
- Glide frame-time numbers come from headless Chromium with a software renderer plus CPU throttling, so they are a rough guide, not a phone benchmark.
