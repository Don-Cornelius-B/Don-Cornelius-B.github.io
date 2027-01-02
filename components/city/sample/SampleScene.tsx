'use client';

import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { CAMERA_DIR } from '@/lib/layout';
import { placeById, type Place } from '@/lib/places';
import type { Mesh } from '@/lib/sample/builder';
import type { Chunk } from '@/lib/sample/world.worker';
import { PAN, buildProjects, homeHeight, overviewZoom, toGround, toScreen, type Project } from '@/lib/sample/world';
import { useCity } from '@/lib/store';
import { prefersReducedMotion } from '../sceneState';

export type Look = 'illustrated' | 'pixel';
type Select = (id: string | null) => void;

const OUTLINE = '#2b3040';
const ROAD = '#7d828d';
const PANEL_PX = 448;
const DRAG_PX = 6;
const noRaycast = () => null;
/** True from the moment a press turns into a drag until the next press: such a release is not a click. */
const drag = { moved: false };

function toGeometry(m: Chunk) {
  const fill = new THREE.BufferGeometry();
  fill.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  fill.setAttribute('color', new THREE.BufferAttribute(m.col, 3));
  fill.computeBoundingSphere();
  const line = new THREE.BufferGeometry();
  line.setAttribute('position', new THREE.BufferAttribute(m.line, 3));
  line.computeBoundingSphere();
  return { fill, line };
}

/* Imperative updates live in plain functions: hover and camera moves must not re-render React. */
function showTip(el: HTMLDivElement | null, title: string, e: ThreeEvent<PointerEvent> | null) {
  if (!el) return;
  if (!e || e.nativeEvent.pointerType !== 'mouse') {
    el.style.display = 'none';
    return;
  }
  el.textContent = title;
  el.style.display = 'block';
  el.style.transform = `translate(${e.nativeEvent.offsetX + 14}px, ${e.nativeEvent.offsetY + 14}px)`;
}

function brighten(mesh: THREE.Mesh | null, on: boolean) {
  (mesh?.material as THREE.MeshBasicMaterial | undefined)?.color.setScalar(on ? 1.35 : 1);
}

type View = { u: number; v: number; zoom: number };
/** Points the fixed-angle camera at the view centre, after clamping it to the city. */
function placeCamera(camera: THREE.OrthographicCamera, s: View) {
  s.u = Math.max(-PAN.u, Math.min(PAN.u, s.u));
  s.v = Math.max(-PAN.v, Math.min(PAN.v, s.v));
  const g = toGround(s.u, s.v);
  camera.position.set(g.x + CAMERA_DIR[0] * 300, CAMERA_DIR[1] * 300, g.z + CAMERA_DIR[2] * 300);
  camera.lookAt(g.x, 0, g.z);
  camera.zoom = s.zoom;
  camera.updateProjectionMatrix();
}

const setCursor = (el: HTMLElement, cursor: string) => {
  el.style.cursor = cursor;
};
/** Touches on the canvas drag the map instead of scrolling or zooming the page. */
const claimTouch = (el: HTMLElement) => {
  el.style.touchAction = 'none';
};

function useMaterials(look: Look) {
  const mats = useMemo(
    () => ({
      fill: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }),
      line: new THREE.LineBasicMaterial({ color: OUTLINE, transparent: true, opacity: look === 'pixel' ? 0.55 : 0.85 }),
      strong: new THREE.LineBasicMaterial({ color: '#0b2b33', transparent: true, opacity: look === 'pixel' ? 0.5 : 1 }),
      road: new THREE.MeshBasicMaterial({ color: ROAD }),
    }),
    [look],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

const trimmed = (m: Mesh): Chunk => ({ pos: m.pos.trimmed(), col: m.col.trimmed(), line: m.line.trimmed() });

function World({ look, world, onDrawn }: { look: Look; world: Chunk[]; onDrawn: () => void }) {
  const chunks = useMemo(() => world.map(toGeometry), [world]);
  const invalidate = useThree((s) => s.invalidate);
  // Two frames after the geometry is mounted, the city is on screen.
  const report = useRef(onDrawn);
  useEffect(() => {
    let second = 0;
    invalidate();
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(() => report.current())));
    return () => (cancelAnimationFrame(first), cancelAnimationFrame(second));
  }, [chunks, invalidate]);
  const mats = useMaterials(look);
  useEffect(() => () => chunks.forEach((c) => (c.fill.dispose(), c.line.dispose())), [chunks]);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={mats.road} raycast={noRaycast}>
        <planeGeometry args={[900, 900]} />
      </mesh>
      {chunks.map((c, i) => (
        <group key={i}>
          <mesh geometry={c.fill} material={mats.fill} raycast={noRaycast} />
          <lineSegments geometry={c.line} material={mats.line} raycast={noRaycast} />
        </group>
      ))}
    </>
  );
}

function Building({ id, title, project, look, tooltip, onSelect }: { id: string; title: string; project: Project; look: Look; tooltip: RefObject<HTMLDivElement | null>; onSelect: Select }) {
  const geo = useMemo(() => toGeometry(trimmed(project.mesh)), [project]);
  const mats = useMaterials(look);
  const invalidate = useThree((s) => s.invalidate);
  const fill = useRef<THREE.Mesh>(null);
  const hot = useRef(false);

  const apply = useMemo(
    () => () => {
      const { placeId, previewId } = useCity.getState();
      const on = hot.current || placeId === id || previewId === id;
      brighten(fill.current, on);
      invalidate();
    },
    [id, invalidate],
  );
  useEffect(() => {
    apply();
    return useCity.subscribe(apply);
  }, [apply]);

  const tip = (e: ThreeEvent<PointerEvent> | null) => showTip(tooltip.current, title, e);

  return (
    <group
      position={[project.x, 0, project.z]}
      scale={1.15}
      onClick={(e) => {
        e.stopPropagation();
        if (drag.moved) return;
        showTip(tooltip.current, '', null); // the camera is about to move away from the pointer
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hot.current = true;
        setCursor(document.body, 'pointer');
        tip(e);
        apply();
      }}
      onPointerMove={tip}
      onPointerOut={() => {
        hot.current = false;
        setCursor(document.body, '');
        tip(null);
        apply();
      }}
    >
      <mesh ref={fill} geometry={geo.fill} material={mats.glow} raycast={noRaycast} />
      <lineSegments geometry={geo.line} material={mats.strong} raycast={noRaycast} />
      <mesh position={[0, (project.h + 1.4) / 2, 0]} visible={false}>
        <boxGeometry args={[3.2, project.h + 1.4, 3.2]} />
      </mesh>
    </group>
  );
}

/** Fixed-angle camera: pans by drag or arrow keys (clamped), and glides to a selected project. */
function Rig({ places, ids, projects }: { places: Place[]; ids: string[]; projects: Project[] }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const advance = useThree((s) => s.advance);
  const placeId = useCity((s) => s.placeId);
  const previewId = useCity((s) => s.previewId);
  const view = useRef({ u: 0, v: 2, zoom: 20 });
  const first = useRef(true);
  const lastFocus = useRef<string | null>(null);
  /** Where the visitor left the overview (null: never panned). "Back to city" returns here, not to the opening view. */
  const rest = useRef<{ u: number; v: number } | null>(null);
  // Never so far out that the screen could show past the generated city, whatever its shape.
  const overview = overviewZoom(size.width, size.height);
  const home = homeHeight(size.height, overview);

  const apply = useMemo(() => () => placeCamera(camera, view.current), [camera]);

  const focusId = previewId ?? placeId;
  useLayoutEffect(() => {
    const place = placeById(places, focusId);
    const index = focusId ? ids.indexOf(focusId) : -1;
    let goal = { u: rest.current?.u ?? 0, v: rest.current?.v ?? home, zoom: overview };
    if (index >= 0) {
      const p = projects[index]!;
      const zoom = overview * 2;
      const at = toScreen(p.x, p.h / 2, p.z);
      const panelOpen = size.width >= 768 && previewId === null;
      goal = { u: at.u + (panelOpen ? PANEL_PX / 2 / zoom : 0), v: at.v, zoom };
    } else if (place?.district === 'cloud') goal = { u: 0, v: 2, zoom: Math.max(overview, Math.min(overview * 2, size.width / 19)) };
    else if (focusId) return; // not built in this sample: leave the view where it is
    const s = view.current;
    gsap.killTweensOf(s);
    if (!first.current && !focusId && lastFocus.current === null) {
      s.zoom = goal.zoom;
      apply();
      invalidate();
      return;
    }
    lastFocus.current = focusId;
    if (first.current || prefersReducedMotion()) {
      first.current = false;
      Object.assign(s, goal);
      apply();
      invalidate();
      return;
    }
    gsap.to(s, { ...goal, duration: 0.9, ease: 'power2.inOut', onUpdate: () => (apply(), advance(performance.now())) });
    return () => void gsap.killTweensOf(s);
  }, [focusId, previewId, overview, home, size.width, places, ids, projects, apply, invalidate, advance]);

  useEffect(() => {
    const el = gl.domElement;
    claimTouch(el);
    let start: { x: number; y: number; u: number; v: number; id: number } | null = null;
    const move = (du: number, dv: number) => {
      view.current.u += du;
      view.current.v += dv;
      apply(); // clamps
      // Only panning the overview is remembered; looking around while zoomed in is not.
      if (lastFocus.current === null) rest.current = { u: view.current.u, v: view.current.v };
      invalidate();
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      gsap.killTweensOf(view.current);
      drag.moved = false;
      start = { x: e.clientX, y: e.clientY, u: view.current.u, v: view.current.v, id: e.pointerId };
    };
    const drift = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_PX) return;
      drag.moved = true;
      setCursor(el, 'grabbing');
      move(start.u - dx / view.current.zoom - view.current.u, start.v + dy / view.current.zoom - view.current.v);
    };
    const up = () => {
      start = null;
      setCursor(el, '');
    };
    const key = (e: KeyboardEvent) => {
      const step = 3;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      const typing = e.target instanceof HTMLElement && !!e.target.closest('input, textarea, [role="dialog"], section, nav');
      if (by && !typing) move(by[0]!, by[1]!);
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', drift);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', drift);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', key);
    };
  }, [gl, apply, invalidate]);

  // Test-only: the sample is never in production builds, and this only runs in the e2e build.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_E2E !== '1') return;
    const api = {
      view: () => ({ ...view.current }),
      gliding: () => gsap.isTweening(view.current),
      drawCalls: () => gl.info.render.calls,
      triangles: () => gl.info.render.triangles,
      screenOf: (i: number) => {
        const p = projects[i];
        if (!p) return null;
        const v = new THREE.Vector3(p.x, p.h * 0.55, p.z).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
    };
    (window as unknown as { __sample?: typeof api }).__sample = api;
    return () => void delete (window as unknown as { __sample?: typeof api }).__sample;
  }, [gl, camera, size, projects]);

  return null;
}

export default function SampleScene({ look, places, world, tooltip, onReady, onDrawn, onLost, onSelect }: { look: Look; places: Place[]; world: Chunk[] | null; tooltip: RefObject<HTMLDivElement | null>; onReady: () => void; onDrawn: () => void; onLost: () => void; onSelect: Select }) {
  const mine = useMemo(() => places.filter((p) => p.kind === 'project' && p.district === 'cloud'), [places]);
  const projects = useMemo(() => buildProjects(mine.length), [mine]);
  const ids = useMemo(() => mine.slice(0, projects.length).map((p) => p.id), [mine, projects]);
  const pixel = look === 'pixel';
  return (
    <Canvas
      key={look}
      orthographic
      flat
      frameloop="demand"
      // Pixel look: a third of the screen's CSS resolution, scaled up with hard edges.
      dpr={pixel ? 0.4 : [1, 2]}
      style={pixel ? { imageRendering: 'pixelated' } : undefined}
      camera={{ near: 1, far: 900, position: [200, 200, 200] }}
      gl={{ antialias: !pixel, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.style.imageRendering = pixel ? 'pixelated' : '';
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onLost();
        });
        onReady();
      }}
      onPointerMissed={() => {
        if (!drag.moved && useCity.getState().placeId !== null) onSelect(null);
      }}
    >
      <color attach="background" args={[ROAD]} />
      {world && <World look={look} world={world} onDrawn={onDrawn} />}
      {projects.map((p, i) => (
        <Building key={ids[i]} id={ids[i]!} title={mine[i]!.title} project={p} look={look} tooltip={tooltip} onSelect={onSelect} />
      ))}
      <Rig places={places} ids={ids} projects={projects} />
    </Canvas>
  );
}
