/**
 * Ce que le paquet serveur offre à qui veut l'héberger.
 *
 * Séparé de `index.ts`, qui lance un processus : un Worker n'ouvre pas de port,
 * il importe ces pièces et les branche à son propre transport. Rien ici ne
 * dépend d'un serveur HTTP ni du paquet `ws`.
 */

export { ChannelIO, type ChannelSession, type ChannelSocket } from './channel-io.js';
export { wireGame, type MinimalIO } from './wire.js';
