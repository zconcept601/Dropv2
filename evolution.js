// DropAffy — js/pages/evolution.js
import { app } from '../components/ui.js';
import { q, sb } from '../services/supabase.js';
import { fcfa } from '../utils/format.js';

export async function evolution() {
  const d = await q(sb.rpc('member_dashboard')), S = d.series || [];
  const max = Math.max(1, ...S.flatMap(x => [x.gains, x.spent])), cur = S[S.length - 1] || {gains:0}, prev = S[S.length - 2] || {gains:0};
  const delta = prev.gains > 0 ? Math.round((cur.gains - prev.gains) / prev.gains * 100) : null;
  app.innerHTML = `<h1>Mon évolution</h1><div class="card"><div class="row"><b>6 derniers mois</b>${delta === null ? '' : `<span class="tag">${delta >= 0 ? '+' : ''}${delta} % de gains vs mois dernier</span>`}</div>
  <div class="bars">${S.map(x => `<div class="bar"><div class="col"><i class="bg" style="height:${Math.round(x.gains / max * 100)}%"></i><i class="bs" style="height:${Math.round(x.spent / max * 100)}%"></i></div><span>${x.m.slice(5)}/${x.m.slice(2, 4)}</span></div>`).join('')}</div>
  <p class="mut"><span class="dot bg"></span>Gains<span class="dot bs"></span>Dépenses</p></div>
  <div class="grid"><div class="card stat"><b>${fcfa((Number(commissionSummary?.gains_withdrawable)||0)+(Number(commissionSummary?.gains_reserved)||0)+(Number(commissionSummary?.gains_pending_validation)||0))}</b><span class="mut">Gains cumulés</span></div><div class="card stat"><b>${fcfa(d.spent_total)}</b><span class="mut">Dépenses cumulées</span></div>
  <div class="card stat"><b>${fcfa(d.withdrawn)}</b><span class="mut">Retraits payés</span></div><div class="card stat"><b>${d.contacts}</b><span class="mut">Mises en relation</span></div></div>`;
}
