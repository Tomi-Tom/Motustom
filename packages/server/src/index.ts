/** Démarrage autonome : un port, un process, le client statique servi avec. */

import { createMotustomServer, SOCKET_PATH } from './app.js';

// 3006 : les voisins occupent déjà 3001 à 3005, et deux jeux qui se battent
// pour un port sont deux jeux dont un ne démarre pas.
const PORT = Number(process.env.PORT ?? 3006);

createMotustomServer().listen(PORT, () => {
  console.log(`Motustom écoute sur http://localhost:${String(PORT)} (canal ${SOCKET_PATH})`);
});
