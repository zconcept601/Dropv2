// DropAffy — js/pages/detail.js
import { app, askConfirm, toast } from '../components/ui.js';
import { STATUS } from '../constants.js';
import { COMMUNITY_BUCKET, COMMUNITY_MAX_IMAGES, bindCommunityPicker, communityGallery, communitySignedImages, uploadCommunityImages } from './community.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc, fcfa } from '../utils/format.js';

const TBL = {offer:'offers', search:'searches', property:'properties', transport:'transport_requests'};

const LBL = {offer:'Offre', search:'Recherche', property:'Immobilier', transport:'Transport'};

const BACK = {offer:'#/community', search:'#/community', property:'#/immobilier', transport:'#/transport'};

export async function detail(type, id) {
  if (!TBL[type]) throw new Error('type');
  const r = await q(sb.from(TBL[type]).select('*').eq('id', id).single());
  const mine = r.user_id === state.me.id;
  const returnHref = mine ? '#/activity/publications' : BACK[type];
  const facts = [r.category, r.property_type && (r.operation + ' · ' + r.property_type), r.kind && (r.direction + ' · ' + r.kind),
    r.price != null && fcfa(r.price), r.origin && r.destination && (r.origin + ' → ' + r.destination), r.travel_date && ('Date : ' + r.travel_date), r.city, r.district].filter(Boolean);
  let contactStats={pending:0,accepted:0,rejected:0,cancelled:0,total:0};
  if(mine){
    const cr=await sb.from('contact_requests').select('status',{count:'exact'}).eq('recipient_id',state.me.id).eq('source_type',type).eq('source_id',id).limit(500);
    if(!cr.error){contactStats.total=cr.count||0;(cr.data||[]).forEach(x=>{if(Object.prototype.hasOwnProperty.call(contactStats,x.status))contactStats[x.status]++;});}
  }
  const detailImages=(type==='offer'||type==='search')?await communitySignedImages(r.images||[]):[];
  app.innerHTML = `<a href="${returnHref}">← ${mine ? 'Mes publications' : 'Retour'}</a><h1>${esc(r.title)}</h1>
  <p><span class="tag${type === 'search' ? ' s' : ''}">${LBL[type]}</span>${facts.map(f => `<span class="tag">${esc(f)}</span>`).join('')}</p>
  ${communityGallery(detailImages,'Photo de la publication')}
  <div class="card">${esc(r.description).replace(/\n/g, '<br>')}</div>
  <p class="mut">${r.expires_at?'Visible jusqu’au '+dt(r.expires_at):''}${mine ? ' · Statut : ' + esc(STATUS[r.status]||r.status) : ''}</p>
  ${mine ? `<section class="card"><h2 style="margin-top:0">Réactions et mises en relation</h2>
    <div class="grid"><div><b>${contactStats.total}</b><div class="mut">Demandes reçues</div></div><div><b>${contactStats.pending}</b><div class="mut">En attente</div></div><div><b>${contactStats.accepted}</b><div class="mut">Acceptées</div></div><div><b>${contactStats.rejected}</b><div class="mut">Refusées</div></div></div>
    <a class="btn alt full" href="#/activity/relations?onglet=recues">Consulter mes demandes de mise en relation</a></section>
    <section class="card"><h2 style="margin-top:0">Avis et satisfaction</h2><p class="mut">Les avis vérifiés des personnes ayant participé à une mise en relation seront affichés ici. Le dépôt et la modération des avis pour les publications communautaires ne sont pas encore activés.</p><span class="tag s">Fonctionnalité à activer</span></section>
    <section class="card"><h2 style="margin-top:0">Gérer ma publication</h2>
      <button class="full" id="pub-edit-toggle">Modifier la publication</button>
      ${['expired','rejected'].includes(r.status)?'<button class="alt full" id="pub-relaunch">Relancer la publication</button>':''}
      <button class="bad full" id="pub-delete">Supprimer la publication</button>
      <form id="pub-edit-form" hidden style="margin-top:12px"><label>Titre<input name="title" required maxlength="120" value="${esc(r.title||'')}"></label><label>Description<textarea name="description" rows="4" required>${esc(r.description||'')}</textarea></label>
      ${(r.images||[]).length?`<p class="mut">Photos actuelles — décochez celles à retirer.</p><div class="image-picks">${detailImages.map((im,i)=>`<label class="image-pick"><img src="${esc(im.url)}" alt="Photo actuelle ${i+1}"><small><input type="checkbox" name="keep-image" value="${esc(im.path)}" checked style="width:auto;margin:0 6px 0 0">Conserver</small></label>`).join('')}</div>`:''}
      <label>Ajouter des photos (2 maximum au total)<input id="edit-community-images-input" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div id="edit-community-images-preview" class="image-picks"></div>
      <button class="full">Enregistrer les modifications</button><button type="button" class="alt full" id="pub-edit-cancel">Annuler</button><p class="mut">Une modification soumise renvoie la publication en validation administrative.</p></form>
    </section>` : `<form id="cr" class="card"><label>Message (facultatif)<textarea id="m" rows="3"></textarea></label>
  <button class="full">Demander une mise en relation</button><p class="mut">Vous ne payez rien. Les coordonnées sont partagées si l’auteur accepte.</p></form>`}`;
  if(mine){
    const form=document.getElementById('pub-edit-form');
    document.getElementById('pub-edit-toggle').onclick=()=>form.hidden=!form.hidden;
    document.getElementById('pub-edit-cancel').onclick=()=>form.hidden=true;
    const editPicker=(type==='offer'||type==='search')?bindCommunityPicker(document.getElementById('edit-community-images-input'),document.getElementById('edit-community-images-preview')):{getFiles:()=>[]};
    form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),patch={title:String(fd.get('title')||'').trim(),description:String(fd.get('description')||'').trim()};if(!patch.title||!patch.description){toast('Le titre et la description sont obligatoires.');return;}const kept=[...form.querySelectorAll('input[name="keep-image"]:checked')].map(x=>x.value),newFiles=editPicker.getFiles();if(kept.length+newFiles.length>COMMUNITY_MAX_IMAGES){toast('Deux images maximum au total. Retirez une photo actuelle ou choisissez moins de nouvelles photos.');return;}if(!await askConfirm('La modification renverra la publication en validation administrative. Continuer ?',{ok:'Enregistrer'}))return;patch.status='pending';let uploaded=[];try{if(newFiles.length)uploaded=await uploadCommunityImages(newFiles,state.me.id,id);if(type==='offer'||type==='search')patch.images=[...kept,...uploaded];await q(sb.from(TBL[type]).update(patch).eq('id',id).eq('user_id',state.me.id));const removed=(type==='offer'||type==='search'?(r.images||[]).filter(path=>!kept.includes(path)):[]);if(removed.length)await sb.storage.from(COMMUNITY_BUCKET).remove(removed);toast('Publication modifiée et renvoyée en validation.');detail(type,id);}catch(err){if(uploaded.length)await sb.storage.from(COMMUNITY_BUCKET).remove(uploaded);toast(err?.message||'Impossible de modifier la publication.');}};
    const relaunch=document.getElementById('pub-relaunch');if(relaunch)relaunch.onclick=async()=>{if(!await askConfirm('Votre publication sera soumise à une nouvelle validation. Après approbation, elle sera visible pendant 5 jours.',{ok:'Soumettre à nouveau'}))return;try{await q(sb.from(TBL[type]).update({status:'pending'}).eq('id',id).eq('user_id',state.me.id));toast('Publication renvoyée pour validation.');detail(type,id);}catch(_){}};
    document.getElementById('pub-delete').onclick=async()=>{if(!await askConfirm('Supprimer définitivement cette publication ? Les mises en relation déjà enregistrées ne sont pas automatiquement annulées.',{ok:'Supprimer',danger:true}))return;try{await q(sb.from(TBL[type]).delete().eq('id',id).eq('user_id',state.me.id));toast('Publication supprimée.');location.hash='#/activity/publications';}catch(_){}};
  } else document.getElementById('cr').onsubmit = async e => { e.preventDefault();
    try { await q(sb.from('contact_requests').insert({requester_id:state.me.id, recipient_id:r.user_id, source_type:type, source_id:id, message:document.getElementById('m').value.trim() || null}));
      toast('Demande envoyée.'); location.hash = '#/activity'; } catch (_) {} };
}
