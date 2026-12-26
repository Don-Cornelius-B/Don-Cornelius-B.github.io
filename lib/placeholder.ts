/** Placeholder so the unit test setup has something real to import. Replaced in Phase 6 by sky.ts. */
export function wrapHour(hour: number): number {
  return ((hour % 24) + 24) % 24;
}
