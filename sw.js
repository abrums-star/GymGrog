const CACHE = 'gymgrog-v12';
const FILES = ['./', './index.html', './styles.css', './app.js', './data.js', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
const IMAGES = ['./img/barbell-bench-0.jpg','./img/barbell-bench-1.jpg','./img/barbell-curl-0.jpg','./img/barbell-curl-1.jpg','./img/barbell-squat-0.jpg','./img/barbell-squat-1.jpg','./img/bike-0.jpg','./img/bike-1.jpg','./img/bike-intervals-0.jpg','./img/bike-intervals-1.jpg','./img/db-bench-0.jpg','./img/db-bench-1.jpg','./img/db-overhead-triceps-0.jpg','./img/db-overhead-triceps-1.jpg','./img/db-row-0.jpg','./img/db-row-1.jpg','./img/db-shoulder-press-0.jpg','./img/db-shoulder-press-1.jpg','./img/db-squat-0.jpg','./img/db-squat-1.jpg','./img/incline-db-press-0.jpg','./img/incline-db-press-1.jpg','./img/incline-walk-0.jpg','./img/incline-walk-1.jpg','./img/lat-pulldown-neutral-0.jpg','./img/lat-pulldown-neutral-1.jpg','./img/lat-pulldown-wide-0.jpg','./img/lat-pulldown-wide-1.jpg','./img/lateral-raise-0.jpg','./img/lateral-raise-1.jpg','./img/leg-press-0.jpg','./img/leg-press-1.jpg','./img/plank-0.jpg','./img/plank-1.jpg','./img/rower-0.jpg','./img/rower-1.jpg','./img/rower-intervals-0.jpg','./img/rower-intervals-1.jpg','./img/seated-cable-row-0.jpg','./img/seated-cable-row-1.jpg','./img/shoulder-press-machine-0.jpg','./img/shoulder-press-machine-1.jpg','./img/side-plank-0.jpg','./img/side-plank-1.jpg','./img/triceps-pushdown-0.jpg','./img/triceps-pushdown-1.jpg','./img/walking-lunge-0.jpg','./img/walking-lunge-1.jpg'];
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
