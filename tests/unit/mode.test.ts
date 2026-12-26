import { describe, expect, it } from 'vitest';
import { MODE_ROUTE, parseMode } from '@/lib/mode';

describe('mode', () => {
  it('accepts only the two known modes', () => {
    expect(parseMode('explorer')).toBe('explorer');
    expect(parseMode('recruiter')).toBe('recruiter');
    for (const bad of [null, undefined, '', 'Explorer', 'city', 42, {}]) expect(parseMode(bad)).toBeNull();
  });
  it('maps modes to the planned routes', () => {
    expect(MODE_ROUTE).toEqual({ explorer: '/city/', recruiter: '/resume/' });
  });
});
