// DropAffy — js/pages/profile.js
import { app, askConfirm, askForm, icon, toast } from '../components/ui.js';
import { renderPushControl } from '../services/push.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { esc } from '../utils/format.js';

export async function profile(){
  const me=state.me.id;
  const [p,apr,aff]=await Promise.all([q(sb.from('profiles').select('*').eq('id',me).single()),sb.rpc('ambassador_progress'),sb.from('affiliations').select('*',{count:'exact',head:true}).eq('affiliate_id',me).eq('status','active')]);
  const ap=apr.data?.[0]||{}, nAff=aff.count||0;
  const bar=(n,t)=>`<div class="pbar" role="progressbar" aria-valuenow="${Math.min(n,t)}" aria-valuemin="0" aria-valuemax="${t}"><i style="width:${Math.min(100,Math.round(n/t*100))}%"></i></div>`;
  const row=(href,ic,label,sub)=>`<a class="action" href="${href}"><span class="ico">${icon(ic)}</span>${sub?`<span><b>${label}</b><br><span class="mut">${sub}</span></span>`:label}</a>`;
  const sub=[p.professional_title,p.city].filter(Boolean).join(' · ');
  app.innerHTML=`<div class="prof-head"><span class="avatar" aria-hidden="true">${esc((p.full_name||'?').trim().charAt(0).toUpperCase())}</span><div><h1 style="margin:0">${esc(p.full_name)}</h1><p class="mut" style="margin:2px 0 0">${esc(sub||'Complétez votre profil')}</p></div></div>
  <p><span class="tag">Membre</span>${nAff?`<span class="tag ct-cert">Affilié · ${nAff} produit(s)</span>`:''}${ap.active?'<span class="tag s">Ambassadeur</span>':''}${state.isAdmin?'<span class="tag">Administrateur</span>':''}</p>
  <h2 class="act-section-h">Mon argent</h2><div class="stack">${row('#/wallet','wallet','Portefeuille')}${row('#/evolution','trend','Mon évolution')}</div>
  <h2 class="act-section-h">Mon réseau</h2><div class="stack">${row('#/contacts','contacts','Mes relations')}${row('#/notifications','bell','Notifications')}${row('#/support','chat','Assistance','Une question ? Écrivez à notre équipe')}</div>
  <h2 class="act-section-h">Paramètres des notifications</h2><div id="push-control" style="margin-bottom:14px"><div class="card mut">Vérification des notifications Push…</div></div>
  <h2 class="act-section-h">Départ de DropAffy</h2><div class="card"><b>Départ définitif et règlement des commissions</b><p class="mut">Avant la clôture, vous devez terminer les opérations déjà engagées qui nécessitent votre intervention. DropAffy vérifie ensuite votre conformité. Après validation, un délai de 10 jours précède le règlement de toutes vos commissions acquises, y compris les commissions réservées, puis la clôture définitive du compte.</p><p class="mut">DropAffy ne reprend pas les engagements que vous avez pris directement envers vos fournisseurs.</p><p class="mut">Pour demander votre départ, contactez l’assistance afin que l’équipe ouvre et suive la procédure de vérification.</p><button class="full" id="departure-request">Demander mon départ définitif</button></div>
  <h2 class="act-section-h">Compte</h2>${(state.isAdmin||state.supportCats.length)?`<div class="stack">${row('#/admin/support','chat','Bureau d’assistance',state.isAdmin?'Tous les tickets techniques et financiers':state.supportCats.map(c=>c==='technical'?'Technique':'Financier').join(' · '))}</div>`:''}
  <details class="card"><summary><b>Modifier mon profil</b></summary><form id="f"><label>Nom complet<input id="pfa" value="${esc(p.full_name)}" required></label>
  <label>Titre professionnel<input id="pfb" value="${esc(p.professional_title||'')}"></label><label>Ville<input id="pfc" value="${esc(p.city||'')}"></label>
  <label>À propos<textarea id="pfd" rows="3">${esc(p.bio||'')}</textarea></label><p class="mut">Téléphone : ${esc(p.phone||'')} (non visible publiquement)</p>
  <button class="full">Enregistrer</button></form></details>
  <div class="stack">${state.isAdmin?row('#/admin','briefcase','Administration'):''}<button class="alt full" id="pw">Changer le mot de passe</button><button class="alt full" id="out">Se déconnecter</button></div>`;
  await renderPushControl();
  const g=id=>document.getElementById(id);
  g('departure-request').onclick=async()=>{
    if(!await askConfirm('Ouvrir une demande officielle de départ ? Les opérations déjà engagées devront être terminées et votre conformité sera vérifiée avant le délai de 10 jours.',{title:'Départ définitif de DropAffy',ok:'Ouvrir la demande'}))return;
    const btn=g('departure-request');btn.disabled=true;btn.textContent='Ouverture…';
    try{const id=await q(sb.rpc('open_support_ticket',{p_category:'financial',p_subject:'Demande de départ définitif de DropAffy',p_message:'Je demande l’ouverture de la procédure de départ définitif. Merci de vérifier les opérations en cours, ma conformité et le règlement de toutes mes commissions acquises, y compris réservées, selon le délai de 10 jours après validation.'}));location.hash='#/support/'+id;}
    catch(_){btn.disabled=false;btn.textContent='Demander mon départ définitif';}
  };

  g('f').onsubmit=async e=>{e.preventDefault();const btn=g('f').querySelector('button');btn.disabled=true;btn.textContent='Enregistrement…';
    try{await q(sb.from('profiles').update({full_name:g('pfa').value.trim(),professional_title:g('pfb').value.trim()||null,city:g('pfc').value.trim()||null,bio:g('pfd').value.trim()||null}).eq('id',me));toast('Profil enregistré.');profile()}catch(_){btn.disabled=false;btn.textContent='Enregistrer'}};
  g('out').onclick=async()=>{if(!await askConfirm('Se déconnecter de DropAffy ?',{ok:'Se déconnecter'}))return;await sb.auth.signOut()};
  g('pw').onclick=async()=>{const v=await askForm('Choisissez un mot de passe d’au moins 8 caractères.',[{key:'a',label:'Nouveau mot de passe',type:'password'},{key:'b',label:'Confirmer le mot de passe',type:'password'}],{title:'Changer le mot de passe',ok:'Changer'});
    if(!v)return;if(v.a.length<8){toast('8 caractères minimum.');return}if(v.a!==v.b){toast('Les deux mots de passe sont différents.');return}
    try{const r=await sb.auth.updateUser({password:v.a});toast(r.error?'Échec : '+r.error.message:'Mot de passe modifié.')}catch(_){toast('Connexion instable. Réessayez.')}};

}
