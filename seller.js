// DropAffy — js/pages/seller.js
import { app } from '../components/ui.js';
import { showProductForm, showSupplierForm } from './forms.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc, fcfa } from '../utils/format.js';

export async function seller(supplierId) {
  const me = state.me.id;
  const statusLabel = v => ({pending:'En attente de validation',approved:'Approuvé',rejected:'Refusé',active:'Actif',draft:'Brouillon'}[v] || v || '—');
  let ambassadorStatus = {};
  try { ambassadorStatus = (await q(sb.rpc('ambassador_progress')))?.[0] || {}; } catch (_) {}
  const ambassadorStatusCard = `<div class="card"><div class="row"><b>Suivi du statut ambassadeur</b><span class="tag ${ambassadorStatus.active?'s':''}">${ambassadorStatus.active?'Actif':ambassadorStatus.approved?'Approuvé':'Membre'}</span></div><p class="mut">${ambassadorStatus.active?'Votre statut est actif'+(ambassadorStatus.paid_until?' jusqu’au '+dt(ambassadorStatus.paid_until):'')+'.':ambassadorStatus.approved?'Votre validation est approuvée. L’activation reste à finaliser par l’administration.':'Vous pouvez gérer vos propres fournisseurs et offres en tant que membre. Le statut ambassadeur est accordé après validation directe de l’administration ou selon les conditions officielles communiquées par DropAffy.'}</p></div>`;
  if (!supplierId) {
    const [links, owned] = await Promise.all([
      q(sb.from('supplier_ambassadors').select('supplier_id,suppliers(id,display_name,category,city,approval_status,active,review_note,created_by)').eq('ambassador_id',me).order('created_at',{ascending:false})),
      q(sb.from('suppliers').select('id,display_name,category,city,approval_status,active,review_note,created_by').eq('created_by',me).order('created_at',{ascending:false}))
    ]);
    const supplierMap = new Map();
    (links||[]).map(x=>x.suppliers).filter(Boolean).forEach(x=>supplierMap.set(x.id,x));
    (owned||[]).forEach(x=>supplierMap.set(x.id,x));
    const suppliers = [...supplierMap.values()];
    const ids = suppliers.map(x=>x.id);
    let priv = {}, counts = {}, subs = {};
    if (ids.length) {
      const [pr, ps, ss] = await Promise.all([
        q(sb.from('supplier_private').select('supplier_id,real_name,phone,whatsapp,physical_address,notes').in('supplier_id',ids)),
        q(sb.from('products').select('id,supplier_id,status').in('supplier_id',ids)),
        q(sb.from('supplier_subscriptions').select('supplier_id,expires_at,included_offers').in('supplier_id',ids).order('expires_at',{ascending:false}))
      ]);
      (pr||[]).forEach(x=>priv[x.supplier_id]=x);
      (ps||[]).forEach(x=>{counts[x.supplier_id] ||= {total:0,active:0,pending:0};counts[x.supplier_id].total++;if(x.status==='active')counts[x.supplier_id].active++;if(x.status==='pending')counts[x.supplier_id].pending++;});
      (ss||[]).forEach(x=>{if(!subs[x.supplier_id] || x.expires_at>subs[x.supplier_id].expires_at)subs[x.supplier_id]=x;});
    }
    app.innerHTML = `<a href="#/activity">← Mes activités</a><h1>Gestion de fournisseurs et d’offres</h1>
      <p class="mut">Accessible à tous les membres : créez des fiches fournisseurs et ajoutez des offres. La validation administrative et les droits liés au statut ambassadeur restent applicables.</p>
      ${ambassadorStatusCard}
      <button class="full" id="newSupplier">＋ Ajouter un fournisseur</button>
      ${suppliers.length ? suppliers.map(x=>{const c=counts[x.id]||{total:0,active:0,pending:0},sub=subs[x.id],paid=sub&&new Date(sub.expires_at)>new Date();return `<a class="card" href="#/seller/${encodeURIComponent(x.id)}"><div class="row"><b>${esc(x.display_name)}</b><span class="act-status ${x.approval_status==='approved'?'fulfilled':x.approval_status==='rejected'?'rejected':'pending'}">${esc(statusLabel(x.approval_status))}</span></div><p class="mut">${esc(x.category||'Catégorie non précisée')}${x.city?' · '+esc(x.city):''}</p><div class="row"><span class="mut">${c.total} produit(s) · ${c.active} publié(s) · ${c.pending} en attente</span><span class="tag ${paid?'':'s'}">${paid?'Abonnement actif':'Abonnement à vérifier'}</span></div>${x.review_note?`<p class="mut">Motif admin : ${esc(x.review_note)}</p>`:''}</a>`}).join('') : '<div class="card act-empty"><b>Aucun fournisseur rattaché</b>Ajoutez votre première fiche fournisseur.</div>'}`;
    document.getElementById('newSupplier').onclick = () => showSupplierForm();
    return;
  }
  const sid = decodeURIComponent(supplierId);
  const [sup, link] = await Promise.all([
    q(sb.from('suppliers').select('*').eq('id',sid).single()),
    q(sb.from('supplier_ambassadors').select('supplier_id').eq('supplier_id',sid).eq('ambassador_id',me).maybeSingle())
  ]);
  if (!link && sup.created_by!==me && !state.isAdmin) { app.innerHTML='<a href="#/activity/fournisseurs">← Gestion de fournisseurs et d’offres</a><p class="card">Ce fournisseur ne vous est pas rattaché.</p>'; return; }
  const [pv, products, subscriptions] = await Promise.all([
    q(sb.from('supplier_private').select('*').eq('supplier_id',sid).maybeSingle()),
    q(sb.from('products').select('id,title,description,category,price,commission,availability,status,review_note,created_at,offer_expires_at,image_url,affiliate_quota').eq('supplier_id',sid).order('created_at',{ascending:false})),
    q(sb.from('supplier_subscriptions').select('expires_at,included_offers,amount').eq('supplier_id',sid).order('expires_at',{ascending:false}).limit(1))
  ]);
  const sub = subscriptions?.[0], subActive = !!sub && new Date(sub.expires_at)>new Date();
  const offerLimit = sub?.included_offers ?? 0;
  const canAddProduct = sup.approval_status==='approved' && sup.active && subActive && products.length<offerLimit;
  app.innerHTML = `<a href="#/activity/fournisseurs">← Gestion de fournisseurs et d’offres</a><h1>${esc(sup.display_name)}</h1>
    <p><span class="act-status ${sup.approval_status==='approved'?'fulfilled':sup.approval_status==='rejected'?'rejected':'pending'}">${esc(statusLabel(sup.approval_status))}</span> <span class="tag">${sup.active?'Actif':'Non publié'}</span></p>
    ${sup.review_note?`<div class="card"><b>Retour de l’administration</b><p class="mut">${esc(sup.review_note)}</p></div>`:''}
    <div class="card"><div class="row"><b>Informations fournisseur</b><button class="alt" id="editSupplier">Modifier</button></div><p class="mut">Nom réel : ${esc(pv?.real_name||'—')}<br>Téléphone : ${esc(pv?.phone||'—')}<br>WhatsApp : ${esc(pv?.whatsapp||'—')}<br>Adresse : ${esc(pv?.physical_address||'—')}<br>Notes : ${esc(pv?.notes||'—')}</p><p class="mut">Ces informations sont confidentielles et réservées aux personnes autorisées.</p></div>
    <div class="row"><h2>Produits (${products.length})</h2><span class="tag">${subActive?`${products.length}/${offerLimit} offres incluses`:'Abonnement inactif'}</span></div>
    ${!subActive?'<div class="card"><b>Abonnement fournisseur à activer</b><p class="mut">Aucun abonnement actif n’a été trouvé. L’ajout de produits est suspendu jusqu’à régularisation.</p></div>':''}
    ${products.length?products.map(p=>`<div class="card"><div class="row"><b>${esc(p.title)}</b><span class="act-status ${p.status==='active'?'fulfilled':p.status==='rejected'?'rejected':'pending'}">${esc(statusLabel(p.status))}</span></div><p class="mut">${fcfa(p.price)} · Commission ${p.commission==null?'—':fcfa(p.commission)}<br>${esc(p.category||'Sans catégorie')} · ${esc(p.availability||'')}</p>${p.image_url?`<img src="${esc(p.image_url)}" alt="Photo de ${esc(p.title)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:14px">`:''}${p.review_note?`<p class="mut">Retour admin : ${esc(p.review_note)}</p>`:''}${state.isAmbassador||state.isAdmin?`<button class="alt" data-aff="${p.id}">Voir les affiliés</button><div id="aff-${p.id}"></div>`:`<p class="mut">Les statistiques de vos produits sont disponibles dans Mon espace commercial.</p>`}</div>`).join(''):'<div class="card act-empty"><b>Aucun produit</b>Ajoutez les produits de ce fournisseur après validation de sa fiche et activation de son abonnement.</div>'}
    ${canAddProduct?'<button class="full" id="newProduct">＋ Ajouter un produit</button>':`<div class="card mut">${sup.approval_status!=='approved'?'La fiche fournisseur doit être approuvée avant l’ajout de produits.':!subActive?'Un abonnement actif est nécessaire.':'Le quota d’offres incluses est atteint. Les offres supplémentaires nécessitent le mécanisme de paiement prévu.'}</div>`}`;
  document.getElementById('editSupplier').onclick=()=>showSupplierForm(sup,pv||{});
  app.querySelectorAll('[data-aff]').forEach(b=>b.onclick=async()=>{
    const target=document.getElementById('aff-'+b.dataset.aff); if(target.dataset.loaded==='1'){target.hidden=!target.hidden;return;}
    b.disabled=true;b.textContent='Chargement…';
    try{const rows=await q(sb.rpc('list_product_affiliates',{p_product_id:b.dataset.aff}));
      const labels={pending:'En attente',active:'Actif',rejected:'Refusé',expired:'Terminé',suspended:'Suspendu',withdrawn:'Rétracté'};
      target.innerHTML=rows.length?rows.map(a=>`<div class="card" style="box-shadow:none;margin:8px 0;padding:12px"><div class="row"><b>${esc(a.affiliate_name)}</b><span class="act-status ${a.status==='active'?'fulfilled':a.status==='pending'?'pending':'rejected'}">${esc(labels[a.status]||a.status)}</span></div><p class="mut">Demande : ${dt(a.created_at)}${a.accepted_at?'<br>Acceptée : '+dt(a.accepted_at):''}${a.commitment_ends_at?'<br>Fin d’engagement : '+dt(a.commitment_ends_at):''}<br>Origine : ${esc(a.origin||'—')}</p></div>`).join(''):'<p class="mut">Aucun affilié enregistré pour ce produit.</p>';
      target.dataset.loaded='1';
    }catch(e){target.innerHTML='<p class="mut">Impossible de charger la liste des affiliés.</p>';}
    target.hidden=false;b.disabled=false;b.textContent='Masquer les affiliés';
  });
  const np=document.getElementById('newProduct'); if(np)np.onclick=()=>showProductForm(sid);
}
