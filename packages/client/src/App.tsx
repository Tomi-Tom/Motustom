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
import { useTelephone } from './lib/telephone.js';
import { AccueilPoche } from './poche/AccueilPoche.js';
import { SalonPoche } from './poche/SalonPoche.js';
import { Duel } from './screens/Duel.js';
import { Home } from './screens/Home.js';
import { Lobby } from './screens/Lobby.js';
import { Salle, type EcranSalle } from './loto/Salle.js';
import { useScene } from './loto/scene.js';

export default function App(): JSX.Element {
  const code = useRoute();
  const connected = useStore((state) => state.connected);
  const dejaConnecte = useStore((state) => state.dejaConnecte);
  const room = useStore((state) => state.room);
  const playerId = useStore((state) => state.playerId);
  const notices = useStore((state) => state.notices);
  // Aucun avis par-dessus l'écran de fin : il passait devant le verdict.
  const partieFinie = useStore((state) => state.game?.over === true);
  const seat = mySeat({ room, playerId });
  const scene = useScene();
  const telephone = useTelephone();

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

  const ecran: EcranSalle = room === null || seat === null ? 'accueil' : room.status === 'lobby' ? 'salon' : 'duel';
  const screen =
    room === null || seat === null ? (
      telephone ? <AccueilPoche key={code} initialCode={code} /> : <Home initialCode={code} />
    ) : room.status === 'lobby' ? (
      telephone ? <SalonPoche room={room} seat={seat} /> : <Lobby room={room} seat={seat} />
    ) : (
      <Duel room={room} seat={seat} />
    );

  return (
    <>
      {/*
        La salle et l'écran vivent dans la même scène. Sur un écran
        d'ordinateur, c'est une salle de 1920 × 1080 réduite d'un seul
        `transform` ; au téléphone, une page fluide (voir `loto/scene.ts`).
      */}
      <div className="loto" data-mode={scene.mode} data-ecran={ecran} data-poche={telephone ? '' : undefined}>
        <div
          className="loto-scene"
          style={
            scene.mode === 'scene'
              ? { transform: `translate(-50%, -50%) scale(${String(scene.echelle)})` }
              : undefined
          }
        >
          <Salle ecran={ecran} />
          <div className="loto-ecran">{screen}</div>

          {/*
            Les avis sortent du haut-parleur de la salle, en bulle. Au
            téléphone, ils descendent du haut, jamais du bas : tout le bas de
            l'écran est le clavier du jeu, et un avis posé là recouvrirait la
            touche « Valider » au moment précis où le joueur vient de la
            manquer.
          */}
          <div className="loto-avis" role="status" aria-live="polite">
            <AnimatePresence>
              {(partieFinie ? [] : notices).map((notice) => (
                <motion.p
                  key={notice.id}
                  className="bulle"
                  data-ton={notice.tone}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  {notice.message}
                  {notice.count > 1 && <span className="tnum"> ×{notice.count}</span>}
                </motion.p>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/*
        `pointer-events-none` : ce bandeau se lit, il ne se touche pas. Posé
        sur toute la largeur, il recouvrait le lien « Arcade » au moment précis
        où la connexion vient de tomber.

        Deux messages, parce qu'il y a deux situations : au chargement, le
        socket n'est pas encore ouvert, et annoncer « Connexion perdue » en
        rouge était faux. Le rouge est réservé à ce qui est vraiment tombé.
      */}
      {!connected && (
        <p
          className="bandeau-connexion pointer-events-none"
          data-perdue={dejaConnecte ? '' : undefined}
          role="status"
          aria-live={dejaConnecte ? 'assertive' : 'polite'}
        >
          {dejaConnecte ? 'Connexion perdue — on réessaie…' : 'On branche la sono…'}
        </p>
      )}
    </>
  );
}
