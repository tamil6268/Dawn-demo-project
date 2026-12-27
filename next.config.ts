import type { NextConfig } from 'next';
const headers = [
  { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];
export default {
  output: process.env.STANDALONE ? 'standalone' : undefined,
  poweredByHeader: false, reactStrictMode: true,
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingIncludes: { '/**': ['./node_modules/@electric-sql/pglite/dist/*.{wasm,data}'] },
  images: { formats: ['image/avif', 'image/webp'], qualities: [60, 75] },
  headers: async () => [{ source: '/(.*)', headers }, { source: '/(earth|land|model)/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] }, { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }],
} satisfies NextConfig;
