'use client';

import { useEffect, useState } from 'react';
import { MODE_ROUTE, readMode, saveMode } from '@/lib/mode';
import { hasWebGL } from '@/lib/webgl';
import { NoWebGLNotice } from './NoWebGLNotice';

const base =
  'flex min-h-16 w-full items-center justify-center rounded-lg px-6 py-4 text-xl font-bold text-slate-950 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white';

export function GateLinks() {
  const [noWebGL, setNoWebGL] = useState(false);

  // A saved "explorer" choice without WebGL is not auto-redirected (see the inline script on `/`):
  // explain why instead.
  useEffect(() => {
    if (readMode() === 'explorer' && !hasWebGL()) setNoWebGL(true); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  return (
    <div className="mt-10 w-full max-w-md space-y-4">
      <a href={MODE_ROUTE.recruiter} onClick={() => saveMode('recruiter')} className={`${base} bg-teal-300 hover:bg-teal-200`}>
        I&apos;m recruiting
      </a>
      <a
        href={MODE_ROUTE.explorer}
        onClick={(e) => {
          if (!hasWebGL()) {
            e.preventDefault();
            setNoWebGL(true);
            return;
          }
          saveMode('explorer');
        }}
        className={`${base} bg-fuchsia-300 hover:bg-fuchsia-200`}
      >
        Let me explore
      </a>
      {noWebGL && <NoWebGLNotice />}
    </div>
  );
}
