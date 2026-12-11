// DropAffy — js/pages/opportunities.js
import { app, icon } from '../components/ui.js';
import { MODULES } from '../constants.js';
import { q, sb } from '../services/supabase.js';
import { esc, fcfa } from '../utils/format.js';

const OKIND = {product:['La Centrale','#/product/'], property:['Immobilier','#/p/property/'], transport:['Transport','#/p/transport/'], offer:['Communauté','#/p/offer/']};

export async function opportunities() {
  app.innerHTML = `<h1>Opportunités</h1><form id="sf" class="card"><input id="sq" type="search" minlength="2" maxlength="80" required placeholder="Rechercher un produit, une offre, un bien, un transport…"><button class="full">Rechercher</button></form>
  <div id="res"></div><div id="mods"><h2>Explorer</h2><div class="grid">${MODULES.map(m => `<a class="card tile" href="#/${m.status === 'ready' ? m.id : 'm/' + m.id}"><div class="ico">${icon(m.icon)}</div><b>${esc(m.name)}</b>
   ${m.status === 'ready' ? '' : '<br><span class="tag s">En préparation</span>'}<p class="mut">${esc(m.desc)}</p></a>`).join('')}</div></div>`;
  document.getElementById('sf').onsubmit = async e => { e.preventDefault();
    const t = document.getElementById('sq').value.trim(), res = document.getElementById('res'), mods = document.getElementById('mods');
    res.innerHTML = '<p class="card mut" aria-busy="true">Recherche…</p>'; mods.hidden = true;
    try {
      const rows = await q(sb.rpc('search_network', {p_q:t}));
      if (!rows.length) res.innerHTML = `<div class="card"><b>Rien ne correspond à « ${esc(t)} ».</b><p class="mut">Aucune offre ne répond à ce besoin pour le moment. Publiez une recherche : le réseau pourra vous répondre.</p>
        <a class="btn full" href="#/publish/search/${encodeURIComponent(t)}">Créer une recherche</a></div><button class="alt full" id="clr">Effacer la recherche</button>`;
      else res.innerHTML = Object.keys(OKIND).filter(k => rows.some(r => r.kind === k)).map(k => `<h2>${OKIND[k][0]}</h2>` + rows.filter(r => r.kind === k).map(r => `<a class="card" href="${OKIND[k][1]}${r.id}"><b>${esc(r.title)}</b><br><span class="tag">${esc(r.subtitle)}</span>
        ${r.price != null ? `<b>${fcfa(r.price)}</b> ` : ''}<span class="mut">${esc(r.city || '')}</span></a>`).join('')).join('') + '<button class="alt full" id="clr">Effacer la recherche</button>';
      document.getElementById('clr').onclick = () => opportunities();
    } catch (_) { res.innerHTML = ''; mods.hidden = false; }
  };
}
