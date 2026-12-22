// sw.js (versión TypeScript, cachés 'pva2-*': no toca las de la versión original) — guarda en el disco del computador de OBS la música, los videos y los íconos.
// Lo registra solo el overlay de OBS (nunca el panel ni las vistas previas). No toca los mensajes del marcador (MQTT).
// · Música, videos, imágenes: primero la copia guardada; si no está, se baja de internet y se guarda.
// · Páginas y código (html/js/css): primero internet, para recibir siempre las actualizaciones; sin red, la copia.
const MEDIA_VER = 'm1';              // cambiar SOLO cuando cambien la música o los videos (así no se re-bajan ~31 MB en cada actualización)
const APP_VER = '20261222-02';       // = STATE_VERSION
const MEDIA = 'pva2-media-' + MEDIA_VER, APP = 'pva2-app-' + APP_VER;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pva2-') && k !== MEDIA && k !== APP) await caches.delete(k);   // versiones viejas
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request; let u;
  try { u = new URL(req.url); } catch (x) { return; }
  if (req.method !== 'GET' || u.origin !== location.origin) return;   // servidores MQTT y fuentes externas: no se tocan
  if (req.headers.has('range')) return;                               // pedidos por partes de <video>: los maneja el navegador
  if (/\.(mp3|mp4|png|webp|jpe?g|svg|gif)$/i.test(u.pathname)) e.respondWith(cacheFirst(req));
  else if (/\.(html|js|css)$/i.test(u.pathname) || u.pathname.endsWith('/')) e.respondWith(netFirst(req));
});

async function cacheFirst(req) {
  const c = await caches.open(MEDIA), key = req.url.split('?')[0];
  const hit = await c.match(key); if (hit) return hit;
  const r = await fetch(req);
  if (r.status === 200) c.put(key, r.clone()).catch(() => {});
  return r;
}
async function netFirst(req) {
  const c = await caches.open(APP);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()).catch(() => {}); return r; }
  catch (e) { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; throw e; }
}

// órdenes desde el overlay: cuánto hay guardado y borrar todo
self.addEventListener('message', e => e.waitUntil((async () => {
  const src = e.source; if (!src) return;
  if (e.data === 'info') {
    let n = 0;
    for (const k of await caches.keys()) if (k.startsWith('pva2-')) n += (await (await caches.open(k)).keys()).length;
    let mb = null; try { const est = await self.navigator.storage.estimate(); mb = +((est.usage || 0) / 1048576).toFixed(1); } catch (x) {}
    src.postMessage({ type: 'swInfo', n, mb, ver: APP_VER + '/' + MEDIA_VER });
  }
  if (e.data === 'clear') {
    for (const k of await caches.keys()) if (k.startsWith('pva2-')) await caches.delete(k);
    src.postMessage({ type: 'swCleared' });
  }
})()));
