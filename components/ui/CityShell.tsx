'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CityCanvas } from '@/components/ui/CityCanvas';
import { NoWebGLNotice } from '@/components/ui/NoWebGLNotice';
import { SwitchMode } from '@/components/ui/SwitchMode';
import { PlacesMenu } from '@/components/ui/PlacesMenu';
import { PanelBody } from '@/components/ui/PanelBody';
import type { PublicView } from '@/content/publish';
import { DISTRICTS, parsePlaceParam, placeById, placeHref, type Place } from '@/lib/places';
import { useCity } from '@/lib/store';
import { hasWebGL } from '@/lib/webgl';

const CITY_MARK = 'cityPlace';
const isMarked = () => (window.history.state as Record<string, unknown> | null)?.[CITY_MARK] === true;

const ACCENT_BORDER: Record<string, string> = {
  teal: 'border-teal-400',
  fuchsia: 'border-fuchsia-400',
  orange: 'border-orange-400',
  green: 'border-green-400',
  yellow: 'border-yellow-300',
};

const primary =
  'inline-flex min-h-11 items-center rounded bg-teal-300 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/**
 * The non-3D way into the city: Places menu + panels. Step 4b adds the 3D scene next to it;
 * both drive the same `placeId` in the store, which is mirrored to `?place=` in the URL.
 */
export function CityShell({ places, view }: { places: Place[]; view: PublicView }) {
  const placeId = useCity((s) => s.placeId);
  const setPlaceId = useCity((s) => s.setPlaceId);
  const trigger = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const place = placeById(places, placeId);
  const [gl, setGl] = useState<'unknown' | 'yes' | 'no'>('unknown');

  // The 3D scene is an extra: without WebGL (or if the context is lost) the menu and panels still work.
  useEffect(() => {
    setGl(hasWebGL() ? 'yes' : 'no'); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // History model: the overview is `/city/`; an open place is ONE extra entry marked with CITY_MARK.
  // Opening from the overview pushes it, switching place while open replaces it, closing goes Back.
  // A deep link is given a synthetic overview entry below it, so Back closes the panel
  // instead of leaving the site. Reloading a marked entry does not add another one.
  useEffect(() => {
    const fromUrl = () => setPlaceId(parsePlaceParam(window.location.search, places));
    const id = parsePlaceParam(window.location.search, places);
    if (id && !isMarked()) {
      window.history.replaceState(null, '', placeHref(null, window.location.pathname));
      window.history.pushState({ [CITY_MARK]: true }, '', placeHref(id, window.location.pathname));
    }
    fromUrl();
    root.current?.setAttribute('data-city-ready', 'true'); // lets tests wait for hydration
    window.addEventListener('popstate', fromUrl);
    return () => window.removeEventListener('popstate', fromUrl);
  }, [places, setPlaceId]);

  const select = useCallback(
    (id: string | null, from?: HTMLElement) => {
      if (from) trigger.current = from;
      const current = useCity.getState().placeId;
      if (id === current) return;
      const base = window.location.pathname;
      if (id === null) {
        // Close: step back onto the overview entry (no new entry). Fall back to replace if this entry isn't ours.
        if (isMarked()) window.history.back();
        else {
          window.history.replaceState(null, '', placeHref(null, base));
          setPlaceId(null);
        }
        return;
      }
      if (current === null) window.history.pushState({ [CITY_MARK]: true }, '', placeHref(id, base));
      else window.history.replaceState({ [CITY_MARK]: true }, '', placeHref(id, base));
      setPlaceId(id);
    },
    [setPlaceId],
  );

  const close = useCallback(() => select(null), [select]);

  // When a panel closes (including via browser Back), put focus back on what opened it.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !place) {
      const el = trigger.current;
      trigger.current = null;
      if (el?.isConnected) el.focus();
    }
    wasOpen.current = !!place;
  }, [place]);

  // Esc returns to the overview.
  useEffect(() => {
    if (!place) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place, close]);

  // Move focus into the panel when a place opens.
  useEffect(() => {
    if (place) heading.current?.focus();
  }, [place]);

  const district = place ? DISTRICTS.find((d) => d.id === place.district) : undefined;

  return (
    <div ref={root} className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-6 text-white sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Explorer</h1>
        <SwitchMode current="explorer" tone="dark" />
      </header>

      <noscript>
        <p className="rounded border border-fuchsia-400 p-3 text-sm">
          The explorer needs JavaScript. <a className="font-semibold underline" href="/resume/">Open the recruiter page</a>, which works without it.
        </p>
      </noscript>

      <div className="grid flex-1 gap-6 md:grid-cols-[18rem_1fr]">
        <div className={place ? 'hidden md:block' : undefined}>
          <PlacesMenu places={places} activeId={placeId} onSelect={select} />
        </div>

        <main id="main" className="relative order-first min-w-0 md:order-none">
          {gl === 'no' && <NoWebGLNotice />}
          {gl === 'yes' && (
            <div className={place ? 'hidden md:block' : undefined}>
              <CityCanvas places={places} onLost={() => setGl('no')} />
            </div>
          )}
          {place && district ? (
            <section
              aria-labelledby="panel-title"
              className={`rounded-lg border-t-8 bg-white p-5 text-slate-900 shadow-lg ${ACCENT_BORDER[district.accent]} ${
                gl === 'yes' ? 'md:absolute md:bottom-4 md:right-4 md:top-4 md:w-[26rem] md:overflow-auto' : ''
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{district.name}</p>
                  <h2 id="panel-title" ref={heading} tabIndex={-1} className="text-xl font-extrabold outline-none">
                    {place.title}
                  </h2>
                </div>
                <button type="button" onClick={close} className={primary}>
                  Back to city
                </button>
              </div>
              <div className="mt-4">
                <PanelBody place={place} places={places} view={view} onSelect={select} />
              </div>
            </section>
          ) : (
            gl === 'no' && <p className="mt-4 rounded-lg border border-slate-700 p-5 text-slate-200">Pick a place from the list to open it.</p>
          )}
        </main>
      </div>
    </div>
  );
}
