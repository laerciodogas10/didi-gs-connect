import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { resolve } from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      devOptions: {
        enabled: true,
        type: 'module',
      },
      includeAssets: [
        'favicon.ico',
        'pwa-icon-192.svg',
        'pwa-icon-512.svg',
        'pwa-120x120.png',
        'pwa-152x152.png',
        'pwa-167x167.png',
        'pwa-180x180.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'apple-touch-startup-750x1334.png',
        'apple-touch-startup-828x1792.png',
        'apple-touch-startup-1125x2436.png',
        'apple-touch-startup-1170x2532.png',
        'apple-touch-startup-1242x2208.png',
        'apple-touch-startup-1284x2778.png',
        'apple-touch-startup-2048x2732.png'
      ],
      manifest: {
        name: 'Didi Gás',
        short_name: 'Didi Gás',
        description: 'Sistema de gestão de vendas de gás',
        theme_color: '#1e3a8a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'pwa-icon-192.svg', sizes: '192x192', type: 'image/svg+xml' },
          { src: 'pwa-icon-512.svg', sizes: '512x512', type: 'image/svg+xml' },
          { src: 'pwa-icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // As funções da Vercel não podem cair no index.html do cache
        navigateFallbackDenylist: [/^\/api\//],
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
          },
          {
            urlPattern: /^https:\/\/cdnjs\.cloudflare\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'cdnjs-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    port: 3005,
    open: true
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
})
