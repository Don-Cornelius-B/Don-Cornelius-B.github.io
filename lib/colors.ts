/** Small colour helpers that keep a colour's own hue when we highlight it (no washing out to grey). */

export type HSL = { h: number; s: number; l: number };

export function hexToHsl(hex: string): HSL {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360 / 360, s, l };
}

/**
 * A highlight that keeps the colour's own hue and makes it richer and a little lighter
 * (lightness is capped so it never drifts towards white or grey). `amount` 0 = unchanged.
 */
export function glow(c: HSL, amount: number): HSL {
  return { h: c.h, s: Math.min(1, c.s + (1 - c.s) * amount * 0.8), l: Math.max(c.l, Math.min(0.6, c.l + (1 - c.l) * amount * 0.45)) };
}
