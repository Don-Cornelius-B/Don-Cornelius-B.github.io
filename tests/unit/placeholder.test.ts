import { describe, expect, it } from 'vitest';
import { wrapHour } from '@/lib/placeholder';

describe('wrapHour', () => {
  it('wraps 24 to 0 and keeps in-range values', () => {
    expect(wrapHour(24)).toBe(0);
    expect(wrapHour(23.99)).toBeCloseTo(23.99);
    expect(wrapHour(-1)).toBe(23);
  });
});
