import { describe, expect, it } from 'vitest';
import { hexToHsl } from '@/lib/colors';
import { PALETTE } from '@/lib/palette';
import { DISTRICTS } from '@/lib/places';

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const NAVY = '#0b1330';

describe('palette', () => {
  it('has a colour set for every district', () => {
    expect(Object.keys(PALETTE).sort()).toEqual(DISTRICTS.map((d) => d.id).sort());
  });

  it.each(Object.entries(PALETTE))('%s: rich buildings, a deeper slab of the same hue, a lighter rim', (_id, p) => {
    const block = hexToHsl(p.block);
    const slab = hexToHsl(p.slab);
    const rim = hexToHsl(p.rim);
    expect(block.s, 'buildings are saturated, not pastel').toBeGreaterThan(0.6);
    expect(block.l, 'not washed out').toBeLessThan(0.62);
    expect(slab.l, 'slab is deeper').toBeLessThan(block.l - 0.1);
    expect(Math.abs(slab.h - block.h), 'slab keeps the hue').toBeLessThan(0.04);
    expect(Math.abs(rim.h - block.h), 'rim keeps the hue').toBeLessThan(0.04);
    expect(rim.l).toBeGreaterThan(block.l);
    expect(contrast(p.block, p.slab), 'buildings stand out from their slab').toBeGreaterThan(1.7);
    expect(contrast(p.slab, NAVY), 'slab stands out from the background').toBeGreaterThan(1.5);
  });

  it('gives the five districts clearly different hues', () => {
    const hues = Object.values(PALETTE).map((p) => hexToHsl(p.block).h);
    for (let i = 0; i < hues.length; i++)
      for (let j = i + 1; j < hues.length; j++) {
        const d = Math.abs(hues[i]! - hues[j]!);
        expect(Math.min(d, 1 - d)).toBeGreaterThan(0.06);
      }
  });
});
