import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found · Don Cornelius B' };

const link =
  'flex min-h-14 w-full items-center justify-center rounded-lg px-6 py-3 text-lg font-bold text-slate-950 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-12 text-center text-white">
      <p className="text-6xl font-extrabold text-fuchsia-300" aria-hidden="true">
        404
      </p>
      <h1 className="mt-2 text-3xl font-extrabold">This page does not exist</h1>
      <div className="mt-8 w-full max-w-sm space-y-3">
        <a href="/resume/" className={`${link} bg-teal-300 hover:bg-teal-200`}>
          Recruiter page
        </a>
        <a href="/city/" className={`${link} bg-fuchsia-300 hover:bg-fuchsia-200`}>
          Explore the city
        </a>
        <Link href="/" className="flex min-h-11 items-center justify-center text-sm text-slate-300 underline underline-offset-2">
          Back to the start
        </Link>
      </div>
    </main>
  );
}
