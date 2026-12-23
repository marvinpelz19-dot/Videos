// Vorlage für dist/web/sw.js (build-web.mjs setzt Fassung und Größe ein)
const V = '7e9779848c', BYTES = 50592402, C = 'tf2-' + V, SEITE = './index.html', KLEIN = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];
const melde = async (d) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage({ tf: 1, v: V, ...d }); };
async function lade() {
  const c = await caches.open(C);
  if (!(await c.match(SEITE))) {
    const r = await fetch(SEITE, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    let n = 0, p = -1; const kopf = { headers: { 'Content-Type': 'text/html; charset=utf-8' } };
    const z = r.body && typeof TransformStream === 'function' ? new Response(r.body.pipeThrough(new TransformStream({ transform(t, k) { n += t.byteLength; const q = Math.min(99, Math.floor(n / BYTES * 100)); if (q !== p) { p = q; melde({ p }); } k.enqueue(t); } })), kopf) : new Response(await r.blob().then((b) => { n = b.size; return b; }), kopf);
    await c.put(SEITE, z);
    if (n !== BYTES) { await caches.delete(C); throw new Error('unvollständig: ' + n); }   // halbe Downloads nie übernehmen
  }
  await c.addAll(KLEIN);
}
self.addEventListener('install', (e) => e.waitUntil(lade().then(() => self.skipWaiting()).catch(async (f) => { await melde({ fehler: 1 }); throw f; })));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const alt = (await caches.keys()).filter((k) => k !== C && /^(trade-force-|tf2-)/.test(k)), uralt = alt.some((k) => k.startsWith('trade-force-'));
  await Promise.all(alt.map((k) => caches.delete(k))); await self.clients.claim(); await melde({ fertig: 1 });
  if (uralt) for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('neu.html')) c.navigate(c.url).catch(() => {});   // Fassungen ohne Update-Knopf laden sich einmal selbst neu
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || /\/(stand\.json|neu(\.html)?)$/.test(u.pathname)) return;   // immer frisch vom Server
  const hier = u.origin === location.origin, seite = hier && (u.pathname.endsWith('/') || u.pathname.endsWith('/index.html'));
  e.respondWith((async () => {
    const c = await caches.open(C), r = await c.match(seite ? SEITE : e.request, { ignoreSearch: true }); if (r) return r;
    try { const n = await fetch(e.request); if (!hier && (n.ok || n.type === 'opaque')) c.put(e.request, n.clone()); return n; } catch (f) { const s = e.request.mode === 'navigate' && await c.match(SEITE); if (s) return s; throw f; }
  })());
});
