const CACHE = 'gymgrog-v13';
const FILES = ['./', './index.html', './styles.css', './app.js', './data.js', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
const IMAGES = ['./img/barbell-bench.svg','./img/barbell-curl.svg','./img/barbell-squat.svg','./img/bike-intervals.svg','./img/bike.svg','./img/db-bench.svg','./img/db-overhead-triceps.svg','./img/db-row.svg','./img/db-shoulder-press.svg','./img/db-squat.svg','./img/incline-db-press.svg','./img/incline-walk.svg','./img/lat-pulldown-neutral.svg','./img/lat-pulldown-wide.svg','./img/lateral-raise.svg','./img/leg-press.svg','./img/plank.svg','./img/rower-intervals.svg','./img/rower.svg','./img/seated-cable-row.svg','./img/shoulder-press-machine.svg','./img/side-plank.svg','./img/triceps-pushdown.svg','./img/walking-lunge.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => { await c.addAll(FILES); await Promise.all(IMAGES.map(u => c.add(u).catch(() => {}))); }));
  self.skipWaiting();
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // push-server calls go straight to the network
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request)));
});
// "Rest over" sent by push-server/ while the app is in the background. Silent on purpose: no sounds in this app.
self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(data.title || 'GymGrog · rest over',
    { body: data.body || 'Back to it.', tag: 'gymgrog-rest', renotify: true, silent: true, icon: './icon.svg' }));
});
// The browser can rotate a subscription; re-subscribe with the same key so the next rest still gets its alert.
self.addEventListener('pushsubscriptionchange', e => {
  const key = e.oldSubscription?.options?.applicationServerKey;
  if (key) e.waitUntil(self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => {}));
});
// Tapping the silent "rest over" notification brings the app back.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
