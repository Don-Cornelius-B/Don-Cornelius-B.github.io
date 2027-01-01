'use client';

import { DISTRICTS, type Place } from '@/lib/places';

const DOT: Record<string, string> = {
  teal: 'bg-teal-400',
  fuchsia: 'bg-fuchsia-400',
  orange: 'bg-orange-400',
  green: 'bg-green-400',
  yellow: 'bg-yellow-300',
};

const item =
  'flex min-h-11 w-full items-center rounded px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

type PreviewHandlers = { onPreview?: (id: string | null) => void };

// Keyboard focus (not mouse clicks) previews the place in the scene.
const previewProps = (id: string, onPreview?: (id: string | null) => void) => ({
  onFocus: (e: React.FocusEvent<HTMLElement>) => {
    if (onPreview && e.currentTarget.matches(':focus-visible')) onPreview(id);
  },
  onBlur: () => onPreview?.(null),
});

export function PlacesMenu({ places, activeId, onSelect, onPreview }: { places: Place[]; activeId: string | null; onSelect: (id: string, trigger: HTMLElement) => void } & PreviewHandlers) {
  return (
    <nav aria-label="Places" className="text-slate-100">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-300">Places</h2>
      <ul className="space-y-4">
        {DISTRICTS.map((d) => {
          const district = places.find((p) => p.id === d.id);
          if (!district) return null;
          const kids = places.filter((p) => p.district === d.id && p.kind !== 'district');
          return (
            <li key={d.id}>
              <button
                type="button"
                data-place={d.id}
                aria-current={activeId === d.id ? 'true' : undefined}
                onClick={(e) => onSelect(d.id, e.currentTarget)}
                {...previewProps(d.id, onPreview)}
                className={`${item} gap-2 font-bold ${activeId === d.id ? 'bg-slate-700' : 'hover:bg-slate-800'}`}
              >
                <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${DOT[d.accent]}`} />
                {d.name}
              </button>
              <ul className="mt-1 space-y-0.5 border-l border-slate-700 pl-3 ml-4">
                {kids.map((k) => (
                  <li key={k.id}>
                    <button
                      type="button"
                      data-place={k.id}
                      aria-current={activeId === k.id ? 'true' : undefined}
                      onClick={(e) => onSelect(k.id, e.currentTarget)}
                      {...previewProps(k.id, onPreview)}
                      className={`${item} ${activeId === k.id ? 'bg-slate-700 font-semibold' : 'hover:bg-slate-800'}`}
                    >
                      {k.title}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
