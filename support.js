// DropAffy — js/pages/support.js
import { app, askConfirm, toast } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc } from '../utils/format.js';

export let supportPoll = null;

let supportAdminCategory = '';

let supportAdminStatus = '';

const supportCategoryLabel = c => c === 'technical' ? 'Technique' : c === 'financial' ? 'Financier' : 'Assistance';

const classifySupportCategory = (subject, message) => {
  const text = `${subject || ''} ${message || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const financial = /\b(paiement|payer|paie|retrait|portefeuille|solde|commission|abonnement|transaction|remboursement|fcfa|argent|versement|facturation|facture|debit|credit|encaissement|transfert|orange money|moov money|frais|revenu|gain|somme|montant)\b/.test(text);
  return financial ? 'financial' : 'technical';
};

const supportStatusLabel = st => ({open:'En attente', answered:'Réponse reçue', closed:'Clôturée'}[st] || st || '—');

const supportStatusClass = st => st === 'open' ? 'pending' : st === 'answered' ? 'fulfilled' : 'expired';

const supportTicketCard = t => `<a class="card" href="#/support/${encodeURIComponent(t.id)}"><div class="row"><b>${esc(t.subject)}</b><span class="act-status ${supportStatusClass(t.status)}">${esc(supportStatusLabel(t.status))}</span></div><p class="mut">${esc(supportCategoryLabel(t.category))} · ${dt(t.last_message_at || t.created_at)}</p></a>`;

const supportMessagesHtml = (rows, staffView=false) => `<div class="msg-list">${(rows||[]).map(m=>{
  const mine = staffView ? !!m.from_staff : m.sender_id === state.me.id;
  const author = m.from_staff ? 'Assistance DropAffy' : (staffView ? 'Membre' : 'Vous');
  return `<div class="msg-b ${mine?'mine':''}"><b>${esc(author)}</b><div>${esc(m.content).replace(/\n/g,'<br>')}</div><span class="mut">${dt(m.created_at)}</span></div>`;
}).join('')||'<p class="mut">Aucun message pour le moment.</p>'}</div>`;

export async function supportMember(a) {
  if (!a) {
    const tickets = await q(sb.from('support_tickets').select('*').order('last_message_at',{ascending:false}).limit(30));
    app.innerHTML = `<a href="#/profile">← Profil</a><h1>Assistance</h1><p class="mut">Suivez vos demandes et échangez directement avec l’équipe DropAffy, séparément de la messagerie.</p><a class="btn full" href="#/support/new">＋ Nouvelle demande</a>${tickets.length?tickets.map(supportTicketCard).join(''):'<div class="card act-empty"><b>Aucune demande</b>Vous n’avez pas encore créé de ticket d’assistance.</div>'}`;
    return;
  }
  if (a === 'new') {
    app.innerHTML = `<a href="#/support">← Mes demandes</a><h1>Nouvelle demande</h1><form id="support-new" class="card">
      <label>Objet<input id="support-subject" required minlength="3" maxlength="120" placeholder="Résumez votre problème en quelques mots"></label>
      <label>Message<textarea id="support-message" rows="5" required placeholder="Décrivez ce qui se passe…"></textarea></label>
      <label>Téléphone (facultatif)<input id="support-phone" type="tel" autocomplete="tel"></label>
      <p class="mut">Facultatif : votre numéro pour que l'assistance puisse vous joindre, y compris sur WhatsApp</p>
      <button class="full">Envoyer la demande</button></form>`;
    document.getElementById('support-new').onsubmit = async e => {
      e.preventDefault();
      const btn=e.currentTarget.querySelector('button');
      const subject=document.getElementById('support-subject').value.trim();
      const message=document.getElementById('support-message').value.trim();
      const category=classifySupportCategory(subject,message);
      const tel=document.getElementById('support-phone').value.trim();
      if(subject.length<3||subject.length>120||!message){toast('Vérifiez l’objet et le message.');return;}
      btn.disabled=true;btn.textContent='Envoi…';
      try {
        const id=await q(sb.rpc('open_support_ticket',{p_category:category,p_subject:subject,p_message:message,p_phone:tel||null}));
        location.hash='#/support/'+id;
      } catch(_) { btn.disabled=false;btn.textContent='Envoyer la demande'; }
    };
    return;
  }

  const ticketId=decodeURIComponent(a);
  const reload=async(preserveDraft=true)=>{
    const oldInput=document.getElementById('support-content');
    const draft=preserveDraft&&oldInput?oldInput.value:'';
    const wasFocused=!!(oldInput&&document.activeElement===oldInput);
    const selectionStart=wasFocused?oldInput.selectionStart:null;
    const selectionEnd=wasFocused?oldInput.selectionEnd:null;
    const ticket=await q(sb.from('support_tickets').select('*').eq('id',ticketId).maybeSingle());
    if(!ticket){clearInterval(supportPoll);supportPoll=null;app.innerHTML='<a href="#/support">← Mes demandes</a><div class="card">Demande introuvable.</div>';return;}
    const messages=await q(sb.from('support_messages').select('*').eq('ticket_id',ticketId).order('created_at',{ascending:true}));
    app.innerHTML=`<a href="#/support">← Mes demandes</a><h1>${esc(ticket.subject)}</h1>
      <p><span class="tag">${esc(supportCategoryLabel(ticket.category))}</span><span class="act-status ${supportStatusClass(ticket.status)}">${esc(supportStatusLabel(ticket.status))}</span></p>
      <p class="mut">Créée le ${dt(ticket.created_at)} · Dernière activité : ${dt(ticket.last_message_at||ticket.created_at)}</p>
      ${supportMessagesHtml(messages)}
      ${ticket.status==='closed'?'<div class="card mut">Cette demande est clôturée.</div>':`<form id="support-reply" class="card"><label>Votre réponse<textarea id="support-content" rows="3" required placeholder="Écrivez votre message…"></textarea></label><button class="full">Envoyer la réponse</button></form><button class="bad full" id="support-close">Clôturer cette demande</button>`}`;
    const input=document.getElementById('support-content');
    if(input&&preserveDraft){input.value=draft;if(wasFocused){input.focus({preventScroll:true});try{input.setSelectionRange(selectionStart,selectionEnd);}catch(_){}}}
    const form=document.getElementById('support-reply');
    if(form)form.onsubmit=async e=>{
      e.preventDefault();const content=document.getElementById('support-content').value.trim();if(!content)return;
      const btn=form.querySelector('button');btn.disabled=true;btn.textContent='Envoi…';
      try{await q(sb.rpc('support_reply',{p_ticket_id:ticketId,p_content:content}));await reload(false);}
      catch(_){btn.disabled=false;btn.textContent='Envoyer la réponse';}
    };
    const close=document.getElementById('support-close');
    if(close)close.onclick=async()=>{
      if(!await askConfirm('Clôturer cette demande d’assistance ?',{ok:'Clôturer',danger:true}))return;
      try{await q(sb.rpc('support_close',{p_ticket_id:ticketId}));await reload();}catch(_){}
    };
  };
  await reload();
  supportPoll=setInterval(()=>{reload().catch(()=>{});},15000);
}

export async function adminSupport(id) {
  if(!state.supportCats.length){app.innerHTML='<a href="#/profile">← Profil</a><div class="card"><b>Accès refusé</b></div>';return;}
  const fetchTickets=async(category='',status='')=>q(sb.rpc('list_support_tickets',{p_category:category||null,p_status:status||null}));
  const escPhone=p=>String(p||'').replace(/\D/g,'');
  const contactActions=(label,phone)=>{
    const digits=escPhone(phone);
    if(!digits)return `<div class="mut">${esc(label)} : non renseigné</div>`;
    const wa=digits.startsWith('00')?digits.slice(2):digits;
    return `<div class="card" style="box-shadow:none;margin:8px 0;padding:12px"><b>${esc(label)}</b><p class="mut">${esc(phone)}</p><div class="support-contact"><a class="btn alt" href="tel:+${digits}">Appeler</a><a class="btn alt" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a></div></div>`;
  };
  const statusOptions=[['','Toutes'],['open','En attente'],['answered','Réponse envoyée'],['closed','Clôturées']];
  const categoryOptions=[['','Toutes'],...state.supportCats.map(c=>[c,supportCategoryLabel(c)])];
  if(!id){
    const tickets=await fetchTickets(supportAdminCategory,supportAdminStatus);
    app.innerHTML=`<a href="#/profile">← Profil</a><h1>Bureau d’assistance</h1>
      <div class="card"><label>Catégorie<select id="support-admin-category">${categoryOptions.map(([v,l])=>`<option value="${esc(v)}" ${supportAdminCategory===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
      <label>État<select id="support-admin-status">${statusOptions.map(([v,l])=>`<option value="${esc(v)}" ${supportAdminStatus===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label></div>
      ${tickets.length?tickets.map(t=>`<a class="card" href="#/admin/support/${encodeURIComponent(t.id)}"><div class="row"><span class="tag">${esc(supportCategoryLabel(t.category))}</span>${t.status==='open'&&!t.last_from_staff?'<span class="act-status pending">À répondre</span>':`<span class="act-status ${supportStatusClass(t.status)}">${esc(t.status==='answered'?'Réponse envoyée':supportStatusLabel(t.status))}</span>`}</div><b>${esc(t.subject)}</b><p class="mut">${esc(t.member_name||'Membre')} · ${dt(t.last_message_at||t.created_at)}</p></a>`).join(''):'<div class="card act-empty"><b>Aucune demande</b>Aucun ticket ne correspond à ces filtres.</div>'}`;
    document.getElementById('support-admin-category').onchange=e=>{supportAdminCategory=e.target.value;adminSupport();};
    document.getElementById('support-admin-status').onchange=e=>{supportAdminStatus=e.target.value;adminSupport();};
    return;
  }
  const tickets=await fetchTickets();
  const ticket=(tickets||[]).find(t=>String(t.id)===String(id));
  if(!ticket){app.innerHTML='<a href="#/admin/support">← Assistance</a><div class="card">Demande introuvable.</div>';return;}
  const messages=await q(sb.from('support_messages').select('*').eq('ticket_id',id).order('created_at',{ascending:true}));
  app.innerHTML=`<a href="#/admin/support">← Assistance</a><h1>${esc(ticket.subject)}</h1>
    <p><span class="tag">${esc(supportCategoryLabel(ticket.category))}</span><span class="act-status ${supportStatusClass(ticket.status)}">${esc(ticket.status==='answered'?'Réponse envoyée':supportStatusLabel(ticket.status))}</span></p>
    <div class="card"><b>${esc(ticket.member_name||'Membre')}</b><p class="mut">Demande créée le ${dt(ticket.created_at)}</p>
      ${contactActions('Téléphone pour l’assistance',ticket.contact_phone)}
      ${contactActions('Téléphone du compte',ticket.member_phone)}
    </div>
    ${supportMessagesHtml(messages,true)}
    ${ticket.status==='closed'?'<div class="card mut">Cette demande est clôturée.</div>':`<form id="support-admin-reply" class="card"><label>Répondre au membre<textarea id="support-admin-content" rows="3" required placeholder="Votre réponse…"></textarea></label><button class="full">Envoyer la réponse</button></form><button class="bad full" id="support-admin-close">Clôturer cette demande</button>`}`;
  const form=document.getElementById('support-admin-reply');
  if(form)form.onsubmit=async e=>{
    e.preventDefault();const content=document.getElementById('support-admin-content').value.trim();if(!content)return;
    const btn=form.querySelector('button');btn.disabled=true;btn.textContent='Envoi…';
    try{await q(sb.rpc('support_reply',{p_ticket_id:id,p_content:content}));adminSupport(id);}
    catch(_){btn.disabled=false;btn.textContent='Envoyer la réponse';}
  };
  const close=document.getElementById('support-admin-close');
  if(close)close.onclick=async()=>{
    if(!await askConfirm('Clôturer cette demande d’assistance ?',{ok:'Clôturer',danger:true}))return;
    try{await q(sb.rpc('support_close',{p_ticket_id:id}));adminSupport(id);}catch(_){}
  };
}

export function stopSupportPoll() { clearInterval(supportPoll); supportPoll = null; }
