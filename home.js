// DropAffy — js/pages/home.js
import { app, icon } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { esc, fcfa } from '../utils/format.js';

export const by = rows => (rows || []).reduce((a, x) => (a[x.status] = (a[x.status] || 0) + 1, a), {});

export const total = c => Object.values(c).reduce((a, b) => a + b, 0);

export async function home() {
  const me = state.me.id, now = new Date().toISOString();
  const cnt = (t, f) => { const x = sb.from(t).select('*', {count:'exact', head:true}); return f ? f(x) : x; };
  const pend = t => state.isAdmin ? cnt(t, x => x.eq('status', 'pending')) : {count:0};
  const opp = (t, cols, owner) => sb.from(t).select(cols).eq('status', t === 'products' ? 'active' : 'approved').neq(owner, me).order('created_at', {ascending:false}).limit(3);
  const live = t => t === 'products' ? opp(t, 'id,title,category,price,created_at', 'created_by') : opp(t, 'id,title,category,city,created_at,expires_at', 'user_id').gt('expires_at', now);
  const mine = t => sb.from(t).select('status').eq('user_id', me).limit(300);
  const [d, pf, o1, o2, o3, mo, ms, mp, mt, mpr, a1, a2, a3, a4, a5, a6, fq] = await Promise.all([
    q(sb.rpc('member_dashboard')),
    sb.from('profiles').select('full_name').eq('id', me).maybeSingle(),
    live('offers'), live('searches'), live('products'),
    mine('offers'), mine('searches'), mine('properties'), mine('transport_requests'),
    sb.from('products').select('status').eq('created_by', me).limit(300),
    pend('offers'), pend('searches'), pend('properties'), pend('transport_requests'), pend('products'), pend('withdrawal_requests'), state.isAdmin ? sb.rpc('finance_sales_queue') : {data:null}]);
  const FQ = fq?.data || {};

  const name = String(pf.data?.full_name || '').split(' ')[0];
  const pool = [
    ...(o1.data || []).map(x => ({...x, k:'Offre', h:'#/p/offer/', i:[x.category, x.city]})),
    ...(o2.data || []).map(x => ({...x, k:'Recherche', h:'#/p/search/', i:[x.category, x.city]})),
    ...(o3.data || []).map(x => ({...x, k:'Produit', h:'#/product/', i:[x.category, fcfa(x.price)]}))
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const picked = [], seen = new Set();
  pool.forEach(x => { if (picked.length < 3 && !seen.has(x.k)) { seen.add(x.k); picked.push(x); } });
  pool.forEach(x => { if (picked.length < 3 && !picked.includes(x)) picked.push(x); });

  const co = by(mo.data), cs = by(ms.data), cp = by(mp.data), ct = by(mt.data), cpr = by(mpr.data);
  const affActive = d.affiliations || 0;
  const pubActive = (co.approved || 0) + (cs.approved || 0) + (cp.approved || 0) + (ct.approved || 0);
  const rejected = (co.rejected || 0) + (cs.rejected || 0) + (cp.rejected || 0) + (ct.rejected || 0);
  const adm = (a1.count || 0) + (a2.count || 0) + (a3.count || 0) + (a4.count || 0);

  let affReqPending = 0;
  try { affReqPending = ((await q(sb.rpc('list_affiliation_requests'))) || []).filter(x => x.status === 'pending').length; } catch (_) {}
  const TODO = [
    [affReqPending, 'demande(s) d’affiliation à traiter', '#/activity/commerce?onglet=demandes'],
    [d.requests_pending, 'demande(s) de mise en relation', '#/activity/requests'],
    [d.leads_pending, 'demande(s) sur vos produits', '#/seller'],
    [rejected, 'publication(s) refusée(s) à corriger', '#/activity/pub'],
    [cpr.rejected || 0, 'produit(s) refusé(s) à corriger', '#/seller'],
    [state.isAdmin && adm, 'publication(s) à valider', '#/admin'],
    [state.isAdmin && a5.count, 'produit(s) à valider', '#/admin/centrale'],
    [state.isAdmin && a6.count, 'retrait(s) à traiter', '#/admin'],
    [state.isAdmin && (FQ.to_pay || []).length, 'paiement(s) client à enregistrer', '#/admin'],
    [state.isAdmin && (FQ.payouts || []).length, 'versement(s) fournisseur à effectuer', '#/admin']
  ].filter(x => x[0] > 0).slice(0, 4);

  const roleLabel = state.isAdmin ? 'Administration' : state.isAmbassador ? 'Ambassadeur' : affActive > 0 ? 'Affilié' : 'Membre';
  const pendingLabel = state.isAdmin ? 'Priorités de gestion' : state.isAmbassador ? 'Suivi de vos activités' : 'À traiter';
  const gainsTotal = Number(d.gains_total) || 0;

  app.innerHTML = `<div class="dash-head row">
    <div><p class="hello">Bonjour${name ? ', ' + esc(name) : ''} 👋</p><span class="tag">${roleLabel}</span></div>
    <a class="dash-notif" href="#/notifications" aria-label="Notifications">${icon('bell')}${d.notifications_unread > 0 ? `<b>${d.notifications_unread > 99 ? '99+' : d.notifications_unread}</b>` : ''}</a>
  </div>

  <section class="dash-finance">
    <div class="card hero"><small>Revenus disponibles</small><b>${fcfa(d.withdrawable)}</b>
      <div class="row"><small>${d.gains_pending > 0 ? fcfa(d.gains_pending) + ' en attente' : 'Aucun gain en attente'}</small><a class="pill" href="#/wallet">Mon portefeuille</a></div>
    </div>
  </section>

  ${TODO.length ? `<h2>${pendingLabel}</h2><div class="dash-tasks">${TODO.map(([n, l, h]) => `<a class="card row" href="${h}"><span><b>${n}</b> ${l}</span><span class="tag">Traiter</span></a>`).join('')}</div>` : ''}

  <section class="dash-section home-promo">
    <div class="promo-photo"><img src="dropaffy-community-hero.webp" alt="Jeunes Africains souriants qui partagent leurs téléphones et leurs opportunités" width="1200" height="800" loading="eager" fetchpriority="high" decoding="async"></div>
    <div class="promo-content">
      <h2>Gagnez de l'argent en aidant les entreprises à vendre.</h2>
      <p>C'est facile, on vous guide.</p>
      <a class="promo-button" href="#/centrale">${icon('store')} Cliquer pour visiter la Centrale <span>→</span></a>
    </div>
  </section>

  <section class="dash-section community-cta">
    <a class="card community-card" href="#/community">
      <span class="community-symbol">${icon('community')}</span>
      <span class="community-copy"><b>Trouvez une opportunité dans la communauté</b><small>Échangez, découvrez des offres et saisissez des opportunités.</small></span>
      <span class="community-arrow">Accéder →</span>
    </a>
  </section>

  <section class="dash-section">
    <h2>Ma progression</h2>
    <div class="grid3 dash-progress">
      <a class="card stat" href="#/activity/pub"><span class="dash-metric-icon">${icon('file')}</span><b>${pubActive}</b><span class="mut">Activité · publications actives</span></a>
      <a class="card stat" href="#/contacts"><span class="dash-metric-icon">${icon('contacts')}</span><b>${d.contacts}</b><span class="mut">Relations · mises en relation</span></a>
      <a class="card stat" href="#/wallet"><span class="dash-metric-icon">${icon('wallet')}</span><b>${fcfa(gainsTotal)}</b><span class="mut">Résultats · gains cumulés</span></a>
    </div>
    <p class="dash-note">Votre progression se construit à travers votre activité, vos relations et vos résultats.</p>
  </section>

`;
}
