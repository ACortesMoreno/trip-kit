// Service worker de Trip Kit. Cambiar VERSION en cada cambio (lo hace tools/release.sh).
const VERSION = 'tripkit-v2-20261221-082239';
const SHELL = ['./', 'styles.css', 'app.js', 'data.js', 'manifest.json', 'calendario.ics',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js'];
// Optional: preloaded documents (T.docs, docs/ folder) and recorded audio (T.audio) can be added here
// to be available offline from the first launch; tools/release.sh checks that every entry exists.

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(async u => { const r = await fetch(new Request(u, { cache: 'reload' })); if (!r.ok || r.redirected) throw new Error('mala respuesta: ' + u); await c.put(u, r); }))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Red primero con límite de 3 s (wifi de aeropuerto, portales…); si no, la copia guardada.
// Solo se guardan respuestas buenas, así un error o un portal cautivo no estropea la copia.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // Solo la app en sí se guarda como './'; cualquier otra navegación (p. ej. calendario.ics) va con su propia clave.
  const isShell = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const key = isShell ? './' : req;
  // Audio: Safari pide trozos (Range). Se sirven desde la copia guardada, recortada, con 206.
  if (url.pathname.includes('/audio/')) { e.respondWith(audio(req)); return; }
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(key, { ignoreSearch: true });
    const net = fetch(req, { cache: 'no-cache' }).then(async r => {
      if (r.status === 200 && !r.redirected && r.type === 'basic') await cache.put(key, r.clone());
      else if (!r.ok) throw new Error(r.status);
      return r;
    });
    e.waitUntil(net.catch(() => { }));
    if (!cached) return net.catch(() => new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    return Promise.race([net.catch(() => cached), new Promise(res => setTimeout(() => res(cached), 3000))]);
  })());
});

async function audio(req) {
  const cache = await caches.open(VERSION), path = new URL(req.url).pathname;
  let r = await cache.match(path, { ignoreSearch: true });
  if (!r) {
    try { const n = await fetch(path); if (n.status === 200) { await cache.put(path, n.clone()); r = n; } else return n; }
    catch { return new Response('', { status: 503 }); }
  }
  const range = req.headers.get('range');
  if (!range) return r;
  const buf = await r.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
