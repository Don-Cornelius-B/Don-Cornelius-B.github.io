import type { Metadata } from 'next';
import { content } from '@/content';
import { GateLinks } from '@/components/ui/GateLinks';
import { MODE_KEY, MODE_ROUTE } from '@/lib/mode';

export const metadata: Metadata = { title: 'Don Cornelius B' };

// Runs before first paint: returning visitors go straight to their saved route.
// "explorer" only redirects when WebGL exists, otherwise the gate stays and explains why.
// Wrapped in try/catch because localStorage can throw. Plain script: nothing here loads three.js.
const redirectScript = `(function(){try{var m=localStorage.getItem(${JSON.stringify(MODE_KEY)}),t=null;
if(m==='recruiter'){t=${JSON.stringify(MODE_ROUTE.recruiter)}}
else if(m==='explorer'){var c=document.createElement('canvas');if(c.getContext('webgl2')||c.getContext('webgl')){t=${JSON.stringify(MODE_ROUTE.explorer)}}}
if(t){document.documentElement.setAttribute('data-redirecting','');location.replace(t)}}catch(e){}})();`;

export default function Gate() {
  return (
    <>
      <style>{`html[data-redirecting] body{visibility:hidden}`}</style>
      <script dangerouslySetInnerHTML={{ __html: redirectScript }} />
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-12 text-center text-white">
        <p className="text-lg font-semibold text-slate-100">{content.profile.name}</p>
        <p className="mb-6 text-sm text-slate-300">{content.profile.role}</p>
        <h1 className="max-w-xl text-4xl font-extrabold leading-tight sm:text-5xl">
          Here to <span className="text-teal-300">hire</span>, or here to <span className="text-fuchsia-300">explore</span>?
        </h1>
        <GateLinks />
      </main>
    </>
  );
}
