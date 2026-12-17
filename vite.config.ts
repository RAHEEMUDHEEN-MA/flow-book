import { execSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

/** The commit this build is made from, shown under More so a person can tell which version they are on. */
const commit = (() => {
  try {
    return process.env.GITHUB_SHA?.slice(0, 7) || execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
})();

// https://vitejs.dev/config/
export default defineConfig({
  define: { __BUILD_COMMIT__: JSON.stringify(commit), __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  // In development the API runs on its own port (npm run dev:server).
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  // The redesign's preview pages (mock data) go out with the app, at /design/, so they can be reviewed from a phone
  // anywhere. Remove this, and the two `design` lines below, once the redesign is in the app.
  build: {
    rollupOptions: {
      input: [
        resolve(__dirname, 'index.html'),
        ...readdirSync(resolve(__dirname, 'design'))
          .filter((f) => f.endsWith('.html'))
          .map((f) => resolve(__dirname, 'design', f)),
      ],
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'vite.svg'],
      manifest: {
        name: 'Flow Book',
        short_name: 'FlowBook',
        description: 'Personal finance tracking PWA',
        theme_color: '#f3f3f6',
        background_color: '#f3f3f6',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        // /api is the server's, never the app's page.
        navigateFallbackDenylist: [/^\/api\//, /^\/design\//],
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        globIgnores: ['design/**'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
})

