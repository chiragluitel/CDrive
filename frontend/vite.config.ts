import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

// Path prefix the app is served under, e.g. '/cdrive/'. Defaults to the site root.
const base = `/${(process.env.VITE_BASE_PATH ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/')
const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-192x192.svg', 'pwa-512x512.svg', 'maskable-icon.svg'],
      manifest: {
        name: 'ChiragDrive',
        short_name: 'ChiragDrive',
        description: 'Google Drive storage gateway for files, folders, sharing, and quota tracking.',
        theme_color: '#f5f5f7',
        background_color: '#f5f5f7',
        display: 'standalone',
        start_url: `${base}all-files`,
        scope: base,
        orientation: 'portrait-primary',
        icons: [
          { src: `${base}pwa-192x192.svg`, sizes: '192x192', type: 'image/svg+xml' },
          { src: `${base}pwa-512x512.svg`, sizes: '512x512', type: 'image/svg+xml' },
          { src: `${base}maskable-icon.svg`, sizes: '512x512', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        // `api` is the nginx proxy prefix for the backend (e.g. the Google OAuth callback is a full-page navigation to it).
        navigateFallbackDenylist: [new RegExp(`^${escapedBase}(api|auth|connected-accounts|files|folders|invites|provider-configs|public|storage|uploads)(/|$)`)],
        globPatterns: ['**/*.{js,css,html,svg,ico,png,webp,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
