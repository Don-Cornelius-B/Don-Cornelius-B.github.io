import * as THREE from 'three';
import type { Prop, PropRole } from '@/lib/props';
import { PALETTE } from '@/lib/palette';
import type { DistrictId } from '@/lib/places';
import { hexToHsl } from '@/lib/colors';
import { mergeParts } from './buildingGeometry';

const FIXED: Partial<Record<PropRole, string>> = {
  water: '#1d90dd',
  quay: '#d4e9ef',
  cargo: '#ff8a3d',
  hull: '#33435f',
  white: '#f8fafc',
  metal: '#a7b3c4',
  dark: '#16213f',
  neonA: '#22e6ff',
  neonB: '#ff4fd8',
  neonC: '#ffe14d',
  leaf: '#1fa653',
  trunk: '#8a5a33',
  path: '#eadfc4',
  wood: '#b07a45',
  gold: '#ffd23f',
};
/** Neon channels above 1 clip to a bright glow under the scene's lights. */
const NEON_BOOST = 2.2;

export function propColor(role: PropRole, district: DistrictId): THREE.Color {
  const base = hexToHsl(PALETTE[district].block);
  switch (role) {
    case 'wall':
      return new THREE.Color(PALETTE[district].block);
    case 'trim':
      return new THREE.Color().setHSL(base.h, base.s * 0.55, 0.82, THREE.SRGBColorSpace);
    case 'flag':
      return new THREE.Color(PALETTE[district].rim);
    default:
      return new THREE.Color(FIXED[role]!);
  }
}

/** One merged geometry with every prop of a district (relative to the slab centre). */
export function buildPropGeometry(props: Prop[], district: DistrictId): THREE.BufferGeometry {
  const g = mergeParts(props, (role) => propColor(role, district), (role) => (role.startsWith('neon') ? NEON_BOOST : 1));
  g.computeBoundingSphere();
  return g;
}
