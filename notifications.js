// DropAffy — js/pages/notifications.js
import { app } from '../components/ui.js';
import { refreshNotificationBadge } from '../services/push.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc } from '../utils/format.js';

export async function notifications() {
  const nt=await q(sb.from('notifications').select('*').order('created_at',{ascending:false}).limit(60));
  // Les notifications liées à un produit permettent de retrouver la fiche fournisseur
  // pour orienter l'ambassadeur vers son écran de gestion, sans exposer ces données au membre.
  const productIds=[...new Set(nt.filter(n=>n.notification_type==='product_review'&&n.related_id).map(n=>n.related_id))];
  let productSuppliers={};
  if(productIds.length&&(state.isAmbassador||state.isAdmin)){
    try{const ps=await q(sb.from('products').select('id,supplier_id').in('id',productIds));(ps||[]).forEach(x=>productSuppliers[x.id]=x.supplier_id);}catch(_){}
  }
  const notificationTarget=n=>{
    const type=n.notification_type||'',title=(n.title||'').toLowerCase(),id=n.related_id?encodeURIComponent(n.related_id):'';
    if(type==='support_reply'&&id)return '#/support/'+id;
    if(['support_technical','support_financial'].includes(type)&&id)return '#/admin/support/'+id;
    if(type==='contact_request'&&id){
      const accepted=/accept|valid|confirm/i.test(title);
      const received=/nouvelle|reçue|recu|annulée|annulee/i.test(title);
      return accepted?'#/contacts':'#/activity/relations?onglet='+(received?'recues':'envoyees')+'&demande='+id;
    }
    if(type==='affiliation'){
      if(/demande/.test(title))return '#/activity/commerce?onglet=demandes';
      if(/accept|refus|retir|annul/.test(title))return '#/activity/commerce?onglet=partages';
      return '#/activity/commerce';
    }
    if(type==='product_review'&&id){
      if(state.isAdmin)return '#/admin/centrale';
      const sid=productSuppliers[n.related_id];
      if(state.isAmbassador&&sid)return '#/seller/'+encodeURIComponent(sid);
      return '#/centrale/p/'+id;
    }
    if(type==='supplier_review'&&id){
      if(state.isAdmin)return '#/admin/centrale';
      if(state.isAmbassador)return '#/seller/'+id;
      return '#/activity/commerce?onglet=produits';
    }
    if(type==='commission')return '#/wallet';
    if(type==='ambassador')return '#/profile';
    if(type==='test_push')return '#/notifications';
    return '#/activity';
  };
  const notificationLevel=n=>{
    const type=String(n.notification_type||'').toLowerCase(),text=(String(n.title||'')+' '+String(n.message||'')).toLowerCase();
    if(/urgent|immédiat|immediat|expire|expir|échéance|echeance|délai dépassé|delai depasse|bloqué|bloquee|sécurité|securite|paiement échoué|paiement echoue/.test(text))return {key:'urgent',label:'Urgent',icon:'!'};
    if(/support_(technical|financial)|contact_request|affiliation|product_review|supplier_review|withdrawal|sale|payment/.test(type))return {key:'action',label:'À traiter',icon:'•'};
    if(type==='commission'&&/valid|confirm|payé|paye|versé|verse|réussi|reussi/.test(text))return {key:'success',label:'Réussite',icon:'✓'};
    return {key:'info',label:'Information',icon:'i'};
  };
  app.innerHTML=`<h1>Notifications</h1><p class="mut">Les notifications n'affichent jamais l'identité des autres membres. Les indicateurs signalent les actions à traiter en priorité.</p>`+
    (nt.map(n=>{const target=notificationTarget(n),level=notificationLevel(n);return `<a class="notif-card level-${level.key} ${n.is_read?'':'is-unread'}" style="display:block;text-decoration:none;color:inherit" href="${target}" data-notif="${esc(n.id)}"><div class="notif-top"><span class="notif-level"><i class="notif-level-dot"></i>${level.label}</span><span class="mut" style="font-size:11px;margin-left:auto">${n.is_read?'Lue':'Non lue'}</span></div><div class="notif-title">${esc(n.title)}</div>${n.message?`<p class="notif-message">${esc(n.message)}</p>`:''}<div class="notif-foot"><span>${dt(n.created_at)}</span><b>Ouvrir →</b></div></a>`;}).join('')||'<p class="card mut">Rien de nouveau.</p>');
  app.querySelectorAll('[data-notif]').forEach(el=>el.addEventListener('click',async e=>{e.preventDefault();await sb.from('notifications').update({is_read:true}).eq('id',el.dataset.notif).eq('user_id',state.me.id);await refreshNotificationBadge();location.hash=el.getAttribute('href');}));
  await refreshNotificationBadge();
}
