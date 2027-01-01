import { isTodo } from './todo.ts';
import type { Content, Project } from './schema.ts';

/**
 * Public-facing view of the content: nothing that still contains a TODO(Don) marker
 * is ever returned, so a placeholder can never be shown as if it were real content.
 */

export const isHttpsUrl = (s: string | undefined): s is string => {
  if (!s || isTodo(s)) return false;
  try {
    return new URL(s).protocol === 'https:';
  } catch {
    return false;
  }
};

const LINK_LABELS = { repo: 'Repository', live: 'Live site', playable: 'Play', video: 'Video' } as const;

export type PublicLink = { label: string; href: string };

export function publicLinks(links: Project['links']): PublicLink[] {
  return (Object.keys(LINK_LABELS) as (keyof typeof LINK_LABELS)[]).flatMap((k) => {
    const href = links[k];
    return isHttpsUrl(href) ? [{ label: LINK_LABELS[k], href }] : [];
  });
}

/** Returns the project with placeholder-only extras removed, or null if any core field is still a TODO. */
export function publishableProject(p: Project): Project | null {
  const core = [p.name, p.oneLine, p.problem, p.myRole, p.period ?? '', p.context ?? '', ...p.highlights, ...p.tech];
  if (core.some(isTodo)) return null;
  const hackathonOk = !p.hackathon || ![p.hackathon.event, p.hackathon.placement ?? '', p.hackathon.date].some(isTodo);
  return {
    ...p,
    credits: p.credits?.filter((c) => !isTodo(c)),
    hackathon: hackathonOk ? p.hackathon : undefined,
    links: Object.fromEntries(publicLinks(p.links).map((l) => [Object.entries(LINK_LABELS).find(([, v]) => v === l.label)![0], l.href])),
  };
}

/** "Solo" or "Team" when the data says so; otherwise nothing. */
export function soloOrTeam(p: Project): 'Solo' | 'Team' | undefined {
  const m = p.context?.match(/^(solo|team)\b/i);
  return m ? (m[1]!.toLowerCase() === 'solo' ? 'Solo' : 'Team') : undefined;
}

export function publicContent(c: Content) {
  const projects = c.projects.flatMap((p) => publishableProject(p) ?? []);
  return {
    profile: c.profile,
    skills: c.skills.groups
      .map((g) => ({ ...g, skills: g.skills.filter((s) => !isTodo(s)) }))
      .filter((g) => !isTodo(g.category) && g.skills.length > 0),
    featured: projects.filter((p) => p.district !== 'arcade'),
    games: projects.filter((p) => p.district === 'arcade'),
    education: c.education.filter((e) => ![e.institution, e.degree, e.period, e.location, e.detail ?? ''].some(isTodo)),
    achievements: c.achievements.filter((a) => ![a.title, a.org, a.date, a.detail ?? ''].some(isTodo)),
  };
}

export type PublicView = ReturnType<typeof publicContent>;
