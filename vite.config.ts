import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Breakout Finder',
        short_name: 'Breakouts',
        description: 'Daily breakout stocks from the Nifty 500 and S&P 500 with entry, stop-loss and targets',
        theme_color: '#ffffff',
        background_color: '#f9fafb',
        display: 'standalone',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Never serve the scan data or the live scan from the offline cache
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [{ urlPattern: /\/data(-us)?\.json$/, handler: 'NetworkFirst', options: { cacheName: 'scan-data' } }],
        globIgnores: ['**/data.json', '**/data-us.json'],
      },
    }),
  ],
})
