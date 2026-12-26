export function NoWebGLNotice({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const cls = tone === 'dark' ? 'border-fuchsia-400 text-slate-100' : 'border-fuchsia-700 text-slate-900';
  return (
    <div role="status" className={`mt-4 rounded border-l-4 bg-transparent p-3 text-sm ${cls}`}>
      <p>The explorer needs WebGL, which this browser does not have or has turned off.</p>
      <p className="mt-1">
        <a href="/resume/" className="font-semibold underline underline-offset-2">
          Open the recruiter page instead
        </a>
      </p>
    </div>
  );
}
