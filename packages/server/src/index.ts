/** Démarrage du salon local, pour le développement : un port, un processus. */

import { CHANNEL_PATH } from '@motustom/engine';

import { createMotustomServer } from './app.js';

// 3006 : les voisins occupent déjà 3001 à 3005, et deux jeux qui se battent
// pour un port sont deux jeux dont un ne démarre pas.
const PORT = Number(process.env.PORT ?? 3006);

createMotustomServer().listen(PORT, () => {
  console.log(`Le salon de Motustom écoute sur ws://localhost:${String(PORT)}${CHANNEL_PATH}`);
});
