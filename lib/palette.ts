import type { DistrictId } from '@/lib/places';

/**
 * Greybox colours per district: a rich accent for the buildings, a deeper shade of the same hue for the
 * ground slab (so buildings stand out from it), and a brighter shade for the focus rim.
 * One accent per district, shared by its buildings, labels and panel (plan section 6.2).
 */
export const PALETTE: Record<DistrictId, { block: string; slab: string; rim: string }> = {
  cloud: { block: '#1fd1bd', slab: '#0c8277', rim: '#3df0da' },
  arcade: { block: '#d93fec', slab: '#9a1bab', rim: '#ef7cff' },
  stadium: { block: '#ff6a13', slab: '#c2410c', rim: '#ff9447' },
  campus: { block: '#34d668', slab: '#1a9144', rim: '#63f08f' },
  workshop: { block: '#ffcf1f', slab: '#b98500', rim: '#ffe35c' },
};
