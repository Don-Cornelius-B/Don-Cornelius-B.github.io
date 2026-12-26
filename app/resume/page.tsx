import type { Metadata } from 'next';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { collectUnconfirmed } from '@/content/todo';
import { SwitchMode } from '@/components/ui/SwitchMode';
import { ExternalLink, GameList, ProjectCard, Section } from '@/components/resume/sections';

const view = publicContent(content);
const { profile } = view;

export const metadata: Metadata = {
  title: `${profile.name} · ${profile.role}`,
  description: profile.summary,
};

// Build-time warning (never fails the build): records still waiting for Don's confirmation.
const unconfirmed = collectUnconfirmed({ featured: view.featured, games: view.games, achievements: view.achievements });
if (unconfirmed.length > 0) {
  console.warn(`\n[content] WARNING: ${unconfirmed.length} records are still confirmed:false and are shown on /resume: ${unconfirmed.join(', ')}\n`);
}

export default function ResumePage() {
  return (
    <main id="main" className="mx-auto max-w-3xl bg-white px-5 py-8 font-sans text-slate-900 sm:px-8 sm:py-12 print:max-w-none print:px-0 print:py-0">
      <div className="mb-6 flex justify-end print:hidden">
        <SwitchMode current="recruiter" tone="light" />
      </div>
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{profile.name}</h1>
        <p className="mt-1 text-lg text-slate-700">{profile.role}</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-800">{profile.summary}</p>
        <p className="mt-4 print:hidden">
          <a
            href={profile.resume.path}
            download
            className="inline-flex min-h-11 items-center rounded bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800"
          >
            Download resume (PDF)
          </a>
        </p>
      </header>

      <Section id="projects" title="Projects">
        <div className="space-y-5">
          {view.featured.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
        {view.games.length > 0 && (
          <div className="mt-6">
            <h3 className="text-base font-bold text-slate-900">Game development</h3>
            <GameList games={view.games} />
          </div>
        )}
      </Section>

      <Section id="skills" title="Skills">
        <dl className="space-y-1.5 text-sm">
          {view.skills.map((g) => (
            <div key={g.category} className="sm:flex sm:gap-3">
              <dt className="font-semibold text-slate-900 sm:w-56 sm:shrink-0">{g.category}</dt>
              <dd className="text-slate-800">{g.skills.join(', ')}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {view.achievements.length > 0 && (
        <Section id="achievements" title="Achievements">
          <ul className="space-y-2 text-sm">
            {view.achievements.map((a) => (
              <li key={a.id}>
                <span className="font-semibold text-slate-900">{a.title}</span>, {a.org} ({a.date}).{a.detail ? ` ${a.detail}` : ''}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="education" title="Education">
        <ul className="space-y-2 text-sm">
          {view.education.map((e) => (
            <li key={e.id}>
              <span className="font-semibold text-slate-900">{e.degree}</span>, {e.institution}, {e.location} ({e.period}).{e.detail ? ` ${e.detail}` : ''}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="contact" title="Contact">
        <ul className="space-y-1 text-sm">
          <li>
            Email: <ExternalLink href={`mailto:${profile.email}`}>{profile.email}</ExternalLink>
          </li>
          <li>
            GitHub: <ExternalLink href={profile.links.github}>{profile.links.github.replace('https://', '')}</ExternalLink>
          </li>
          <li>
            LinkedIn: <ExternalLink href={profile.links.linkedin}>{profile.links.linkedin.replace('https://', '')}</ExternalLink>
          </li>
          {profile.links.live && (
            <li>
              Website: <ExternalLink href={profile.links.live}>{profile.links.live.replace('https://', '')}</ExternalLink>
            </li>
          )}
          <li>Location: {profile.location}</li>
        </ul>
      </Section>
    </main>
  );
}
