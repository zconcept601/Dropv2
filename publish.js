// DropAffy — js/pages/publish.js
import { app, toast } from '../components/ui.js';
import { COMMUNITY_BUCKET, COMMUNITY_MAX_IMAGES, bindCommunityPicker, uploadCommunityImages } from './community.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { esc, fcfa } from '../utils/format.js';

export function publish(kind,txt){
  let forced=false;
  app.innerHTML=`<h1>Publier</h1><form id="f" class="card"><label>Type<select id="t"><option value="offer">Je propose (offre, service)</option><option value="search">Je cherche (fournisseur, prestataire)</option></select></label>
  <label>Titre<input id="ti" required maxlength="120"></label><label>Description<textarea id="d" rows="5" required></textarea></label>
  <label>Catégorie<input id="c" placeholder="Électroménager, transport…"></label><label>Ville<input id="v" placeholder="Ouagadougou"></label>
  <label>Photos (2 maximum · JPEG, PNG ou WebP)<input id="community-images-input" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div id="community-images-preview" class="image-picks"></div>
  <p class="mut">Les images sont automatiquement optimisées pour le mobile. Pas d’annonce immobilière, de produit pour La Centrale ni de recherche d’emploi. Une fois validée, la publication reste visible 5 jours.</p>
  <button class="full" type="submit">Envoyer pour validation</button></form>`;
  if(kind==='search')document.getElementById('t').value='search';if(txt)document.getElementById('ti').value=decodeURIComponent(txt);
  const picker=bindCommunityPicker(document.getElementById('community-images-input'),document.getElementById('community-images-preview'));
  document.getElementById('f').onsubmit=async e=>{e.preventDefault();
    const form=e.currentTarget,btn=form.querySelector('button[type="submit"],button:not([type])'),t=document.getElementById('t'),ti=document.getElementById('ti'),d=document.getElementById('d'),c=document.getElementById('c'),v=document.getElementById('v'),files=picker.getFiles();
    if(files.length>COMMUNITY_MAX_IMAGES){toast('Deux images maximum par publication.');return;}
    if(t.value==='search'&&!forced){
      const r=await sb.rpc('search_network',{p_q:ti.value.trim()}),m=(r.data||[]).filter(x=>x.kind==='product');
      if(m.length){let box=document.getElementById('mt');if(!box){box=document.createElement('div');box.id='mt';form.before(box)}
        box.innerHTML=`<div class="card"><b>La Centrale a peut-être ce que vous cherchez</b>${m.slice(0,5).map(x=>`<a class="card" href="#/product/${x.id}"><b>${esc(x.title)}</b><br><span class="mut">${esc(x.subtitle)}</span> <b>${fcfa(x.price)}</b></a>`).join('')}<p class="mut">Si aucun produit ne convient, publiez quand même : l’équipe examinera votre recherche.</p><button type="button" id="go">Publier quand même</button></div>`;
        document.getElementById('go').onclick=()=>{forced=true;form.requestSubmit()};return}}
    btn.disabled=true;btn.textContent='Envoi…';let paths=[];const pid=crypto.randomUUID();
    try{
      if(files.length)paths=await uploadCommunityImages(files,state.me.id,pid);
      await q(sb.from(t.value==='offer'?'offers':'searches').insert({id:pid,user_id:state.me.id,title:ti.value.trim(),description:d.value.trim(),category:c.value.trim()||null,city:v.value.trim()||null,images:paths}));
      picker.clear();toast('Publication envoyée : en attente de validation.');location.hash='#/';
    }catch(err){if(paths.length)await sb.storage.from(COMMUNITY_BUCKET).remove(paths);btn.disabled=false;btn.textContent='Envoyer pour validation';toast(err?.message||'Impossible d’envoyer la publication.');}
  };
}
