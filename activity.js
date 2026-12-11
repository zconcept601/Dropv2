// DropAffy — js/pages/activity.js
import { app, askConfirm, askText, icon, toast } from '../components/ui.js';
import { STATUS } from '../constants.js';

import { by, total } from './home.js';
import { seller } from './seller.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc, fcfa } from '../utils/format.js';

/* =========================================================================
   ===== src/pages/activities.js — VOLET ACTIVITÉ (refonte + corrections) ===
   ========================================================================= */

const RST = {pending:'En attente', accepted:'Acceptée', rejected:'Refusée', cancelled:'Annulée'};

export async function dueInfo() {
  try {
    const r = await sb.from('contact_charges').select('amount').eq('payer_id', state.me.id).eq('status', 'due');
    if (r.error) throw r.error;
    const a = r.data || []; return {n:a.length, sum:a.reduce((t, x) => t + Number(x.amount), 0)};
  } catch (e) {
    console.warn('dueInfo', e);
    return {n:0, sum:0};
  }
}

export function dueCard(d) {
  return `<div class="card act-due"><div class="row"><div><b>${d.n}</b> mise(s) en relation à régler : <b>${fcfa(d.sum)}</b><br><span class="mut">Le règlement se fait après chaque lot de 5. À 5 en attente, les nouvelles mises en relation sont bloquées.</span></div>${d.n ? '<button id="pay">Régler</button>' : ''}</div></div>`;
}

export function bindPay(after) {
  const b = document.getElementById('pay'); if (!b) return;
  b.onclick = async () => { if (!await askConfirm('Régler vos mises en relation depuis votre portefeuille ?')) return;
    try { const t = await q(sb.rpc('pay_contact_charges')); toast(fcfa(t) + ' réglés.'); after(); } catch (_) {} };
}

function pubStatus(s) {
  const label = STATUS[s] || s || '—';
  const cls = ['pending', 'rejected', 'expired', 'fulfilled'].includes(s) ? s : '';
  return `<span class="act-status ${cls}">${esc(label)}</span>`;
}

// --- B. Hub du volet Activité — compteurs distincts total / en attente,
//         affiliations filtrées sur kind='promote' + status='validated'.
async function activityHub() {
  const me = state.me.id;
  const cnt = async (t, f) => {
    let x = sb.from(t).select('*', {count:'exact', head:true});
    if (f) x = f(x);
    const r = await x;
    if (r.error) { console.warn(t, r.error); return 0; }
    return r.count || 0;
  };
  const mineStatus = async t => {
    const rows = (await q(sb.from(t).select('status').eq('user_id', me).limit(500))) || [];
    return by(rows);
  };
  let ambassadorSales = [];
  try { ambassadorSales = (await q(sb.rpc('list_ambassador_sales'))) || []; } catch (_) {}
  const [co, cs, cp, ct, reqRecvTotal, reqRecvPending, reqSentTotal, reqSentPending, leadsAffValidated, due, affActive] = await Promise.all([
    mineStatus('offers'), mineStatus('searches'), mineStatus('properties'), mineStatus('transport_requests'),
    cnt('contact_requests', x => x.eq('recipient_id', me)),
    cnt('contact_requests', x => x.eq('recipient_id', me).eq('status', 'pending')),
    cnt('contact_requests', x => x.eq('requester_id', me)),
    cnt('contact_requests', x => x.eq('requester_id', me).eq('status', 'pending')),
    cnt('affiliations', x => x.eq('affiliate_id', me).eq('status', 'active')),
    dueInfo(),
    cnt('affiliations', x => x.eq('affiliate_id', me).eq('status', 'active'))
  ]);
  let affReqPending = 0;
  try { affReqPending = ((await q(sb.rpc('list_affiliation_requests'))) || []).filter(x => x.status === 'pending').length; } catch (_) {}
  let ambassadorProgress = {}, supplierManagedCount = 0, productsOwnedCount = 0;
  try {
    const [ap, so, sa, po] = await Promise.all([
      q(sb.rpc('ambassador_progress')),
      sb.from('suppliers').select('id').eq('created_by', me),
      sb.from('supplier_ambassadors').select('supplier_id').eq('ambassador_id', me),
      sb.from('products').select('id', {count:'exact', head:true}).eq('created_by', me)
    ]);
    ambassadorProgress = ap?.[0] || {};
    supplierManagedCount = new Set([...(so.data||[]).map(x=>x.id), ...(sa.data||[]).map(x=>x.supplier_id)]).size;
    productsOwnedCount = po.count || 0;
  } catch (_) {}
  const ambassadorStatus = ambassadorProgress.active
    ? `Ambassadeur actif · jusqu’au ${dt(ambassadorProgress.paid_until)}`
    : ambassadorProgress.approved ? 'Validation approuvée · activation à finaliser' : 'Membre · statut ambassadeur non activé';
  const all = {};
  [co, cs, cp, ct].forEach(c => Object.entries(c).forEach(([k, v]) => { all[k] = (all[k] || 0) + v; }));
  const tot = total(all), pendingPub = all.pending || 0, approvedPub = all.approved || 0;
  const rejectedPub = all.rejected || 0, expiredPub = all.expired || 0, donePub = all.fulfilled || 0;
  const todo = [
    [affReqPending, 'demande(s) d’affiliation à traiter sur vos produits', '#/activity/commerce?onglet=demandes'],
    [pendingPub, 'publication(s) en attente de validation', '#/activity/publications?statut=pending'],
    [reqRecvPending, 'demande(s) de relation reçue(s) à traiter', '#/activity/relations?onglet=recues&statut=pending'],
    [rejectedPub, 'publication(s) refusée(s) à corriger', '#/activity/publications?statut=rejected'],
    [due.n, 'mise(s) en relation à régler (' + fcfa(due.sum) + ')', '#/activity/relations'],
    [ambassadorSales.length, 'vente(s) à traiter en tant qu’ambassadeur', '#/activity/ventes-ambassadeur']
  ].filter(x => x[0] > 0);
  const tiles = [
    ['briefcase', 'Mes publications', '#/activity/publications', `${tot} publication(s) · ${pendingPub} en attente`],
    ['contacts', 'Mes mises en relation', '#/activity/relations', `${reqRecvTotal} reçue(s) · ${reqSentTotal} envoyée(s)`],
    ['store', 'Mon espace commercial', '#/activity/commerce', `${affActive}/20 affiliations actives`],
    ['building', 'Gestion de fournisseurs et d’offres', '#/activity/fournisseurs', `${supplierManagedCount} fournisseur(s) · ${productsOwnedCount} offre(s) créée(s) · ${ambassadorStatus}`],
    ['trend', 'Mes ventes', '#/activity/ventes', 'Commandes et commissions'],
    ['megaphone', 'Mes campagnes', '#/activity/campagnes', 'DropAds — bientôt disponible']
  ];
  app.innerHTML = `<h1>Mes activités</h1>
    <p class="mut" style="margin-top:-8px">Retrouvez vos actions à effectuer, vos échanges et vos résultats commerciaux.</p>
    ${todo.length ? `<h2>À traiter en priorité</h2>${todo.map(([n,l,h]) => `<a class="card row" href="${h}"><span><b>${n}</b> ${l}</span><span class="tag s">Traiter →</span></a>`).join('')}` : `<div class="card"><b>Tout est à jour !</b><p class="mut">Aucune action urgente pour le moment. Continuez à développer votre réseau.</p></div>`}
    <h2>Mon réseau et mes publications</h2>
    <div class="grid">
      <a class="card stat" href="#/activity/publications"><b>${tot}</b><span class="mut">Mes publications · ${approvedPub} visibles</span></a>
      <a class="card stat" href="#/activity/relations?onglet=recues"><b>${reqRecvTotal}</b><span class="mut">Mises en relation reçues</span></a>
      <a class="card stat" href="#/activity/relations?onglet=envoyees"><b>${reqSentTotal}</b><span class="mut">Mises en relation envoyées</span></a>
      <a class="card stat" href="#/activity/relations?onglet=recues&statut=pending"><b>${reqRecvPending}</b><span class="mut">Demandes à répondre</span></a>
    </div>
    <h2>Mon développement commercial</h2>
    <div class="grid">${tiles.filter(x => x[1] !== 'Mes publications' && x[1] !== 'Mes mises en relation').map(([i,l,h,d]) => `<a class="card act-tile" href="${h}"><span class="ico">${icon(i)}</span><b>${esc(l)}</b><span class="mut">${esc(d)}</span></a>`).join('')}</div>
    <h2>Suivi du statut ambassadeur</h2>
    <div class="card"><div class="row"><b>Statut actuel</b><span class="tag ${ambassadorProgress.active?'s':''}">${ambassadorProgress.active?'Actif':ambassadorProgress.approved?'Approuvé':'Membre'}</span></div><p class="mut">${esc(ambassadorStatus)}</p><div class="grid"><div class="stat"><b>${supplierManagedCount}</b><span class="mut">Fournisseurs créés ou attribués</span></div><div class="stat"><b>${productsOwnedCount}</b><span class="mut">Offres créées</span></div><div class="stat"><b>${ambassadorSales.length}</b><span class="mut">Ventes à traiter</span></div></div><p class="mut">La progression vers le statut ambassadeur dépend des conditions officielles communiquées par DropAffy ou d’une validation directe de l’administration. Aucun seuil chiffré non confirmé n’est affiché.</p></div>
    <h2>État de mes publications</h2>
    <div class="card"><div class="row"><span>En attente</span><b>${pendingPub}</b></div><div class="row"><span>Publiées</span><b>${approvedPub}</b></div><div class="row"><span>Refusées</span><b>${rejectedPub}</b></div><div class="row"><span>Expirées</span><b>${expiredPub}</b></div><div class="row"><span>Satisfaites / clôturées</span><b>${donePub}</b></div></div>
    ${due.n ? dueCard(due) : ''}`;
  bindPay(activityHub);
}

// --- A. Mes publications : suivi des mises en contact et gestion ---
async function activityPublications(statut) {
  const me = state.me.id;
  const mine = t => sb.from(t).select('id,title,description,status,expires_at,created_at', {count:'exact'}).eq('user_id', me).order('created_at', {ascending:false}).range(0,999);
  const [o,s,p,t] = await Promise.all([mine('offers'),mine('searches'),mine('properties'),mine('transport_requests')]);
  const failed = [o,s,p,t].find(x => x.error);
  if (failed) {
    console.error('activityPublications: chargement incomplet', failed.error);
    app.innerHTML = `<a class="act-crumb" href="#/activity">← Mes activités</a><h1>Mes publications</h1><div class="card"><b>Impossible de charger toutes vos publications.</b><p class="mut">Vérifiez votre connexion puis réessayez. Les compteurs ne sont pas affichés pour éviter de vous donner des chiffres incomplets.</p><button class="full" id="retry-pubs">Réessayer</button></div>`;
    document.getElementById('retry-pubs').onclick=()=>activityPublications(statut);
    return;
  }
  const all = [
    ...(o.data || []).map(x => ({...x,k:'offer',l:'Offre',table:'offers'})),
    ...(s.data || []).map(x => ({...x,k:'search',l:'Besoin',table:'searches'})),
    ...(p.data || []).map(x => ({...x,k:'property',l:'Immobilier',table:'properties'})),
    ...(t.data || []).map(x => ({...x,k:'transport',l:'Transport',table:'transport_requests'}))
  ].sort((a,b) => new Date(b.created_at)-new Date(a.created_at));
  const totalExact = [o.count,s.count,p.count,t.count].reduce((n,v)=>n+(v||0),0);
  const counts = by(all);
  const statusCounts = {pending:counts.pending||0, approved:counts.approved||0, rejected:counts.rejected||0, expired:counts.expired||0, fulfilled:counts.fulfilled||0};
  const ids = all.map(x => x.id);
  let contactRows = [], contactError = false;
  if (ids.length) {
    const cr = await sb.from('contact_requests').select('source_type,source_id,status').eq('recipient_id',me).in('source_id',ids).limit(1000);
    if (cr.error) { console.warn('activityPublications contacts',cr.error); contactError=true; }
    else contactRows = cr.data || [];
  }
  const contactCounts = {};
  contactRows.forEach(r => {
    const key=r.source_type+':'+r.source_id;
    if(!contactCounts[key])contactCounts[key]={total:0,pending:0,accepted:0,rejected:0,cancelled:0};
    contactCounts[key].total++;
    if(Object.prototype.hasOwnProperty.call(contactCounts[key],r.status))contactCounts[key][r.status]++;
  });
  const filtres = [['','Toutes',totalExact],['pending','En attente',statusCounts.pending],['approved','Publiées',statusCounts.approved],['rejected','Refusées',statusCounts.rejected],['expired','Expirées',statusCounts.expired],['fulfilled','Satisfaites',statusCounts.fulfilled]];
  const list = all.filter(x => !statut || x.status === statut);
  const renderPubCard = x => {
    const cc = contactCounts[x.k+':'+x.id] || {total:0,pending:0,accepted:0,rejected:0,cancelled:0};
    return `<article class="card" data-pub-card="${esc(x.id)}">
      <div class="row"><span class="tag">${x.l}</span>${pubStatus(x.status)}</div>
      <a href="#/p/${x.k}/${encodeURIComponent(x.id)}" style="display:block;color:inherit;text-decoration:none;margin-top:8px"><b>${esc(x.title)}</b></a>
      <div class="row" style="margin-top:8px;align-items:flex-start"><span class="mut">${contactError?'Réactions indisponibles':`${cc.total} demande(s) reçue(s)`}</span><span class="mut">${x.expires_at ? (x.status==='approved'?'Visible jusqu’au ':'Échéance : ')+dt(x.expires_at) : ''}</span></div>
      <a class="btn alt full" style="margin-top:12px" href="#/p/${x.k}/${encodeURIComponent(x.id)}">Consulter la publication</a>
    </article>`;
  };
  let shown = Math.min(20,list.length);
  app.innerHTML = `<a class="act-crumb" href="#/activity">← Mes activités</a><h1>Mes publications</h1>
    <p class="mut">Suivez vos annonces, leurs réactions et leur visibilité.</p>
    <div class="card act-pub-summary"><span class="mut">Nombre total de publications</span><div class="row" style="align-items:baseline"><b style="font-size:2rem">${totalExact}</b><span class="mut">Toutes catégories confondues</span></div>
      <div class="grid" style="margin-top:10px"><div><b>${statusCounts.approved}</b><div class="mut">Publiées</div></div><div><b>${statusCounts.pending}</b><div class="mut">En attente</div></div><div><b>${statusCounts.expired}</b><div class="mut">Expirées</div></div><div><b>${statusCounts.rejected}</b><div class="mut">Refusées</div></div></div></div>
    <div class="row" style="gap:8px"><a class="btn" href="#/publish">Publier une offre</a><a class="btn alt" href="#/publish/search">Publier un besoin</a></div>
    <div class="act-filters">${filtres.map(([k,l,n]) => `<button class="${statut===k?'':'alt'}" data-f="${k}">${l} <span>${n}</span></button>`).join('')}</div>
    <div id="list">${list.slice(0,20).map(renderPubCard).join('') || `<div class="card act-empty"><b>Aucune publication dans cette catégorie.</b><p class="mut">Publiez une offre ou un besoin pour commencer.</p><a class="btn" href="#/publish">Publier</a></div>`}</div>
    ${list.length>20?`<button class="alt full" id="pub-load-more">Afficher 20 publications supplémentaires</button>`:''}
    ${totalExact>all.length?`<p class="mut">Les 1 000 publications les plus récentes par catégorie sont chargées. Le total général reste exact.</p>`:''}`;
  app.querySelectorAll('[data-f]').forEach(b => b.onclick=()=>activityPublications(b.dataset.f));
  const more=document.getElementById('pub-load-more');
  if(more)more.onclick=()=>{const next=list.slice(shown,shown+20);document.getElementById('list').insertAdjacentHTML('beforeend',next.map(renderPubCard).join(''));shown+=next.length;if(shown>=list.length)more.remove();else more.textContent=`Afficher ${Math.min(20,list.length-shown)} publication(s) supplémentaire(s)`;};
}

// --- C. Mes mises en relation — deux requêtes distinctes côté serveur ---
async function activityRelations(onglet, statut) {
  const me=state.me.id; onglet=onglet==='envoyees'?'envoyees':'recues';
  const isRecv=onglet==='recues',col=isRecv?'recipient_id':'requester_id';
  const baseQ=()=>{let x=sb.from('contact_requests').select('*').eq(col,me).order('created_at',{ascending:false}).limit(80);if(statut)x=x.eq('status',statut);return x;};
  const [listRes,recvTotalRes,sentTotalRes,due]=await Promise.all([
    q(baseQ()),sb.from('contact_requests').select('id',{count:'exact',head:true}).eq('recipient_id',me),
    sb.from('contact_requests').select('id',{count:'exact',head:true}).eq('requester_id',me),dueInfo()
  ]);
  const list=listRes||[],totalRecv=recvTotalRes.count||0,totalSent=sentTotalRes.count||0;
  const idsByType={offer:[],search:[]};list.forEach(r=>{if(idsByType[r.source_type])idsByType[r.source_type].push(r.source_id)});
  const [offers,searches]=await Promise.all([
    idsByType.offer.length?q(sb.from('offers').select('id,title,city').in('id',idsByType.offer)):[],
    idsByType.search.length?q(sb.from('searches').select('id,title,city').in('id',idsByType.search)):[]
  ]);
  const sourceMap=new Map();[...(offers||[]),...(searches||[])].forEach(x=>sourceMap.set(x.id,x));
  const statuts=[['','Toutes'],['pending','En attente'],['accepted','Acceptées'],['rejected','Refusées'],['cancelled','Annulées']];
  const cards=list.map(r=>{
    const rec=r.recipient_id===me,src=sourceMap.get(r.source_id),typeLabel=r.source_type==='search'?'Besoin / recherche':'Offre / proposition';
    const title=src?.title||'Publication indisponible';
    const detail=src?.city?` · ${esc(src.city)}`:'';
    const action=r.status==='accepted'?(rec?'Mise en relation confirmée':'Votre demande a été acceptée'):
      r.status==='rejected'?'Cette demande a été refusée':r.status==='cancelled'?'Cette demande a été annulée':(rec?'Vous devez répondre à cette demande':'En attente de réponse');
    return `<article class="card" id="request-${esc(r.id)}"><div class="row"><b>${rec?'Demande reçue':'Demande envoyée'}</b><span class="act-status ${esc(r.status)}">${esc(RST[r.status]||r.status)}</span></div>
      <div style="margin-top:8px"><span class="tag">${typeLabel}</span><h3 style="margin:7px 0 3px">${esc(title)}</h3><span class="mut">${detail.replace(/^ · /,'')} ${dt(r.created_at)}</span></div>
      ${r.message?`<p style="margin:9px 0">${esc(r.message)}</p>`:''}<p class="mut">${action}</p>
      ${r.status==='pending'?(rec?`<div class="row" style="gap:8px"><button data-a="accepted" data-i="${esc(r.id)}">Accepter</button><button class="alt" data-a="rejected" data-i="${esc(r.id)}">Refuser</button></div>`:`<button class="alt" data-a="cancelled" data-i="${esc(r.id)}">Annuler ma demande</button>`):''}
      ${r.status==='accepted'?`<a class="btn full" href="#/contacts">Accéder à mes contacts</a>`:''}
      ${src?`<a class="btn alt full" style="margin-top:7px" href="#/p/${r.source_type}/${encodeURIComponent(r.source_id)}">Consulter la publication</a>`:''}
    </article>`;
  }).join('');
  app.innerHTML=`<a class="act-crumb" href="#/activity">← Activité</a><h1>Mes mises en relation</h1>${dueCard(due)}
    <div class="act-subtabs"><button class="${onglet==='recues'?'':'alt'}" data-o="recues">Reçues (${totalRecv})</button><button class="${onglet==='envoyees'?'':'alt'}" data-o="envoyees">Envoyées (${totalSent})</button></div>
    <div class="act-filters">${statuts.map(([k,l])=>`<button class="${statut===k?'':'alt'}" data-f="${k}">${l}</button>`).join('')}</div>
    <div id="list">${cards||`<div class="card act-empty"><b>Aucune demande ${isRecv?'reçue':'envoyée'}${statut?' dans ce statut':''}.</b><p class="mut">Les demandes associées à vos publications apparaîtront ici.</p></div>`}</div>`;
  bindPay(()=>activityRelations(onglet,statut));
  app.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>activityRelations(b.dataset.o,statut));
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>activityRelations(onglet,b.dataset.f));
  app.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{
    const action=b.dataset.a,id=b.dataset.i;
    if(action==='accepted'&&!await askConfirm('Accepter cette demande ? Des frais de mise en relation pourront être dus selon la publication.'))return;
    if(action==='rejected'&&!await askConfirm('Refuser cette demande de mise en relation ?'))return;
    if(action==='cancelled'&&!await askConfirm('Annuler définitivement cette demande en attente ?',{ok:'Annuler ma demande',danger:true}))return;
    try{await q(sb.from('contact_requests').update({status:action}).eq('id',id).eq(action==='cancelled'?'requester_id':'recipient_id',me).eq('status','pending'));toast(action==='cancelled'?'Votre demande a été annulée.':action==='accepted'?'Mise en relation confirmée.':'Demande refusée.');if(action==='accepted'){location.hash='#/contacts';return;}activityRelations(onglet,statut);}catch(_){}
  });
  const params=new URLSearchParams(location.hash.split('?')[1]||''),focus=params.get('demande');if(focus){const el=document.getElementById('request-'+focus);if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.style.outline='2px solid var(--brand)';}}
}

// --- D. Mon espace commercial : cartes + pages détaillées et fenêtres modales ---
async function activityCommerce(onglet) {
  const me = state.me.id;
  const section = ['produits','contacts','ventes','partages','affilies'].includes(onglet) ? onglet : '';
  const back = `<a class="act-crumb" href="#/activity/commerce">← Mon espace commercial</a>`;
  const openModal = html => {
    document.getElementById('commerce-modal')?.remove();
    app.insertAdjacentHTML('beforeend', `<div class="ct-modal-backdrop" id="commerce-modal"><section class="ct-modal" role="dialog" aria-modal="true">${html}</section></div>`);
    const modal=document.getElementById('commerce-modal');
    modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});
    modal.querySelector('[data-modal-close]')?.addEventListener('click',()=>modal.remove());
  };
  const card = (href,ic,title,desc,count) => `<a class="card act-tile" href="${href}"><span class="ico">${icon(ic)}</span><b>${esc(title)}</b><span class="mut">${esc(desc)}</span><span class="tag">${esc(String(count))}</span></a>`;

  if (!section) {
    let managedProducts=[], partnerCount=0, contactCount=0, salesCount=0, affiliateCount=0;
    try {
      const [links,owned]=await Promise.all([
        q(sb.from('supplier_ambassadors').select('supplier_id').eq('ambassador_id',me)),
        q(sb.from('suppliers').select('id').eq('created_by',me))
      ]);
      const ids=[...new Set([...(links||[]).map(x=>x.supplier_id),...(owned||[]).map(x=>x.id)].filter(Boolean))];
      if(ids.length) managedProducts=await q(sb.from('products').select('id,status').in('supplier_id',ids));
    } catch(_) {}
    try { partnerCount=(await q(sb.from('affiliations').select('id',{count:'exact',head:true}).eq('affiliate_id',me).in('status',['active','pending'])))?.count||0; } catch(_) {}
    try { contactCount=(await q(sb.from('product_leads').select('id',{count:'exact',head:true}).eq('user_id',me).neq('kind','promote'))) ?.count||0; } catch(_) {}
    try { salesCount=((await q(sb.rpc('list_sales',{p_view:'mine'})))||[]).length; } catch(_) {}
    try { const req=(await q(sb.rpc('list_affiliation_requests')))||[]; affiliateCount=req.length; } catch(_) {}
    app.innerHTML=`<a class="act-crumb" href="#/activity">← Activité</a><h1>Mon espace commercial</h1>
      <p class="mut">Retrouvez vos produits, vos ventes, vos affiliations et les personnes qui développent vos offres.</p>
      <div class="grid">
        ${card('#/activity/commerce?onglet=produits','store','Gérer mes produits','Produits rattachés aux fournisseurs que vous gérez, statistiques et suivi.',managedProducts.length)}
        ${card('#/activity/commerce?onglet=contacts','contacts','Demandes de contact','Demandes reçues sur les produits de La Centrale uniquement.',contactCount)}
        ${card('#/activity/commerce?onglet=ventes','trend','Mes ventes','Commandes, paiements, validations et commissions.',salesCount)}
        ${card('#/activity/commerce?onglet=partages','link','Mes produits partenaires','Produits auxquels vous êtes déjà affilié ou dont l’affiliation est en attente.',partnerCount)}
        ${card('#/activity/commerce?onglet=affilies','community','Gestion des affiliés','Consulter les affiliés et suivre leur activité sur vos produits.',affiliateCount)}
      </div>`;
    return;
  }

  if(section==='ventes') return activitySales('');

  if(section==='produits') {
    const [links,owned]=await Promise.all([
      q(sb.from('supplier_ambassadors').select('supplier_id').eq('ambassador_id',me)),
      q(sb.from('suppliers').select('id').eq('created_by',me))
    ]);
    const ids=[...new Set([...(links||[]).map(x=>x.supplier_id),...(owned||[]).map(x=>x.id)].filter(Boolean))];
    const products=ids.length?await q(sb.from('products').select('id,title,description,category,price,commission,status,availability,image_url,created_at,offer_expires_at,review_note,supplier_id').in('supplier_id',ids).order('created_at',{ascending:false})):[];
    const affs=products.length?await q(sb.from('affiliations').select('product_id,status').in('product_id',products.map(x=>x.id))):[];
    const stats={};(affs||[]).forEach(a=>{stats[a.product_id] ||= {active:0,pending:0,total:0};stats[a.product_id].total++;if(a.status==='active')stats[a.product_id].active++;if(a.status==='pending')stats[a.product_id].pending++;});
    app.innerHTML=`${back}<h1>Gérer mes produits</h1><p class="mut">Produits des fournisseurs que vous avez créés ou qui vous sont attribués. Les modifications du contenu restent soumises aux droits de gestion du fournisseur.</p>
      ${products.length?`<div class="stack">${products.map(x=>{const st=stats[x.id]||{active:0,pending:0,total:0};return `<button class="card" style="text-align:left" data-product-detail="${x.id}"><div class="row"><b>${esc(x.title)}</b><span class="act-status ${x.status==='active'?'fulfilled':x.status==='rejected'?'rejected':'pending'}">${esc(({active:'Publié',pending:'En attente',inactive:'Suspendu',rejected:'Refusé',draft:'Brouillon'})[x.status]||x.status)}</span></div><div class="row" style="align-items:center;margin-top:8px">${x.image_url?`<img src="${esc(x.image_url)}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:12px">`:'<span class="ct-empty" style="width:72px;height:72px;display:grid;place-items:center">Photo</span>'}<span><b>${fcfa(x.price)}</b><br><span class="mut">${st.active} affilié(s) actif(s) · ${st.pending} en attente<br>${st.total} affiliation(s) au total</span></span><span class="tag">Consulter</span></div></button>`}).join('')}</div>`:'<div class="card act-empty"><b>Aucun produit rattaché</b><p class="mut">Les produits des fournisseurs que vous gérez apparaîtront ici.</p><a class="btn" href="#/seller">Gérer mes fiches fournisseurs</a></div>'}`;
    app.querySelectorAll('[data-product-detail]').forEach(b=>b.onclick=()=>{const x=products.find(p=>p.id===b.dataset.productDetail);if(!x)return;const st=stats[x.id]||{active:0,pending:0,total:0};openModal(`<div class="ct-modal-head"><b>Détails et statistiques</b><button class="alt" data-modal-close>Fermer ✕</button></div>${x.image_url?`<img class="ct-modal-photo" src="${esc(x.image_url)}" alt="${esc(x.title)}">`:''}<h2>${esc(x.title)}</h2><p class="mut">${esc(x.category||'Catégorie non précisée')} · ${esc(x.availability||'Disponibilité à confirmer')}</p><div class="card"><b>Prix : ${fcfa(x.price)}</b><p class="mut">Commission : ${x.commission==null?'—':fcfa(x.commission)}<br>Statut : ${esc(x.status)}<br>Créé le : ${dt(x.created_at)}<br>Fin de l’offre : ${dt(x.offer_expires_at)}</p><p>${esc(x.description||'Aucune description')}</p></div><div class="grid"><div class="card"><b>${st.active}</b><span class="mut">Affiliés actifs</span></div><div class="card"><b>${st.pending}</b><span class="mut">Demandes en attente</span></div><div class="card"><b>${st.total}</b><span class="mut">Affiliations totales</span></div></div><p class="mut">Pour modifier le prix, la description, la commission ou les photos, utilisez la gestion de la fiche fournisseur si vous en êtes le responsable.</p>`)});
    return;
  }

  if(section==='contacts') {
    const rows=(await q(sb.from('product_leads').select('id,status,product_id,kind,created_at,products(id,title,price,image_url,status)').eq('user_id',me).neq('kind','promote').order('created_at',{ascending:false}).limit(100)))||[];
    const visible=rows.filter(x=>x.products);
    app.innerHTML=`${back}<h1>Demandes de contact</h1><p class="mut">Demandes concernant exclusivement les produits référencés dans La Centrale.</p>${visible.length?`<div class="stack">${visible.map(x=>`<button class="card" style="text-align:left" data-contact-detail="${x.id}"><div class="row"><b>${esc(x.products.title)}</b><span class="act-status ${x.status==='validated'?'fulfilled':x.status==='refused'?'rejected':'pending'}">${esc(({new:'En attente',validated:'Acceptée',refused:'Refusée'})[x.status]||x.status)}</span></div><span class="mut">${dt(x.created_at)} · ${esc(x.kind||'contact')}</span><span class="tag">Consulter</span></button>`).join('')}</div>`:'<div class="card act-empty">Aucune demande de contact liée à vos produits de La Centrale.</div>'}`;
    app.querySelectorAll('[data-contact-detail]').forEach(b=>b.onclick=()=>{const x=visible.find(r=>r.id===b.dataset.contactDetail);if(!x)return;openModal(`<div class="ct-modal-head"><b>Détail de la demande</b><button class="alt" data-modal-close>Fermer ✕</button></div><h2>${esc(x.products.title)}</h2><p class="mut">${dt(x.created_at)} · ${esc(x.kind||'Contact')} · ${esc(x.status)}</p><p>Cette demande concerne un produit de La Centrale. La mise en relation doit suivre le circuit officiel DropAffy.</p>`)});
    return;
  }

  if(section==='partages') {
    const rows=(await q(sb.from('affiliations').select('id,status,product_id,created_at,products(id,title,price,commission,image_url,status)').eq('affiliate_id',me).in('status',['active','pending','change_pending']).order('created_at',{ascending:false}).limit(200)))||[];
    app.innerHTML=`${back}<h1>Mes produits partenaires</h1><p class="mut">Produits auxquels vous êtes déjà affilié ou pour lesquels votre demande est en cours.</p>${rows.length?`<div class="stack">${rows.map(x=>`<button class="card" style="text-align:left" data-partner-detail="${x.id}"><div class="row"><b>${esc(x.products?.title||'Produit')}</b><span class="act-status ${x.status==='active'?'fulfilled':'pending'}">${esc(({active:'Actif',pending:'En attente',change_pending:'Conditions à confirmer'})[x.status]||x.status)}</span></div><div class="row">${x.products?.image_url?`<img src="${esc(x.products.image_url)}" alt="" style="width:66px;height:66px;object-fit:cover;border-radius:10px">`:''}<span><b>${fcfa(x.products?.price)}</b><br><span class="mut">Commission : ${fcfa(x.products?.commission)}</span></span><span class="tag">Consulter</span></div></button>`).join('')}</div>`:'<div class="card act-empty"><b>Aucun produit partenaire</b><p class="mut">Découvrez les produits disponibles dans La Centrale.</p><a class="btn" href="#/centrale">Explorer La Centrale</a></div>'}`;
    app.querySelectorAll('[data-partner-detail]').forEach(b=>b.onclick=()=>{const x=rows.find(r=>r.id===b.dataset.partnerDetail);if(!x)return;openModal(`<div class="ct-modal-head"><b>Fiche partenaire</b><button class="alt" data-modal-close>Fermer ✕</button></div>${x.products?.image_url?`<img class="ct-modal-photo" src="${esc(x.products.image_url)}" alt="">`:''}<h2>${esc(x.products?.title||'Produit')}</h2><p class="mut">Statut de votre affiliation : ${esc(x.status)}</p><div class="card"><b>Prix : ${fcfa(x.products?.price)}</b><p class="mut">Votre commission : ${fcfa(x.products?.commission)}<br>Affilié depuis : ${dt(x.created_at)}</p></div>${x.status==='pending'?`<button class="bad" data-cancel-partner="${x.id}">Annuler ma demande</button>`:`<a class="btn full" href="#/product/${esc(x.product_id)}">Ouvrir la fiche produit</a>`}`);const c=document.querySelector('[data-cancel-partner]');if(c)c.onclick=async()=>{if(!await askConfirm('Annuler cette demande d’affiliation ?',{ok:'Annuler',danger:true}))return;try{await q(sb.rpc('cancel_affiliation',{p_affiliation_id:x.id}));toast('Demande annulée.');activityCommerce('partages')}catch(_){}}});
    return;
  }

  if(section==='affilies') {
    if(!state.isAmbassador && !state.isAdmin){app.innerHTML=`${back}<h1>Gestion des affiliés</h1><div class="card act-empty">Le suivi des affiliés est réservé aux responsables des produits.</div>`;return;}
    const links=await q(sb.from('supplier_ambassadors').select('supplier_id').eq('ambassador_id',me));const ids=(links||[]).map(x=>x.supplier_id).filter(Boolean);
    const products=ids.length?await q(sb.from('products').select('id,title,status').in('supplier_id',ids)):[];
    const all=[];for(const p of products||[]){try{const rs=await q(sb.rpc('list_product_affiliates',{p_product_id:p.id}));(rs||[]).forEach(a=>all.push({...a,product_title:p.title,product_status:p.status}));}catch(_){}}
    app.innerHTML=`${back}<h1>Gestion des affiliés</h1><p class="mut">Affiliés inscrits sur les produits rattachés aux fournisseurs que vous gérez.</p>${all.length?`<div class="stack">${all.map(x=>`<button class="card" style="text-align:left" data-affiliate-detail="${x.affiliation_id}"><div class="row"><b>${esc(x.affiliate_name||'Membre DropAffy')}</b><span class="act-status ${x.status==='active'?'fulfilled':'pending'}">${esc(x.status)}</span></div><span class="mut">${esc(x.product_title)} · ${dt(x.created_at)}</span><span class="tag">Consulter le suivi</span></button>`).join('')}</div>`:'<div class="card act-empty">Aucun affilié enregistré sur vos produits pour le moment.</div>'}`;
    app.querySelectorAll('[data-affiliate-detail]').forEach(b=>b.onclick=()=>{const x=all.find(r=>r.affiliation_id===b.dataset.affiliateDetail);if(!x)return;openModal(`<div class="ct-modal-head"><b>Suivi de l’affilié</b><button class="alt" data-modal-close>Fermer ✕</button></div><h2>${esc(x.affiliate_name||'Membre DropAffy')}</h2><p class="mut">Produit : ${esc(x.product_title)}</p><div class="card"><b>Statut : ${esc(x.status)}</b><p class="mut">Origine : ${esc(x.origin||'—')}<br>Inscription : ${dt(x.created_at)}<br>Acceptation : ${dt(x.accepted_at)}<br>Engagement jusqu’au : ${dt(x.commitment_ends_at)}</p></div>`)});
    return;
  }
}

// --- E. Mes ventes ---
async function activitySales(statut) {
  const rows = (await q(sb.rpc('list_sales', {p_view:'mine'}))) || [];
  const labels = {declared:'Déclarée', paid:'Payée', confirmed:'Confirmée', admin_validated:'Contrôle administratif terminé · en attente ambassadeur', validated:'Validée', rejected:'Refusée', cancelled:'Annulée', refunded:'Remboursée'};
  const filters = [['','Toutes'], ['declared','Déclarées'], ['paid','Payées'], ['confirmed','Confirmées'], ['validated','Validées'], ['cancelled','Annulées']];
  const list = rows.filter(x => !statut || x.status === statut);
  app.innerHTML = `<a class="act-crumb" href="#/activity">← Activité</a><h1>Mes ventes</h1>
    <div class="act-filters">${filters.map(([k,l]) => `<button class="${statut === k ? '' : 'alt'}" data-f="${k}">${l}</button>`).join('')}</div>
    ${list.map(x => { const valid = x.status === 'validated'; const cls = valid ? 'fulfilled' : ['rejected','cancelled','refunded'].includes(x.status) ? 'rejected' : 'pending';
      const customer = x.customer_name ?? x.customer ?? x.client_name ?? '';
      return `<div class="card"><div class="row"><b>${esc(x.title || x.product_title || 'Produit')}</b><span class="act-status ${cls}">${esc(labels[x.status] || x.status || '—')}</span></div>
        <p class="mut">Quantité : ${esc(x.quantity ?? 0)} · Montant : ${fcfa(x.amount)}<br>Client : ${esc(customer)}<br>${dt(x.created_at)}</p>
        <b>Commission : ${fcfa(x.affiliate_share)}</b> <span class="mut">${valid ? (x.receipt_confirmed_at ? '(réception confirmée · délai de 48 h en cours ou écoulé)' : '(réservée jusqu’à votre confirmation de réception)') : '(en attente de validation)'}</span>
        ${valid && !x.receipt_confirmed_at ? `<div class="card" style="margin-top:10px;background:var(--soft, #f5f7f5)"><b>Confirmer la réception du produit</b><p class="mut">Avant de confirmer, renseignez-vous auprès du client ou du livreur désigné et assurez-vous que le produit a bien été reçu. Cette confirmation déclenche le délai de sécurité de 48 heures avant le déblocage de votre commission.</p><button data-receipt-confirm="${esc(x.id)}">Je confirme la réception</button></div>` : ''}
        ${x.receipt_confirmed_at ? `<p class="mut">Réception confirmée le : ${dt(x.receipt_confirmed_at)}<br>Déblocage après 48 h, sous réserve des autres conditions de retrait.</p>` : ''}
        ${x.reject_reason ? `<p class="mut">Motif : ${esc(x.reject_reason)}</p>` : ''}</div>`;
    }).join('') || `<div class="card act-empty"><b>Aucune vente.</b>Vos commandes apparaîtront ici.</div>`}`;
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => activitySales(b.dataset.f));
  app.querySelectorAll('[data-receipt-confirm]').forEach(b => b.onclick = async () => {
    const saleId = b.dataset.receiptConfirm;
    if (!await askConfirm('Avez-vous vérifié auprès du client ou du livreur désigné que le produit a bien été reçu ? Votre confirmation déclenchera le délai de sécurité de 48 heures.', {title:'Confirmer la réception',ok:'Oui, produit reçu'})) return;
    b.disabled = true;
    try {
      await q(sb.rpc('confirm_sale_receipt',{p_sale_id:saleId}));
      toast('Réception confirmée. Le délai de 48 heures a commencé.');
      activitySales(statut);
    } catch (_) { b.disabled = false; }
  });
}

// --- E bis. Ventes à traiter par l’ambassadeur responsable ---
async function activityAmbassadorSales() {
  const rows = (await q(sb.rpc('list_ambassador_sales'))) || [];
  app.innerHTML = `<a class="act-crumb" href="#/activity">← Activité</a><h1>Ventes à traiter</h1>
    <p class="mut">Ces ventes ont déjà été contrôlées par DropAffy. Votre rôle est de vérifier les informations puis de confirmer ou refuser la vente.</p>
    ${rows.map(x => `<div class="card">
      <div class="row"><b>${esc(x.product_title || 'Produit')}</b><span class="act-status pending">À traiter</span></div>
      <p class="mut">Fournisseur : ${esc(x.supplier_name || '—')}<br>Affilié : ${esc(x.affiliate_name || '—')}<br>Client : ${esc(x.customer_name || '—')} · ${esc(x.customer_phone || '—')}<br>Quantité : ${esc(x.quantity)} × ${fcfa(x.unit_price)}<br>Montant payé : <b>${fcfa(x.paid_amount ?? x.amount)}</b><br>Référence paiement : ${esc(x.payment_reference || '—')}<br>Paiement reçu le : ${dt(x.paid_at || x.confirmed_at)}<br>Déclarée le : ${dt(x.created_at)}</p>
      <details><summary>Voir le détail des commissions</summary><p class="mut">Commission totale : ${fcfa(x.commission_total)}<br>Part affilié : ${fcfa(x.affiliate_share)}<br>Votre part ambassadeur : ${fcfa(x.ambassador_share)}<br>Part DropAffy : ${fcfa(x.platform_share)}</p></details>
      <div class="row" style="margin-top:12px"><button data-as="1" data-i="${x.id}">Confirmer la vente</button><button class="bad" data-as="0" data-i="${x.id}">Refuser</button></div>
    </div>`).join('') || `<div class="card act-empty"><b>Aucune vente à traiter.</b><p class="mut">Les ventes apparaîtront ici après validation administrative et si le fournisseur est bien rattaché à votre compte ambassadeur.</p></div>`}`;
  const byIdRows = Object.fromEntries(rows.map(x => [x.id,x]));
  app.querySelectorAll('[data-as]').forEach(b => b.onclick = async () => {
    const x = byIdRows[b.dataset.i]; if (!x) return;
    const ok = b.dataset.as === '1';
    let note = null;
    if (ok) {
      if (!await askConfirm(`Confirmer la vente de « ${x.product_title || 'ce produit'} » pour ${fcfa(x.amount)} ? Cette action finalisera la vente et enregistrera les commissions prévues.`, {title:'Validation finale',ok:'Confirmer la vente'})) return;
    } else {
      note = await askText(`Motif du refus de la vente « ${x.product_title || 'ce produit'} » ? (facultatif)`, {title:'Refuser la vente',ok:'Confirmer le refus',danger:true,allowEmpty:true});
      if (note === null) return;
    }
    try {
      await q(sb.rpc('process_ambassador_sale',{p_sale_id:x.id,p_ok:ok,p_note:note}));
      toast(ok ? 'Vente finalisée et commissions enregistrées.' : 'Vente refusée.');
      activityAmbassadorSales();
    } catch (_) {}
  });
}

// --- E. Mes transactions — pas de support backend côté membre ---
async function activityTransactions() {
  app.innerHTML = `<a class="act-crumb" href="#/activity">← Activité</a><h1>Mes transactions</h1>
    <div class="card"><span class="tag s">Bientôt disponible</span>
      <p class="mut" style="margin:10px 0 0">Le suivi des commandes, ventes et transactions sera activé prochainement. En attendant, tous vos mouvements d’argent (gains, dépenses, retraits) sont consultables dans votre portefeuille.</p>
      <a class="btn full" href="#/wallet">Ouvrir mon portefeuille</a></div>`;
}

// --- F. Mes campagnes — DropAds en préparation ---
function activityCampaigns() {
  app.innerHTML = `<a class="act-crumb" href="#/activity">← Activité</a><h1>Mes campagnes</h1>
    <div class="card"><span class="tag s">Bientôt disponible</span>
      <h2 style="margin-top:8px">DropAds</h2>
      <p class="mut">Gagnez de l’argent en partageant des offres ou des services. Ce module ouvrira quand ses règles seront définies.</p>
      <a class="btn full" href="#/m/dropads">En savoir plus</a></div>`;
}

// --- Routeur interne du volet Activité ---
export async function activities(a) {
  const raw = a || '';
  const subRoute = raw.split('?')[0];
  const params = new URLSearchParams(raw.split('?')[1] || '');
  if (!subRoute) return activityHub();
  if (subRoute === 'publications') return activityPublications(params.get('statut') || '');
  if (subRoute === 'relations') return activityRelations(params.get('onglet') || 'recues', params.get('statut') || '');
  if (subRoute === 'commerce') return activityCommerce(params.get('onglet') || 'produits');
  if (subRoute === 'ventes') return activitySales(params.get('statut') || '');
  if (subRoute === 'ventes-ambassadeur') return activityAmbassadorSales();
  if (subRoute === 'fournisseurs') return seller();
  if (subRoute === 'transactions') return activityTransactions();
  if (subRoute === 'campagnes') return activityCampaigns();
  // Rétro-compatibilité anciennes routes
  if (subRoute === 'pub') return activityPublications('');
  if (subRoute === 'requests') return activityRelations('recues', '');
  if (subRoute === 'products') return activityCommerce('produits');
  if (subRoute === 'affil') return activityCommerce('partages');
  if (subRoute === 'orders') return activityTransactions();
  if (subRoute === 'ads') return activityCampaigns();
  return activityHub();
}
