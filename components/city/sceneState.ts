import type { Mesh } from 'three';

/**
 * Plain module state shared by the scene pieces (not React state), so hovering and camera
 * glides never trigger re-renders.
 */
export const sceneState = {
  /** Block under the pointer. */
  hoverId: null as string | null,
  /** True while a camera glide is running. */
  gliding: false,
  /** Block meshes by place id (read by the test hook). */
  meshes: new Map<string, Mesh>(),
};

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
