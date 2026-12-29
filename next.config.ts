import type { NextConfig } from 'next';
import { storagePublicHost } from './src/adapters/storage/public-host';
import { securityHeaders } from './src/config/security-headers';
import siteConfig from './site.config';

const storageHost = storagePublicHost(siteConfig.providers.storage, process.env);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: securityHeaders(siteConfig, {
        storageHost,
        development: process.env.NODE_ENV === 'development',
      }),
    },
  ],
  // Stop `next dev` from writing its own instructions into AGENTS.md.
  agentRules: false,
  // authInterrupts enables forbidden() (403 pages). Server actions accept 5 MB image uploads.
  // Keep inlineCss off: it repeats the whole stylesheet in every page's HTML and RSC payload.
  experimental: {
    agentUpgrade: false,
    authInterrupts: true,
    serverActions: { bodySizeLimit: '6mb' },
  },
  images: {
    remotePatterns: storageHost
      ? [{ protocol: 'https', hostname: storageHost, pathname: '/storage/v1/object/public/**' }]
      : [],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
