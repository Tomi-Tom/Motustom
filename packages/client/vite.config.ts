import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { configVitestRendu } from '@tombp/arcade/test';
import { defineConfig } from 'vite';

const resolve = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// `configVitestRendu()` pose jsdom, `globals` et la mise en scène commune de
// la collection : matchers de jest-dom, doublures de `matchMedia` et
// d'`AudioContext`, nettoyage entre deux tests. C'est ce que faisait notre
// `src/test/setup.ts` (partie 2 du plan), en moins bien : il est parti.
export default defineConfig(configVitestRendu({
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
  test: {
    server: {
      deps: {
        // Le `dist/` du paquet importe ses propres modules sans extension
        // (`from './fiches'`) : Vite le résout, le chargeur ESM de Node — par
        // lequel vitest fait passer les dépendances externes — non. Passer le
        // paquet par Vite règle la question sans y toucher.
        inline: ['@tombp/arcade'],
      },
    },
  },
  server: {
    host: true,
    port: 5177,
    proxy: {
      '/socket.io': { target: 'http://localhost:3006', ws: true },
    },
  },
}));
