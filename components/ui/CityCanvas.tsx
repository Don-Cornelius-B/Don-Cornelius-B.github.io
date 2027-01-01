'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import type { Place } from '@/lib/places';

function Loading() {
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-200">
      <p className="text-sm font-semibold">Loading the city…</p>
      <div className="h-1.5 w-48 overflow-hidden rounded bg-slate-700">
        <div className="h-full w-1/3 animate-[slide_1.2s_ease-in-out_infinite] motion-reduce:animate-none rounded bg-teal-300" />
      </div>
    </div>
  );
}

// three.js lives only in this lazily loaded chunk: the gate and /resume never fetch it.
const CityScene = dynamic(() => import('@/components/city/CityScene'), { ssr: false, loading: () => null });

/** Decorative 3D view. The Places menu is the accessible route, so this is hidden from assistive tech. */
export function CityCanvas({ places, onLost }: { places: Place[]; onLost: () => void }) {
  const tooltip = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  return (
    <div
      aria-hidden="true"
      data-city-scene-ready={ready ? 'true' : undefined}
      className="relative h-[50vh] min-h-[320px] w-full overflow-hidden rounded-lg bg-[#0b1330] md:h-[calc(100vh-9rem)] md:min-h-[480px]"
    >
      <CityScene places={places} tooltip={tooltip} onReady={() => setReady(true)} onLost={onLost} />
      {!ready && <Loading />}
      <div
        ref={tooltip}
        data-city-tooltip=""
        style={{ display: 'none' }}
        className="pointer-events-none absolute left-0 top-0 z-10 max-w-[16rem] rounded bg-slate-900/95 px-2 py-1 text-xs font-semibold text-white shadow"
      />
    </div>
  );
}
