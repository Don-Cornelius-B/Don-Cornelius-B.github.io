'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import type { Block } from '@/lib/layout';
import { useCity } from '@/lib/store';
import { hoverState } from './hover';

/** Test-only: exposes window.__cityTest to Playwright. Only built when NEXT_PUBLIC_E2E=1. */
type TestApi = {
  drawCalls: () => number;
  screenOf: (id: string) => { x: number; y: number } | null;
  hovered: () => string | null;
  selected: () => string | null;
};

export default function TestHook({ blocks }: { blocks: Block[] }) {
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
    };
    (window as unknown as { __cityTest?: TestApi }).__cityTest = api;
    return () => {
      delete (window as unknown as { __cityTest?: TestApi }).__cityTest;
    };
  }, [gl, camera, size, blocks]);
  return null;
}
