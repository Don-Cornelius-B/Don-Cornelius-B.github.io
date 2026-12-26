# Dev notes

## Phase 11 (launch) reminders
- `.github/workflows/main.yml` (the live deploy) still uses **Node 20** and the v1 build. It must be updated to Node 26 (`.nvmrc`) and checked against the v2 build **before** `v2` is merged to `main`.
- Rollback point for the old site: tag `v1`.

## TODO(Don)
- Confirm you have the right to host each audio track in `public/audio/` before they are used again.

## Phase 1 notes
- Content lives in `content/`. `npm run content:report` lists every TODO(Don) and every unconfirmed record.
- `content/CLAIMS_TO_CONFIRM.md` lists every claim carried over from v1.
- Phone number is excluded from all content. **TODO(Don): replace `public/Don_Cornelius_B_Resume.pdf` before launch**: it still contains the phone number and describes the old site.
- Remove the temporary `/content-preview` route (`app/content-preview/`) in Phase 10.
