'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import type { Place } from '@/lib/places';

// Art-direction sample, dev builds only (see next.config.mjs, alias `city-sample`). Opened with /city/?look=...
const SampleScene = dynamic(() => import('@/components/city/sample/SampleScene'), { ssr: false, loading: () => null });

export type Look = 'illustrated' | 'pixel';
export function sampleLook(search: string): Look | null {
  const look = new URLSearchParams(search).get('look');
  return look === 'illustrated' || look === 'pixel' ? look : null;
}

export function SampleCanvas({ look, places, onLost, onSelect }: { look: Look; places: Place[]; onLost: () => void; onSelect: (id: string | null) => void }) {
  const tooltip = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  return (
    <div aria-hidden="true" data-city-scene-ready={ready ? 'true' : undefined} className="fixed inset-0 z-0 overflow-hidden bg-[#7d828d]">
      <SampleScene look={look} places={places} tooltip={tooltip} onReady={() => setReady(true)} onLost={onLost} onSelect={onSelect} />
      {!ready && (
        <p role="status" className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-white">
          Loading the city…
        </p>
      )}
      <div ref={tooltip} style={{ display: 'none' }} className="pointer-events-none absolute left-0 top-0 z-10 max-w-[16rem] rounded bg-slate-900/95 px-2 py-1 text-xs font-semibold text-white shadow" />
    </div>
  );
}
