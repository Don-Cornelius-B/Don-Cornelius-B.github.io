import type { Block, Insets, Slab } from '@/lib/layout';

/** Production stand-in for the test hook: renders nothing. See next.config.mjs (`city-test-hook` alias). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function TestHook(_props: { blocks: Block[]; slabs: Slab[]; insets: Insets }) {
  return null;
}
