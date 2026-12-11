// DropAffy — js/pages/centrale/catalogue.js
import { app, icon } from '../../components/ui.js';
import { DEMO_MODE } from '../../data/centrale-demo.js';
import { centraleService } from '../../services/centrale.js';
import { sb } from '../../services/supabase.js';
import { state } from '../../state.js';
import { esc, fcfa } from '../../utils/format.js';

export const CT_AV = {in_stock:'En stock', limited:'Stock limité', out_of_stock:'Rupture', unconfirmed:'À confirmer'};

export const ctStars = r => { const n = Math.round(r); return '★'.repeat(n) + '☆'.repeat(5 - n); };

let ctAff = new Set();

async function ctLoadAff() {
  try {
    const r = await sb.from('affiliations').select('product_id').eq('affiliate_id', state.me.id).eq('status', 'active');
    ctAff = new Set((r.data || []).map(x => x.product_id));
  } catch (_) { ctAff = new Set(); }
}

const ctRate = id => ctAff.has(id) ? 0.85 : 0.77;

export const ctGain = (p, r = ctRate(p.id)) => {
  const t = Number(p.commission) || 0;
  return Math.round(t * r);
};

export function ctBanner() {
  if (!DEMO_MODE) return '';
  return `<div class="ct-banner">${icon('info')}<span>Données de démonstration : le backend La Centrale n’est pas encore branché.</span></div>`;
}

function ctCardProduct(p) {
  const initial = (p.title || '?').trim().charAt(0).toUpperCase();
  return `<a class="ct-card" href="#/centrale/p/${encodeURIComponent(p.id)}" aria-label="${esc(p.title)}">
    <div class="ct-img">${p.image ? `<img src="${esc(p.image)}" alt="">` : initial}</div>
    <div class="ct-body">
      <div class="ct-badges">${p.certified ? '<span class="tag ct-cert">Certifié</span>' : ''}<span class="tag">${esc(CT_AV[p.availability] || '')}</span></div>
      <div class="ct-name">${esc(p.title)}</div>
      <div class="ct-price">${fcfa(p.price)}</div>
      ${p.commission != null ? `<div class="ct-gain">Vous gagnez ${fcfa(ctGain(p))}</div>` : ''}
      ${p.reviews ? `<div class="ct-rate"><span class="ct-stars">${ctStars(p.rating)}</span> ${p.rating.toFixed(1)} (${p.reviews})</div>` : '<div class="ct-rate">Pas encore d’avis</div>'}
    </div></a>`;
}

export const ctLoading = () => `<div class="ct-loading">${'<div class="ct-skel"></div>'.repeat(6)}</div>`;

let ctState = {q:'', cat:''};

export async function catalogue() {
  app.innerHTML = `<h1 style="margin-bottom:4px">La Centrale</h1>
    <p class="mut" style="margin:0 0 12px">Recommandez ou revendez sans stock, et gagnez une commission.</p>
    ${ctBanner()}
    <div class="ct-steps"><span><b>1</b> Choisir un produit</span><span><b>2</b> Promouvoir</span><span><b>3</b> Être payé</span></div>
    <form id="ctf" class="ct-search" role="search"><input id="ctq" type="search" placeholder="Que cherchez-vous ou voulez-vous vendre ?" value="${esc(ctState.q)}" aria-label="Rechercher un produit"><button type="submit" class="ct-search-btn">Rechercher</button></form>
    <div id="ctcats" class="ct-cats"></div>
    <div id="ctlist">${ctLoading()}</div>`;
  await ctLoadAff();
  const list = document.getElementById('ctlist'), cats = document.getElementById('ctcats');
  const catsRows = await centraleService.listCategories().catch(() => []);
  const renderCats = () => {
    cats.innerHTML = [['', 'Tout'], ...catsRows.map(c => [c, c])].map(([v, l]) =>
      `<button type="button" class="${ctState.cat === v ? '' : 'alt'}" data-cat="${esc(v)}">${esc(l)}</button>`).join('');
    cats.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { ctState.cat = b.dataset.cat; renderCats(); renderList(); });
  };
  async function renderList() {
    list.innerHTML = ctLoading();
    try {
      const rows = await centraleService.listProducts({q:ctState.q, category:ctState.cat});
      const cert = rows.filter(r => r.certified), other = rows.filter(r => !r.certified);
      const need = `<div class="card" style="margin-top:16px"><b>Vous ne trouvez pas ce qu’il vous faut ?</b>
        <p class="mut">Publiez une recherche : le réseau pourra vous répondre.</p>
        <a class="btn full" href="#/publish/search/${encodeURIComponent(ctState.q)}">Publier une recherche</a></div>`;
      list.innerHTML = (rows.length ? (cert.length ? `<h2>Fournisseurs certifiés</h2><div class="ct-grid">${cert.map(ctCardProduct).join('')}</div>` : '') +
        (other.length ? `<h2>${cert.length ? 'Autres produits' : 'Produits'}</h2><div class="ct-grid">${other.map(ctCardProduct).join('')}</div>` : '')
        : `<div class="ct-empty card"><b>${esc(ctState.q ? 'Aucun produit ne correspond à « ' + ctState.q + ' ».' : 'Le catalogue est vide pour le moment.')}</b>Essayez une autre catégorie ou modifiez votre recherche.</div>`) + need + (ctState.q || ctState.cat ? '<button type=\"button\" class=\"alt full\" id=\"ctback\">← Retour à La Centrale</button>' : '');
    } catch (_) {
      list.innerHTML = `<div class="card"><b>Impossible de charger le catalogue.</b><p class="mut">Vérifiez votre connexion puis réessayez.</p><button id="ctr" class="alt full">Réessayer</button></div>`;
      document.getElementById('ctr').onclick = renderList;
    }
    const back = document.getElementById('ctback');
    if (back) back.onclick = () => {
      ctState.q = ''; ctState.cat = '';
      document.getElementById('ctq').value = '';
      renderCats(); renderList();
    };
  }
  renderCats(); renderList();
  document.getElementById('ctf').onsubmit = e => { e.preventDefault(); ctState.q = document.getElementById('ctq').value.trim(); renderList(); };
}
