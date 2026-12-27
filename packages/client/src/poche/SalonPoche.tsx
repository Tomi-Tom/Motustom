/**
 * Le salon au téléphone : le code au tableau, les deux places, le départ.
 *
 * Inviter ouvre la feuille de partage du téléphone. Le robot s'installe d'un
 * toucher, à son niveau. Les règles tiennent en une ligne.
 */

import { useState, type JSX } from 'react';

import type { RoomView } from '@motustom/engine';
import { bruitages, LienArcade } from '@tombp/arcade';

import { LANG_LABEL, Options } from '../components/Options.js';
import { addBot, leaveTable, removeBot, startGame, updateOptions } from '../lib/actions.js';
import { programmeCourt } from '../lib/programme.js';
import { invitationLink } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { vibrer } from '../lib/telephone.js';
import { geste } from '../loto/gestes.js';
import { Feuille } from './Feuille.js';
import { MenuPoche } from './MenuPoche.js';

const ROBOTS = [
  { id: 'tranquille', nom: 'Tranquille' },
  { id: 'correct', nom: 'Correct' },
  { id: 'redoutable', nom: 'Redoutable' },
] as const;

export function SalonPoche({ room, seat }: { room: RoomView; seat: number }): JSX.Element {
  const pushNotice = useStore((state) => state.pushNotice);
  const playerId = useStore((state) => state.playerId);
  const [busy, setBusy] = useState(false);
  const [regles, setRegles] = useState(false);

  const isHost = room.players.find((player) => player.id === playerId)?.isHost === true;
  const full = room.players.length === 2;

  const inviter = async (): Promise<void> => {
    const url = invitationLink(room.code, location.origin);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Motustom', text: `Rejoins ma table Motustom, code ${room.code}`, url });
        return;
      } catch (error) {
        // Feuille refermée sans partager : rien à ajouter.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      pushNotice('Lien copié.');
    } catch {
      pushNotice(`Lien : ${url}`);
    }
  };

  return (
    <div className="mp-salon">
      <header className="mp-tete">
        <LienArcade id="TBP-007" />
        <MenuPoche>
          <button type="button" className="bouton-carton mp-large" onClick={() => void leaveTable()}>
            Quitter la table
          </button>
        </MenuPoche>
      </header>

      <main className="mp-salon__corps">
        <section className="tableau mp-code" aria-label="Code de la table">
          <p>Le code de la table</p>
          <div className="mp-code__cases" role="img" aria-label={[...room.code].join(' ')}>
            {[...room.code].map((lettre, i) => (
              <span key={i} className="case case--place">
                <span className="case__fond" />
                <span className="case__lettre">{lettre}</span>
              </span>
            ))}
          </div>
          <button type="button" className="bouton-carton mp-inviter" onClick={() => void inviter()}>
            Inviter quelqu’un
          </button>
        </section>

        <section className="mp-places" aria-label="À la table">
          {[0, 1].map((place) => {
            const player = room.players.find((entry) => entry.seat === place);
            if (player === undefined) {
              return (
                <div key={place} className="reglette mp-place" data-libre="">
                  <span className="feutre reglette__nom">Place libre</span>
                  <span className="reglette__note">{isHost ? 'ou un robot :' : 'en attente'}</span>
                  {isHost && (
                    <span className="mp-robots" role="group" aria-label="Asseoir un robot">
                      {ROBOTS.map((robot) => (
                        <button
                          key={robot.id}
                          type="button"
                          className="bouton-carton"
                          aria-label={`Robot ${robot.nom.toLowerCase()}`}
                          onClick={() => {
                            vibrer(8);
                            void addBot(robot.id);
                          }}
                        >
                          {robot.nom}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
              );
            }
            return (
              <div key={place} className="reglette mp-place">
                <span className="feutre reglette__nom">{player.name}</span>
                <span className="reglette__note">
                  {[player.seat === seat && 'vous', player.isHost && 'hôte', player.isBot && 'robot', !player.connected && !player.isBot && 'absent']
                    .filter(Boolean)
                    .join(', ')}
                </span>
                {player.isBot && isHost && (
                  <button type="button" className="bouton-carton" onClick={() => void removeBot()}>
                    Retirer<span className="sr-only"> le robot</span>
                  </button>
                )}
              </div>
            );
          })}
        </section>

        <button type="button" className="mp-programme carton-papier" onClick={() => setRegles(true)}>
          <span>
            <b className="feutre">{LANG_LABEL[room.options.lang]}</b>
            {programmeCourt(room.options)}
          </span>
          <i>{isHost ? 'Régler' : 'Lire'}</i>
        </button>
      </main>

      <div className="mp-comptoir">
        <button
          type="button"
          className="champignon mp-champignon"
          disabled={!isHost || !full || busy}
          onClick={() => {
            setBusy(true);
            bruitages.claque();
            vibrer([14, 40, 22]);
            geste({ type: 'emballe' });
            void startGame().finally(() => setBusy(false));
          }}
        >
          <span>
            {busy
              ? 'Le boulier tourne…'
              : !full
                ? 'Il manque un joueur'
                : isHost
                  ? 'Commencer'
                  : 'L’hôte va lancer'}
          </span>
        </button>
      </div>

      {regles && (
        <Feuille titre="Les règles de la table" onFermer={() => setRegles(false)}>
          {!isHost && <p className="mp-resume">C’est l’hôte qui les fixe.</p>}
          <Options options={room.options} editable={isHost} onChange={(patch) => void updateOptions(patch)} />
        </Feuille>
      )}
    </div>
  );
}
