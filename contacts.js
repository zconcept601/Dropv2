// DropAffy — js/pages/contacts.js
import { app } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc } from '../utils/format.js';

export async function contacts(){
  const cs=await q(sb.from('contacts').select('*').order('created_at',{ascending:false}));
  const rows=await Promise.all(cs.map(async c=>{
    const other=c.user_a===state.me.id?c.user_b:c.user_a;
    const {data,error}=await sb.rpc('get_contact_details',{p_user_id:other});
    if(error) return null;
    const d=data?.[0]; if(!d) return null;
    return {id:c.id,other,created_at:c.created_at,details:d};
  }));
  const valid=rows.filter(Boolean);
  app.innerHTML=`<h1>Mes contacts</h1><p class="mut">Les identités des membres restent confidentielles. Les coordonnées autorisées sont accessibles selon la validité de la publication.</p>`+
    (valid.map((x,i)=>{const d=x.details;return `<article class="card" id="contact-${esc(x.id)}"><div class="row"><b>Contact DropAffy ${i+1}</b><span class="act-status accepted">Confirmé</span></div>
      <p class="mut">Mise en relation du ${dt(x.created_at)}</p>
      ${d.professional_title?`<p>${esc(d.professional_title)}</p>`:''}${d.city?`<p class="mut">${esc(d.city)}</p>`:''}
      ${d.phone?`<div class="row" style="gap:8px"><a class="btn" href="tel:${esc(d.phone)}">Appeler</a><a class="btn alt" target="_blank" rel="noopener" href="https://wa.me/${esc(String(d.phone).replace(/\D/g,''))}">WhatsApp</a></div>`:''}
    </article>`}).join('')||'<p class="card mut">Vos mises en relation validées apparaîtront ici sous une identité confidentielle.</p>');
  const params=new URLSearchParams((location.hash.split('?')[1]||''));const focus=params.get('contact');if(focus){const el=document.getElementById('contact-'+focus);if(el)el.scrollIntoView({behavior:'smooth',block:'center'});}
}
