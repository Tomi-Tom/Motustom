import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@tombp/arcade/arcade.css';

import App from './App.js';
import './styles.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Racine introuvable');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
