'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import type { Block, Insets, Slab } from '@/lib/layout';
import { useCity } from '@/lib/store';
import { hoverState } from './hover';

/** Test-only: exposes window.__cityTest to Playwright. Only built when NEXT_PUBLIC_E2E=1. */
type TestApi = {
  drawCalls: () => number;
  screenOf: (id: string) => { x: number; y: number } | null;
  hovered: () => string | null;
  selected: () => string | null;
  extent: () => { minX: number; maxX: number; minY: number; maxY: number; viewW: number; viewH: number; insets: Insets; orientation: 'portrait' | 'landscape' };
};

export default function TestHook({ blocks, slabs, insets }: { blocks: Block[]; slabs: Slab[]; insets: Insets }) {
  const { gl, camera, size } = useThree();
  useEffect(() => {
    const api: TestApi = {
      drawCalls: () => gl.info.render.calls,
      screenOf: (id) => {
        const b = blocks.find((x) => x.id === id);
        if (!b) return null;
        const v = new THREE.Vector3(b.x, b.h, b.z).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
      hovered: () => hoverState.id,
      selected: () => useCity.getState().placeId,
      extent: () => {
        const pts = slabs.flatMap((sl) =>
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([dx, dz]) => [0, 0.2].map((y) => new THREE.Vector3(sl.x + dx! * (sl.w / 2), y - 0.2, sl.z + dz! * (sl.d / 2)))),
        );
        const px = pts.map((v) => v.clone().project(camera)).map((v) => ({ x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height }));
        return {
          minX: Math.min(...px.map((p) => p.x)),
          maxX: Math.max(...px.map((p) => p.x)),
          minY: Math.min(...px.map((p) => p.y)),
          maxY: Math.max(...px.map((p) => p.y)),
          viewW: size.width,
          viewH: size.height,
          insets,
          orientation: size.width / size.height < 0.9 ? 'portrait' : 'landscape',
        };
      },
    };
    (window as unknown as { __cityTest?: TestApi }).__cityTest = api;
    return () => {
      delete (window as unknown as { __cityTest?: TestApi }).__cityTest;
    };
  }, [gl, camera, size, blocks, slabs, insets]);
  return null;
}
