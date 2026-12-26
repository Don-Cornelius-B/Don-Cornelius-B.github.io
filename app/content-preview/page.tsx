import type { Metadata } from 'next';
import { content } from '@/content';
import { collectTodos, collectUnconfirmed, isTodo } from '@/content/todo';

// Temporary review page for Phase 1. Remove in Phase 10 (listed in NOTES.md).
export const metadata: Metadata = { title: 'Content preview', robots: { index: false, follow: false } };

function T({ children }: { children: string }) {
  return isTodo(children) ? <mark className="rounded bg-yellow-300 px-1 text-black">{children}</mark> : <>{children}</>;
}

export default function ContentPreview() {
  const todos = collectTodos(content);
  const unconfirmed = collectUnconfirmed(content);
  const { profile, skills, projects, education, achievements, pending } = content;
  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6 text-slate-900">
      <h1 className="text-2xl font-bold">Content preview (temporary)</h1>
      <p>
        {todos.length} TODO(Don) placeholders, {unconfirmed.length} records carried over from v1 and not yet confirmed.
      </p>

      <section>
        <h2 className="text-xl font-semibold">Profile</h2>
        <p>{profile.name} — {profile.role}</p>
        <p>{profile.summary}</p>
        <p>{profile.location} · {profile.email}</p>
        <p>{profile.links.github} · {profile.links.linkedin} · {profile.links.live}</p>
        <p>Resume: {profile.resume.path} {profile.resume.note && <T>{profile.resume.note}</T>}</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Skills</h2>
        {skills.groups.map((g) => (
          <p key={g.category}><T>{g.category}</T>: {g.skills.map((s, i) => <span key={i}><T>{s}</T> </span>)}</p>
        ))}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Projects</h2>
        {projects.map((p) => (
          <article key={p.id} className="mt-4 border-t pt-2">
            <h3 className="font-semibold">{p.name} <small>({p.district}, {p.status}{p.context ? `, ${p.context}` : ''}{p.period ? `, ${p.period}` : ''})</small></h3>
            <p><T>{p.oneLine}</T></p>
            <p><b>Problem:</b> <T>{p.problem}</T></p>
            <p><b>Role:</b> <T>{p.myRole}</T></p>
            <ul className="list-disc pl-6">{p.highlights.map((h, i) => <li key={i}><T>{h}</T></li>)}</ul>
            <p><b>Tech:</b> {p.tech.join(', ')}</p>
            <p><b>Links:</b> {Object.entries(p.links).map(([k, v]) => <span key={k}>{k}: <T>{v}</T> </span>)}</p>
            {p.credits && <p><b>Credits:</b> {p.credits.map((c, i) => <T key={i}>{c}</T>)}</p>}
            {p.hackathon && <p><b>Hackathon:</b> {p.hackathon.event}, {p.hackathon.placement}, {p.hackathon.date}</p>}
          </article>
        ))}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Education</h2>
        {education.map((e) => <p key={e.id}>{e.period}: {e.degree}, {e.institution}, {e.location}. {e.detail}</p>)}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Achievements</h2>
        {achievements.map((a) => <p key={a.id}>{a.date}: {a.title}, {a.org}. {a.detail}</p>)}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Still to come from Don</h2>
        <ul className="list-disc pl-6">{pending.map((x) => <li key={x.id}>{x.area}: <T>{x.what}</T></li>)}</ul>
      </section>
    </main>
  );
}
