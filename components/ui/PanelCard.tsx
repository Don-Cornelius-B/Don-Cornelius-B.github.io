import type { RefObject } from 'react';
import { PanelBody } from '@/components/ui/PanelBody';
import type { PublicView } from '@/content/publish';
import { DISTRICTS, type Place } from '@/lib/places';

const ACCENT_BORDER: Record<string, string> = {
  teal: 'border-teal-400',
  fuchsia: 'border-fuchsia-400',
  orange: 'border-orange-400',
  green: 'border-green-400',
  yellow: 'border-yellow-300',
};

const primary =
  'inline-flex min-h-11 items-center rounded bg-teal-300 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900';

/** The white panel for one open place. `className` decides where it sits (floating over the scene, or in the page). */
export function PanelCard({
  place,
  places,
  view,
  onClose,
  onSelect,
  headingRef,
  className = '',
}: {
  place: Place;
  places: Place[];
  view: PublicView;
  onClose: () => void;
  onSelect: (id: string, trigger: HTMLElement) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
  className?: string;
}) {
  const district = DISTRICTS.find((d) => d.id === place.district)!;
  return (
    <section aria-labelledby="panel-title" className={`border-t-8 bg-white p-5 text-slate-900 shadow-lg ${ACCENT_BORDER[district.accent]} ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{district.name}</p>
          <h2 id="panel-title" ref={headingRef} tabIndex={-1} className="text-xl font-extrabold outline-none">
            {place.title}
          </h2>
        </div>
        <button type="button" onClick={onClose} className={primary}>
          Back to city
        </button>
      </div>
      <div className="mt-4">
        <PanelBody place={place} places={places} view={view} onSelect={onSelect} />
      </div>
    </section>
  );
}
