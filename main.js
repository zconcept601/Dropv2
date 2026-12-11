// DropAffy — js/main.js
import { app, loading, setNav } from './components/ui.js';
import { activities } from './pages/activity.js';
import { adminCentrale } from './pages/admin-centrale.js';
import { adminFinance } from './pages/admin-finance.js';
import { admin } from './pages/admin.js';
import { authView } from './pages/auth.js';
import { centraleRoot } from './pages/centrale/index.js';
import { immobilier, product, transport } from './pages/coming-soon.js';
import { community } from './pages/community.js';
import { contacts } from './pages/contacts.js';
import { detail } from './pages/detail.js';
import { evolution } from './pages/evolution.js';
import { home } from './pages/home.js';
import { notifications } from './pages/notifications.js';
import { opportunities } from './pages/opportunities.js';
import { profile } from './pages/profile.js';
import { publish } from './pages/publish.js';
import { seller } from './pages/seller.js';
import { soon } from './pages/soon.js';
import { adminSupport, stopSupportPoll, supportMember } from './pages/support.js';
import { wallet } from './pages/wallet.js';
import { loadSession } from './services/auth.js';
import { refreshNotificationBadge } from './services/push.js';
import { sb } from './services/supabase.js';
import { state } from './state.js';
import { esc } from './utils/format.js';

const ROUTES = {'':home, opportunities, community, publish, contacts, activity:activities, notifications, evolution, wallet, profile, support:supportMember,
  admin:(a,b)=>{ const s=(a||'').split('?')[0]; return s==='centrale'?adminCentrale(): s==='finance'?adminFinance(): s==='support'?adminSupport(b): admin(); }, p:detail, m:soon, centrale:centraleRoot, product, immobilier, transport, seller};

let rid = 0;

async function route() {
  stopSupportPoll();
  const my = ++rid;
  if (!state.me) { if (my === rid) authView(boot); return; }
  setNav();
  const [, k = '', a, b] = (location.hash || '#/').split('/');
  if (k === 'admin' && !state.isAdmin && !(a === 'support' && state.supportCats.length)) { if (my === rid) app.innerHTML = '<p class="card">Accès refusé : réservé aux administrateurs.</p>'; return; }
  const fn = ROUTES[k];
  if (!fn) { if (my === rid) app.innerHTML = '<p class="card">Page introuvable.</p>'; return; }
  if (my === rid) loading();
  try {
    await fn(a, b);
    if (my !== rid) return;
  } catch (e) {
    console.error(e);
    if (my !== rid) return;
    app.innerHTML = '<p class="card">Impossible de charger cet écran. Vérifiez votre connexion puis réessayez.</p>' + (e?.message ? `<p class="card mut">${esc(e.message)}</p>` : '');
  }
}

async function boot() {
  try { const s = await loadSession(); state.me = s.user; state.isAdmin = s.admin; state.isAmbassador = s.amb; state.supportCats = s.cats; await refreshNotificationBadge(); if(state.me){ sb.channel('dropaffy-user-events').on('postgres_changes',{event:'*',schema:'public',table:'notifications',filter:'user_id=eq.'+state.me.id},()=>refreshNotificationBadge()).subscribe(); } route(); window.__dropaffyReady = true; }
  catch (_) { window.__dropaffyFail('Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.'); }
}

window.addEventListener('hashchange', route);

sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { state.me = null; state.isAdmin = false; state.isAmbassador = false; state.supportCats = []; route(); } });

boot();
