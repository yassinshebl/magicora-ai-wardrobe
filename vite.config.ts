import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon.png',
        'icons/favicon-64.png',
        'brand/hero-logo.png',
        'brand/header-logo.png',
        'brand/header-logo-ivory.png',
        'brand/watermark-m-burgundy.png',
        'brand/watermark-m-ivory.png',
        'gallery/slide-1.webp',
        'gallery/slide-2.webp',
        'gallery/slide-3.webp',
        'gallery/slide-4.webp',
        'offline.html',
      ],
      manifest: {
        name: 'MAGiCORA - AI Virtual Wardrobe & Try-On',
        short_name: 'MAGiCORA',
        description: 'Intelligence, Styled Beautifully. Your personal AI wardrobe, mood stylist, and virtual try-on mirror.',
        theme_color: '#631722',
        background_color: '#F9F5F0',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.png?v=2',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.png?v=2',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/(firestore|identitytoolkit|securetoken)\.googleapis\.com\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https:\/\/generativelanguage\.googleapis\.com\/.*/i,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});
