// DropAffy — js/pages/centrale/product.js
import { app, askConfirm, toast } from '../../components/ui.js';
import { DEMO_MODE } from '../../data/centrale-demo.js';
import { CT_AV, ctBanner, ctGain, ctLoading, ctStars } from './catalogue.js';
import { centraleService } from '../../services/centrale.js';
import { q, sb } from '../../services/supabase.js';
import { state } from '../../state.js';
import { esc, fcfa } from '../../utils/format.js';

const ctPrev = {};

export async function centraleProduct(id) {
  id = decodeURIComponent(id);
  app.innerHTML = `<a href="#/centrale">← La Centrale</a>${ctBanner()}${ctLoading()}`;
  try {
    const p = await centraleService.getProduct(id);
    if (!p) { app.innerHTML = `<a href="#/centrale">← La Centrale</a>${ctBanner()}<p class="card">Produit introuvable.</p>`; return; }
    const st = ctPrev[id] = ctPrev[id] || {c:'none', a:'none'};
    const am = await sb.from('affiliations').select('id,status').eq('affiliate_id', state.me.id).eq('product_id', id).in('status', ['active', 'pending']).maybeSingle();
    st.aff = am.data?.status || 'none';
    st.affId = am.data?.id || null;
    st.rate = st.aff === 'active' ? 0.85 : 0.77;
    const lead = await sb.from('product_leads').select('id,status').eq('user_id',state.me.id).eq('product_id',id).eq('kind','contact').in('status',['new','validated']).order('created_at',{ascending:false}).limit(1).maybeSingle();
    st.c = lead.data ? 'requested' : 'none';
    const initial = (p.title || '?').trim().charAt(0).toUpperCase();
    app.innerHTML = `<a href="#/centrale">← La Centrale</a>${ctBanner()}
      <h1>${esc(p.title)}</h1>
      <p class="ct-badges">${p.certified ? '<span class="tag ct-cert">Certifié</span>' : ''}<span class="tag">${esc(p.category || 'Général')}</span><span class="tag">${esc(CT_AV[p.availability] || '')}</span></p>
      <div class="ct-card" style="margin-bottom:12px"><div class="ct-img">${p.image ? `<img src="${esc(p.image)}" alt="">` : initial}</div></div>
      <div class="card"><div class="row"><b style="font-size:1.35rem">${fcfa(p.price)}</b><span class="ct-gain">Vous gagnez ${fcfa(ctGain(p, st.rate))}</span></div>
        <p style="margin:10px 0 0">${esc(p.description)}</p>
        ${p.conditions ? `<p class="mut" style="margin-top:10px"><b>Conditions :</b> ${esc(p.conditions)}</p>` : ''}
        <p class="mut" style="margin-top:10px">Offre référencée dans le réseau DropAffy. L’identité et les coordonnées du fournisseur restent confidentielles.</p></div>
      <div id="ctact"></div>
      <div id="ctrev"></div>
      <div class="ct-bar" id="ctbar" hidden><button class="alt" id="ctbPartner" hidden>Devenez partenaire</button><button id="ctbOrder">Commander</button></div>
      <div style="height:72px" aria-hidden="true"></div>
      ${DEMO_MODE ? '<div class="ct-prev"><b>Aperçu démo des états</b><div class="mut">Contact</div><div class="ct-cats" id="pc"></div></div>' : ''}`;
    const act = document.getElementById('ctact');
    const bar = document.getElementById('ctbar'); let io = null, typing = false; const seen = new Set();
    const syncBar = () => { bar.hidden = seen.size > 0 || typing; };
    function watchBar() {
      if (io) io.disconnect(); seen.clear();
      if (!('IntersectionObserver' in window)) { bar.hidden = true; return; }
      io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)); syncBar(); });
      ['ctpartner', 'saleForm'].forEach(i => { const el = document.getElementById(i); if (el) io.observe(el); });
    }
    act.addEventListener('focusin', e => { if (e.target.matches('input,textarea,select')) { typing = true; syncBar(); } });
    act.addEventListener('focusout', () => { typing = false; syncBar(); });
    document.getElementById('ctbPartner').onclick = () => { const b = document.getElementById('ctaff'); if (b) b.click(); };
    document.getElementById('ctbOrder').onclick = () => {
      const f = document.getElementById('saleForm'); if (!f) return;
      f.scrollIntoView({behavior:'smooth', block:'center'});
      setTimeout(() => { const i = document.getElementById('saleCustomer'); if (i) i.focus({preventScroll:true}); }, 350);
    };
    function drawAct() {
      const contact = st.c === 'requested'
        ? `<div class="card"><span class="tag ct-cert">Demande transmise</span><p class="mut">Votre demande de mise en relation officielle a été envoyée. L’équipe ou le responsable habilité assurera le suivi dans DropAffy.</p></div>`
        : `<button class="alt full" id="ctc">Demander une mise en relation officielle</button>`;
      act.innerHTML = `${st.aff === 'active' ? '<div class="card"><span class="tag ct-cert">Affilié</span></div>'
          : st.aff === 'pending' ? '<div class="card"><span class="tag s">Demande en attente</span><button class="alt full" id="ctcancel">Annuler ma demande</button></div>'
          : '<div class="card ct-partner" id="ctpartner"><span class="tag">★ Commission plus élevée</span><p>Devenez affilié à ce produit et gagnez davantage sur chaque vente.</p><button class="full" id="ctaff">Devenez partenaire (commission plus élevée)</button></div>'}
        <form id="saleForm" class="card">
        <b>Commander pour un client</b>
        <label>Nom du client<input id="saleCustomer" minlength="2" required></label>
        <label>Téléphone du client<input id="salePhone" type="tel" required></label>
        <label>Quantité<input id="saleQuantity" type="number" min="1" max="1000" value="1" required></label>
        <button class="full" type="submit">Commander</button></form>
        ${contact}`;
      document.getElementById('ctbPartner').hidden = st.aff !== 'none';
      watchBar();
      const ca = document.getElementById('ctaff');
      const cc = document.getElementById('ctcancel');
      if (cc) cc.onclick = async () => {
        if (!await askConfirm('Annuler votre demande d’affiliation à ce produit ?', {ok:'Annuler la demande', cancel:'Garder', danger:true})) return;
        try { await q(sb.rpc('cancel_affiliation', {p_affiliation_id:st.affId})); st.aff = 'none'; st.rate = 0.77; toast('Demande annulée.'); drawAct(); } catch (_) {}
      };
      if (ca) ca.onclick = async () => {
        const quota = await sb.from('affiliations').select('id', {count:'exact', head:true}).eq('affiliate_id',state.me.id).eq('status','active');
        if (quota.error) { toast('Impossible de vérifier votre quota. Réessayez.'); return; }
        if ((quota.count || 0) >= 20) { toast('Votre quota de 20 affiliations actives est atteint. Terminez une affiliation pour libérer une place.'); return; }
        if (!await askConfirm('Demander l’affiliation à ce produit ?\nSi elle est acceptée, vous vous engagez pour 30 jours.\nLa demande d’affiliation peut prendre 48 h.\nVotre quota est de 20 affiliations actives ; les demandes en attente ne comptent pas.', {title:'Devenez partenaire', ok:'Confirmer', closable:true})) return;
        try { await q(sb.rpc('request_affiliation', {p_product_id:id})); st.aff = 'pending'; toast('Demande envoyée.'); drawAct(); } catch (_) {}
      };
      document.getElementById('saleForm').onsubmit = async e => { e.preventDefault();
        const customerName = document.getElementById('saleCustomer').value.trim();
        const customerPhone = document.getElementById('salePhone').value.trim();
        const quantity = Number(document.getElementById('saleQuantity').value);
        if (customerName.length < 2 || !customerPhone || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) { toast('Vérifiez les informations de la commande.'); return; }
        try { await q(sb.rpc('declare_sale', {p_product_id:id, p_quantity:quantity, p_customer_name:customerName, p_customer_phone:customerPhone, p_note:null}));
          toast('Commande enregistrée.'); location.hash = '#/activity/ventes'; } catch (_) {}
      };
      const c = document.getElementById('ctc');
      if (c) c.onclick = async () => {
        if (!await askConfirm('Transmettre une demande de mise en relation à travers DropAffy ? Les coordonnées directes du fournisseur ne seront pas communiquées.',{ok:'Envoyer la demande'})) return;
        c.disabled = true; c.textContent = 'Envoi…';
        try {
          await q(sb.from('product_leads').insert({user_id:state.me.id, product_id:id, kind:'contact', message:'Je souhaite une mise en relation officielle concernant ce produit.'}));
          st.c = 'requested'; toast('Demande de mise en relation envoyée.'); drawAct();
        } catch (_) { c.disabled = false; c.textContent = 'Demander une mise en relation officielle'; }
      };
    }
    function drawPrev() {
      const pc = document.getElementById('pc'); if (!pc) return;
      const mk = (key, items) => items.map(([v, l]) => `<button type="button" class="${st[key] === v ? '' : 'alt'}" data-k="${key}" data-v="${v}">${l}</button>`).join('');
      pc.innerHTML = mk('c', [['none', 'Non payé'], ['paid', 'Payé']]);
      app.querySelectorAll('.ct-prev [data-k]').forEach(b => b.onclick = () => { st[b.dataset.k] = b.dataset.v; drawAct(); drawPrev(); });
    }
    async function drawRev() {
      const rv = await centraleService.listReviews(id), n = rv.length, m = n ? rv.reduce((s, x) => s + x.r, 0) / n : 0;
      document.getElementById('ctrev').innerHTML = `<h2>Avis ${n ? `<span class="ct-stars">${ctStars(m)}</span> <span class="mut">${m.toFixed(1)} (${n})</span>` : ''}</h2>
        ${rv.map(x => `<div class="card"><div class="row"><b>${esc(x.n)}</b><span class="ct-stars">${ctStars(x.r)}</span></div><p style="margin:6px 0 0">${esc(x.t)}</p><span class="mut">${esc(x.d)}</span></div>`).join('') || '<p class="card mut">Aucun avis pour le moment. Soyez le premier.</p>'}
        <form id="rf" class="card"><b>Laisser un avis</b>
          <label>Note<select id="rn"><option value="5">5 · Excellent</option><option value="4">4 · Bien</option><option value="3">3 · Moyen</option><option value="2">2 · Décevant</option><option value="1">1 · Mauvais</option></select></label>
          <label>Votre avis<textarea id="rt" rows="3" maxlength="400" required></textarea></label>
          <button class="full">Publier mon avis</button>${DEMO_MODE ? '<p class="mut">Démo : votre avis n’est pas enregistré sur le serveur.</p>' : ''}</form>`;
      document.getElementById('rf').onsubmit = async e => { e.preventDefault();
        await centraleService.addReview(id, Number(document.getElementById('rn').value), document.getElementById('rt').value.trim());
        toast('Merci pour votre avis.'); drawRev(); };
    }
    drawAct(); drawPrev(); if (DEMO_MODE) drawRev();
  } catch (_) {
    app.innerHTML = `<a href="#/centrale">← La Centrale</a>${ctBanner()}<p class="card">Impossible de charger ce produit.</p>`;
  }
}
