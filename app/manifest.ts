import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'YieldID',
    short_name: 'YieldID',
    description: 'Name your wallets, rank stable venues net of move cost, and sign every switch yourself.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0e1512',
    theme_color: '#0e1512',
    icons: [
      { src: '/brand/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
