// DropAffy — js/pages/soon.js
import { app } from '../components/ui.js';
import { MODULES } from '../constants.js';
import { state } from '../state.js';
import { esc } from '../utils/format.js';

export function soon(id) {
  const m = MODULES.find(x => x.id === id && (!x.adminOnly || state.isAdmin));
  app.innerHTML = m ? `<a href="#/">← Retour</a><h1>${esc(m.name)}</h1><div class="card"><span class="tag s">En préparation</span>
  <p>${esc(m.desc)}.</p><p class="mut">Ce module ouvrira quand ses tables, règles et permissions serveur seront prêtes. Rien n’est simulé.</p></div>`
    : '<p class="card">Module introuvable.</p>';
}
