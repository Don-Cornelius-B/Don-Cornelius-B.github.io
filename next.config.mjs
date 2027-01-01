/** @type {import('next').NextConfig} */
// The test-only city hook (window.__cityTest) is compiled in only when NEXT_PUBLIC_E2E=1 (npm run build:e2e).
// In every other build the `city-test-hook` import resolves to a stub that renders nothing.
const e2e = process.env.NEXT_PUBLIC_E2E === '1';

const nextConfig = {
  turbopack: {
    resolveAlias: {
      'city-test-hook': e2e ? './components/city/TestHook.tsx' : './components/city/TestHook.stub.tsx',
    },
  },
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
