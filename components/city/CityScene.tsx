'use client';

import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import gsap from 'gsap';
import TestHook from 'city-test-hook';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { CAMERA_DIR, CAMERA_DISTANCE, cityPoints, frameBox, hitSide, layoutCity, type Block, type Insets, type Orientation, type Slab } from '@/lib/layout';
import { PALETTE } from '@/lib/palette';
import { DISTRICTS, placeById, type Place } from '@/lib/places';
import { buildingSpec } from '@/lib/buildings';
import { buildBuildingGeometry } from './buildingGeometry';
import { buildPropGeometry } from './propGeometry';
import { districtProps } from '@/lib/props';
import { useCity } from '@/lib/store';
import { prefersReducedMotion, sceneState } from './sceneState';

/** The city: one merged mesh per building on a slab per district (shapes in lib/buildings.ts, colours in lib/palette.ts). */

/** A selected block rises by this much. */
const LIFT = 0.35;
/** Selected, previewed and hovered buildings glow in their own district colour (emissive), so the hue is kept. */
const SELECTED_GLOW = 0.34;
const PREVIEW_GLOW = 0.26;
const HOVER_GLOW = 0.16;
/** A focused district gets a bright rim of its own colour around its slab; the slab and buildings keep their colours. */
const HALO_MARGIN = 0.5;
const isTouch = (e: { nativeEvent: Event }) => ((e.nativeEvent as PointerEvent).pointerType ?? 'mouse') !== 'mouse';
/** Width kept free for the desktop panel (26rem + its 1rem margin + a gap) when a building is open. */
const PANEL_INSET = 448;
const DESKTOP_MIN_WIDTH = 768;
/** A district never fills more than this many times the overview zoom, so small ones don't balloon. */
const MAX_DISTRICT_ZOOM = 2.6;
/** On narrow screens a district may fill the width, so the zoom cap is looser. */
const MAX_DISTRICT_ZOOM_NARROW = 5;
/** Room for the district name chip at the bottom, and for the open Places drawer on desktop. */
const CHIP_INSET = 72;
const DRAWER_INSET = 368;
const GLIDE_SECONDS = 0.9;

type Tip = { el: RefObject<HTMLDivElement | null> };
const showTip = (tip: Tip, text: string, e: ThreeEvent<PointerEvent>) => {
  const el = tip.el.current;
  if (!el || isTouch(e)) return; // no tooltips on touch: there is no hover
  el.textContent = text;
  el.style.display = 'block';
  el.style.transform = `translate(${e.nativeEvent.offsetX + 14}px, ${e.nativeEvent.offsetY + 14}px)`;
};
const hideTip = (tip: Tip) => {
  const el = tip.el.current;
  if (el) el.style.display = 'none';
};

type Select = (id: string | null) => void;

function BlockMesh({ block, title, tip, onTap }: { block: Block; title: string; tip: Tip; onTap: (block: Block, touch: boolean) => void }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const hit = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const advance = useThree((s) => s.advance);
  const base = useMemo(() => new THREE.Color(PALETTE[block.district].block), [block.district]);
  // One merged geometry per building (vertex colours), so it stays a single draw call.
  const geometry = useMemo(() => {
    const spec = buildingSpec(block.kind as 'project', block.district, block.variant, block.w, block.d);
    return buildBuildingGeometry(spec.parts, block.district, block.variant, spec.height);
  }, [block.kind, block.district, block.variant, block.w, block.d]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const hot = useRef(false);
  const restY = block.h / 2;

  const apply = useCallback(() => {
    const g = group.current;
    const m = body.current;
    if (!g || !m) return;
    const { placeId, previewId } = useCity.getState();
    const selected = placeId === block.id;
    const previewed = previewId === block.id;
    const amount = selected ? SELECTED_GLOW : previewed ? PREVIEW_GLOW : hot.current ? HOVER_GLOW : 0;
    (m.material as THREE.MeshLambertMaterial).emissive.copy(base).multiplyScalar(amount);
    const y = restY + (selected ? LIFT : 0);
    if (Math.abs(g.position.y - y) > 1e-4) {
      gsap.killTweensOf(g.position);
      if (prefersReducedMotion()) g.position.y = y;
      else gsap.to(g.position, { y, duration: 0.3, ease: 'power2.out', onUpdate: () => advance(performance.now()) });
    }
    invalidate();
  }, [base, block.id, invalidate, advance, restY]);

  useEffect(() => {
    const g = group.current;
    const h = hit.current;
    if (g) sceneState.meshes.set(block.id, g);
    if (h) sceneState.hits.set(block.id, h);
    if (h) h.scale.set(hitSide(block.w, sceneState.zoom), block.h, hitSide(block.d, sceneState.zoom));
    apply();
    const unsub = useCity.subscribe(apply);
    return () => {
      unsub();
      sceneState.meshes.delete(block.id);
      sceneState.hits.delete(block.id);
    };
  }, [apply, block.id, block.w, block.d, block.h]);

  return (
    <group
      ref={group}
      position={[block.x, restY, block.z]}
      onClick={(e) => {
        e.stopPropagation();
        onTap(block, isTouch(e));
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hot.current = true;
        sceneState.hoverId = block.id;
        document.body.style.cursor = 'pointer';
        showTip(tip, title, e); // a building's name always wins over its district's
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
      <mesh ref={body} geometry={geometry}>
        <meshLambertMaterial vertexColors />
      </mesh>
      {/* Invisible, padded tap area (never drawn). Resized when the zoom changes, see Rig. */}
      <mesh ref={hit} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
    </group>
  );
}

function SlabMesh({ slab, blocks, name, tip, onSelect }: { slab: Slab; blocks: Block[]; name: string; tip: Tip; onSelect: Select }) {
  const halo = useRef<THREE.Mesh>(null);
  const propsMesh = useRef<THREE.Mesh>(null);
  const slabMesh = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const base = useMemo(() => new THREE.Color(PALETTE[slab.id].slab), [slab.id]);
  const rim = useMemo(() => new THREE.Color(PALETTE[slab.id].rim), [slab.id]);
  // Static props, merged into one mesh per district. They never take a click or tap (see below).
  const propsGeometry = useMemo(() => buildPropGeometry(districtProps(slab, blocks), slab.id), [slab, blocks]);
  useEffect(() => () => propsGeometry.dispose(), [propsGeometry]);
  const apply = useCallback(() => {
    const h = halo.current;
    if (!h) return;
    const { placeId, previewId } = useCity.getState();
    h.visible = placeId === slab.id || previewId === slab.id;
    invalidate();
  }, [slab.id, invalidate]);
  useEffect(() => {
    if (halo.current) sceneState.halos.set(slab.id, halo.current);
    if (propsMesh.current) sceneState.propMeshes.set(slab.id, propsMesh.current);
    if (slabMesh.current) sceneState.slabMeshes.set(slab.id, slabMesh.current);
    apply();
    const unsub = useCity.subscribe(apply);
    return () => {
      unsub();
      sceneState.halos.delete(slab.id);
      sceneState.propMeshes.delete(slab.id);
      sceneState.slabMeshes.delete(slab.id);
    };
  }, [apply, slab.id]);
  // A building's tooltip (and hover) wins: the slab only speaks when no building is under the pointer.
  return (
    <group position={[slab.x, 0, slab.z]}>
      <mesh
        ref={slabMesh}
        position={[0, -0.1, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(slab.id);
        }}
        onPointerOver={(e) => {
          document.body.style.cursor = 'pointer';
          if (sceneState.hoverId === null) showTip(tip, name, e);
        }}
        onPointerMove={(e) => {
          if (sceneState.hoverId === null) showTip(tip, name, e);
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
          if (sceneState.hoverId === null) hideTip(tip);
        }}
      >
        <boxGeometry args={[slab.w, 0.2, slab.d]} />
        <meshLambertMaterial color={base} />
      </mesh>
      {/* Props: decoration only. raycast is disabled so a click or tap always reaches the building or slab behind. */}
      <mesh ref={propsMesh} geometry={propsGeometry} raycast={() => null}>
        <meshLambertMaterial vertexColors />
      </mesh>
      {/* Focus rim: a slightly larger plate just under the slab, shown while the district is focused. Not clickable. */}
      <mesh ref={halo} position={[0, -0.13, 0]} visible={false} raycast={() => null}>
        <boxGeometry args={[slab.w + HALO_MARGIN, 0.2, slab.d + HALO_MARGIN]} />
        <meshBasicMaterial color={rim} toneMapped={false} />
      </mesh>
    </group>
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
  const advance = useThree((s) => s.advance);
  const placeId = useCity((s) => s.placeId);
  const previewId = useCity((s) => s.previewId);
  const focusId = previewId ?? placeId; // keyboard preview in the Places list wins while it lasts
  const state = useRef({ tx: 0, ty: 0, tz: 0, zoom: 1 });
  const last = useRef<{ focusId: string | null; w: number; h: number; blocks: Block[] } | null>(null);

  const frame = useMemo(() => {
    const overview = frameBox(cityPoints(slabs, blocks), size.width, size.height, { insets: INSETS });
    const place = placeById(places, focusId);
    if (!place) return overview;
    const wide = size.width >= DESKTOP_MIN_WIDTH;
    const panelOpen = place.kind !== 'district' && wide && previewId === null;
    const chip = place.kind === 'district' && previewId === null;
    const pts = cityPoints(
      slabs.filter((s) => s.id === place.district),
      blocks.filter((b) => b.district === place.district),
    );
    return frameBox(pts, size.width, size.height, {
      // Wide screens leave breathing room; narrow ones let the district fill the width.
      margin: wide ? 1.3 : 1.08,
      maxZoom: overview.zoom * (wide ? MAX_DISTRICT_ZOOM : MAX_DISTRICT_ZOOM_NARROW),
      insets: {
        top: INSETS.top,
        right: INSETS.right + (panelOpen ? PANEL_INSET : 0),
        bottom: INSETS.bottom + (chip ? CHIP_INSET : 0),
        left: INSETS.left + (previewId !== null && wide ? DRAWER_INSET : 0),
      },
    });
  }, [places, slabs, blocks, focusId, previewId, size.width, size.height]);

  useLayoutEffect(() => {
    const s = state.current;
    // Draw the frame right here (advance) instead of invalidate(): an invalidate inside GSAP's tick is
    // served by the *next* animation frame, which halves the glide to every other frame.
    const set = (draw: () => void) => () => {
      applyFrame(camera, [s.tx, s.ty, s.tz], s.zoom);
      setZoom(s.zoom);
      draw();
    };
    const snap = set(invalidate);
    const step = set(() => advance(performance.now()));
    const prev = last.current;
    last.current = { focusId, w: size.width, h: size.height, blocks };
    // Glide only when the focus changed; first frame, resize and relayout snap.
    const glide = prev !== null && prev.focusId !== focusId && prev.w === size.width && prev.h === size.height && prev.blocks === blocks && !prefersReducedMotion();
    gsap.killTweensOf(s);
    const [tx, ty, tz] = frame.target;
    if (!glide) {
      Object.assign(s, { tx, ty, tz, zoom: frame.zoom });
      sceneState.gliding = false;
      snap();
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
      onUpdate: step,
      onComplete: () => {
        sceneState.gliding = false;
        snap();
      },
    });
    return () => {
      gsap.killTweensOf(s);
    };
  }, [frame, camera, invalidate, advance, focusId, size.width, size.height, blocks]);

  return null;
}

/** Keeps every block's invisible tap area at about 44px on screen as the zoom changes. */
function setZoom(zoom: number) {
  sceneState.zoom = zoom;
  for (const [id, h] of sceneState.hits) {
    const b = sceneState.blockDims.get(id);
    if (b) h.scale.set(hitSide(b.w, zoom), b.h, hitSide(b.d, zoom));
  }
}

function Scene({ places, tip, onSelect }: { places: Place[]; tip: Tip; onSelect: Select }) {
  const size = useThree((s) => s.size);
  // A tall screen gets a tall city, a wide one a wide city.
  const orientation: Orientation = size.width / size.height < 0.9 ? 'portrait' : 'landscape';
  const { slabs, blocks } = useMemo(() => layoutCity(places, orientation), [places, orientation]);
  const title = (id: string) => places.find((p) => p.id === id)!.title;

  useEffect(() => {
    sceneState.blockDims.clear();
    for (const b of blocks) sceneState.blockDims.set(b.id, b);
    setZoom(sceneState.zoom);
  }, [blocks]);

  // Mouse: a building opens at once. Touch: the first tap zooms to its district, the next opens it.
  const onTap = useCallback(
    (block: Block, touch: boolean) => {
      const current = placeById(places, useCity.getState().placeId);
      if (touch && current?.district !== block.district) onSelect(block.district);
      else onSelect(block.id);
    },
    [places, onSelect],
  );
  return (
    <>
      <Rig places={places} slabs={slabs} blocks={blocks} />
      {slabs.map((sl) => (
        <SlabMesh key={sl.id} slab={sl} blocks={blocks} name={DISTRICTS.find((d) => d.id === sl.id)!.name} tip={tip} onSelect={onSelect} />
      ))}
      {blocks.map((b) => (
        <BlockMesh key={b.id} block={b} title={title(b.id)} tip={tip} onTap={onTap} />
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
      flat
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
      {/* Flat output (no tone mapping) so colours render as authored. Lambert output is colour * (ambient + key * cos) / pi,
          so a top face (about 0.8 of the key light) lands at ~1.0: full colour. The key comes from the right so the
          two visible walls differ: a lit one and a shaded one. */}
      <ambientLight intensity={1.5} color="#eef2ff" />
      <directionalLight position={[10, 14, 3]} intensity={2} />
      <Scene places={places} tip={tip} onSelect={onSelect} />
    </Canvas>
  );
}
