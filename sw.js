// DropAffy — service worker : cache hors ligne + notifications Push.
const V = 'dropaffy-v3-push';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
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
  if (url.origin === location.origin) e.respondWith(staleWhileRevalidate(req));
});
