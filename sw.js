// DropAffy — service worker : cache hors ligne + notifications Push.
const V = 'dropaffy-v4-modules';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'css/app.css',
  'js/main.js', 'js/config.js', 'js/constants.js', 'js/state.js',
  'js/components/ui.js',
  'js/data/centrale-demo.js',
  'js/utils/format.js',
  'js/services/auth.js', 'js/services/centrale.js', 'js/services/push.js', 'js/services/supabase.js',
  'js/pages/activity.js', 'js/pages/admin-centrale.js', 'js/pages/admin-finance.js', 'js/pages/admin.js',
  'js/pages/auth.js', 'js/pages/coming-soon.js', 'js/pages/community.js', 'js/pages/contacts.js',
  'js/pages/detail.js', 'js/pages/evolution.js', 'js/pages/forms.js', 'js/pages/home.js',
  'js/pages/notifications.js', 'js/pages/opportunities.js', 'js/pages/profile.js', 'js/pages/publish.js',
  'js/pages/seller.js', 'js/pages/soon.js', 'js/pages/support.js', 'js/pages/wallet.js',
  'js/pages/centrale/catalogue.js', 'js/pages/centrale/index.js', 'js/pages/centrale/product.js'
];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'gcore.jsdelivr.net', 'esm.sh', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'DropAffy', {
    body: data.body || 'Vous avez une nouvelle notification.',
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: data.tag || 'dropaffy-notification',
    renotify: true,
    data: { url: data.url || '#/notifications' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  // Le lien est résolu par rapport au dossier de l'app (scope), pas à la racine du domaine :
  // on ne garde que la partie « #/... » envoyée par le serveur.
  const raw = String(event.notification.data?.url || '#/notifications');
  const hash = raw.includes('#') ? raw.slice(raw.indexOf('#')) : '#/notifications';
  const target = self.registration.scope.replace(/#.*$/, '') + hash;
  event.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of wins) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target);
        return;
      }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});
const cacheable = r => r && (r.ok || r.type === 'opaque');
async function networkFirst(req) {
  const cache = await caches.open(V);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(rej, 4000))]);
    if (cacheable(res)) cache.put(req, res.clone());
    return res;
  } catch (_) { return (await cache.match(req)) || (await cache.match('./')) || (await cache.match('index.html')) || Response.error(); }
}
// Modules JS et CSS : toujours la version la plus récente (évite de mélanger d'anciens et de nouveaux
// fichiers après une mise à jour). Le cache ne sert qu'en secours hors ligne ou si le réseau dépasse 4 s.
async function assetNetworkFirst(req) {
  const cache = await caches.open(V);
  const net = fetch(req).then(res => { if (cacheable(res)) cache.put(req, res.clone()); return res; });
  net.catch(() => {});
  const hit = await cache.match(req);
  if (!hit) return net.catch(() => Response.error());
  try { return await Promise.race([net, new Promise((_, rej) => setTimeout(rej, 4000))]); }
  catch (_) { return hit; }
}
async function cacheFirst(req) {
  const cache = await caches.open(V), hit = await cache.match(req);
  if (hit) return hit;
  try { const res = await fetch(req); if (cacheable(res)) cache.put(req, res.clone()); return res; }
  catch (_) { return Response.error(); }
}
async function staleWhileRevalidate(req) {
  const cache = await caches.open(V), hit = await cache.match(req);
  const net = fetch(req).then(res => { if (cacheable(res)) cache.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return;
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req)); return; }
  if (LIB_HOSTS.includes(url.hostname)) { e.respondWith(cacheFirst(req)); return; }
  if (url.origin === location.origin) {
    if (/\.(js|css)$/.test(url.pathname)) { e.respondWith(assetNetworkFirst(req)); return; }
    e.respondWith(staleWhileRevalidate(req));
  }
});
