import type { Metadata } from 'next';
import { SwitchMode } from '@/components/ui/SwitchMode';

export const metadata: Metadata = { title: 'City · Don Cornelius B', robots: { index: false } };

// Placeholder until Phase 4 (city greybox).
export default function City() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-slate-950 px-6 text-center text-white">
      <h1 className="text-3xl font-extrabold">The city is under construction</h1>
      <SwitchMode current="explorer" tone="dark" />
    </main>
  );
}
