import { describe, expect, it } from 'vitest';
import { DISTRICTS } from '@/lib/places';
import { hexToHsl } from '@/lib/colors';

const ACCENTS = ['#2dd4bf', '#e879f9', '#fb923c', '#4ade80', '#fde047'];

describe('colours', () => {
  it('knows the five accents', () => expect(ACCENTS.length).toBe(DISTRICTS.length));

  it('round-trips a known colour', () => {
    const { h, s, l } = hexToHsl('#ff0000');
    expect([h, s, l]).toEqual([0, 1, 0.5]);
  });
});
