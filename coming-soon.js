// DropAffy — js/pages/coming-soon.js
import { app } from '../components/ui.js';
import { centraleProduct } from './centrale/product.js';
import { esc } from '../utils/format.js';

function comingSoon(title, back = '#/') {
  app.innerHTML = `<a href="${back}">← Retour</a><h1>${esc(title)}</h1>
  <div class="card"><span class="tag s">En préparation</span><p class="mut">Cet écran sera activé prochainement.</p></div>`;
}

export function product(id) { return centraleProduct(id); }

export function immobilier() { comingSoon('Immobilier', '#/opportunities'); }

export function transport() { comingSoon('Transport', '#/opportunities'); }
