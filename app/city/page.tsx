import type { Metadata } from 'next';
import { SampleLoading } from 'city-sample-loading';
import { CityShell } from '@/components/ui/CityShell';
import { content } from '@/content';
import { publicContent } from '@/content/publish';
import { buildPlaces } from '@/lib/places';

export const metadata: Metadata = { title: 'City · Don Cornelius B', robots: { index: false } };

const view = publicContent(content);
const places = buildPlaces(view);

export default function City() {
  return (
    <div className="min-h-dvh bg-slate-950">
      <CityShell places={places} view={view} />
      <SampleLoading />
    </div>
  );
}
