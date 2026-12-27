/**
 * Le duel : ma grille, la sienne, et le temps qui tourne pour les deux.
 *
 * Toute la mise en page découle d'une contrainte : **je dois pouvoir surveiller
 * l'adversaire sans quitter ma grille des yeux**. C'est la seule chose qui
 * distingue ce jeu d'un Motus solitaire. La silhouette vit donc à côté de la
 * grille sur un écran large, et juste au-dessus du clavier sur un téléphone —
 * jamais derrière un onglet, jamais plus bas que le pli.
 *
 * **L'écran ne défile pas.** C'est la règle qui gouverne tout le reste ici : la
 * hauteur est découpée une fois pour toutes en trois bandes — l'en-tête, la
 * grille, le clavier —, et la grille prend ce qui reste après les deux autres
 * (voir `.grille-zone` dans la feuille de style). Un jeu de frappe où il faut
 * faire défiler entre deux lettres est un jeu où l'on tape à l'aveugle : c'était
 * le cas au téléphone, où le clavier commençait trois cents pixels sous le pli.
 *
 * La hauteur est prise en `dvh` et non en `vh` : sur mobile, `vh` vaut la
 * fenêtre *barre d'adresse dépliée*, et le clavier du jeu se retrouvait coupé
 * en bas tant qu'on n'avait pas fait défiler une fois.
 *
 * Le clavier physique est branché ici plutôt que dans le composant clavier :
 * c'est une propriété de l'écran, pas du dessin des touches, et il doit
 * fonctionner même si le clavier virtuel est hors du champ de vision.
 */

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type JSX } from 'react';

import { drawReason, endExplanation, essais, type GameView, type RoomView } from '@motustom/engine';
import { BoutonSon, EcranFin, LienArcade } from '@tombp/arcade';

import { AmpoulesScore } from '../components/AmpoulesScore.js';
import { BarreRiposte } from '../components/BarreRiposte.js';
import { Grid } from '../components/Grid.js';
import { Keyboard } from '../components/Keyboard.js';
import { Shadow } from '../components/Shadow.js';
import { optionsSummary } from '../components/Options.js';
import { leaveTable, rematch, submitGuess } from '../lib/actions.js';
import { useCountdown } from '../lib/clock.js';
import { myStatus } from '../lib/duelStatus.js';
import { onGameEvent } from '../lib/events.js';
import { presenceLabel } from '../lib/presence.js';
import { useQualite } from '../lib/qualite/index.js';
import { recapLines, type RoundRecap } from '../lib/recap.js';
import { useTelephone } from '../lib/telephone.js';
import { battement, riposteOuverte } from '../audio/bruitages.js';
import { nameAtSeat, useStore } from '../lib/store.js';
import { ChoixRendu } from '../loto/ChoixRendu.js';
import { dureeRevelation } from '../loto/moment.js';
import { MotPleinEcran, type Moment } from '../loto/MotPleinEcran.js';
import { geste } from '../loto/gestes.js';
import { DuelPoche } from '../poche/DuelPoche.js';

export function Duel({ room, seat }: { room: RoomView; seat: number }): JSX.Element {
  const game = useStore((state) => state.game);
  const draft = useStore((state) => state.draft);
  const flipRow = useStore((state) => state.flipRow);
  const shake = useStore((state) => state.shake);
  const type = useStore((state) => state.type);
  const backspace = useStore((state) => state.backspace);
  const setDraft = useStore((state) => state.setDraft);
  const clockOffset = useStore((state) => state.clockOffset);
  const { palier, mouvement } = useQualite();
  const reduit = mouvement === 'reduit';
  const telephone = useTelephone();

  const other = 1 - seat;

  /**
   * Le nom de l'adversaire, retenu : quand il abandonne, le serveur le retire
   * de la table avant d'envoyer la fin, et l'écran disait « Victoire par
   * forfait : Joueur 2 a quitté la partie ».
   */
  const nomRetenu = useRef<string | null>(null);
  const present = room.players.find((player) => player.seat === other);
  if (present !== undefined && present.name.length > 0) nomRetenu.current = present.name;
  const nomAutre = nomRetenu.current ?? nameAtSeat(room, other);
  const nomDe = (s: number): string => (s === other ? nomAutre : nameAtSeat(room, s));

  /**
   * Le plein écran « Mot ! », et la manche qu'il retient.
   *
   * Le serveur ouvre la manche suivante `roundBreakMs(n)` après l'essai qui
   * clôt celle-ci (révélation + 3 s, `engine/src/pacing.ts`), et le spectacle
   * tient dedans avec plus d'une seconde de marge (test `loto.test.tsx`).
   * Si le réseau le retardait quand même, on continue d'afficher la manche
   * qu'il conclut : la grille reste celle du mot trouvé, le clavier reste
   * muet, et la nouvelle manche apparaît d'un coup à la fin.
   */
  const [moment, setMoment] = useState<Moment | null>(null);
  const cleMoment = useRef(0);
  const gele = useRef<GameView | null>(game);
  if (game !== null && (moment === null || game.round.index === moment.manche)) gele.current = game;
  const affiche = moment !== null && game !== null && game.round.index !== moment.manche ? gele.current : game;
  const retenue = affiche !== game;
  const retenueRef = useRef(retenue);
  retenueRef.current = retenue;

  const length = affiche?.round.length ?? 6;

  /**
   * La ligne de départ : première lettre imposée et lettres reportées.
   *
   * Posée à l'ouverture de chaque ligne plutôt qu'affichée par-dessus : le
   * joueur doit pouvoir effacer ce report (R51), donc il faut que ce soit sa
   * saisie, pas une décoration.
   */
  useEffect(() => {
    if (game === null || !game.canGuess || draft.length > 0) return;
    const first = game.round.firstLetter;
    if (first !== null) setDraft(first);
  }, [game, draft, setDraft]);

  // Le clavier physique. Il ne prend la main que si le joueur peut jouer, pour
  // laisser les raccourcis du navigateur tranquilles le reste du temps.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (target instanceof HTMLSelectElement) return;
      // Pendant que le spectacle retient la manche suivante, on ne tape pas à
      // l'aveugle dans une grille qu'on ne voit pas encore.
      if (retenueRef.current) return;

      if (event.key === 'Enter') {
        event.preventDefault();
        void submitGuess();
        return;
      }
      if (event.key === 'Backspace') {
        event.preventDefault();
        backspace();
        return;
      }
      if (/^[a-zA-Zà-üÀ-Üß]$/.test(event.key)) {
        event.preventDefault();
        type(event.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [type, backspace]);

  // La riposte se fait savoir : sans ça, celui qu'elle concerne ne l'apprend
  // jamais (P0 de l'audit). L'évènement est diffusé aux deux sièges ; seul
  // celui qu'il vise réagit.
  useEffect(() => {
    return onGameEvent((event) => {
      // La barre de riposte du tableau le dit déjà : un avis par-dessus
      // cachait la barre et le chrono, la seule chose qui compte à ce moment.
      if (event.type === 'riposte-opened' && event.seat === seat) riposteOuverte();
    });
  }, [seat]);

  /**
   * Le journal des manches passées, tenu ici parce qu'il n'existe nulle part
   * ailleurs : `GameView` ne porte que la manche courante, et le serveur ne
   * garde pas d'historique. On le reconstitue depuis le bus d'évènements —
   * combien de fois j'ai proposé un mot, si j'ai fini par le trouver — et il
   * alimente le récapitulatif de l'écran de fin.
   *
   * Le même bus déclenche le plein écran : « Mot ! » quand c'est moi qui
   * trouve, la version calme quand la manche se ferme sans que j'aie trouvé.
   */
  const [historique, setHistorique] = useState<RoundRecap[]>([]);
  const nbEssais = useRef(0);
  const trouveEn = useRef<number | null>(null);
  /** La dernière ligne que j'ai jouée : la version calme attend qu'elle finisse de s'allumer. */
  const derniereLigne = useRef<{ quand: number; duree: number }>({ quand: 0, duree: 0 });

  useEffect(() => {
    return onGameEvent((event) => {
      if (event.type === 'round-started') {
        nbEssais.current = 0;
        trouveEn.current = null;
        // Une revanche repart de la manche 1 sans démonter l'écran : le
        // récapitulatif de la partie d'avant ne doit pas la suivre.
        if (event.index === 1) setHistorique([]);
        return;
      }
      if (event.type === 'guessed' && event.seat === seat) {
        nbEssais.current += 1;
        derniereLigne.current = { quand: Date.now(), duree: dureeRevelation(event.marks, event.solved) };
        if (event.solved) {
          trouveEn.current = nbEssais.current;
          cleMoment.current += 1;
          setMoment({
            genre: 'gagne',
            mot: event.word,
            attente: dureeRevelation(event.marks, true),
            cle: cleMoment.current,
            manche: useStore.getState().game?.round.index ?? 0,
          });
        }
        return;
      }
      if (event.type === 'round-over') {
        const solvedIn = trouveEn.current;
        setHistorique((passe) => [...passe, { word: event.word, winner: event.winner, mySolvedIn: solvedIn }]);
        if (solvedIn === null) {
          const recente = Date.now() - derniereLigne.current.quand < 200;
          cleMoment.current += 1;
          setMoment({
            genre: 'perdu',
            mot: event.word,
            attente: recente ? derniereLigne.current.duree : 150,
            cle: cleMoment.current,
            manche: event.index,
          });
        }
      }
    });
  }, [seat]);

  // Le tirage : à chaque manche affichée, le boulier tourne et sort la
  // première lettre. Rien ne l'attend : elle est déjà dans la grille.
  const mancheAffichee = affiche?.round.index ?? 0;
  const premiere = affiche?.round.firstLetter ?? null;
  useEffect(() => {
    if (mancheAffichee === 0) return;
    geste({ type: 'tirage', lettre: premiere, cle: mancheAffichee });
  }, [mancheAffichee, premiere]);
  useEffect(() => () => geste({ type: 'range' }), []);

  const deadline = retenue ? null : (room.deadlines[seat] ?? null);
  const remaining = useCountdown(deadline, clockOffset);
  const otherRemaining = useCountdown(retenue ? null : (room.deadlines[other] ?? null), clockOffset);

  // La présence de l'adversaire : le serveur la calcule et la diffuse à
  // chaque `sync` (`rooms.ts:roomView`), et aucun écran ne la lisait — un
  // adversaire parti restait affiché comme s'il jouait encore (P1 de l'audit).
  const otherPlayer = room.players.find((player) => player.seat === other);
  const otherPresenceMs = useCountdown(
    otherPlayer?.connected === false ? (otherPlayer.disconnectedUntil ?? null) : null,
    clockOffset,
  );
  const presence =
    otherPlayer === undefined ? null : presenceLabel(otherPlayer.name, otherPlayer.connected, otherPresenceMs);

  if (affiche === null) {
    return (
      <div className="duel duel--attente">
        <p className="duel-prepare feutre">Le boulier tourne…</p>
      </div>
    );
  }

  const g = affiche;
  const roundOver = g.round.phase === 'over';
  /** Le verso de fin de manche : il n'apparaît pas quand c'est la partie qui finit. */
  const afficheLeVerso = roundOver && !g.over;
  const myScore = g.scores[seat] ?? 0;
  const otherScore = g.scores[other] ?? 0;
  const my = myStatus(g, seat);
  const peutJouer = g.canGuess && !retenue;

  /**
   * Où j'en suis : le nombre d'essais, ou la raison pour laquelle je n'en ai
   * plus. Le compte vient du moteur (`essais`), qui sait que zéro et un sont
   * au singulier.
   */
  const etat = g.canGuess
    ? my.riposte
      ? 'Riposte : il vous reste un seul essai pour égaliser.'
      : essais(my.triesLeft, 'restant')
    : g.solved[seat] === true
      ? 'Vous avez trouvé.'
      : g.outOfTime[seat] === true
        ? 'Votre temps est écoulé.'
        : roundOver
          ? 'Manche terminée.'
          : 'Plus d’essai pour cette manche.';

  /** Le même état, en deux mots, pour la boîte du tableau. */
  const etatCourt = g.canGuess
    ? my.riposte
      ? 'riposte'
      : essais(my.triesLeft)
    : g.solved[seat] === true
      ? 'trouvé'
      : g.outOfTime[seat] === true
        ? 'temps fini'
        : 'terminé';

  /** Ce que fait l'adversaire, dit en une phrase plutôt qu'en icônes. */
  const shadowStatus = ((): string => {
    if (g.solved[other] === true) return 'A trouvé le mot.';
    if (g.outOfTime[other] === true) return 'Temps écoulé.';
    if ((g.triesLeft[other] ?? 0) === 0) return 'Plus d’essai.';
    const sonTemps = otherRemaining === null ? '' : ` · ${formatClock(otherRemaining)}`;
    // Pendant la riposte, son échéance est celle de la riposte (20 s au
    // plus) : c'est ce que j'attends, je dois le voir filer.
    if (g.round.phase === 'riposte' && g.round.firstSolver === seat) {
      return `Dernier essai pour égaliser${sonTemps}`;
    }
    return `${essais(g.triesLeft[other] ?? 0, 'restant')}${sonTemps}`;
  })();

  const finDePartie = g.over && moment === null;
  /**
   * Pourquoi la partie s'arrête, quand le score ne le dit pas : forfait
   * (abandon, absence au-delà de la minute de grâce) ou trop de manches
   * nulles. « VOUS GAGNEZ 0 – 0 » sans raison laissait croire à une erreur.
   * La phrase vient du moteur (`endExplanation`, R73).
   *
   * Un ancien Worker n'envoie pas `endReason` : on retombe alors sur ce que
   * le score laisse deviner.
   */
  const explication = !g.over
    ? null
    : g.endReason !== undefined
      ? endExplanation(g.endReason, seat, g.forfeitedBy ?? null, nomAutre)
      : g.champion !== null && (g.scores[g.champion] ?? 0) < g.needed
        ? g.champion === seat
          ? `Victoire par forfait : ${nomAutre} a quitté la partie.`
          : 'Vous avez quitté la partie : elle revient à votre adversaire.'
        : null;

  /** À qui va le point de la manche, en une phrase. */
  const quiGagne =
    g.round.winner === null
      ? drawReason(g.solved[seat] === true && g.solved[other] === true)
      : g.round.winner === seat
        ? 'Manche pour vous'
        : `Manche pour ${nomDe(g.round.winner)}`;

  /** Le plein écran « Mot ! » et la fin de partie : les mêmes partout. */
  const spectacle = (
    <>
      {moment !== null && (
        <MotPleinEcran
          key={moment.cle}
          moment={moment}
          palier={palier}
          reduit={reduit}
          onFin={() => setMoment(null)}
        />
      )}

      <AnimatePresence>
        {finDePartie && (
          <motion.div
            className="loto-voile"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* La fin de la **partie** est l'écran type de la collection : le
                même verdict, le même chiffre, et surtout les trois mêmes
                actions dans le même ordre (REJOUER · ARCADE · PARTAGER) d'un
                jeu à l'autre. Il est posé sur un carton de loto, avec la
                grille de la dernière manche recopiée : la fin ne cache jamais
                la leçon. */}
            <EcranFin
              id="TBP-007"
              className="fin-carton"
              verdict={
                g.champion === null
                  ? 'ÉGALITÉ'
                  : g.champion === seat
                    ? 'VOUS GAGNEZ'
                    : `${nomDe(g.champion).toUpperCase()} GAGNE`
              }
              couleur={g.champion === null ? 'neutre' : g.champion === seat ? 'gagne' : 'perdu'}
              chiffre={`${String(myScore)} – ${String(otherScore)}`}
              lignes={[
                ...(historique.length > 0
                  ? recapLines(historique, seat)
                  : [`Le mot de la dernière manche était ${g.round.word ?? '—'}.`]),
              ]}
              surRejouer={() => void rematch()}
            >
              {/* La raison de la fin, au tampon du comité des fêtes : elle
                  se lit avant le récapitulatif, et ne se confond pas avec. */}
              {explication !== null && (
                <p className="fin-carton__tampon" role="note">
                  {explication}
                </p>
              )}
              {g.rows.length > 0 && (
                <div className="fin-carton__grille" aria-label="Vos essais de la dernière manche">
                  {g.rows.map((row, r) => (
                    <div key={r} className="fin-carton__ligne">
                      {[...row.word].map((lettre, i) => (
                        <i key={i} data-marque={row.marks[i] ?? 'none'}>
                          {lettre}
                        </i>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </EcranFin>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  if (telephone) {
    /** Ce que fait l'adversaire, à la largeur de sa bande. */
    const etatAutreCourt =
      presence !== null
        ? `Connexion perdue · ${formatClock(otherPresenceMs ?? 0)}`
        : g.solved[other] === true || g.outOfTime[other] === true || (g.triesLeft[other] ?? 0) === 0
          ? shadowStatus
          : [
              g.round.phase === 'riposte' && g.round.firstSolver === seat ? 'Dernier essai' : essais(g.triesLeft[other] ?? 0),
              otherRemaining === null ? null : formatClock(otherRemaining),
            ]
              .filter((mot) => mot !== null)
              .join(' · ');
    return (
      <DuelPoche
        g={g}
        seat={seat}
        monNom={nameAtSeat(room, seat)}
        nomAutre={nomAutre}
        draft={draft}
        retenue={retenue}
        peutJouer={peutJouer}
        flipRow={flipRow}
        shake={shake}
        reduit={reduit}
        remaining={remaining}
        temps={remaining === null ? '—' : formatAmbre(remaining)}
        riposte={my.riposte}
        etat={etat}
        etatAutre={etatAutreCourt}
        alerteAutre={presence !== null || (g.round.phase === 'riposte' && g.round.firstSolver === seat)}
        verso={
          roundOver
            ? {
                mot: g.round.word ?? '—',
                qui: quiGagne,
                issue: g.round.winner === null ? 'nul' : g.round.winner === seat ? 'gagne' : 'perdu',
              }
            : null
        }
      >
        {spectacle}
      </DuelPoche>
    );
  }

  return (
    <div className={`duel${my.riposte ? ' duel--riposte' : ''}`}>
      <header className="duel-tete">
        <div className="duel-gauche">
          <AmpoulesScore
            myScore={myScore}
            otherScore={otherScore}
            needed={g.needed}
            myName={nameAtSeat(room, seat)}
            otherName={nomAutre}
          />
        </div>
        <div className="barre-salle duel-barre">
          <LienArcade id="TBP-007" />
          <span className="barre-salle__vide" />
          <ChoixRendu />
          <BoutonSon />
          <MenuPartie />
        </div>
      </header>

      {/* Le corps : le tableau et les cartons. En portrait ils s'empilent, en
          paysage écrasé ils se mettent côte à côte — voir `.duel-corps`. */}
      <div className="duel-corps">
        <div className="duel-grille">
          <section className="tableau duel-tableau" aria-label="Le tableau">
            <div className="tableau__tete">
              <div
                className={`tableau__boite tableau__chrono${remaining !== null && remaining <= 15000 ? ' tableau__chrono--urgent' : ''}`}
                role="timer"
                aria-label={my.riposte ? 'Temps pour riposter, au tableau' : 'Temps restant'}
              >
                <small>{my.riposte ? 'riposte' : 'temps'}</small>
                <b className="chiffres-ambre tnum">{remaining === null ? '—' : formatAmbre(remaining)}</b>
              </div>
              <div className="tableau__titre" aria-hidden="true">
                Motustom
              </div>
              <div className="tableau__boite">
                <small>
                  Manche {g.round.index}
                  <span className="tableau__sur"> · sur {g.options.rounds}</span>
                </small>
                <b>{etatCourt}</b>
              </div>
            </div>
            <BarreRiposte active={my.riposte} restantMs={my.riposte ? remaining : null} />
            <div className="tableau__vitre grille-zone">
              <Grid
                length={length}
                tries={g.options.tries}
                rows={g.rows}
                draft={retenue ? '' : draft}
                carry={g.carry}
                active={peutJouer}
                flipRow={flipRow}
                shake={shake}
                premiere={g.round.firstLetter}
                reduit={reduit}
              />
            </div>
            {/* Tant que la manche court, la ligne d'état vit au pied du
                tableau. Dès qu'elle s'achève, l'annonce du verso la dit une
                seule fois : garder les deux, c'était les superposer. */}
            {!afficheLeVerso && <p className="duel-etat">{etat}</p>}
            <span className="tableau__rivets" aria-hidden="true" />
          </section>

          {/* La fin d'une manche est le seul moment d'apprentissage du jeu —
              celui où l'on découvre le mot en regardant ce qu'on a essayé.
              L'annonce est un carton posé à côté du tableau, jamais dessus. */}
          <AnimatePresence>
            {afficheLeVerso && (
              <motion.div
                role="status"
                aria-live="assertive"
                className="duel-verso carton-papier"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <p className="duel-verso__manche">Manche {g.round.index}</p>
                <p className="duel-verso__mot">Le mot était {g.round.word ?? '—'}</p>
                <p className="duel-verso__qui">
                  {quiGagne}
                  {' · '}
                  <span className="tnum">
                    {myScore} – {otherScore}
                  </span>
                </p>
                <p className="duel-verso__etat">{etat}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="duel-silhouette">
            <Shadow
              length={length}
              tries={g.options.tries}
              rows={g.shadow}
              name={nomAutre}
              status={presence ?? shadowStatus}
              onBattement={battement}
            />
          </div>
        </div>

        {/* Le bas de l'écran : ce sur quoi le pouce tape, et rien d'autre. */}
        <div className={`duel-clavier carton-papier marge-basse${my.riposte ? ' duel-clavier--retracte' : ''}`}>
          <div className="duel-clavier__tete" aria-hidden="true">
            <span>Votre carton de lettres</span>
            <span>Entrée pour valider</span>
          </div>
          <Keyboard
            letters={g.letters}
            disabled={!peutJouer}
            onLetter={type}
            onBackspace={backspace}
            onSubmit={() => void submitGuess()}
            lang={g.options.lang}
          />
          <p className="duel-resume">{optionsSummary(g.options, g.round.length)}</p>
        </div>
      </div>

      {spectacle}
    </div>
  );
}

/**
 * Le menu de la partie : « Abandonner », et ce qu'on y ajoutera.
 *
 * Le bouton d'abandon était jusqu'ici l'élément le plus proéminent de
 * l'en-tête, juste au-dessus de la grille, sur le trajet du pouce. La sortie
 * d'un jeu ne se met pas là où l'on tape.
 *
 * Un état React plutôt qu'un `<details>` : tant que le menu est fermé, son
 * contenu n'existe pas du tout — ni pour le pouce, ni pour le lecteur
 * d'écran, ni pour la tabulation. Un `<details>` fermé garde ses enfants dans
 * l'arbre, et c'est précisément ce qu'on ne veut pas d'une commande qui met
 * fin à la partie.
 */
function MenuPartie(): JSX.Element {
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (event: Event): void => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && event.target instanceof Node && boite.current?.contains(event.target) === true) {
        return;
      }
      setOuvert(false);
    };
    window.addEventListener('keydown', fermer);
    window.addEventListener('pointerdown', fermer);
    return () => {
      window.removeEventListener('keydown', fermer);
      window.removeEventListener('pointerdown', fermer);
    };
  }, [ouvert]);

  return (
    <div className="duel-menu" ref={boite}>
      <button
        type="button"
        className="bouton-carton duel-menu__bouton"
        aria-label="Options de la partie"
        aria-expanded={ouvert}
        onClick={() => setOuvert((etat) => !etat)}
      >
        ⋯
      </button>
      {ouvert && (
        <div className="duel-menu__corps carton-papier">
          <ChoixRendu />
          <button type="button" className="bouton-carton w-full" onClick={() => void leaveTable()}>
            Abandonner
          </button>
        </div>
      )}
    </div>
  );
}

/** Les chiffres ambre du tableau : toujours minutes et secondes, « 1:30 », « 0:07 ». */
function formatAmbre(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60))}:${String(total % 60).padStart(2, '0')}`;
}

/** Le temps restant, en minutes et secondes quand il en faut. */
function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min === 0 ? `${String(sec)} s` : `${String(min)}:${String(sec).padStart(2, '0')}`;
}
