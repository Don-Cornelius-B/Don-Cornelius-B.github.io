'use client';

import { useEffect, useState } from 'react';
import { hintSeen, markHintSeen } from '@/lib/hint';

const SHOW_SECONDS = 8;

/** One short first-visit hint. Goes away on the first selection or after a few seconds, and is not shown again. */
export function CityHint({ active }: { active: boolean }) {
  const [show, setShow] = useState(false);
  const [verb, setVerb] = useState('Click');

  useEffect(() => {
    if (!active) return;
    if (hintSeen()) return;
    setShow(true); // eslint-disable-line react-hooks/set-state-in-effect
    if (window.matchMedia('(pointer: coarse)').matches) setVerb('Tap'); // touch screens tap, they do not click
    const t = window.setTimeout(() => {
      setShow(false);
      markHintSeen();
    }, SHOW_SECONDS * 1000);
    return () => window.clearTimeout(t);
  }, [active]);

  // Any interaction that leaves the overview counts as "got it".
  useEffect(() => {
    if (!active && show) {
      setShow(false); // eslint-disable-line react-hooks/set-state-in-effect
      markHintSeen();
    }
  }, [active, show]);

  if (!show || !active) return null;
  return (
    <p role="status" data-city-hint="" className="pointer-events-none fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full bg-slate-950/90 px-4 py-2 text-sm font-semibold text-white shadow ring-1 ring-slate-600">
      {verb} a building
    </p>
  );
}
