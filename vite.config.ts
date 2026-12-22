import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'path';

const REQUIRED_ENV = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  // Sin esta lista la app aceptaría cualquier login.
  'VITE_AUTHORIZED_EMAILS',
];

// Sin .env la app compila igual, pero queda trabada en la pantalla de carga.
function requireEnv(): Plugin {
  return {
    name: 'adiario-require-env',
    apply: 'build',
    config(_, { mode }) {
      const env = loadEnv(mode, __dirname, 'VITE_');
      const missing = REQUIRED_ENV.filter((key) => !env[key]?.trim());
      if (missing.length > 0) {
        throw new Error(
          `Faltan claves en .env: ${missing.join(', ')}. Copiá el .env a la carpeta del proyecto y volvé a compilar.`,
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [
    requireEnv(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: { enabled: true },
      includeAssets: ['icon-ad-192.png', 'icon-ad-512.png'],
      manifest: {
        name: 'A diario',
        short_name: 'Diario',
        description: 'Diario personal privado',
        version: '1.1.0',
        theme_color: '#1A1A1A',
        background_color: '#121212',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon-ad-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-ad-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
        globIgnores: ['**/adiario.png'],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  build: {
    rollupOptions: {
      output: {
        // Librerías en bloques propios: al actualizar la app el teléfono
        // solo vuelve a bajar el código propio, no Firebase ni el editor.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('firebase')) return 'firebase';
          if (id.includes('@tiptap') || id.includes('prosemirror')) return 'editor';
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react';
          return 'vendor';
        },
      },
    },
  },
});
