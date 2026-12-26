import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { isHttpsUrl, publicContent, publicLinks, publishableProject, soloOrTeam } from '@/content/publish';
import { collectTodos } from '@/content/todo';

describe('publish filter', () => {
  const view = publicContent(content);

  it('never lets a TODO(Don) string through', () => {
    expect(collectTodos(view)).toEqual([]);
  });

  it('hides a project whose core text is still a TODO', () => {
    const p = structuredClone(content.projects[0]!);
    p.oneLine = 'TODO(Don): later';
    expect(publishableProject(p)).toBeNull();
  });

  it('drops TODO credits and TODO links but keeps the project', () => {
    const p = structuredClone(content.projects[0]!);
    p.credits = ['TODO(Don): x', 'Real credit'];
    p.links = { repo: 'TODO(Don): link' };
    const out = publishableProject(p)!;
    expect(out.credits).toEqual(['Real credit']);
    expect(out.links).toEqual({});
    expect(publicLinks(out.links)).toEqual([]);
  });

  it('only accepts https URLs for links', () => {
    expect(isHttpsUrl('https://a.dev')).toBe(true);
    for (const bad of ['', '#', 'javascript:alert(1)', 'http://a.dev', 'TODO(Don): x', undefined]) {
      expect(isHttpsUrl(bad)).toBe(false);
    }
  });

  it('splits arcade projects into the compact list', () => {
    expect(view.games.length).toBeGreaterThan(0);
    expect(view.games.every((g) => g.district === 'arcade')).toBe(true);
    expect(view.featured.every((g) => g.district !== 'arcade')).toBe(true);
  });

  it('reports Solo/Team only when the data says it', () => {
    const byId = (id: string) => content.projects.find((p) => p.id === id)!;
    expect(soloOrTeam(byId('eco-city-cleanup'))).toBe('Solo');
    expect(soloOrTeam(byId('virtual-campus-tour'))).toBe('Team');
    expect(soloOrTeam(byId('virtual-computer-lab'))).toBeUndefined();
  });
});
