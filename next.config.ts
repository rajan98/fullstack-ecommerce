import type { NextConfig } from 'next';
import { storagePublicHost } from './src/adapters/storage/public-host';
import siteConfig from './site.config';

const storageHost = storagePublicHost(siteConfig.providers.storage, process.env);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Stop `next dev` from writing its own instructions into AGENTS.md.
  agentRules: false,
  // authInterrupts enables forbidden() (403 pages).
  experimental: { agentUpgrade: false, authInterrupts: true },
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
