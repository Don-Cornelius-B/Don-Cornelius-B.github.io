import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { collectTodos } from '@/content/todo';
import { ABOUT_ID, DISTRICTS, buildPlaces, parsePlaceParam, placeHref } from '@/lib/places';

const view = publicContent(content);
const places = buildPlaces(view);

describe('places', () => {
  it('has unique ids, and none collide with district ids or the About id', () => {
    const ids = places.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kids = places.filter((p) => p.kind !== 'district');
    for (const k of kids) expect(DISTRICTS.map((d) => d.id as string)).not.toContain(k.id);
  });

  it('offers every visible project exactly once, and nothing hidden', () => {
    const projectIds = places.filter((p) => p.kind === 'project').map((p) => p.id);
    expect(projectIds.sort()).toEqual([...view.featured, ...view.games].map((p) => p.id).sort());
    expect(projectIds).not.toContain('portfolio-v2');
  });

  it('puts every award in the stadium and every education entry on campus, plus About in the workshop', () => {
    expect(places.filter((p) => p.kind === 'achievement').every((p) => p.district === 'stadium')).toBe(true);
    expect(places.filter((p) => p.kind === 'education').length).toBe(view.education.length);
    expect(places.find((p) => p.id === ABOUT_ID)?.district).toBe('workshop');
  });

  it('never carries a TODO(Don) string', () => {
    expect(collectTodos(places)).toEqual([]);
  });

  it('parses ?place= and ignores unknown or hidden ids', () => {
    expect(parsePlaceParam('?place=autoguard-loop', places)).toBe('autoguard-loop');
    expect(parsePlaceParam('?place=cloud', places)).toBe('cloud');
    expect(parsePlaceParam('?place=portfolio-v2', places)).toBeNull();
    expect(parsePlaceParam('?place=nope', places)).toBeNull();
    expect(parsePlaceParam('', places)).toBeNull();
  });

  it('builds shareable hrefs', () => {
    expect(placeHref('autoguard-loop')).toBe('/city/?place=autoguard-loop');
    expect(placeHref(null)).toBe('/city/');
  });
});
