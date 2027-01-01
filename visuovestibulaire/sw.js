// Lumen : la page est toujours la dernière version en ligne ; la copie gardée sert si la connexion tombe ou traîne.
// Les images, objets 3D et sons (assets/) sont servis tout de suite depuis la copie, puis vérifiés en arrière-plan pour la fois suivante.
const VUS = new Set(), C = 'lumen-1', GARDE = [C, 'lumen-secours'], BASE = new URL(self.registration.scope).pathname;
self.addEventListener('install', () => self.skipWaiting());
// on ne supprime que nos anciennes copies : jamais la voix d'Opti (vv-voix) ni la copie de secours
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lumen-') && !GARDE.includes(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// changement d'adresse : dès que la nouvelle répond, l'ancienne y envoie l'appareil avec ses fiches, ses scores et son code (dans l'ancre de l'adresse, qui n'est jamais transmise à un serveur)
const NEUF = 'https://lumen.parcoursvisuel.com', VIEUX = /github\.io$/.test(location.hostname);
const DEMENAGE = `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lumen</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#050914;color:#fff;font:18px system-ui"><p>Lumen change d’adresse…</p><script>(async()=>{let h='';try{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^(lumen|vv)-/.test(k))o[k]=localStorage.getItem(k);}if(Object.keys(o).length){const b=new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));h='#t='+encodeURIComponent(btoa(s));}}catch(e){}const q=new URLSearchParams(location.search);q.delete('salle');q.delete('v');const z=q.toString();location.replace('${NEUF}'+location.pathname+(z?'?'+z:'')+h);})()</script></body></html>`;
const pretNeuf = () => Promise.race([fetch(NEUF + BASE + 'assets/icones/opti-192.png?' + Date.now(), {mode:'no-cors', cache:'no-store'}).then(() => true, () => false), new Promise(z => setTimeout(() => z(false), 3000))]);
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (VIEUX && r.mode === 'navigate' && u.pathname.startsWith(BASE)){ e.respondWith(pretNeuf().then(ok => ok ? new Response(DEMENAGE, {headers:{'content-type':'text/html; charset=utf-8', 'referrer-policy':'origin'}}) : page(e, r, u))); return; }
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const mine = u.origin === location.origin && u.pathname.startsWith(BASE) && !/\.(mp4|apk)$/.test(u.pathname), lib = /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname);
  if (!mine && !lib) return;
  if (mine && /acces\.json$/.test(u.pathname)) return;   // la liste des codes vient toujours du réseau ; sans réseau, la page d'accès prend sa copie de secours
  const key = mine ? u.origin + u.pathname : r.url, cherche = () => caches.open(C).then(k => k.match(key));
  const net = () => fetch(r).then(a => { if (a.ok && a.status === 200){ VUS.add(key); const c = a.clone(); e.waitUntil(caches.open(C).then(k => k.put(key, c)).catch(() => {})); } return a; });
  if (lib || /\.bin$/.test(u.pathname)){ e.respondWith(cherche().then(h => h || net())); return; }   // adresses versionnées : la copie est toujours bonne
  if (u.pathname.includes('/assets/') && !u.pathname.endsWith('.json')){
    e.respondWith(cherche().then(h => { if (!h) return net(); if (!VUS.has(key)){ VUS.add(key); e.waitUntil(new Promise(z => setTimeout(z, 4000)).then(() => fetch(r)).then(a => { if (a.ok && a.status === 200) return caches.open(C).then(k => k.put(key, a)); }).catch(() => {})); } return h; }));
    return; }
  e.respondWith(page(e, r, u));
});
function page(e, r, u){ const key = u.origin + u.pathname, frais = /\/stelora(\.html|-version\.json)$/.test(u.pathname) ? () => fetch(u.href, {cache:'no-cache'}).then(a => a.redirected ? fetch(r) : a) : () => fetch(r), net = () => frais().then(a => { if (a.ok && a.status === 200){ const c = a.clone(); e.waitUntil(caches.open(C).then(k => k.put(key, c)).catch(() => {})); } return a; });
  return caches.open(C).then(k => k.match(key)).then(h => h ? Promise.race([net().then(a => a.ok ? a : h, () => h), new Promise(z => setTimeout(() => z(h), 4000))]) : net()); }
