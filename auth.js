// DropAffy — js/pages/auth.js
import { app, nav, topbar } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { mail, norm } from '../utils/format.js';

export function authView(onDone,mode='login'){
  nav.hidden=true;topbar.hidden=true;const reg=mode==='register';
  app.innerHTML=`<div class="auth"><div class="logo">D</div><h1>DropAffy</h1><p class="mut">Besoin ↔ Réseau ↔ Opportunité</p>
  <form id="f" class="card">${reg?'<label>Nom complet<input id="n" required autocomplete="name"></label>':''}
  <label>Numéro de téléphone<input id="p" type="tel" required autocomplete="tel" placeholder="70 12 34 56"></label>
  <label>Mot de passe<input id="w" type="password" required minlength="8" autocomplete="${reg?'new-password':'current-password'}"></label>
  ${reg?'<label>Numéro du parrain (facultatif)<input id="ref" type="tel" placeholder="Numéro de la personne qui vous a invité"></label>':''}
  <button class="full">${reg?'Créer mon compte':'Se connecter'}</button></form>
  <button class="alt full" id="sw">${reg?'J’ai déjà un compte':'Créer un compte'}</button></div>`;
  document.getElementById('sw').onclick=()=>authView(onDone,reg?'login':'register');
  document.getElementById('f').onsubmit=async e=>{e.preventDefault();
    const d=norm(p.value),email=mail(d);
    try{
      if(reg){await q(sb.auth.signUp({email,password:w.value,options:{data:{full_name:n.value.trim(),phone:'+'+d}}}));const rf=document.getElementById('ref');if(rf&&rf.value.trim())await sb.rpc('set_referrer',{p_phone:rf.value})}
      else await q(sb.auth.signInWithPassword({email,password:w.value}));
      onDone();
    }catch(_){}};
}
