import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/devbox/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: '0xKit — Offline CTF Field Kit',
        short_name: '0xKit',
        description: 'One fast, offline, ad-free toolbox for everyday developer utilities.',
        theme_color: '#2f6feb',
        background_color: '#0d1117',
        display: 'standalone',
        start_url: '/devbox/',
        scope: '/devbox/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
})
