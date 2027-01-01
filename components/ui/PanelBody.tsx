import { ProjectCard, ExternalLink } from '@/components/resume/sections';
import type { PublicView } from '@/content/publish';
import { DISTRICTS, type Place } from '@/lib/places';

const btn =
  'inline-flex min-h-11 items-center rounded border-2 border-slate-900 px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-900 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800';

/** Body of the panel for one place. Uses the same filtered content (and ProjectCard) as /resume. */
export function PanelBody({ place, places, view, onSelect }: { place: Place; places: Place[]; view: PublicView; onSelect: (id: string, trigger: HTMLElement) => void }) {
  const { profile } = view;
  switch (place.kind) {
    case 'project':
      return <ProjectCard p={place.project} heading="none" />;
    case 'achievement': {
      const a = place.achievement;
      const project = places.find((p) => p.kind === 'project' && p.id === a.projectId);
      return (
        <div className="space-y-2 text-sm text-slate-800">
          <p>
            {a.org} ({a.date})
          </p>
          {a.detail && <p>{a.detail}</p>}
          {project && (
            <p>
              <button type="button" className={btn} onClick={(e) => onSelect(project.id, e.currentTarget)}>
                Open project: {project.title}
              </button>
            </p>
          )}
        </div>
      );
    }
    case 'education': {
      const e = place.education;
      return (
        <div className="space-y-1 text-sm text-slate-800">
          <p className="font-semibold text-slate-900">{e.institution}</p>
          <p>
            {e.location} ({e.period})
          </p>
          {e.detail && <p>{e.detail}</p>}
        </div>
      );
    }
    case 'about':
      return (
        <div className="space-y-4 text-sm text-slate-800">
          <p>
            <span className="font-semibold text-slate-900">{profile.name}</span>, {profile.role}
          </p>
          <p>{profile.summary}</p>
          <dl className="space-y-1.5">
            {view.skills.map((g) => (
              <div key={g.category}>
                <dt className="font-semibold text-slate-900">{g.category}</dt>
                <dd>{g.skills.join(', ')}</dd>
              </div>
            ))}
          </dl>
          <ul className="space-y-1">
            <li>
              Email: <ExternalLink href={`mailto:${profile.email}`}>{profile.email}</ExternalLink>
            </li>
            <li>
              GitHub: <ExternalLink href={profile.links.github}>{profile.links.github.replace('https://', '')}</ExternalLink>
            </li>
            <li>
              LinkedIn: <ExternalLink href={profile.links.linkedin}>{profile.links.linkedin.replace('https://', '')}</ExternalLink>
            </li>
            <li>Location: {profile.location}</li>
          </ul>
        </div>
      );
    case 'district': {
      const kids = places.filter((p) => p.district === place.id && p.kind !== 'district');
      return (
        <ul className="space-y-1">
          {kids.map((k) => (
            <li key={k.id}>
              <button type="button" className={btn} onClick={(e) => onSelect(k.id, e.currentTarget)}>
                {k.title}
              </button>
            </li>
          ))}
        </ul>
      );
    }
  }
}

export const districtName = (id: string) => DISTRICTS.find((d) => d.id === id)?.name ?? id;
