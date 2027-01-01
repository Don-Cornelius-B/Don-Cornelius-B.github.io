'use client';

import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import gsap from 'gsap';
import TestHook from 'city-test-hook';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { CAMERA_DIR, CAMERA_DISTANCE, cityPoints, frameBox, layoutCity, type Block, type Insets, type Orientation, type Slab } from '@/lib/layout';
import { DISTRICTS, placeById, type Place } from '@/lib/places';
import { useCity } from '@/lib/store';
import { prefersReducedMotion, sceneState } from './sceneState';

/** Greybox city: flat-coloured blocks on district slabs. No art yet. */

const ACCENT_HEX: Record<string, string> = { teal: '#2dd4bf', fuchsia: '#e879f9', orange: '#fb923c', green: '#4ade80', yellow: '#fde047' };
const accentOf = (district: string) => ACCENT_HEX[DISTRICTS.find((d) => d.id === district)!.accent]!;
const WHITE = new THREE.Color('#ffffff');
const SLAB_MIX = new THREE.Color('#0b1330');

/** A selected block rises by this much. */
const LIFT = 0.35;
/** Width kept free for the desktop panel (26rem + its 1rem margin + a gap) when a building is open. */
const PANEL_INSET = 448;
const DESKTOP_MIN_WIDTH = 768;
/** A district never fills more than this many times the overview zoom, so small ones don't balloon. */
const MAX_DISTRICT_ZOOM = 2.6;
const GLIDE_SECONDS = 0.9;

type Tip = { el: RefObject<HTMLDivElement | null> };
const showTip = (tip: Tip, text: string, e: ThreeEvent<PointerEvent>) => {
  const el = tip.el.current;
  if (!el) return;
  el.textContent = text;
  el.style.display = 'block';
  el.style.transform = `translate(${e.nativeEvent.offsetX + 14}px, ${e.nativeEvent.offsetY + 14}px)`;
};
const hideTip = (tip: Tip) => {
  const el = tip.el.current;
  if (el) el.style.display = 'none';
};

type Select = (id: string | null) => void;

function BlockMesh({ block, title, tip, onSelect }: { block: Block; title: string; tip: Tip; onSelect: Select }) {
  const mesh = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const base = useMemo(() => new THREE.Color(accentOf(block.district)), [block.district]);
  const hot = useRef(false);
  const restY = block.h / 2;

  const apply = useCallback(() => {
    const m = mesh.current;
    if (!m) return;
    const selected = useCity.getState().placeId === block.id;
    (m.material as THREE.MeshLambertMaterial).color.copy(base).lerp(WHITE, selected ? 0.5 : hot.current ? 0.28 : 0);
    const y = restY + (selected ? LIFT : 0);
    if (Math.abs(m.position.y - y) > 1e-4) {
      gsap.killTweensOf(m.position);
      if (prefersReducedMotion()) m.position.y = y;
      else gsap.to(m.position, { y, duration: 0.3, ease: 'power2.out', onUpdate: invalidate });
    }
    invalidate();
  }, [base, block.id, invalidate, restY]);

  useEffect(() => {
    const m = mesh.current;
    if (m) sceneState.meshes.set(block.id, m);
    apply();
    const unsub = useCity.subscribe(apply);
    return () => {
      unsub();
      sceneState.meshes.delete(block.id);
    };
  }, [apply, block.id]);

  return (
    <mesh
      ref={mesh}
      position={[block.x, restY, block.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(block.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hot.current = true;
        sceneState.hoverId = block.id;
        document.body.style.cursor = 'pointer';
        showTip(tip, title, e);
        apply();
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        showTip(tip, title, e);
      }}
      onPointerOut={() => {
        hot.current = false;
        if (sceneState.hoverId === block.id) sceneState.hoverId = null;
        document.body.style.cursor = '';
        hideTip(tip);
        apply();
      }}
    >
      <boxGeometry args={[block.w, block.h, block.d]} />
      <meshLambertMaterial color={base} />
    </mesh>
  );
}

function SlabMesh({ slab, name, tip, onSelect }: { slab: Slab; name: string; tip: Tip; onSelect: Select }) {
  const mesh = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const base = useMemo(() => new THREE.Color(accentOf(slab.id)).lerp(SLAB_MIX, 0.55), [slab.id]);
  const apply = useCallback(() => {
    const m = mesh.current?.material as THREE.MeshLambertMaterial | undefined;
    if (!m) return;
    m.color.copy(base).lerp(WHITE, useCity.getState().placeId === slab.id ? 0.18 : 0);
    invalidate();
  }, [base, slab.id, invalidate]);
  useEffect(() => {
    apply();
    return useCity.subscribe(apply);
  }, [apply]);
  return (
    <mesh
      ref={mesh}
      position={[slab.x, -0.1, slab.z]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(slab.id);
      }}
      onPointerOver={(e) => {
        document.body.style.cursor = 'pointer';
        showTip(tip, name, e);
      }}
      onPointerMove={(e) => showTip(tip, name, e)}
      onPointerOut={() => {
        document.body.style.cursor = '';
        hideTip(tip);
      }}
    >
      <boxGeometry args={[slab.w, 0.2, slab.d]} />
      <meshLambertMaterial color={base} />
    </mesh>
  );
}

function applyFrame(cam: THREE.OrthographicCamera, target: [number, number, number], zoom: number) {
  cam.position.set(target[0] + CAMERA_DIR[0] * CAMERA_DISTANCE, target[1] + CAMERA_DIR[1] * CAMERA_DISTANCE, target[2] + CAMERA_DIR[2] * CAMERA_DISTANCE);
  cam.zoom = zoom;
  cam.lookAt(target[0], target[1], target[2]);
  cam.updateProjectionMatrix();
}

/** Free space kept clear of the floating top bar, in CSS pixels. */
const INSETS: Insets = { top: 68, right: 12, bottom: 12, left: 12 };

/**
 * The camera. Fixed angle, no rotate, no pan: it only moves between framings.
 * Overview = whole city. A selected place = its district, shifted left of the panel on desktop.
 * Moves are glided with GSAP (instant when the user prefers reduced motion, on first frame, and on resize).
 */
function Rig({ places, slabs, blocks }: { places: Place[]; slabs: Slab[]; blocks: Block[] }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const placeId = useCity((s) => s.placeId);
  const state = useRef({ tx: 0, ty: 0, tz: 0, zoom: 1 });
  const last = useRef<{ placeId: string | null; w: number; h: number; blocks: Block[] } | null>(null);

  const frame = useMemo(() => {
    const overview = frameBox(cityPoints(slabs, blocks), size.width, size.height, { insets: INSETS });
    const place = placeById(places, placeId);
    if (!place) return overview;
    const panelOpen = place.kind !== 'district' && size.width >= DESKTOP_MIN_WIDTH;
    const pts = cityPoints(
      slabs.filter((s) => s.id === place.district),
      blocks.filter((b) => b.district === place.district),
    );
    return frameBox(pts, size.width, size.height, {
      margin: 1.3,
      maxZoom: overview.zoom * MAX_DISTRICT_ZOOM,
      insets: { ...INSETS, right: INSETS.right + (panelOpen ? PANEL_INSET : 0) },
    });
  }, [places, slabs, blocks, placeId, size.width, size.height]);

  useLayoutEffect(() => {
    const s = state.current;
    const set = () => {
      applyFrame(camera, [s.tx, s.ty, s.tz], s.zoom);
      invalidate();
    };
    const prev = last.current;
    last.current = { placeId, w: size.width, h: size.height, blocks };
    // Glide only when the selection changed; first frame, resize and relayout snap.
    const glide = prev !== null && prev.placeId !== placeId && prev.w === size.width && prev.h === size.height && prev.blocks === blocks && !prefersReducedMotion();
    gsap.killTweensOf(s);
    const [tx, ty, tz] = frame.target;
    if (!glide) {
      Object.assign(s, { tx, ty, tz, zoom: frame.zoom });
      sceneState.gliding = false;
      set();
      return;
    }
    sceneState.gliding = true;
    gsap.to(s, {
      tx,
      ty,
      tz,
      zoom: frame.zoom,
      duration: GLIDE_SECONDS,
      ease: 'power2.inOut',
      onUpdate: set,
      onComplete: () => {
        sceneState.gliding = false;
        set();
      },
    });
    return () => {
      gsap.killTweensOf(s);
    };
  }, [frame, camera, invalidate, placeId, size.width, size.height, blocks]);

  return null;
}

function Scene({ places, tip, onSelect }: { places: Place[]; tip: Tip; onSelect: Select }) {
  const size = useThree((s) => s.size);
  // A tall screen gets a tall city, a wide one a wide city.
  const orientation: Orientation = size.width / size.height < 0.9 ? 'portrait' : 'landscape';
  const { slabs, blocks } = useMemo(() => layoutCity(places, orientation), [places, orientation]);
  const title = (id: string) => places.find((p) => p.id === id)!.title;
  return (
    <>
      <Rig places={places} slabs={slabs} blocks={blocks} />
      {slabs.map((sl) => (
        <SlabMesh key={sl.id} slab={sl} name={DISTRICTS.find((d) => d.id === sl.id)!.name} tip={tip} onSelect={onSelect} />
      ))}
      {blocks.map((b) => (
        <BlockMesh key={b.id} block={b} title={title(b.id)} tip={tip} onSelect={onSelect} />
      ))}
      <TestHook blocks={blocks} slabs={slabs} insets={INSETS} />
    </>
  );
}

export default function CityScene({
  places,
  tooltip,
  onReady,
  onLost,
  onSelect,
}: {
  places: Place[];
  tooltip: RefObject<HTMLDivElement | null>;
  onReady: () => void;
  onLost: () => void;
  onSelect: Select;
}) {
  const tip = useMemo<Tip>(() => ({ el: tooltip }), [tooltip]);
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  return (
    <Canvas
      orthographic
      frameloop="demand"
      dpr={[1, coarse ? 1.5 : 2]}
      camera={{ near: 0.1, far: 200, position: [CAMERA_DISTANCE, CAMERA_DISTANCE, CAMERA_DISTANCE] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onLost();
        });
        onReady();
      }}
      onPointerMissed={() => {
        hideTip(tip);
        // A click on empty space returns to the overview.
        if (useCity.getState().placeId !== null) onSelect(null);
      }}
    >
      <color attach="background" args={['#0b1330']} />
      <ambientLight intensity={1.6} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} />
      <Scene places={places} tip={tip} onSelect={onSelect} />
    </Canvas>
  );
}
