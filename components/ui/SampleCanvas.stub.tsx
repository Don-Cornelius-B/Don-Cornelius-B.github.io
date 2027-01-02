/** Production stand-in: the art-direction sample is not part of the live site. See next.config.mjs. */
import type { Place } from '@/lib/places';

export type Look = 'illustrated' | 'pixel';
export const endSampleLoading = () => {};
export const sampleLook = (_search: string): Look | null => null; // eslint-disable-line @typescript-eslint/no-unused-vars
export function SampleCanvas(_props: { look: Look; places: Place[]; onLost: () => void; onSelect: (id: string | null) => void }) { // eslint-disable-line @typescript-eslint/no-unused-vars
  return null;
}
