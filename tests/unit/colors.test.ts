import { describe, expect, it } from 'vitest';
import { DISTRICTS } from '@/lib/places';
import { glow, hexToHsl } from '@/lib/colors';

const ACCENTS = ['#2dd4bf', '#e879f9', '#fb923c', '#4ade80', '#fde047'];

describe('colours', () => {
  it('knows the five accents', () => expect(ACCENTS.length).toBe(DISTRICTS.length));

  it('glow keeps the hue, never loses saturation, and never goes pale', () => {
    for (const hex of ACCENTS) {
      const base = hexToHsl(hex);
      for (const amount of [0.15, 0.3, 0.4]) {
        const c = glow(base, amount);
        expect(c.h).toBe(base.h);
        expect(c.s).toBeGreaterThanOrEqual(base.s);
        expect(c.s).toBeLessThanOrEqual(1);
        expect(c.l).toBeGreaterThanOrEqual(base.l);
        expect(c.l).toBeLessThanOrEqual(Math.max(base.l, 0.6));
      }
    }
  });

  it('a bigger amount gives a stronger glow', () => {
    const base = hexToHsl('#2dd4bf');
    expect(glow(base, 0.4).s).toBeGreaterThan(glow(base, 0.18).s);
    expect(glow(base, 0.4).l).toBeGreaterThan(glow(base, 0.18).l);
  });

  it('a dark slab colour gets clearly lighter but stays coloured', () => {
    const slab = hexToHsl('#1f9589');
    const c = glow(slab, 0.4);
    expect(c.l - slab.l).toBeGreaterThan(0.05);
    expect(c.s).toBeGreaterThan(0.6);
  });

  it('round-trips a known colour', () => {
    const { h, s, l } = hexToHsl('#ff0000');
    expect([h, s, l]).toEqual([0, 1, 0.5]);
  });
});
