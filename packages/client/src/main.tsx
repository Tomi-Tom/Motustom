import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@tombp/arcade/arcade.css';
// Les quatre polices du Grand Loto, servies avec le jeu, en latin seulement :
// le pochoir du tableau, la réclame de la banderole, le feutre du comité et
// la condensée des cartons.
import '@fontsource/big-shoulders-stencil-display/latin-800';
import '@fontsource/shrikhand/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';

import App from './App.js';
import { qualite } from './lib/qualite/index.js';
import './styles.css';
import './loto/loto.css';
import './poche/poche.css';

// Le palier de rendu : estimé tout de suite, sondé une seconde et demie plus
// tard, surveillé ensuite. Il ne change que quand aucun plein écran ne joue.
qualite({ estCalme: () => document.querySelector('.mot') === null }).demarrer();

const root = document.getElementById('root');
if (root === null) throw new Error('Racine introuvable');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
