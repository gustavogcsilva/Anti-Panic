import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'icons/icon.svg',
        'audio/fallback-calm.wav',
        'audio/piano-suave.wav',
        'audio/meditacao-noturna.wav',
      ],
      manifest: {
        name: 'Respira — Apoio Emocional Imediato',
        short_name: 'Respira',
        description:
          'Botão de pânico sensorial com áudio acolhedor offline, vibração calmante e guia de respiração.',
        theme_color: '#0EA5E9',
        background_color: '#060D1F',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        lang: 'pt-BR',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wav,woff2}'],
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
