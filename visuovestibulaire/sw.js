// Lumen : la page est toujours la dernière version en ligne ; la copie gardée ne sert que si la connexion tombe.
// Les images, objets 3D et sons (assets/) sont servis tout de suite depuis la copie, puis vérifiés en arrière-plan pour la fois suivante.
const VUS = new Set();
const C = 'lumen-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const mine = u.origin === location.origin && u.pathname.startsWith('/visuovestibulaire/') && !/\.(mp4|apk)$/.test(u.pathname), lib = u.hostname === 'cdn.jsdelivr.net';
  if (!mine && !lib) return;
  const key = mine ? u.origin + u.pathname : r;   // les paramètres d'adresse ne multiplient pas les copies
  if (mine && u.pathname.includes('/assets/') && !u.pathname.endsWith('.json')){
    const net = () => fetch(r).then(a => { if (a.ok && a.status === 200){ VUS.add(key); const c = a.clone(); return caches.open(C).then(k => k.put(key, c)).catch(() => {}).then(() => a); } return a; });
    e.respondWith(caches.match(key).then(h => { if (!h) return net(); if (!VUS.has(key)){ VUS.add(key); e.waitUntil(new Promise(z => setTimeout(z, 4000)).then(net).catch(() => {})); } return h; }));
    return; }
  e.respondWith(fetch(r).then(a => { if (a.ok && a.status === 200){ const c = a.clone(); e.waitUntil(caches.open(C).then(k => k.put(key, c)).catch(() => {})); } return a; }).catch(() => caches.match(key).then(a => a || Response.error())));
});
