'use client';

import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { CAMERA_DIR, CAMERA_DISTANCE, cityPoints, frameBox, layoutCity, type Block, type Insets, type Orientation, type Slab } from '@/lib/layout';
import { DISTRICTS, type Place } from '@/lib/places';
import { useCity } from '@/lib/store';
import { hoverState } from './hover';
import TestHook from 'city-test-hook';

/** Greybox city: flat-coloured blocks on district slabs. No art yet. */

const ACCENT_HEX: Record<string, string> = { teal: '#2dd4bf', fuchsia: '#e879f9', orange: '#fb923c', green: '#4ade80', yellow: '#fde047' };
const accentOf = (district: string) => ACCENT_HEX[DISTRICTS.find((d) => d.id === district)!.accent]!;
const WHITE = new THREE.Color('#ffffff');
const SLAB_MIX = new THREE.Color('#0b1330');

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


function BlockMesh({ block, title, tip }: { block: Block; title: string; tip: Tip }) {
  const mesh = useRef<THREE.Mesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const base = useMemo(() => new THREE.Color(accentOf(block.district)), [block.district]);
  const hot = useRef(false);

  const apply = useCallback(() => {
    const m = mesh.current?.material as THREE.MeshLambertMaterial | undefined;
    if (!m) return;
    const selected = useCity.getState().placeId === block.id;
    m.color.copy(base).lerp(WHITE, selected ? 0.5 : hot.current ? 0.28 : 0);
    invalidate();
  }, [base, block.id, invalidate]);

  useEffect(() => {
    apply();
    return useCity.subscribe(apply);
  }, [apply]);

  return (
    <mesh
      ref={mesh}
      position={[block.x, block.h / 2, block.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        hot.current = true;
        hoverState.id = block.id;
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
        if (hoverState.id === block.id) hoverState.id = null;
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

function SlabMesh({ slab, name, tip }: { slab: Slab; name: string; tip: Tip }) {
  const color = useMemo(() => new THREE.Color(accentOf(slab.id)).lerp(SLAB_MIX, 0.55), [slab.id]);
  return (
    <mesh
      position={[slab.x, -0.1, slab.z]}
      onPointerOver={(e) => showTip(tip, name, e)}
      onPointerMove={(e) => showTip(tip, name, e)}
      onPointerOut={() => hideTip(tip)}
    >
      <boxGeometry args={[slab.w, 0.2, slab.d]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function applyFrame(cam: THREE.OrthographicCamera, target: [number, number, number], zoom: number) {
  cam.position.set(target[0] + CAMERA_DIR[0] * CAMERA_DISTANCE, target[1] + CAMERA_DIR[1] * CAMERA_DISTANCE, target[2] + CAMERA_DIR[2] * CAMERA_DISTANCE);
  cam.zoom = zoom;
  cam.lookAt(target[0], target[1], target[2]);
  cam.updateProjectionMatrix();
}

/** Frames the whole city for the current viewport. Fixed camera: no rotate, no pan. */
function Rig({ points, insets }: { points: [number, number, number][]; insets: Insets }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const { target, zoom } = frameBox(points, size.width, size.height, { insets });
    applyFrame(camera, target, zoom);
    invalidate();
  }, [points, insets, camera, size.width, size.height, invalidate]);
  return null;
}

/** Free space kept clear of the floating top bar, in CSS pixels. */
const INSETS: Insets = { top: 68, right: 12, bottom: 12, left: 12 };

function Scene({ places, tip }: { places: Place[]; tip: Tip }) {
  const size = useThree((s) => s.size);
  // A tall screen gets a tall city, a wide one a wide city.
  const orientation: Orientation = size.width / size.height < 0.9 ? 'portrait' : 'landscape';
  const { slabs, blocks } = useMemo(() => layoutCity(places, orientation), [places, orientation]);
  const points = useMemo(() => cityPoints(slabs, blocks), [slabs, blocks]);
  const title = (id: string) => places.find((p) => p.id === id)!.title;
  return (
    <>
      <Rig points={points} insets={INSETS} />
      {slabs.map((sl) => (
        <SlabMesh key={sl.id} slab={sl} name={DISTRICTS.find((d) => d.id === sl.id)!.name} tip={tip} />
      ))}
      {blocks.map((b) => (
        <BlockMesh key={b.id} block={b} title={title(b.id)} tip={tip} />
      ))}
      <TestHook blocks={blocks} slabs={slabs} insets={INSETS} />
    </>
  );
}

export default function CityScene({ places, tooltip, onReady, onLost }: { places: Place[]; tooltip: RefObject<HTMLDivElement | null>; onReady: () => void; onLost: () => void }) {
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
      onPointerMissed={() => hideTip(tip)}
    >
      <color attach="background" args={['#0b1330']} />
      <ambientLight intensity={1.6} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} />
      <Scene places={places} tip={tip} />
    </Canvas>
  );
}
