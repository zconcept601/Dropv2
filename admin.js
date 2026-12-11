// DropAffy — js/pages/admin.js
import { app, askConfirm, askForm, askText, toast } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { dt, esc, fcfa } from '../utils/format.js';

let adminTab='todo', adminQ='';

export async function admin(){
  const [o,s,m,l,pr,tr,wd,tf,fq,sup,prod]=await Promise.all([sb.from('offers').select('*').eq('status','pending'),sb.from('searches').select('*').eq('status','pending'),
    sb.from('profiles').select('id,full_name,phone,account_status').order('created_at',{ascending:false}).limit(200),sb.from('admin_logs').select('*').order('created_at',{ascending:false}).limit(30),sb.from('properties').select('*').eq('status','pending'),sb.from('transport_requests').select('*').eq('status','pending'),sb.from('withdrawal_requests').select('*,profiles!withdrawal_requests_user_id_fkey(full_name)').eq('status','pending').order('created_at'),sb.from('tarifs').select('code,amount'),sb.rpc('finance_sales_queue'),sb.from('suppliers').select('id,display_name,category,city,created_by,created_at').eq('approval_status','pending').order('created_at',{ascending:true}),sb.from('products').select('id,supplier_id,title,description,category,price,commission,availability,status,created_by,created_at,image_url,review_note,suppliers(display_name)').eq('status','pending').order('created_at',{ascending:true})]);
  const FQ=fq.data||{};
  const TF=Object.fromEntries((tf.data||[]).map(t=>[t.code,t.amount]));
  const P=[...(o.data||[]).map(x=>({...x,k:'offer'})),...(s.data||[]).map(x=>({...x,k:'search'})),...(pr.data||[]).map(x=>({...x,k:'property'})),...(tr.data||[]).map(x=>({...x,k:'transport'}))];
  const byId=a=>Object.fromEntries((a||[]).map(x=>[x.id,x]));
  const WD=byId(wd.data),PAY=byId(FQ.to_pay),VAL=byId(FQ.to_validate),PO=byId(FQ.payouts),RF=byId(FQ.refunds),MB=byId(m.data);
  const PUB=Object.fromEntries(P.map(x=>[x.k+':'+x.id,x]));
  const ids=[...new Set((l.data||[]).map(x=>x.admin_id).filter(Boolean))];
  const nm=ids.length?Object.fromEntries((((await sb.from('profiles').select('id,full_name').in('id',ids)).data)||[]).map(x=>[x.id,x.full_name])):{};
  const nTodo=P.length+(FQ.to_validate||[]).length+(sup.data||[]).length+(prod.data||[]).length, nMoney=(wd.data||[]).length+(FQ.to_pay||[]).length+(FQ.payouts||[]).length+(FQ.refunds||[]).length;
  const sec=(t,a,f)=>`<h2>${t} (${(a||[]).length})</h2>`+((a||[]).map(f).join('')||'<p class="card mut">Rien à traiter.</p>');
  const memberList=()=>{const t=adminQ.trim().toLowerCase(),tn=t.replace(/\s/g,'');
    const L=(m.data||[]).filter(x=>!t||(x.full_name||'').toLowerCase().includes(t)||(x.phone||'').replace(/\s/g,'').includes(tn));
    return `<p class="mut">${L.length} membre(s)${(m.data||[]).length>=200?' · limité aux 200 derniers inscrits':''}</p>`+(L.map(x=>`<div class="card"><div class="row"><b>${esc(x.full_name)}</b><span class="act-status ${x.account_status==='active'?'fulfilled':'rejected'}">${x.account_status==='active'?'Actif':esc(x.account_status)}</span></div><span class="mut">${esc(x.phone||'')}</span><br>
   <button class="alt" data-cr="${x.id}">Créditer</button><button class="alt" data-amb="${x.id}">Rendre ambassadeur</button><button class="alt" data-su="${x.id}" data-s="${x.account_status==='active'?'suspended':'active'}">${x.account_status==='active'?'Suspendre':'Réactiver'}</button></div>`).join('')||'<p class="card mut">Aucun membre trouvé.</p>');};
  const logItem=x=>{const d=x.details&&typeof x.details==='object'?Object.entries(x.details).filter(([,v])=>['string','number','boolean'].includes(typeof v)).slice(0,3).map(([k,v])=>`${esc(k)} : ${esc(v)}`).join(' · '):'';
    return `<div class="card"><b>${esc(String(x.action||'').replace(/_/g,' '))}</b><br><span class="mut">${dt(x.created_at)}${nm[x.admin_id]?' · '+esc(nm[x.admin_id]):''}${x.target_type?' · '+esc(x.target_type):''}</span>${d?`<br><span class="mut">${d}</span>`:''}</div>`;};
  const body={
    todo:()=>sec('Fiches fournisseurs à valider',sup.data,x=>`<div class="card"><div class="row"><b>${esc(x.display_name)}</b><span class="act-status pending">En attente</span></div><p class="mut">${esc(x.category||'Catégorie non précisée')} · ${esc(x.city||'Ville non précisée')}<br>Soumise le ${dt(x.created_at)}</p><div class="row"><button data-supplier-review="approved" data-i="${x.id}">Valider la fiche</button><button class="bad" data-supplier-review="rejected" data-i="${x.id}">Refuser</button></div></div>`)
     +sec('Produits de La Centrale à valider',prod.data,x=>`<div class="card"><div class="row"><b>${esc(x.title)}</b><span class="act-status pending">En attente</span></div><p class="mut">${esc(x.suppliers?.display_name||'Fournisseur')} · ${esc(x.category||'Catégorie non précisée')} · ${dt(x.created_at)}</p>${x.image_url?`<img src="${esc(x.image_url)}" alt="Photo de ${esc(x.title)}" loading="lazy" style="width:100%;max-height:190px;object-fit:cover;border-radius:12px">`:'<div class="ct-empty" style="padding:14px">Aucune photo fournie</div>'}<p>${esc(x.description||'Aucune description')}</p><p><b>Prix :</b> ${fcfa(x.price)}<br><b>Commission affilié :</b> ${fcfa(x.commission)}<br><b>Disponibilité :</b> ${esc(x.availability||'À confirmer')}</p>${/produit de test|fictif|indicatif/i.test(x.description||'')?'<p class="mut"><b>Attention :</b> données de test / prix indicatif fictif. Ne pas publier comme offre réelle sans vérification.</p>':''}<div class="row"><button data-product-review="active" data-i="${x.id}">Valider le produit</button><button class="bad" data-product-review="rejected" data-i="${x.id}">Refuser</button></div></div>`)
     +sec('Publications à valider',P,x=>`<div class="card"><span class="tag${x.k==='search'?' s':''}">${{offer:'Offre',search:'Recherche',property:'Immobilier',transport:'Transport'}[x.k]}</span><b>${esc(x.title)}</b><p class="mut">${esc(x.description)}</p>${x.k==='search'?`<p class="mut">La Centrale : ${x.centrale_matches||0} produit(s) correspondant(s) · contact à ${fcfa((x.centrale_matches||0)>=3?TF.communaute_need_centrale_contact:TF.communaute_contact)}</p>`:x.k==='offer'?`<p class="mut">Contact à ${fcfa(TF.communaute_contact)}, ou ${fcfa(TF.communaute_offer_in_centrale_contact)} si l’offre est déjà dans La Centrale</p>`:''}
   <button data-m="approved" data-k="${x.k}" data-i="${x.id}">Valider</button><button class="bad" data-m="rejected" data-k="${x.k}" data-i="${x.id}">Refuser</button></div>`)
     +sec('Ventes à valider par l’administration',FQ.to_validate,x=>`<div class="card"><b>${esc(x.title)}</b><br><span class="mut">${fcfa(x.amount)} dont ${fcfa(x.commission)} de commissions · ${esc(x.customer)}</span><br><button data-sv="1" data-i="${x.id}">Transmettre à l’ambassadeur</button><button class="bad" data-sv="0" data-i="${x.id}">Refuser</button></div>`),
    money:()=>sec('Retraits à traiter',wd.data,x=>`<div class="card"><b>${fcfa(x.amount)}</b> <span class="tag">${x.method==='orange_money'?'Orange Money':'Moov Money'}</span><br><span class="mut">${esc(x.profiles?.full_name)} · ${esc(x.phone)} · Réf. demande : ${esc(x.reference)}</span><br>
   <button data-w="paid" data-i="${x.id}">Marquer payé</button><button class="bad" data-w="rejected" data-i="${x.id}">Refuser</button></div>`)
     +sec('Paiements clients à enregistrer',FQ.to_pay,x=>`<div class="card"><b>${esc(x.title)}</b> × ${x.quantity}<br><span class="mut">${fcfa(x.amount)} · ${esc(x.customer)} · ${dt(x.created_at)}</span><br><button data-pay="${x.id}" data-amt="${x.amount}">Enregistrer le paiement</button></div>`)
     +sec('Versements fournisseurs à effectuer',FQ.payouts,x=>`<div class="card"><b>${fcfa(x.amount)}</b> <span class="mut">${esc(x.supplier||'Fournisseur')} · ${dt(x.created_at)}</span><br><button data-po="${x.id}">Marquer payé</button></div>`)
     +sec('Remboursements clients à effectuer',FQ.refunds,x=>`<div class="card"><b>${fcfa(x.amount)}</b> <span class="mut">${esc(x.title)} · ${esc(x.customer)} · ${esc(x.reason||'')}</span><br><button data-rf="${x.id}">Marquer remboursé</button></div>`),
    members:()=>`<input id="mq" type="search" placeholder="Rechercher un membre (nom ou téléphone)" value="${esc(adminQ)}" aria-label="Rechercher un membre"><div id="mlist">${memberList()}</div>`,
    log:()=>`<h2>Journal (${(l.data||[]).length})</h2>`+((l.data||[]).map(logItem).join('')||'<p class="card mut">Journal vide.</p>')
  };
  const draw=()=>{
    const tabs=[['todo','À valider',nTodo],['money','Argent',nMoney],['members','Membres',0],['log','Journal',0]];
    app.innerHTML=`<a href="#/profile">← Profil</a><h1>Administration</h1>
    <div class="grid" style="margin-bottom:12px"><a class="card" href="#/admin/centrale"><b>La Centrale</b><br><span class="mut">Fournisseurs, produits et validations</span></a><a class="card" href="#/admin/finance"><b>Pilotage financier</b><br><span class="mut">Commissions, charges, réserve</span></a><a class="card" href="#/admin/support"><b>Assistance membres</b><br><span class="mut">Consulter et répondre à tous les tickets</span></a></div>
    <div class="act-subtabs">${tabs.map(([k,t,n])=>`<button class="${adminTab===k?'':'alt'}" data-t="${k}">${t}${n?` (${n})`:''}</button>`).join('')}</div>${body[adminTab]()}`;
    wire();
  };
  const wire=()=>{
  app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{adminTab=b.dataset.t;draw()});
  const mq=document.getElementById('mq');if(mq)mq.oninput=()=>{adminQ=mq.value;document.getElementById('mlist').innerHTML=memberList();wire()};
  app.querySelectorAll('[data-product-review]').forEach(b=>b.onclick=async()=>{const decision=b.dataset.productReview;let reason=null;const item=(prod.data||[]).find(x=>x.id===b.dataset.i);if(decision==='rejected'){reason=await askText(`Motif du refus de « ${item?.title||'ce produit'} » ?`,{title:'Refuser le produit',ok:'Confirmer le refus',danger:true});if(!reason)return;}else{const warning=/produit de test|fictif|indicatif/i.test(item?.description||'')||!item?.image_url;if(!await askConfirm(`Confirmer la validation de « ${item?.title||'ce produit'} » ?${warning?' ATTENTION : ce produit comporte des données de test et/ou aucune photo. Vérifiez impérativement le prix, la commission, la disponibilité et les informations réelles avant publication.':''}`,{title:'Valider le produit',ok:'Valider et publier'}))return;}b.disabled=true;try{await q(sb.rpc('admin_review_product',{p_id:b.dataset.i,p_decision:decision,p_reason:reason}));toast(decision==='active'?'Produit validé et publié dans La Centrale.':'Produit refusé.');admin();}catch(err){b.disabled=false;toast(err?.message||'Impossible de traiter ce produit.');}});
  app.querySelectorAll('[data-supplier-review]').forEach(b=>b.onclick=async()=>{const decision=b.dataset.supplierReview;let reason=null;
    if(decision==='rejected'){reason=await askText('Motif du refus de cette fiche fournisseur ?',{title:'Refuser la fiche fournisseur',ok:'Confirmer le refus',danger:true});if(!reason)return;}
    else if(!await askConfirm('Confirmer l’approbation de cette fiche fournisseur ? Elle deviendra active.',{title:'Valider le fournisseur',ok:'Approuver'}))return;
    b.disabled=true;
    try{await q(sb.rpc('admin_review_supplier',{p_id:b.dataset.i,p_decision:decision,p_reason:reason}));toast(decision==='approved'?'Fiche fournisseur approuvée.':'Fiche fournisseur refusée.');admin();}
    catch(err){b.disabled=false;toast(err?.message||'Impossible de traiter cette fiche.');}
  });
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=async()=>{let why=null;const x=PUB[b.dataset.k+':'+b.dataset.i]||{};
    if(b.dataset.m==='rejected'){why=await askText(`Motif du refus de « ${x.title||'cette publication'} » ?`,{ok:'Refuser',danger:true});if(!why)return}
    const inC=b.dataset.m==='approved'&&b.dataset.k==='offer'&&await askConfirm(`« ${x.title||'Cette offre'} » est-elle déjà présente dans La Centrale ?`,{ok:'Oui, déjà présente',cancel:'Non'});
    try{await q(sb.rpc('admin_moderate_publication',{p_type:b.dataset.k,p_id:b.dataset.i,p_decision:b.dataset.m,p_reason:why,p_in_centrale:inC}));admin()}catch(_){}});
  app.querySelectorAll('[data-pay]').forEach(b=>b.onclick=async()=>{const x=PAY[b.dataset.pay]||{};
    const ref=await askText(`Référence du paiement Mobile Money de ${fcfa(Number(b.dataset.amt))} reçu de ${x.customer||'ce client'} (« ${x.title||'vente'} ») ?`,{title:'Enregistrer le paiement',ok:'Enregistrer'});if(!ref)return;
    try{await q(sb.rpc('record_sale_payment',{p_sale_id:b.dataset.pay,p_amount:Number(b.dataset.amt),p_reference:ref}));toast('Paiement enregistré.');admin()}catch(_){}});
  app.querySelectorAll('[data-sv]').forEach(b=>b.onclick=async()=>{const ok=b.dataset.sv==='1',x=VAL[b.dataset.i]||{};let note=null;
    if(!ok){note=await askText(`Motif du refus de la vente « ${x.title||''} » (${fcfa(x.amount)}) ?`,{ok:'Refuser',danger:true});if(!note)return}
    else if(!await askConfirm(`Valider le contrôle administratif de la vente « ${x.title||''} » de ${fcfa(x.amount)} pour ${x.customer||'ce client'} ? La vente sera ensuite transmise à l’ambassadeur responsable. Les commissions ne seront pas encore enregistrées.`,{title:'Contrôle administratif',ok:'Transmettre à l’ambassadeur'}))return;
    try{await q(sb.rpc('validate_sale',{p_id:b.dataset.i,p_ok:ok,p_note:note}));toast(ok?'Vente transmise à l’ambassadeur.':'Vente refusée.');admin()}catch(_){}});
  app.querySelectorAll('[data-po]').forEach(b=>b.onclick=async()=>{const x=PO[b.dataset.po]||{};
    const ref=await askText(`Référence du transfert de ${fcfa(x.amount)} à ${x.supplier||'ce fournisseur'} ?`,{title:'Versement fournisseur',ok:'Enregistrer'});if(!ref)return;
    try{await q(sb.rpc('pay_supplier_payout',{p_id:b.dataset.po,p_reference:ref}));toast('Versement enregistré.');admin()}catch(_){}});
  app.querySelectorAll('[data-rf]').forEach(b=>b.onclick=async()=>{const x=RF[b.dataset.rf]||{};
    const ref=await askText(`Référence du remboursement de ${fcfa(x.amount)} à ${x.customer||'ce client'} (« ${x.title||'vente'} ») ?`,{title:'Remboursement client',ok:'Enregistrer'});if(!ref)return;
    try{await q(sb.rpc('refund_sale',{p_sale_id:b.dataset.rf,p_reference:ref}));toast('Remboursement enregistré.');admin()}catch(_){}});
  app.querySelectorAll('[data-cr]').forEach(b=>b.onclick=async()=>{const x=MB[b.dataset.cr]||{};
    const v=await askForm(`Membre : ${x.full_name||''}${x.phone?' · '+x.phone:''}`,[{key:'amount',label:'Montant en FCFA',inputmode:'numeric'},{key:'ref',label:'Référence du paiement reçu'}],{title:'Créditer le portefeuille',ok:'Créditer'});
    if(!v)return;const a=parseInt(v.amount.replace(/\s/g,''),10);if(!a||a<=0){toast('Montant invalide.');return}
    try{await q(sb.rpc('admin_credit_wallet',{p_user_id:b.dataset.cr,p_amount:a,p_reference:v.ref}));toast(fcfa(a)+' crédités à '+(x.full_name||'ce membre')+'.');admin()}catch(_){}});
  app.querySelectorAll('[data-w]').forEach(b=>b.onclick=async()=>{const x=WD[b.dataset.i]||{},who=x.profiles?.full_name||'ce membre',how=x.method==='orange_money'?'Orange Money':'Moov Money';let note=null;
    let paymentRef=null;
    if(b.dataset.w==='rejected'){note=await askText(`Motif du refus du retrait de ${fcfa(x.amount)} demandé par ${who} ?`,{ok:'Refuser',danger:true});if(!note)return}
    else {
      paymentRef=await askText(`Saisissez la référence du transfert ${how} de ${fcfa(x.amount)} envoyé au ${x.phone||'numéro indiqué'} (${who}).`,{title:'Référence du paiement',ok:'Continuer'});
      if(!paymentRef)return;
      if(!await askConfirm(`Confirmez-vous avoir réellement envoyé ${fcfa(x.amount)} par ${how} au ${x.phone||'numéro indiqué'} (${who}) avec la référence ${paymentRef} ?`,{title:'Confirmer le retrait',ok:'Oui, transfert effectué'}))return;
    }
    try{await q(sb.rpc('admin_process_withdrawal',{p_id:b.dataset.i,p_decision:b.dataset.w,p_note:note,p_payment_reference:paymentRef}));toast(b.dataset.w==='paid'?'Retrait payé et référence enregistrée.':'Demande de retrait refusée.');admin()}catch(_){} });
  app.querySelectorAll('[data-amb]').forEach(b=>b.onclick=async()=>{const x=MB[b.dataset.amb]||{};
    if(!await askConfirm('Activer directement le statut ambassadeur de '+(x.full_name||'ce membre')+' ? Cette validation administrative active son statut sans paiement supplémentaire.',{title:'Validation directe ambassadeur',ok:'Activer le statut'}))return;
    try{await q(sb.rpc('admin_approve_ambassador',{p_user_id:b.dataset.amb}));toast('Statut ambassadeur activé.');admin()}catch(_){}});
  app.querySelectorAll('[data-su]').forEach(b=>b.onclick=async()=>{const x=MB[b.dataset.su]||{},sus=b.dataset.s==='suspended';
    const why=await askText(`${sus?'Motif de la suspension':'Motif de la réactivation'} de ${x.full_name||'ce membre'} ?`,{ok:sus?'Suspendre':'Réactiver',danger:sus});if(!why)return;
    try{await q(sb.rpc('admin_set_account_status',{p_user_id:b.dataset.su,p_new_status:b.dataset.s,p_reason:why}));admin()}catch(_){}});
  };
  draw();
}
