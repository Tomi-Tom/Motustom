/**
 * Le salon : on attend l'autre, ou on installe un robot.
 *
 * Une table de Motustom compte deux places (R1), ce qui simplifie tout : il n'y
 * a jamais qu'un siège à remplir, et le bouton de départ n'a qu'une condition.
 * L'écran dit donc ce qui manque plutôt que d'afficher un bouton mort.
 */

import { useState, type JSX } from 'react';

import type { RoomView } from '@motustom/engine';
import { LienArcade } from '@tombp/arcade';

import { Options } from '../components/Options.js';
import { addBot, leaveTable, removeBot, startGame, updateOptions } from '../lib/actions.js';
import { invitationLink } from '../lib/router.js';
import { useStore } from '../lib/store.js';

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
  const bot = room.players.find((player) => player.isBot);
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
    <div className="plateau min-h-full">
      <main className="marge-cotes marge-haute relative z-10 mx-auto flex w-[min(46rem,100%)] flex-col gap-4 p-4 pb-16 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] tracking-[0.2em] text-(--color-craie-pale) uppercase">
              Code de la table
            </p>
            <button
              type="button"
              onClick={() => void copy()}
              className="min-h-11 font-(family-name:--font-display) text-4xl tracking-[0.15em]"
            >
              {room.code}
            </button>
            <p className="text-[11px] text-(--color-craie-pale)">Touchez le code pour copier le lien</p>
          </div>
          <div className="flex gap-2">
            <LienArcade id="TBP-007" />
            <button type="button" className="btn btn--sourd text-xs" onClick={() => void leaveTable()}>
              Quitter
            </button>
          </div>
        </header>

        <section className="carte flex flex-col gap-3 p-4">
          <h2 className="text-sm font-bold">À la table</h2>
          <ul className="flex flex-col gap-2">
            {[0, 1].map((place) => {
              const player = room.players.find((entry) => entry.seat === place);
              return (
                <li
                  key={place}
                  className="flex items-center gap-3 rounded-lg px-3 py-2"
                  style={{
                    background: player === undefined ? 'transparent' : 'var(--color-case)',
                    boxShadow: player === undefined ? 'inset 0 0 0 1px var(--color-arete)' : 'none',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full font-bold"
                    style={{
                      background: place === 0 ? 'var(--color-place)' : 'var(--color-ailleurs)',
                      color: place === 0 ? '#fff' : 'var(--color-nuit)',
                    }}
                  >
                    {place + 1}
                  </span>
                  <span className="flex-1 truncate text-sm font-bold">
                    {player === undefined
                      ? 'Place libre'
                      : `${player.name}${player.seat === seat ? ' (vous)' : ''}`}
                  </span>
                  {player?.isHost === true && (
                    <span className="text-[10px] tracking-wider text-(--color-craie-pale) uppercase">
                      hôte
                    </span>
                  )}
                  {player?.isBot === true && isHost && (
                    // Un lien de onze pixels ne se vise pas au pouce : c'est un
                    // bouton, il a la taille d'un bouton.
                    <button
                      type="button"
                      className="pastille shrink-0 text-xs"
                      style={{ boxShadow: 'inset 0 0 0 1px var(--color-arete)' }}
                      onClick={() => void removeBot()}
                    >
                      Retirer
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {!full && isHost && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="champ w-auto"
                value={level}
                onChange={(event) => setLevel(event.target.value)}
              >
                {Object.entries(BOT_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn--sourd" onClick={() => void addBot(level)}>
                + Robot
              </button>
            </div>
          )}
        </section>

        <section className="carte flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">Les règles de la table</h2>
            <span className="text-[11px] text-(--color-craie-pale)">
              {isHost ? 'vous décidez' : 'fixées par l’hôte'}
            </span>
          </div>
          <Options
            options={room.options}
            editable={isHost}
            onChange={(patch) => void updateOptions(patch)}
          />
        </section>

        <button
          type="button"
          className="btn w-full py-3 text-base"
          disabled={!isHost || !full || busy}
          onClick={() => {
            setBusy(true);
            void startGame().finally(() => setBusy(false));
          }}
        >
          {busy
            ? 'Chargement du dictionnaire…'
            : !full
              ? 'Il manque un joueur'
              : isHost
                ? 'Commencer'
                : 'L’hôte va lancer la partie'}
        </button>
      </main>
    </div>
  );
}
