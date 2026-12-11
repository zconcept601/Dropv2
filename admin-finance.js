// DropAffy — js/pages/admin-finance.js
import { app, askConfirm, toast } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { esc, fcfa } from '../utils/format.js';

export async function adminFinance() {
  const [pos, mo, ex] = await Promise.all([q(sb.rpc('finance_position')), q(sb.rpc('finance_monthly', {p_months:6})), q(sb.from('finance_expenses').select('period,label,amount').order('period', {ascending:false}).limit(10))]);
  const p = (pos || [])[0] || {}, M = mo || [], cur = new Date().toISOString().slice(0, 7);
  const st = (v, l) => `<div class="card stat"><b>${fcfa(v)}</b><span class="mut">${l}</span></div>`;
  app.innerHTML = `<a href="#/admin">← Administration</a><h1>Pilotage financier</h1>
  <div class="grid">${st(p.commissions_dues, 'Commissions dues')}${st(p.soldes_portefeuilles, 'Fonds clients (hors revenus)')}${st(p.reserve_actuelle, 'Réserve actuelle')}${st(p.charges_mensuelles, 'Seuil de survie / mois')}${st(p.fonds_ventes_en_attente, 'Ventes encaissées, à répartir')}${st(p.versements_fournisseurs_dus, 'Versements fournisseurs dus')}${st(p.remboursements_a_effectuer, 'Remboursements clients à faire')}</div>
  <div class="card"><b>Réserve cible</b><p class="mut">1 mois : ${fcfa(p.reserve_cible_1_mois)} · 3 mois : ${fcfa(p.reserve_cible_3_mois)} · 6 mois : ${fcfa(p.reserve_cible_6_mois)}<br>Couverture actuelle : ${p.couverture_mois ?? 0} mois · Objectif de revenus : ${fcfa(p.objectif_revenus)}</p></div>
  <h2>Mois par mois</h2>${M.map(m => { const ended = m.mois.slice(0, 7) < cur, can = ended && Number(m.reserve_suggeree) > 0 && Number(m.reserve_allouee) === 0;
    return `<div class="card"><b>${m.mois.slice(0, 7)}</b> <span class="tag${Number(m.disponible) < 0 ? ' s' : ''}">Disponible ${fcfa(m.disponible)}</span>
    <p class="mut">Encaissé ${fcfa(m.revenus_encaisses)} (abonnements ${fcfa(m.abonnements_fournisseurs)}, contacts Communauté ${fcfa(m.contacts_encaisses)}, contacts fournisseurs ${fcfa(m.contacts_fournisseurs)}, ambassadeurs ${fcfa(m.abonnements_ambassadeurs)}, part plateforme sur ventes ${fcfa(m.part_plateforme_ventes)})<br>Commissions d’abonnement ${fcfa(m.commissions_abonnements)} · Charges ${fcfa(m.charges)} (${esc(m.charges_source)})</p>
    ${Number(m.reserve_allouee) > 0 ? `<span class="tag">Réserve affectée : ${fcfa(m.reserve_allouee)}</span>` : can ? `<button data-r="${m.mois}">Affecter ${fcfa(m.reserve_suggeree)} à la réserve</button>` : ''}</div>`; }).join('')}
  <h2>Ajouter une charge</h2><form id="xf" class="card"><label>Mois<input name="period" type="month" value="${cur}" required></label><label>Libellé<input name="label" required></label><label>Montant (FCFA)<input name="amount" type="number" min="1" required></label><button class="full">Enregistrer</button></form>
  ${(ex || []).map(x => `<div class="card row"><span>${esc(x.label)}<br><span class="mut">${x.period.slice(0, 7)}</span></span><b>${fcfa(x.amount)}</b></div>`).join('')}`;
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { if (!await askConfirm('Affecter la part de réserve de ce mois ?')) return;
    try { await q(sb.rpc('finance_allocate_reserve', {p_period:b.dataset.r})); toast('Réserve affectée.'); adminFinance(); } catch (_) {} });
  document.getElementById('xf').onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
    try { await q(sb.from('finance_expenses').insert({period:v.period + '-01', label:v.label.trim(), amount:Number(v.amount)})); toast('Charge enregistrée.'); adminFinance(); } catch (_) {} };
}
