'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { Place } from '@/lib/places';
import type { Chunk, WorkerMessage } from '@/lib/sample/world.worker';

// Art-direction sample, dev builds only (see next.config.mjs, alias `city-sample`). Opened with /city/?look=...
const SampleScene = dynamic(() => import('@/components/city/sample/SampleScene'), { ssr: false, loading: () => null });

export type Look = 'illustrated' | 'pixel';
export function sampleLook(search: string): Look | null {
  const look = new URLSearchParams(search).get('look');
  return look === 'illustrated' || look === 'pixel' ? look : null;
}

type Loading = { set: (percent: number) => void; done: () => void };
const loading = () => (window as unknown as { __sampleLoading?: Loading }).__sampleLoading;
/** Also used when there is no WebGL, so the loading screen never covers the fallback list. */
export const endSampleLoading = () => loading()?.done();

/** Generates the city in a worker, starting as soon as the page runs (while the 3D code is still downloading). */
function useWorld() {
  const [world, setWorld] = useState<Chunk[] | null>(null);
  useEffect(() => {
    let live = true;
    const worker = new Worker(new URL('../../lib/sample/world.worker.ts', import.meta.url));
    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      if (e.data.type === 'progress') loading()?.set(20 + (60 * e.data.done) / e.data.total);
      else {
        (window as unknown as { __sampleWorkerMs?: number }).__sampleWorkerMs = e.data.ms;
        setWorld(e.data.chunks);
        worker.terminate();
      }
    };
    // If the worker cannot run, build on the main thread instead: slower to respond, same city.
    worker.onerror = async () => {
      worker.terminate();
      const { buildWorld } = await import('@/lib/sample/world');
      if (live) setWorld(buildWorld().map((m) => ({ pos: m.pos.trimmed(), col: m.col.trimmed(), line: m.line.trimmed() })));
    };
    loading()?.set(20);
    return () => {
      live = false;
      worker.terminate();
    };
  }, []);
  return world;
}

export function SampleCanvas({ look, places, onLost, onSelect }: { look: Look; places: Place[]; onLost: () => void; onSelect: (id: string | null) => void }) {
  const tooltip = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);
  const world = useWorld();
  return (
    <div aria-hidden="true" data-city-scene-ready={drawn ? 'true' : undefined} className="fixed inset-0 z-0 overflow-hidden bg-[#7d828d]">
      <SampleScene
        look={look}
        places={places}
        world={world}
        tooltip={tooltip}
        onReady={() => loading()?.set(35)}
        onDrawn={() => {
          setDrawn(true);
          loading()?.done();
        }}
        onLost={() => {
          endSampleLoading();
          onLost();
        }}
        onSelect={onSelect}
      />
      <div ref={tooltip} style={{ display: 'none' }} className="pointer-events-none absolute left-0 top-0 z-10 max-w-[16rem] rounded bg-slate-900/95 px-2 py-1 text-xs font-semibold text-white shadow" />
    </div>
  );
}
