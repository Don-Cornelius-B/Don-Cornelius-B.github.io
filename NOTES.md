# Dev notes

## Phase 11 (launch) reminders
- `.github/workflows/main.yml` (the live deploy) still uses **Node 20** and the v1 build. It must be updated to Node 26 (`.nvmrc`) and checked against the v2 build **before** `v2` is merged to `main`.
- Rollback point for the old site: tag `v1`.

## TODO(Don)
- Confirm you have the right to host each audio track in `public/audio/` before they are used again.
