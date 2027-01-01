import type { PublicView } from '@/content/publish';
import type { Achievement, Education, Project } from '@/content/schema';

export type DistrictId = 'cloud' | 'arcade' | 'stadium' | 'campus' | 'workshop';

/** Names and accents are fixed by the plan (section 6.3). Colours live with the components. */
export const DISTRICTS: { id: DistrictId; name: string; accent: 'teal' | 'fuchsia' | 'orange' | 'green' | 'yellow' }[] = [
  { id: 'cloud', name: 'Cloud Harbour', accent: 'teal' },
  { id: 'arcade', name: 'Arcade Quarter', accent: 'fuchsia' },
  { id: 'stadium', name: 'Hackathon Stadium', accent: 'orange' },
  { id: 'campus', name: 'Campus', accent: 'green' },
  { id: 'workshop', name: 'Your Workshop', accent: 'yellow' },
];

export const ABOUT_ID = 'about';

export type Place =
  | { id: DistrictId; kind: 'district'; title: string; district: DistrictId }
  | { id: string; kind: 'project'; title: string; district: DistrictId; project: Project }
  | { id: string; kind: 'achievement'; title: string; district: 'stadium'; achievement: Achievement }
  | { id: string; kind: 'education'; title: string; district: 'campus'; education: Education }
  | { id: typeof ABOUT_ID; kind: 'about'; title: string; district: 'workshop' };

/** Every place the city (and the Places menu) offers, derived only from the already-filtered public view. */
export function buildPlaces(view: PublicView): Place[] {
  const places: Place[] = [];
  const projects = [...view.featured, ...view.games];
  for (const d of DISTRICTS) {
    const kids: Place[] = [];
    if (d.id === 'cloud' || d.id === 'arcade' || d.id === 'stadium') {
      for (const p of projects.filter((x) => x.district === d.id)) {
        kids.push({ id: p.id, kind: 'project', title: p.name, district: d.id, project: p });
      }
    }
    if (d.id === 'stadium') {
      for (const a of view.achievements) kids.push({ id: a.id, kind: 'achievement', title: a.title, district: 'stadium', achievement: a });
    }
    if (d.id === 'campus') {
      for (const e of view.education) kids.push({ id: e.id, kind: 'education', title: e.degree, district: 'campus', education: e });
    }
    if (d.id === 'workshop') kids.push({ id: ABOUT_ID, kind: 'about', title: 'About me', district: 'workshop' });
    if (kids.length > 0) places.push({ id: d.id, kind: 'district', title: d.name, district: d.id }, ...kids);
  }
  return places;
}

export const placeById = (places: Place[], id: string | null): Place | undefined => (id ? places.find((p) => p.id === id) : undefined);

/** Reads `?place=` from a query string. Unknown or hidden ids give null (overview). */
export function parsePlaceParam(search: string, places: Place[]): string | null {
  const id = new URLSearchParams(search).get('place');
  return id && places.some((p) => p.id === id) ? id : null;
}

export const placeHref = (id: string | null, base = '/city/'): string => (id ? `${base}?place=${encodeURIComponent(id)}` : base);
