/**
 * Le salon : on attend l'autre, sur l'estrade.
 *
 * La même salle, le même boulier au même endroit qu'en partie, et le tableau
 * lumineux déjà allumé : il affiche le code de la table dans les cases où
 * s'allumeront les lettres. Les deux réglettes de score portent déjà les noms,
 * le carton des règles est punaisé à droite, là où sera le carton de
 * l'adversaire. Commencer, c'est appuyer sur le gros bouton rouge.
 *
 * Une table de Motustom compte deux places (R1) : il n'y a jamais qu'un siège à
 * remplir, et le bouton de départ n'a qu'une condition. L'écran dit donc ce qui
 * manque plutôt que d'afficher un bouton mort.
 */

import { useState, type JSX } from 'react';

import type { RoomView } from '@motustom/engine';
import { BoutonSon, LienArcade } from '@tombp/arcade';

import { Options } from '../components/Options.js';
import { addBot, leaveTable, removeBot, startGame, updateOptions } from '../lib/actions.js';
import { chronoBornes, programme } from '../lib/programme.js';
import { invitationLink } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { ChoixRendu } from '../loto/ChoixRendu.js';
import { geste } from '../loto/gestes.js';

const BOT_LABEL: Record<string, string> = {
  tranquille: 'Tranquille',
  correct: 'Correct',
  redoutable: 'Redoutable',
};

export function Lobby({ room, seat }: { room: RoomView; seat: number }): JSX.Element {
  const pushNotice = useStore((state) => state.pushNotice);
  const playerId = useStore((state) => state.playerId);
  const [level, setLevel] = useState('correct');
  const [busy, setBusy] = useState(false);

  const isHost = room.players.find((player) => player.id === playerId)?.isHost === true;
  const full = room.players.length === 2;
  const link = invitationLink(room.code, location.origin);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      pushNotice('Lien copié.');
    } catch {
      pushNotice(`Lien : ${link}`);
    }
  };

  return (
    <div className="salon">
      <div className="barre-salle">
        <LienArcade id="TBP-007" />
        <span className="barre-salle__vide" />
        <ChoixRendu />
        <BoutonSon />
        <button type="button" className="bouton-carton" onClick={() => void leaveTable()}>
          Quitter
        </button>
      </div>

      {/* Les réglettes : à la place exacte où le score s'allumera. */}
      <section className="reglettes salon-places" aria-label="À la table">
        {[0, 1].map((place) => {
          const player = room.players.find((entry) => entry.seat === place);
          return (
            <div key={place} className="reglette" data-libre={player === undefined ? '' : undefined}>
              <span className="feutre reglette__nom">
                {player === undefined ? 'Place libre' : player.name}
              </span>
              <span className="reglette__note">
                {player === undefined
                  ? 'en attente'
                  : [
                      player.seat === seat ? 'vous' : null,
                      player.isHost ? 'hôte' : null,
                      player.isBot ? 'robot' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </span>
              {player?.isBot === true && isHost && (
                <button type="button" className="bouton-carton" onClick={() => void removeBot()}>
                  Retirer
                </button>
              )}
            </div>
          );
        })}

        {!full && isHost && (
          <div className="salon-robot carton-papier">
            <label className="salon-robot__champ">
              <span>Un robot, en attendant</span>
              <select value={level} onChange={(event) => setLevel(event.target.value)}>
                {Object.entries(BOT_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="bouton-carton" onClick={() => void addBot(level)}>
              + Robot
            </button>
          </div>
        )}
      </section>

      {/* Le tableau lumineux, déjà allumé : le code de la table. */}
      <section className="tableau salon-tableau" aria-label="Code de la table">
        <div className="tableau__tete">
          <div className="tableau__boite">
            {/* Le chrono de la manche suit la longueur du mot (R67) : celui
                d'un mot de neuf lettres est plus long. Quand la longueur
                varie, le tableau donne le plus court. */}
            <small>{room.options.length === null && room.options.clockSec !== 0 ? 'chrono dès' : 'chrono'}</small>
            <b className="chiffres-ambre">
              {room.options.clockSec === 0 ? '—' : minutesAmbre(chronoBornes(room.options)[0])}
            </b>
          </div>
          <div className="tableau__titre">Motustom</div>
          <div className="tableau__boite">
            <small>{room.options.rounds === 1 ? 'manche' : 'au meilleur des'}</small>
            <b>{room.options.rounds === 1 ? 'unique' : room.options.rounds}</b>
          </div>
        </div>
        <div className="tableau__vitre salon-code">
          <button
            type="button"
            className="salon-code__cases"
            onClick={() => void copy()}
            aria-label={`Code ${room.code}, copier le lien d’invitation`}
          >
            {[...room.code].map((lettre, i) => (
              <span key={i} className="case case--place">
                <span className="case__fond" aria-hidden="true" />
                <span className="case__lettre">{lettre}</span>
              </span>
            ))}
          </button>
          <p className="salon-code__aide">
            Donnez ce code à l’autre joueur, ou touchez-le pour copier le lien.
          </p>
          <p className="salon-code__programme">{programme(room.options)}</p>
        </div>
      </section>

      <button
        type="button"
        className="champignon salon-depart"
        disabled={!isHost || !full || busy}
        onClick={() => {
          setBusy(true);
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

      <section className="carton-regles carton-papier" aria-label="Les règles de la table">
        <div className="carton-regles__tete">
          <p className="feutre">Les règles de la table</p>
          <span>{isHost ? 'vous décidez' : 'fixées par l’hôte'}</span>
        </div>
        <Options
          options={room.options}
          editable={isHost}
          onChange={(patch) => void updateOptions(patch)}
        />
      </section>
    </div>
  );
}

/** « 1:30 », « 2:00 » : les chiffres du tableau lumineux. */
function minutesAmbre(sec: number): string {
  return `${String(Math.floor(sec / 60))}:${String(sec % 60).padStart(2, '0')}`;
}
