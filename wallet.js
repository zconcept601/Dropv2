// DropAffy — js/pages/wallet.js
import { app, askConfirm, toast } from '../components/ui.js';
import { bindPay, dueCard, dueInfo } from './activity.js';
import { q, sb } from '../services/supabase.js';
import { state } from '../state.js';
import { dt, esc, fcfa } from '../utils/format.js';

let filt = 'all';

const WSTAT = {pending:'En attente', paid:'Payé', rejected:'Refusé', cancelled:'Annulé'};

export async function wallet() {
  const [d, tx, cm, ac, wd, due, commissionSummary] = await Promise.all([q(sb.rpc('member_dashboard')),
    sb.from('wallet_transactions').select('*').order('created_at', {ascending:false}).limit(50),
    sb.from('commission_ledger').select('*').order('created_at', {ascending:false}).limit(50),
    sb.from('affiliate_commissions').select('amount,role,created_at').eq('beneficiary_id', state.me.id).in('role', ['affiliate','ambassador']).order('created_at', {ascending:false}).limit(50),
    sb.from('withdrawal_requests').select('*').order('created_at', {ascending:false}).limit(30), dueInfo(), q(sb.rpc('member_commission_summary'))]);
  const rows = [...(cm.data || []).map(c => ({t:'gain', date:c.created_at, label:'Commission · 40 % d’un abonnement fournisseur', amt:c.amount, st:'Validé', ok:true})),
    ...(ac.data || []).map(c => ({t:'gain', date:c.created_at, label:c.role === 'affiliate' ? 'Commission · vente validée' : 'Commission ambassadeur · vente validée', amt:c.amount, st:'Validé', ok:true})),
    ...(tx.data || []).map(x => ({t:['payment', 'debit'].includes(x.transaction_type) ? 'spend' : 'recharge', date:x.created_at, label:x.description || x.transaction_type, amt:x.amount, st:x.status === 'completed' ? 'Terminé' : x.status, ok:x.status === 'completed'})),
    ...(wd.data || []).map(x => ({t:'withdraw', date:x.created_at, label:'Retrait ' + (x.method === 'orange_money' ? 'Orange Money' : 'Moov Money'), amt:x.amount, st:WSTAT[x.status], ok:x.status === 'paid'}))]
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const SG = {gain:'+', recharge:'+', spend:'−', withdraw:'−'}, F = [['all', 'Tous'], ['gain', 'Gains'], ['spend', 'Dépenses'], ['withdraw', 'Retraits']];
  const show = rows.filter(r => filt === 'all' || r.t === filt), can = d.withdrawable >= d.min_withdrawal;
  app.innerHTML = `<h1>Mon portefeuille</h1><div class="card hero"><small>Gains retirables</small><b>${fcfa(d.withdrawable)}</b>
   <small>${d.withdrawal_pending > 0 ? 'Retrait en cours : ' + fcfa(d.withdrawal_pending) : 'Minimum de retrait : ' + fcfa(d.min_withdrawal)}</small></div>
  <div class="grid"><div class="card stat"><b>${fcfa(commissionSummary?.gains_pending_validation||0)}</b><span class="mut">Gains en attente de validation</span></div><div class="card stat"><b>${fcfa(commissionSummary?.gains_reserved||0)}</b><span class="mut">Gains réservés / en délai</span></div><div class="card stat"><b>${fcfa((Number(commissionSummary?.gains_withdrawable)||0)+(Number(commissionSummary?.gains_reserved)||0)+(Number(commissionSummary?.gains_pending_validation)||0))}</b><span class="mut">Gains cumulés</span></div>
   <div class="card stat"><b>${fcfa(d.spent_total)}</b><span class="mut">Dépenses cumulées</span></div><div class="card stat"><b>${fcfa(d.wallet_balance)}</b><span class="mut">Solde pour payer</span></div></div>
  ${can ? `<form id="wf" class="card" style="margin-top:12px"><b>Retirer mes gains</b><p class="mut">Minimum ${fcfa(d.min_withdrawal)}. Votre demande est traitée par l’équipe sur votre numéro Mobile Money.</p>
   <label>Montant (FCFA)<input name="amount" type="number" inputmode="numeric" min="${d.min_withdrawal}" max="${d.withdrawable}" required></label>
   <label>Moyen<select name="method"><option value="orange_money">Orange Money</option><option value="moov_money">Moov Money</option></select></label>
   <label>Numéro<input name="phone" type="tel" required></label><button class="full">Demander le retrait</button></form>`
   : `<div class="card" style="margin-top:12px"><b>Retirer mes gains</b><p class="mut">Il vous faut au moins ${fcfa(d.min_withdrawal)} de gains retirables. Vous avez ${fcfa(d.withdrawable)}.</p></div>`}
  <div class="card" style="margin-top:12px"><b>Comprendre mes commissions</b><p class="mut">Les commissions sur ventes deviennent retirables à partir de 2 500 FCFA après validation. Les commissions liées aux abonnements fournisseurs, à DropAds, aux produits supplémentaires et aux contacts supplémentaires restent réservées tant que les conditions de déblocage ne sont pas remplies. Elles restent enregistrées et ne sont pas perdues.</p><p class="mut">En cas de départ définitif, les commissions acquises, y compris celles réservées, deviennent retirables après clôture des opérations, vérification de conformité par DropAffy et délai de 10 jours.</p></div>
  ${dueCard(due)}
  ${(wd.data || []).filter(x => x.status === 'pending').map(x => `<div class="card row"><span>Retrait de <b>${fcfa(x.amount)}</b><br><span class="mut">${dt(x.created_at)} · en attente</span></span><button class="alt" data-c="${x.id}">Annuler</button></div>`).join('')}
  <h2>Historique financier</h2><div class="chips">${F.map(([k, l]) => `<button class="${filt === k ? '' : 'alt'}" data-f="${k}">${l}</button>`).join('')}</div>
  ${show.map(r => `<div class="card row"><span>${esc(r.label)}<br><span class="mut">${dt(r.date)} · ${esc(r.st)}</span></span><b>${SG[r.t]}${fcfa(r.amt)}</b></div>`).join('') || '<p class="card mut">Aucune opération.</p>'}`;
  const f = document.getElementById('wf');
  if (f) f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f));
    if (!await askConfirm(`Demander le retrait de ${fcfa(Number(v.amount))} sur ${v.phone} ?`,{ok:'Demander le retrait'})) return;
    try { await q(sb.rpc('request_withdrawal', {p_amount:Number(v.amount), p_method:v.method, p_phone:v.phone})); toast('Demande de retrait enregistrée.'); wallet(); } catch (_) {} };
  bindPay(wallet);
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filt = b.dataset.f; wallet(); });
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { if (!await askConfirm('Annuler cette demande de retrait ?',{ok:'Annuler la demande',cancel:'Garder',danger:true})) return;
    try { await q(sb.rpc('cancel_withdrawal', {p_id:b.dataset.c})); wallet(); } catch (_) {} });
}
