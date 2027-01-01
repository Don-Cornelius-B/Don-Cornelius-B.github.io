import type { ReactNode } from 'react';
import { publicLinks, soloOrTeam } from '@/content/publish';
import type { Project } from '@/content/schema';

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10 print:mt-6">
      <h2 id={id} className="border-b border-slate-300 pb-1 text-lg font-bold uppercase tracking-wide text-slate-900">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-800 underline underline-offset-2 hover:text-blue-950 print:no-underline">
      {children}
    </a>
  );
}

function TechList({ tech }: { tech: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Technologies">
      {tech.map((t) => (
        <li key={t} className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 print:border print:border-slate-300">
          {t}
        </li>
      ))}
    </ul>
  );
}

/** `heading="none"` drops the title (the city panel already shows it as its own heading). */
export function ProjectCard({ p, heading = 'h3' }: { p: Project; heading?: 'h3' | 'none' }) {
  const links = publicLinks(p.links);
  const meta = [p.status === 'in-progress' ? 'In progress' : undefined, p.context, p.period].filter(Boolean);
  return (
    <article className="break-inside-avoid border-b border-slate-200 pb-5 last:border-0">
      {heading === 'h3' && <h3 className="text-base font-bold text-slate-900">{p.name}</h3>}
      {meta.length > 0 && <p className="text-sm text-slate-600">{meta.join(' · ')}</p>}
      <p className="mt-1 text-sm text-slate-800">{p.oneLine}</p>
      {p.hackathon && (
        <p className="mt-1 text-sm font-medium text-slate-900">
          {[p.hackathon.placement, p.hackathon.event, p.hackathon.date].filter(Boolean).join(' · ')}
        </p>
      )}
      <dl className="mt-2 space-y-2 text-sm text-slate-800">
        <div>
          <dt className="font-semibold text-slate-900">Problem</dt>
          <dd>{p.problem}</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">What I did</dt>
          <dd>
            <p>{p.myRole}.</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {p.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      <div className="mt-3">
        <TechList tech={p.tech} />
      </div>
      {p.credits && p.credits.length > 0 && <p className="mt-2 text-sm text-slate-600">{p.credits.join(' · ')}</p>}
      {links.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={`Links for ${p.name}`}>
          {links.map((l) => (
            <li key={l.href}>
              <ExternalLink href={l.href}>{l.label}</ExternalLink>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function GameList({ games }: { games: Project[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {games.map((g) => {
        const kind = soloOrTeam(g);
        const links = publicLinks(g.links);
        return (
          <li key={g.id} className="break-inside-avoid py-2 text-sm text-slate-800">
            <p>
              <span className="font-semibold text-slate-900">{g.name}</span>
              {kind && <span className="text-slate-600"> ({kind})</span>}
              {'. '}
              {g.oneLine}
            </p>
            <p className="text-slate-600">
              {g.tech.join(', ')}
              {links.map((l) => (
                <span key={l.href}>
                  {' · '}
                  <ExternalLink href={l.href}>{l.label}</ExternalLink>
                </span>
              ))}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
