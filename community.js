// DropAffy — js/pages/community.js
import { app, toast } from '../components/ui.js';
import { STATUS } from '../constants.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { esc, fcfa } from '../utils/format.js';

export const COMMUNITY_BUCKET='community-images';

export const COMMUNITY_MAX_IMAGES=2;

const COMMUNITY_MAX_UPLOAD=10*1024*1024;

const COMMUNITY_MAX_STORED=5*1024*1024;

async function compressCommunityImage(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Format non accepté. Utilisez JPEG, PNG ou WebP.');
  if(file.size>COMMUNITY_MAX_UPLOAD)throw new Error('Chaque image doit faire 10 Mo maximum avant compression.');
  let bitmap;
  try{bitmap=await createImageBitmap(file);}catch(_){throw new Error('Cette image ne peut pas être lue.');}
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.82));
  if(!blob)throw new Error('Compression de cette image impossible.');
  if(blob.size>COMMUNITY_MAX_STORED)blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.68));
  if(!blob||blob.size>COMMUNITY_MAX_STORED)throw new Error('Image trop volumineuse après compression.');
  return blob;
}

export async function uploadCommunityImages(files,userId,publicationId){
  const paths=[];
  for(let i=0;i<files.length;i++){
    const blob=await compressCommunityImage(files[i]);
    const path=`${userId}/${publicationId}/${crypto.randomUUID()}.webp`;
    const up=await sb.storage.from(COMMUNITY_BUCKET).upload(path,blob,{upsert:false,contentType:'image/webp',cacheControl:'3600'});
    if(up.error){if(paths.length)await sb.storage.from(COMMUNITY_BUCKET).remove(paths);throw up.error;}
    paths.push(path);
  }
  return paths;
}

export async function communitySignedImages(paths){
  const valid=(Array.isArray(paths)?paths:[]).filter(x=>typeof x==='string'&&x.length>0&&!x.startsWith('/')&&!x.includes('..'));
  if(!valid.length)return [];
  const out=await Promise.all(valid.map(async path=>{const r=await sb.storage.from(COMMUNITY_BUCKET).createSignedUrl(path,3600);return r.error?null:{path,url:r.data?.signedUrl};}));
  return out.filter(Boolean);
}

export function communityGallery(images,alt='Images de la publication'){
  if(!images?.length)return '';
  return `<div class="community-gallery">${images.map((im,i)=>`<img src="${esc(im.url)}" alt="${esc(alt)} ${i+1}" loading="lazy">`).join('')}</div>`;
}

export function bindCommunityPicker(input,preview,initial=[]){
  let files=[];const render=()=>{preview.innerHTML=files.map((f,i)=>`<div class="image-pick"><img src="${f.url}" alt="Aperçu ${i+1}"><button type="button" data-remove-image="${i}" aria-label="Retirer cette image">×</button><small>Image ${i+1}</small></div>`).join('');preview.querySelectorAll('[data-remove-image]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.removeImage);URL.revokeObjectURL(files[i].url);files.splice(i,1);render();});input.disabled=files.length>=COMMUNITY_MAX_IMAGES;};
  input.onchange=()=>{const incoming=[...(input.files||[])];input.value='';for(const f of incoming){if(files.length>=COMMUNITY_MAX_IMAGES){toast('Deux images maximum par publication.');break;}if(!['image/jpeg','image/png','image/webp'].includes(f.type)){toast('Format non accepté : JPEG, PNG ou WebP.');continue;}if(f.size>COMMUNITY_MAX_UPLOAD){toast('Une image ne peut pas dépasser 10 Mo.');continue;}files.push({file:f,url:URL.createObjectURL(f)});}render();};
  render();return {getFiles:()=>files.map(x=>x.file),clear:()=>{files.forEach(x=>URL.revokeObjectURL(x.url));files=[];render();}};
}

const SKIND = {product:['La Centrale','#/product/'], property:['Immobilier','#/p/property/'], transport:['Transport','#/p/transport/'], offer:['Communauté','#/p/offer/']};

export async function community() {
  const feed = t => sb.from(t).select('*').eq('status', 'approved').order('created_at', {ascending:false}).limit(30);
  const mine = t => sb.from(t).select('id,title,status,expires_at,images').eq('user_id', state.me.id).order('created_at', {ascending:false}).limit(20);
  const [o, s, mo, ms] = await Promise.all([feed('offers'), feed('searches'), mine('offers'), mine('searches')]);
  const tab = state.feedTab, list = (tab === 'offer' ? o : s).data || [];
  const my = [...(mo.data || []).map(x => ({...x, k:'offer'})), ...(ms.data || []).map(x => ({...x, k:'search'}))];
  const all=[...list,...my];const imageMap=new Map();
  await Promise.all(all.map(async r=>{if(!imageMap.has(r.id))imageMap.set(r.id,await communitySignedImages(r.images||[]));}));
  const card=(r,k)=>`<a class="card" href="#/p/${k}/${r.id}">${communityGallery(imageMap.get(r.id),'Photo de la publication')}<b>${esc(r.title)}</b><br><span class="tag">${esc(r.category || 'Général')}</span><span class="mut">${esc(r.city || '')}</span><p class="mut" style="margin:6px 0 0">${esc(r.description).slice(0, 110)}</p></a>`;
  app.innerHTML = `<div class="row"><h1>Communauté</h1><a class="btn" href="#/publish">Publier</a></div>
  <form id="sf" class="card"><input id="sq" type="search" minlength="2" maxlength="80" required placeholder="Que cherchez-vous ? Produit, bien, transport, service…"><button class="full">Rechercher</button></form>
  <div id="res"></div><div id="feed">
  <div><button class="${tab === 'offer' ? '' : 'alt'}" data-t="offer">Offres</button><button class="${tab === 'search' ? '' : 'alt'}" data-t="search">Recherches</button></div>
  ${list.map(r=>card(r,tab)).join('') || '<p class="card mut">Aucune publication validée pour le moment. Publiez la première.</p>'}
  <h2>Mes publications</h2>${my.map(x=>`<a class="card" href="#/p/${x.k}/${x.id}">${communityGallery(imageMap.get(x.id),'Photo de ma publication')}<div class="row"><b>${esc(x.title)}</b><span class="tag s">${esc(STATUS[x.status] || x.status)}</span></div></a>`).join('') || '<p class="card mut">Vous n’avez rien publié.</p>'}</div>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { state.feedTab = b.dataset.t; community(); });
  document.getElementById('sf').onsubmit = async e => { e.preventDefault();
    const t = document.getElementById('sq').value.trim(), res = document.getElementById('res'), fd = document.getElementById('feed');
    res.innerHTML = '<p class="card mut" aria-busy="true">Recherche…</p>'; fd.hidden = true;
    try {
      const rows = await q(sb.rpc('search_network', {p_q:t}));
      if (!rows.length) res.innerHTML = `<div class="card"><b>Rien ne correspond à « ${esc(t)} ».</b><p class="mut">Ni La Centrale, ni Immobilier, ni Transport, ni la Communauté ne répondent à ce besoin pour le moment. Publiez une recherche : le réseau pourra vous répondre.</p><a class="btn full" href="#/publish/search/${encodeURIComponent(t)}">Créer une recherche</a></div><button class="alt full" id="clr">Effacer la recherche</button>`;
      else res.innerHTML = Object.keys(SKIND).filter(k => rows.some(r => r.kind === k)).map(k => `<h2>${SKIND[k][0]}</h2>` + rows.filter(r => r.kind === k).map(r => `<a class="card" href="${SKIND[k][1]}${r.id}"><b>${esc(r.title)}</b><br><span class="tag">${esc(r.subtitle)}</span>${r.price != null ? `<b>${fcfa(r.price)}</b> ` : ''}<span class="mut">${esc(r.city || '')}</span></a>`).join('')).join('') + '<button class="alt full" id="clr">Effacer la recherche</button>';
      document.getElementById('clr').onclick = () => community();
    } catch (_) { res.innerHTML = ''; fd.hidden = false; }
  };
}
