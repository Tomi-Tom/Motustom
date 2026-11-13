/**
 * La racine : la connexion, le choix de l'écran, et les avis.
 *
 * Le serveur envoie une vérité complète à chaque `sync` : il n'y a donc ni file
 * d'affichage ni état dérivé ici. Un jeu de mots n'a pas de récit à étaler dans
 * le temps — une ligne se retourne, et c'est tout ce que l'écran a à raconter.
 */

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, type JSX } from 'react';

import type { SyncPayload } from '@motustom/engine';

import { joinTable, resumeSeat } from './lib/actions.js';
import { emitGameEvents } from './lib/events.js';
import { loadName, loadToken } from './lib/identity.js';
import { useRoute } from './lib/router.js';
import { socket } from './lib/socket.js';
import { mySeat, useStore } from './lib/store.js';
import { Duel } from './screens/Duel.js';
import { Home } from './screens/Home.js';
import { Lobby } from './screens/Lobby.js';

export default function App(): JSX.Element {
  const code = useRoute();
  const connected = useStore((state) => state.connected);
  const dejaConnecte = useStore((state) => state.dejaConnecte);
  const room = useStore((state) => state.room);
  const playerId = useStore((state) => state.playerId);
  const notices = useStore((state) => state.notices);
  const seat = mySeat({ room, playerId });

  useEffect(() => {
    const store = useStore.getState();

    const onSync = (payload: SyncPayload): void => {
      store.applySync(payload.room, payload.game, payload.serverNow);
      emitGameEvents(payload.events);
    };
    const onNotice = (payload: { message: string; tone: 'info' | 'error' }): void => {
      store.pushNotice(payload.message, payload.tone);
    };
    const onConnect = (): void => {
      // Une reconnexion alors qu'on est déjà à une table : on y reprend sa
      // place avec le jeton. Le premier `connect` (table encore vide) est
      // traité plus bas, par la reprise au chargement d'un lien.
      const table = useStore.getState().room;
      store.setConnected(true);
      if (table !== null) void resumeSeat(table.code);
    };
    const onDisconnect = (): void => store.setConnected(false);

    socket.on('sync', onSync);
    socket.on('notice', onNotice);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    store.setConnected(socket.connected);

    return () => {
      socket.off('sync', onSync);
      socket.off('notice', onNotice);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  /**
   * Reprise automatique au chargement d'un lien de table.
   *
   * Uniquement si cette machine a déjà un jeton pour ce code : sans jeton, on
   * n'a rien à reprendre et l'écran d'accueil doit demander un pseudo.
   */
  useEffect(() => {
    if (!connected || code === '' || room !== null) return;
    const name = loadName();
    if (name === '' || loadToken(code) === undefined) return;
    void joinTable(code, name);
  }, [connected, code, room]);

  const screen =
    room === null || seat === null ? (
      <Home initialCode={code} />
    ) : room.status === 'lobby' ? (
      <Lobby room={room} seat={seat} />
    ) : (
      <Duel room={room} seat={seat} />
    );

  return (
    <>
      {screen}

      {/*
        `pointer-events-none` : ce bandeau se lit, il ne se touche pas.

        Posé en haut sur toute la largeur, il recouvrait la moitié haute du
        bouton « ← Arcade » — c'est-à-dire qu'il coupait la sortie du jeu au
        moment précis où la connexion vient de tomber, seul moment où il
        s'affiche et où l'on a le plus de raisons de vouloir partir. Un message
        qui ne porte aucune commande n'a aucune raison d'intercepter un tap.
      */}
      {!connected && (
        <p
          /*
            Deux messages, parce qu'il y a deux situations, et qu'elles ne se
            ressemblent pas. Au chargement, le socket n'est pas encore ouvert :
            annoncer « Connexion perdue » en rouge plein écran était faux, et
            mesuré à 180 ms en production à chaque ouverture de la page — plus
            longtemps sur un réseau lent. Le rouge d'enseigne est réservé à ce
            qui est vraiment tombé ; l'attente porte l'acier.
          */
          className="pointer-events-none fixed inset-x-0 top-0 z-30 py-1.5 text-center text-xs font-bold"
          style={{
            background: dejaConnecte ? 'var(--color-place)' : 'var(--color-case)',
            color: 'var(--color-craie)',
          }}
          role="status"
          aria-live={dejaConnecte ? 'assertive' : 'polite'}
        >
          {dejaConnecte ? 'Connexion perdue — on réessaie…' : 'Connexion au studio…'}
        </p>
      )}

      {/*
        Les avis descendent du haut, jamais du bas.
        Au téléphone, tout le bas de l'écran est le clavier du jeu : un avis
        posé là recouvre la touche « Valider » au moment précis où le joueur
        vient de la manquer, et lui cache donc le contrôle dont il a besoin.
        En haut, ils ne masquent qu'un score déjà lu.
      */}
      <div
        className="pointer-events-none fixed inset-x-0 top-14 z-30 flex flex-col items-center gap-2 px-4"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence>
          {notices.map((notice) => (
            <motion.p
              key={notice.id}
              className="carte px-3.5 py-2 text-sm font-bold"
              style={{
                background: notice.tone === 'error' ? 'var(--color-place)' : 'var(--color-case)',
              }}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {notice.message}
              {notice.count > 1 && <span className="tnum"> ×{notice.count}</span>}
            </motion.p>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
