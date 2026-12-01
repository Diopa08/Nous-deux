/* Service worker de « Nous deux » : app installable, hors ligne, notifications */
const CACHE = 'nous-deux-v28';
const SHELL = ['./', './index.html', './style.css', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

// Réseau d'abord (l'app change souvent), cache si pas de connexion
self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET') return;
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('picsum.photos') || url.hostname.includes('expressturn')) return;
  e.respondWith(fetch(r).then(res => { if (res.ok && (url.origin === location.origin || url.hostname.includes('jsdelivr') || url.hostname.includes('fonts.g'))) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (err) { d = { title: 'Nous deux', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Nous deux', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: d.tag || 'nd', renotify: true,
    vibrate: d.urgent ? [400, 200, 400, 200, 400] : [120, 60, 120], requireInteraction: !!d.urgent, data: { view: d.view || 'nous' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const view = e.notification.data?.view || 'nous', target = new URL('./#' + view, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.postMessage({ view }); return c.focus(); }
    return self.clients.openWindow(target);
  }));
});
