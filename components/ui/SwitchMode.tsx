'use client';

import { useState } from 'react';
import { MODE_ROUTE, saveMode, type Mode } from '@/lib/mode';
import { hasWebGL } from '@/lib/webgl';
import { NoWebGLNotice } from './NoWebGLNotice';

const LABEL: Record<Mode, string> = { explorer: 'Switch to Explorer', recruiter: 'Switch to Recruiter view' };
// Shown on narrow screens. The full label stays as the accessible name (it contains the visible text).
const SHORT: Record<Mode, string> = { explorer: 'Explorer', recruiter: 'Recruiter view' };

/** Link to the other experience. Also updates the saved choice. `current` is the page it is placed on. */
export function SwitchMode({ current, tone }: { current: Mode; tone: 'dark' | 'light' }) {
  const target: Mode = current === 'explorer' ? 'recruiter' : 'explorer';
  const [blocked, setBlocked] = useState(false);
  const style =
    tone === 'dark'
      ? 'border-teal-300 text-teal-200 hover:bg-teal-300 hover:text-slate-950 focus-visible:outline-white'
      : 'border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white focus-visible:outline-blue-800';
  return (
    <div className="print:hidden">
      <a
        href={MODE_ROUTE[target]}
        aria-label={LABEL[target]}
        onClick={(e) => {
          if (target === 'explorer' && !hasWebGL()) {
            e.preventDefault();
            setBlocked(true);
            return;
          }
          saveMode(target);
        }}
        className={`inline-flex min-h-11 items-center rounded border-2 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${style}`}
      >
        <span className="sm:hidden">{SHORT[target]}</span>
        <span className="hidden sm:inline">{LABEL[target]}</span>
      </a>
      {blocked && <NoWebGLNotice tone={tone} />}
    </div>
  );
}
