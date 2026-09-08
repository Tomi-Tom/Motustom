import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const resolve = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // `client.ts` et non `index.ts` : ce point d'entrée laisse les vingt-cinq
      // dictionnaires derrière lui. Les importer ici mettrait cinq mégaoctets
      // dans la page, et livrerait au joueur la liste des réponses (R121).
      '@motustom/engine': resolve('../engine/src/client.ts'),
      '@': resolve('./src'),
    },
  },
  server: {
    host: true,
    port: 5177,
    proxy: {
      '/socket.io': { target: 'http://localhost:3006', ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
