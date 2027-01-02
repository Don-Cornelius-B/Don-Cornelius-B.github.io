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

## MUST DO before launch: test on a real phone
- Phone performance is **unverified**. All frame-time numbers so far come from headless Chromium with a software renderer and CPU throttling, never from a real phone GPU.
- Before Phase 11 (launch), open the production build on at least one real phone (ideally a mid-range Android and an iPhone) and check: the city loads, the glides feel smooth, taps open districts then buildings, the Places drawer and panels work, and the battery/heat is sane after a couple of minutes.
- Phase 5 rule: keep it light. Report draw calls and throttled glide frame times after each step against the baseline below, and ask before adding anything that makes them noticeably worse.

## Performance baseline (end of Phase 4, commit bca555f)
- Draw calls: overview 21, district 13-15, building 11-17, keyboard preview 22 (budget 100).
- Glide frame times, phone-size screen, measured alone (`npx playwright test city-perf -g glide --workers=1`, needs `npm run build:e2e` first):
  - no throttle: median 16.7 ms, p95 16.8 ms, worst 33 ms
  - 4x slower CPU: median 16.7 ms, p95 50 ms, worst 250 ms
  - 6x slower CPU: median 33 ms, p95 167 ms, worst 300 ms
- Desktop-size screen (software renderer is the limit): median 33 ms with no throttle, 67 ms at 4x and 6x.
- Rendering is on demand (idle = 0 frames). Pixel ratio cap: 2 desktop, 1.5 touch.

## Phase 5 progress log
- `npm run perf` (or `npm run perf -- --skip-build`) prints draw calls and throttled glide frame times in one go.
- The frame times depend heavily on what else the PC is doing (the Phase 4 baseline was taken on a quiet machine; later runs on a busy one were 2x worse with the SAME code). For a fair comparison, A/B interleaved runs of the old and new build (3 each) and compare medians.
- 5a (flat colour, palette in `lib/palette.ts`, new lights): draw calls identical to baseline (overview 21, district 13-15, building 11-17, preview 22). Interleaved A/B glide frame times: no measurable difference.
- 5b (building shapes): each building is its own shape from primitives in `lib/buildings.ts`, merged into ONE mesh with vertex colours (`components/city/buildingGeometry.ts`), so it is still one draw call. Footprints grew (project 1.8, award 1.4, about 2.2) and heights follow the shape (about 1.5 to 3). 16 buildings = 72 parts = 5,508 vertices (about 1,800 triangles). Draw calls unchanged (21 / 13-15 / 11-17 / 22); a test fails if the overview goes above 24. Interleaved A/B glide times: phone identical, desktop software renderer about 10-15% slower at 4x/6x throttle (within this PC's noise, but not ruled out). Highlights now use an emissive tint of the district colour (vertex colours can't be recoloured).
- 5c (static props): `lib/props.ts` (shapes as data), `components/city/propGeometry.ts` (merged per district, one mesh each, `raycast` disabled so props never take a click or tap). Cloud Harbour: water strip with a ship, two cranes, crates. Arcade: neon signs (colour channels boosted above 1 so they clip to a glow), bulb string, glowing floor strip. Stadium: banner poles, scoreboard, ticket booth. Campus: trees and a path. Workshop: tree, fence, barrels. Rules enforced by `tests/unit/props.test.ts`: props stay on the slab, keep 0.3 of open ground around every building, are never taller than 0.65 of the shortest building, cover under 16% of the ground, and never hide a building from the camera (screen-overlap test).
- 5c cost: 84 props parts (4,296 vertices after using 8-sided small cylinders and cones; buildings 4,416). Draw calls: overview 26 (was 21), district 16-18, building 14-21, preview 27 (budget 100; a test fails above 27 for the overview). Interleaved A/B glide times: phone identical at no throttle and 4x; at 6x CPU slowdown the median is about 1.5x worse (183 vs 117 ms): a real but modest cost in the extreme case. Option if it matters: draw all props as ONE mesh (+1 draw call instead of +5).
- Night lighting note for Phase 6: neon parts share the props mesh, so at night they will dim with the rest unless split into their own mesh.
- Floodlight fix: the Stadium arena's floodlights stand at the back and side corners only (a unit test checks none is in front of the arena).

## Check on a real phone: 6x slowdown from the 5c props
- With 6x CPU throttling (headless, software renderer) the camera-glide median got about 1.5x worse after 5c (183 ms vs 117 ms). No change at no throttle or 4x. Decision (Don): keep one props mesh per district, and check this on a real phone before launch. If glides stutter there, draw all props as one mesh (+1 draw call instead of +5).

## Japanese city sample (`/city/?look=illustrated`, dev and sample builds only): cost against today's city
Measured with `node scripts/perf-sample.mjs` on this PC (Intel UHD 620, headless Chromium; floor is 20.8 ms because the display runs at 48 Hz).
- Download: 447 KB vs 438 KB (+9 KB, everything is generated in code).
- First drawn frame, desktop: 1.17 s vs 0.63 s; at 4x CPU 11.2 s vs 4.2 s; at 6x 20.3 s vs 8.2 s. Phone size is about the same. This is the main cost: the city is generated on the main thread.
- Frame times on the GPU: glide and pan no worse than today's glide (median at the refresh floor).
- Without a GPU (software renderer, 1x, one run): glide median 313 ms vs 63 ms (phone), 604 ms vs 167 ms (desktop).
- Geometry: about 500k triangles and 460k outline segments in total (about 45 MB of GPU buffers); 115-190k triangles visible vs 3k today. Draw calls 27-39 vs 26.
- Not verified on a real phone.
- Load-time work (cost options 4, 3, 1, look unchanged, pixel-identical opening view). First drawn frame at 4x CPU, old -> new: desktop 7.9 s -> 2.5 s, phone 5.7 s -> 3.1 s (today's city: 2.2 / 2.8 s). Step by step at 4x (desktop / phone): generate only reachable blocks 6.3 / 4.7 s; typed arrays 3.6 / 3.5 s; web worker 2.5 / 3.1 s. Chrome's CPU throttle does not slow workers (about 0.3 s generation at every rate), so a slow phone will be up to about 1 s worse than these. The loading screen is static HTML (components/ui/SampleLoading.tsx). Still not verified on a real phone.
