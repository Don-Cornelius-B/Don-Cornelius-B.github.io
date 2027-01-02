import type { Mesh, Object3D } from 'three';

/**
 * Plain module state shared by the scene pieces (not React state), so hovering and camera
 * glides never trigger re-renders.
 */
export const sceneState = {
  /** Block under the pointer. */
  hoverId: null as string | null,
  /** True while a camera glide is running. */
  gliding: false,
  /** Block groups by place id (read by the test hook). */
  meshes: new Map<string, Object3D>(),
  /** Current camera zoom (pixels per world unit). */
  zoom: 40,
  /** Block sizes by place id, for resizing the tap areas. */
  blockDims: new Map<string, { w: number; d: number; h: number }>(),
  /** Invisible, padded tap areas by place id. */
  hits: new Map<string, Object3D>(),
  /** Props meshes and slab meshes by district id (test hook). */
  propMeshes: new Map<string, Mesh>(),
  slabMeshes: new Map<string, Mesh>(),
  /** Focus-rim plates by district id (test hook). */
  halos: new Map<string, Mesh>(),
};

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
