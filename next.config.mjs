/** @type {import('next').NextConfig} */
// The test-only city hook (window.__cityTest) is compiled in only when NEXT_PUBLIC_E2E=1 (npm run build:e2e).
// In every other build the `city-test-hook` import resolves to a stub that renders nothing.
const e2e = process.env.NEXT_PUBLIC_E2E === '1';
// Art-direction sample (/city/?look=...): in `npm run dev`, or in a build made with NEXT_PUBLIC_SAMPLE=1. Never in production.
const sample = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_SAMPLE === '1';

const nextConfig = {
  turbopack: {
    resolveAlias: {
      'city-sample': sample ? './components/ui/SampleCanvas.tsx' : './components/ui/SampleCanvas.stub.tsx',
      'city-sample-loading': sample ? './components/ui/SampleLoading.tsx' : './components/ui/SampleLoading.stub.tsx',
      'city-test-hook': e2e ? './components/city/TestHook.tsx' : './components/city/TestHook.stub.tsx',
    },
  },
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
