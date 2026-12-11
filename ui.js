// DropAffy — js/components/ui.js
import { state } from '../state.js';

export const app = document.getElementById('app');

export const nav = document.getElementById('nav');

export const topbar = document.getElementById('top');

export function toast(m) {
  const t = document.getElementById('toast'); t.textContent = m; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 4500);
}

export const loading = () => { app.innerHTML = '<p class="card mut" aria-busy="true">Chargement…</p>'; };

function askDialog(o) {
  return new Promise(resolve => {
    const prev = document.activeElement;
    const ov = document.createElement('div'); ov.className = 'dlg-ov';
    ov.innerHTML = '<form class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlgT" aria-describedby="dlgM"><b id="dlgT"></b><p id="dlgM"></p><div class="dlg-btns"><button type="button" class="alt"></button><button type="submit"></button></div></form>';
    const f = ov.firstChild;
    f.querySelector('#dlgT').textContent = o.title; f.querySelector('#dlgM').textContent = o.message;
    const [bc, bo] = f.querySelectorAll('.dlg-btns button'); bc.textContent = o.cancel; bo.textContent = o.ok; if (o.danger) bo.className = 'bad';
    let bx = null;
    if (o.closable) { bx = document.createElement('button'); bx.type = 'button'; bx.className = 'dlg-x'; bx.setAttribute('aria-label', 'Fermer'); bx.textContent = '×'; f.classList.add('has-x'); f.appendChild(bx); }
    const fields = o.fields || (o.input ? [{key:'v', inputmode:o.inputmode}] : []);
    const btns = f.querySelector('.dlg-btns');
    const ins = fields.map(fd => {
      const i = document.createElement('input'); i.autocomplete = fd.type === 'password' ? 'new-password' : 'off'; i.required = true; i.dataset.k = fd.key;
      if (fd.inputmode) i.inputMode = fd.inputmode; if (fd.type) i.type = fd.type;
      if (fd.label) { const l = document.createElement('label'); l.textContent = fd.label; l.appendChild(i); f.insertBefore(l, btns); }
      else { i.setAttribute('aria-labelledby', 'dlgM'); f.insertBefore(i, btns); }
      return i;
    });
    const val = i => i.type === 'password' ? i.value : i.value.trim();
    const none = () => ins.length ? null : false;
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); done(none()); }
      else if (e.key === 'Tab') {
        const els = [...f.querySelectorAll('input,button')], i = els.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); els[els.length - 1].focus(); }
        else if (!e.shiftKey && i === els.length - 1) { e.preventDefault(); els[0].focus(); }
      }
    };
    const done = v => { document.removeEventListener('keydown', onKey, true); ov.remove(); try { prev && prev.focus && prev.focus(); } catch (_) {} resolve(v); };
    f.onsubmit = e => {
      e.preventDefault();
      if (!ins.length) { done(true); return; }
      const miss = o.allowEmpty ? null : ins.find(i => !val(i)); if (miss) { miss.focus(); return; }
      done(o.fields ? Object.fromEntries(ins.map(i => [i.dataset.k, val(i)])) : val(ins[0]));
    };
    bc.onclick = () => done(none());
    if (bx) bx.onclick = () => done(none());
    ov.addEventListener('click', e => { if (e.target === ov) done(none()); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    (ins[0] || bo).focus();
  });
}

export const askConfirm = (message, o = {}) => askDialog({title:'Confirmation', ok:'Confirmer', cancel:'Annuler', ...o, message});

export const askText = (message, o = {}) => askDialog({title:'Information requise', ok:'Valider', cancel:'Annuler', ...o, message, input:true});

export const askForm = (message, fields, o = {}) => askDialog({title:'Information requise', ok:'Valider', cancel:'Annuler', ...o, message, fields});

export const P = {
  home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  community:'<path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M21 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  contacts:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M16 11l2 2 4-4"/>',
  activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  store:'<path d="M3 9l1-5h16l1 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
  building:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4"/>',
  truck:'<path d="M1 6h13v11H1z"/><path d="M14 10h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  megaphone:'<path d="M3 11v2a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M19 8a5 5 0 0 1 0 8"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  wallet:'<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14v-4"/><path d="M21 12h-4a2 2 0 0 0 0 4h4z"/>',
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  chat:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.6a8.5 8.5 0 1 1 16.1-4.9z"/>',
  plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
  alert:'<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>'};

export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

const TABS = [['#/','Accueil','home'],['#/opportunities','Opportunités','compass'],['#/activity','Activité','briefcase'],['#/wallet','Portefeuille','wallet'],
  ['#/centrale','La Centrale','store',1],
  ['#/contacts','Relations','contacts',1],['#/evolution','Évolution','trend',1],['#/notifications','Notifications','bell',1],['#/profile','Profil','profile']];

const ON = {
  '#/': h => h === '#/' || h.startsWith('#/m/'),
  '#/opportunities': h => /^#\/(opportunities|community|centrale|immobilier|transport|product|p\/|publish|seller)/.test(h),
  '#/activity': h => h.startsWith('#/activity'), '#/wallet': h => h === '#/wallet', '#/contacts': h => h === '#/contacts',
  '#/evolution': h => h === '#/evolution', '#/notifications': h => h === '#/notifications', '#/profile': h => /^#\/(profile|admin|support)/.test(h),
  '#/centrale': h => h.startsWith('#/centrale')};

export function setNav() {
  const h = location.hash || '#/'; nav.hidden = false; topbar.hidden = false;
  nav.innerHTML = TABS.map(([u, l, i, x]) => { const on = ON[u](h);
    return `<a href="${u}" class="${on ? 'on' : ''} ${x ? 'x' : ''}" ${on ? 'aria-current="page"' : ''}>${icon(i)}${l}${u==='#/notifications'&&state.unreadNotifications?`<b class="nav-notif-count">${state.unreadNotifications>99?'99+':state.unreadNotifications}</b>`:''}</a>`; }).join('');
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  setTimeout(() => { b.disabled = true; }, 0); setTimeout(() => { b.disabled = false; }, 1500);
});
