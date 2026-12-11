// DropAffy — js/services/push.js
import { setNav, toast } from '../components/ui.js';
import { PUSH_FUNCTION_URL, PUSH_VAPID_PUBLIC_KEY, SUPABASE_KEY } from '../config.js';
import { sb } from './supabase.js';
import { state } from '../state.js';

export async function refreshNotificationBadge(){
  if(!state.me)return;const r=await sb.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',state.me.id).eq('is_read',false);
  state.unreadNotifications=r.count||0;setNav();const badge=document.querySelector('.dash-notif');if(badge){const old=badge.querySelector('b');if(state.unreadNotifications){if(old)old.textContent=state.unreadNotifications>99?'99+':state.unreadNotifications;else badge.insertAdjacentHTML('beforeend',`<b>${state.unreadNotifications>99?'99+':state.unreadNotifications}</b>`);}else if(old)old.remove();}
}

function pushBase64ToBytes(value){
  const pad='='.repeat((4-value.length%4)%4),base=(value+pad).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(base);return Uint8Array.from(raw,c=>c.charCodeAt(0));
}

function pushBytesToBase64(value){
  return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

async function callPushFunction(body){
  const {data:{session}}=await sb.auth.getSession();
  if(!session?.access_token)throw new Error('Votre session a expiré. Reconnectez-vous.');
  const response=await fetch(PUSH_FUNCTION_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+session.access_token,'apikey':SUPABASE_KEY},body:JSON.stringify(body)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error||'Le service de notifications Push est momentanément indisponible.');
  return result;
}

async function getPushSubscription(){
  if(!('serviceWorker'in navigator)||!('PushManager'in window))return null;
  const reg=await navigator.serviceWorker.ready;return await reg.pushManager.getSubscription();
}

async function enablePushNotifications(){
  if(!('Notification'in window)||!('serviceWorker'in navigator)||!('PushManager'in window))throw new Error('Ce navigateur ne prend pas en charge les notifications Push. Essayez Chrome sur Android.');
  if(!window.isSecureContext)throw new Error('Les notifications Push nécessitent une connexion HTTPS.');
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error(permission==='denied'?'Les notifications sont bloquées dans les paramètres du navigateur. Autorisez-les pour DropAffy.':'Vous n’avez pas autorisé les notifications.');
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  const expectedKey=pushBase64ToBytes(PUSH_VAPID_PUBLIC_KEY);
  if(sub){
    const currentKey=sub.options.applicationServerKey;
    const currentBytes=currentKey?new Uint8Array(currentKey):new Uint8Array();
    const sameKey=currentBytes.length===expectedKey.length&&currentBytes.every((v,i)=>v===expectedKey[i]);
    if(!sameKey){
      try{await callPushFunction({action:'unsubscribe',endpoint:sub.endpoint});}
      catch(e){console.warn('Ancien abonnement Push non supprimé côté serveur:',e);}
      await sub.unsubscribe();
      sub=null;
    }
  }
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:expectedKey});
  await callPushFunction({action:'subscribe',subscription:sub.toJSON()});
  return true;
}

async function disablePushNotifications(){
  const sub=await getPushSubscription();
  if(!sub)return true;
  await callPushFunction({action:'unsubscribe',endpoint:sub.endpoint});
  await sub.unsubscribe();return true;
}

export async function renderPushControl(){
  const host=document.getElementById('push-control');if(!host)return;
  let sub=null;try{sub=await getPushSubscription();}catch(_){}
  const supported='Notification'in window&&'serviceWorker'in navigator&&'PushManager'in window;
  const permission=supported?Notification.permission:'unsupported';
  const pushUnavailable = !supported || permission === 'denied';
  host.innerHTML=`<div class="card" style="margin:0"><div class="row" style="align-items:center;justify-content:space-between"><b>Notifications sur cet appareil</b><span class="tag ${sub?'s':''}">${sub?'Activées':permission==='denied'?'Bloquées':supported?'Désactivées':'Non compatibles'}</span></div><p class="mut">Recevez les alertes de DropAffy même lorsque le site n’est pas ouvert. Aucun nom de membre ni aucune coordonnée ne sera affiché.</p>${pushUnavailable?'<p class="mut">Vos alertes restent visibles dans cette page. Besoin d’aide ?</p><a class="btn full" href="#/support/new">Écrire à l’assistance</a>':`<button class="full ${sub?'alt':''}" id="push-toggle">${sub?'Désactiver sur cet appareil':'Activer les notifications Push'}</button>`}<p class="mut" id="push-help" style="font-size:12px;margin-bottom:0">${pushUnavailable?'':'L’autorisation sera demandée uniquement après votre clic.'}</p></div>`;
  const btn=document.getElementById('push-toggle');if(btn)btn.onclick=async()=>{btn.disabled=true;try{if(sub){await disablePushNotifications();toast('Notifications Push désactivées sur cet appareil.');}else{await enablePushNotifications();toast('Notifications Push activées sur cet appareil.');}await renderPushControl();}catch(e){toast(e.message||'Impossible de configurer les notifications Push.');btn.disabled=false;}};
}
