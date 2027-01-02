'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { SampleCanvas, endSampleLoading, sampleLook, type Look } from 'city-sample';
import { CityCanvas } from '@/components/ui/CityCanvas';
import { CityHint } from '@/components/ui/CityHint';
import { NoWebGLNotice } from '@/components/ui/NoWebGLNotice';
import { PanelCard } from '@/components/ui/PanelCard';
import { PlacesMenu } from '@/components/ui/PlacesMenu';
import { SwitchMode } from '@/components/ui/SwitchMode';
import type { PublicView } from '@/content/publish';
import { DISTRICTS, parsePlaceParam, placeById, type Place } from '@/lib/places';
import { useCity } from '@/lib/store';
import { hasWebGL } from '@/lib/webgl';

const CITY_MARK = 'cityPlace';
/** The current address with `?place=` set or removed; anything else in the query (the dev-only `?look=`) is kept. */
function hrefFor(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('place', id);
  else url.searchParams.delete('place');
  return url.pathname + url.search;
}
const isMarked = () => (window.history.state as Record<string, unknown> | null)?.[CITY_MARK] === true;

/** Shown while a district is in focus in the scene: its name and the way back. Its buildings stay clickable behind it. */
function DistrictChip({ name, onClose, headingRef }: { name: string; onClose: () => void; headingRef: RefObject<HTMLHeadingElement | null> }) {
  return (
    <section aria-label={name} className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-slate-950/90 px-4 py-2 text-white shadow-lg ring-1 ring-slate-600 backdrop-blur">
      <h2 ref={headingRef} tabIndex={-1} className="text-base font-extrabold outline-none">
        {name}
      </h2>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-11 items-center rounded bg-teal-300 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Back to city
      </button>
    </section>
  );
}

const floatBtn =
  'pointer-events-auto inline-flex min-h-11 items-center rounded border-2 border-teal-300 bg-slate-950/85 px-4 py-2 text-sm font-semibold text-teal-200 backdrop-blur hover:bg-teal-300 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/**
 * /city. With WebGL: the scene fills the viewport and everything else floats over it
 * (title, Places button + drawer, switch button, panel). Without WebGL: the list is the
 * main content. Both routes drive the same `placeId` in the store, mirrored to `?place=`.
 */
export function CityShell({ places, view }: { places: Place[]; view: PublicView }) {
  const placeId = useCity((s) => s.placeId);
  const setPlaceId = useCity((s) => s.setPlaceId);
  const trigger = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const placesBtn = useRef<HTMLButtonElement>(null);
  const place = placeById(places, placeId);
  const [gl, setGl] = useState<'unknown' | 'yes' | 'no'>('unknown');
  const [drawer, setDrawer] = useState(false);
  const [look, setLook] = useState<Look | null>(null);

  // The 3D scene is an extra: without WebGL (or if the context is lost) the list and panels still work.
  useEffect(() => {
    setGl(hasWebGL() ? 'yes' : 'no'); // eslint-disable-line react-hooks/set-state-in-effect
    setLook(sampleLook(window.location.search));
  }, []);

  useEffect(() => {
    if (gl === 'no') endSampleLoading(); // the list is the content: nothing else is coming
  }, [gl]);

  // History model: the overview is `/city/`; an open place is ONE extra entry marked with CITY_MARK.
  // Opening from the overview pushes it, switching place while open replaces it, closing goes Back.
  // A deep link is given a synthetic overview entry below it, so Back closes the panel
  // instead of leaving the site. Reloading a marked entry does not add another one.
  useEffect(() => {
    const fromUrl = () => setPlaceId(parsePlaceParam(window.location.search, places));
    const id = parsePlaceParam(window.location.search, places);
    if (id && !isMarked()) {
      window.history.replaceState(null, '', hrefFor(null));
      window.history.pushState({ [CITY_MARK]: true }, '', hrefFor(id));
    }
    fromUrl();
    root.current?.setAttribute('data-city-ready', 'true'); // lets tests wait for hydration
    window.addEventListener('popstate', fromUrl);
    return () => window.removeEventListener('popstate', fromUrl);
  }, [places, setPlaceId]);

  const select = useCallback(
    (id: string | null, from?: HTMLElement) => {
      if (from) trigger.current = from;
      setDrawer(false);
      useCity.getState().setPreviewId(null);
      const current = useCity.getState().placeId;
      if (id === current) return;
      if (id === null) {
        // Close: step back onto the overview entry (no new entry). Fall back to replace if this entry isn't ours.
        if (isMarked()) window.history.back();
        else {
          window.history.replaceState(null, '', hrefFor(null));
          setPlaceId(null);
        }
        return;
      }
      if (current === null) window.history.pushState({ [CITY_MARK]: true }, '', hrefFor(id));
      else window.history.replaceState({ [CITY_MARK]: true }, '', hrefFor(id));
      setPlaceId(id);
    },
    [setPlaceId],
  );

  const close = useCallback(() => select(null), [select]);

  // Keyboard focus in the Places list previews a place in the scene (highlight + camera). The brief
  // gap between one item's blur and the next item's focus must not flick the camera back to the overview.
  const previewTimer = useRef<number | null>(null);
  const preview = useCallback((id: string | null) => {
    if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
    if (id) useCity.getState().setPreviewId(id);
    else previewTimer.current = window.setTimeout(() => useCity.getState().setPreviewId(null), 60);
  }, []);
  useEffect(() => () => void (previewTimer.current !== null && window.clearTimeout(previewTimer.current)), []);

  // Clicks in the 3D scene: there is no menu item to give focus back to afterwards.
  const selectFromScene = useCallback(
    (id: string | null) => {
      trigger.current = null;
      select(id);
    },
    [select],
  );

  // When a panel closes (including via browser Back), put focus back on what opened it,
  // or on the Places button if that control is no longer visible (the drawer closes on choice).
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !place) {
      const el = trigger.current;
      trigger.current = null;
      if (el?.isConnected && el.checkVisibility()) el.focus();
      else placesBtn.current?.focus();
    }
    wasOpen.current = !!place;
  }, [place]);

  // Esc: close the drawer first, otherwise leave the open place.
  useEffect(() => {
    if (!place && !drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (drawer) {
        setDrawer(false);
        useCity.getState().setPreviewId(null);
        placesBtn.current?.focus();
      } else close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place, drawer, close]);

  // Move focus into the panel when a place opens.
  useEffect(() => {
    if (place) heading.current?.focus();
  }, [place]);

  if (gl === 'no') {
    return (
      <div ref={root} className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-6 px-4 py-6 text-white sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">Explorer</h1>
          <SwitchMode current="explorer" tone="dark" />
        </header>
        <div className="grid flex-1 gap-6 md:grid-cols-[18rem_1fr]">
          <div className={place ? 'hidden md:block' : undefined}>
            <PlacesMenu places={places} activeId={placeId} onSelect={select} />
          </div>
          <main id="main" className="min-w-0">
            <NoWebGLNotice />
            {place ? (
              <PanelCard place={place} places={places} view={view} onClose={close} onSelect={select} headingRef={heading} className="mt-4 rounded-lg" />
            ) : (
              <p className="mt-4 rounded-lg border border-slate-700 p-5 text-slate-200">Pick a place from the list to open it.</p>
            )}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div ref={root} className="text-white">
      <main id="main">
        {gl === 'yes' && !look && <CityCanvas places={places} onLost={() => setGl('no')} onSelect={selectFromScene} />}
        {gl === 'yes' && look && <SampleCanvas look={look} places={places} onLost={() => setGl('no')} onSelect={selectFromScene} />}
        {place && place.kind === 'district' && (!look || place.id === 'cloud') && (
          <DistrictChip name={DISTRICTS.find((d) => d.id === place.id)!.name} onClose={close} headingRef={heading} />
        )}
        {place && (place.kind !== 'district' || (look && place.id !== 'cloud')) && (
          <PanelCard
            place={place}
            places={places}
            view={view}
            onClose={close}
            onSelect={select}
            headingRef={heading}
            className="fixed inset-0 z-50 overflow-auto md:inset-auto md:bottom-4 md:right-4 md:top-20 md:z-30 md:w-[26rem] md:rounded-lg"
          />
        )}
      </main>

      <header className="pointer-events-none fixed inset-x-3 top-3 z-40 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-extrabold drop-shadow">Explorer</h1>
          <button ref={placesBtn} type="button" aria-expanded={drawer} aria-controls="places-drawer" onClick={() => setDrawer((d) => !d)} className={floatBtn}>
            Places
          </button>
          {/* Right after the button in the DOM, so Tab goes from the button straight into the list. */}
          {drawer && <div aria-hidden="true" onClick={() => setDrawer(false)} className="pointer-events-auto fixed inset-0 -z-10 bg-black/50" />}
          <div id="places-drawer" hidden={!drawer} className="pointer-events-auto fixed bottom-0 left-0 top-0 -z-10 w-[min(22rem,88vw)] overflow-auto bg-slate-950 p-4 pt-20 shadow-2xl">
            <PlacesMenu places={places} activeId={placeId} onSelect={select} onPreview={preview} />
          </div>
        </div>
        <div className={look ? 'pointer-events-auto rounded bg-slate-950/85' : 'pointer-events-auto'}>
          <SwitchMode current="explorer" tone="dark" />
        </div>
      </header>

      {gl === 'yes' && <CityHint active={placeId === null && !drawer} />}

      <noscript>
        <p className="fixed inset-x-3 top-20 z-40 rounded border border-fuchsia-400 bg-slate-950 p-3 text-sm">
          The explorer needs JavaScript. <a className="font-semibold underline" href="/resume/">Open the recruiter page</a>, which works without it.
        </p>
      </noscript>
    </div>
  );
}
