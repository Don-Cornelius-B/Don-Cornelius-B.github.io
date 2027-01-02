'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import type { Block, Insets, Slab } from '@/lib/layout';
import { districtProps } from '@/lib/props';
import { useCity } from '@/lib/store';
import { sceneState } from './sceneState';

/** Test-only: exposes window.__cityTest to Playwright. Only built when NEXT_PUBLIC_E2E=1. */
type TestApi = {
  drawCalls: () => number;
  screenOf: (id: string) => { x: number; y: number } | null;
  hovered: () => string | null;
  selected: () => string | null;
  gliding: () => boolean;
  camera: () => { zoom: number; position: number[]; quaternion: number[] };
  slabScreen: (id: string) => { x: number; y: number } | null;
  lift: (id: string) => number;
  isEmpty: (x: number, y: number) => boolean;
  preview: () => string | null;
  propPick: (id: string) => { propMesh: boolean; propHits: number; slabHits: number } | null;
  propPoint: (id: string, role: string) => { x: number; y: number } | null;
  groundPoint: (id: string) => { x: number; y: number } | null;
  bodyPoints: (id: string) => { x: number; y: number }[];
  frames: () => number;
  dpr: () => number;
  loseContext: () => boolean;
  slabExtent: (id: string) => { minX: number; maxX: number; minY: number; maxY: number } | null;
  hitBox: (id: string) => { w: number; h: number } | null;
  halo: (id: string) => { visible: boolean; color: string } | null;
  extent: () => { minX: number; maxX: number; minY: number; maxY: number; viewW: number; viewH: number; insets: Insets; orientation: 'portrait' | 'landscape' };
};

export default function TestHook({ blocks, slabs, insets }: { blocks: Block[]; slabs: Slab[]; insets: Insets }) {
  const { gl, camera, size, scene } = useThree();
  useEffect(() => {
    const api: TestApi = {
      drawCalls: () => gl.info.render.calls,
      screenOf: (id) => {
        const b = blocks.find((x) => x.id === id);
        if (!b) return null;
        const v = new THREE.Vector3(b.x, b.h, b.z).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
      hovered: () => sceneState.hoverId,
      selected: () => useCity.getState().placeId,
      gliding: () => sceneState.gliding,
      camera: () => ({ zoom: (camera as THREE.OrthographicCamera).zoom, position: camera.position.toArray(), quaternion: camera.quaternion.toArray() }),
      slabScreen: (id) => {
        const sl = slabs.find((x) => x.id === id);
        if (!sl) return null;
        const v = new THREE.Vector3(sl.x + sl.w * 0.35, 0, sl.z + sl.d * 0.35).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
      preview: () => useCity.getState().previewId,
      // Casts a ray straight down through the middle of a district's props: the props mesh must let it through, the slab must not.
      propPick: (id) => {
        const pm = sceneState.propMeshes.get(id);
        const sm = sceneState.slabMeshes.get(id);
        const sl = slabs.find((x) => x.id === id);
        if (!pm || !sm || !sl) return null;
        const rc = new THREE.Raycaster(new THREE.Vector3(sl.x, 10, sl.z), new THREE.Vector3(0, -1, 0));
        scene.updateMatrixWorld(true);
        return { propMesh: true, propHits: rc.intersectObject(pm, false).length, slabHits: rc.intersectObject(sm, false).length };
      },
      // Screen point where the first prop with this role meets the ground.
      propPoint: (id, role) => {
        const sl = slabs.find((x) => x.id === id);
        const p = sl && districtProps(sl, blocks).find((q) => q.role === role);
        if (!sl || !p) return null;
        const v = new THREE.Vector3(sl.x + p.x, 0.02, sl.z + p.z).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
      // A patch of bare slab ground: clear of every building and every prop (for sampling the slab colour).
      groundPoint: (id) => {
        const sl = slabs.find((x) => x.id === id);
        if (!sl) return null;
        const props = districtProps(sl, blocks);
        const mine = blocks.filter((b) => b.district === id);
        for (let r = 0; r < 3.2; r += 0.2)
          for (let a = 0; a < 24; a++) {
            const x = Math.cos((a / 24) * Math.PI * 2) * r;
            const z = Math.sin((a / 24) * Math.PI * 2) * r;
            const nearBuilding = mine.some((b) => Math.abs(sl.x + x - b.x) < b.w / 2 + 0.25 && Math.abs(sl.z + z - b.z) < b.d / 2 + 0.25);
            const nearProp = props.some((p) => Math.abs(x - p.x) < p.w / 2 + 0.2 && Math.abs(z - p.z) < (p.shape === 'box' ? p.d : p.w) / 2 + 0.2);
            if (nearBuilding || nearProp || Math.abs(x) > sl.w / 2 - 0.4 || Math.abs(z) > sl.d / 2 - 0.4) continue;
            const v = new THREE.Vector3(sl.x + x, 0, sl.z + z).project(camera);
            return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
          }
        return null;
      },
      // A grid of screen points over the building's footprint at low height (walls, roofs in front, trim...), for colour sampling.
      bodyPoints: (id) => {
        const b = blocks.find((x) => x.id === id);
        if (!b) return [];
        const pts: { x: number; y: number }[] = [];
        for (let i = -4; i <= 4; i++)
          for (let j = -4; j <= 4; j++) {
            const v = new THREE.Vector3(b.x + (i / 4) * 0.45 * b.w, 0.35 * b.h, b.z + (j / 4) * 0.45 * b.d).project(camera);
            pts.push({ x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height });
          }
        return pts;
      },
      frames: () => gl.info.render.frame,
      dpr: () => gl.getPixelRatio(),
      loseContext: () => {
        const ext = gl.getContext().getExtension('WEBGL_lose_context');
        ext?.loseContext();
        return !!ext;
      },
      slabExtent: (id) => {
        const sl = slabs.find((x) => x.id === id);
        if (!sl) return null;
        const px = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dz]) => {
          const v = new THREE.Vector3(sl.x + dx! * (sl.w / 2), 0, sl.z + dz! * (sl.d / 2)).project(camera);
          return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
        });
        return { minX: Math.min(...px.map((p) => p.x)), maxX: Math.max(...px.map((p) => p.x)), minY: Math.min(...px.map((p) => p.y)), maxY: Math.max(...px.map((p) => p.y)) };
      },
      hitBox: (id) => {
        const h = sceneState.hits.get(id);
        if (!h) return null;
        h.updateWorldMatrix(true, false);
        const px = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([dx, dz]) => {
          const v = h.localToWorld(new THREE.Vector3(dx, 0.5, dz)).project(camera);
          return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
        });
        return { w: Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x)), h: Math.max(...px.map((p) => p.y)) - Math.min(...px.map((p) => p.y)) };
      },
      halo: (id) => {
        const h = sceneState.halos.get(id);
        return h ? { visible: h.visible, color: '#' + (h.material as THREE.MeshBasicMaterial).color.getHexString() } : null;
      },
      isEmpty: (x, y) => {
        const rc = new THREE.Raycaster();
        rc.setFromCamera(new THREE.Vector2((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1), camera);
        return rc.intersectObjects(scene.children, true).length === 0;
      },
      lift: (id) => {
        const b = blocks.find((x) => x.id === id);
        const m = sceneState.meshes.get(id);
        return b && m ? m.position.y - b.h / 2 : 0;
      },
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
  }, [gl, camera, size, scene, blocks, slabs, insets]);
  return null;
}
