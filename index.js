// DropAffy — js/pages/centrale/index.js
import { app } from '../../components/ui.js';
import { adminCentrale } from '../admin-centrale.js';
import { catalogue, ctBanner } from './catalogue.js';
import { centraleProduct } from './product.js';
import { esc } from '../../utils/format.js';

async function centraleSupplier(sid) { return catalogue(); }

export async function centraleRoot(a, b) {
  if (!a) return catalogue();
  if (a === 'p') return centraleProduct(b);
  if (a === 'f') return centraleSupplier(b);
  if (a === 'mes-recos') return comingSoonCt('Mes recommandations', 'Le suivi des ventes et des commissions sera activé avec le backend La Centrale.');
  if (a === 'ambassadeur') { location.hash = '#/activity/fournisseurs'; return; }
  if (a === 'admin') return adminCentrale();
  return catalogue();
}

function comingSoonCt(title, text) {
  app.innerHTML = `<a href="#/centrale">← La Centrale</a>${ctBanner()}<h1>${esc(title)}</h1>
    <div class="card"><span class="tag s">En préparation</span><p class="mut">${esc(text)}</p></div>`;
}
