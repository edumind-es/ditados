/* Service worker del catálogo de ditados.
   - El índice y las fichas de dictado se sirven de la red y se guardan (si no hay red, se usa la copia).
   - Fuentes, PDF, MP3 y presentaciones se guardan la primera vez y se sirven de la caché después.
   Así, una presentación abierta una vez en el aula sigue funcionando sin conexión, con su audio dentro.
   No se guarda ningún dato de nadie: solo ficheros públicos del propio sitio. */
const VERSION = 'ditados-{{VERSION}}';
const PRECACHE = ['./', './index.html', './rapido/', './manifest.webmanifest', {{FUENTES}}];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/editor')) return;
  const esHtmlCatalogo = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (esHtmlCatalogo) {
    // Red primero; si falla, caché.
    e.respondWith(fetch(e.request).then((r) => { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); return r; }).catch(() => caches.match(e.request)));
  } else if (e.request.headers.has('range')) {
    // Audio pedido a trozos (Safari lo pide siempre así). Con conexión no se interviene: el navegador lo resuelve
    // con el servidor, igual que si no hubiera service worker. Sin conexión se corta el trozo de la copia guardada.
    if (!navigator.onLine) e.respondWith(conRango(e.request));
  } else {
    // Caché primero; si no está, red y se guarda.
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); } return r; })));
  }
});
/**
 * Trozo que pide una cabecera «Range: bytes=…» sobre un fichero de «total» bytes (ini y fin incluidos).
 * Devuelve null si no se entiende o pide varios trozos; «vale» es false si el trozo cae fuera del fichero.
 */
function rangoPedido(cabecera, total) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(cabecera || '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  const ini = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));   // «bytes=-N» son los últimos N
  const fin = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  return { ini, fin, vale: ini <= fin };
}
/**
 * Responde a una petición de un trozo de fichero. Si el fichero está en la caché, se corta de la copia y se
 * contesta 206: Safari no reproduce un audio si pide un trozo y recibe el fichero entero (200).
 * Si no está, se deja pasar a la red tal cual; un 206 no se puede guardar en la caché.
 */
async function conRango(peticion) {
  const hit = await caches.match(peticion);
  if (!hit) return fetch(peticion);
  const datos = await hit.arrayBuffer();
  const tipo = hit.headers.get('Content-Type') || 'application/octet-stream';
  const r = rangoPedido(peticion.headers.get('range'), datos.byteLength);
  if (!r) return new Response(datos, { status: 200, headers: { 'Content-Type': tipo, 'Accept-Ranges': 'bytes' } });
  if (!r.vale) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${datos.byteLength}` } });
  return new Response(datos.slice(r.ini, r.fin + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: { 'Content-Type': tipo, 'Content-Range': `bytes ${r.ini}-${r.fin}/${datos.byteLength}`, 'Content-Length': String(r.fin - r.ini + 1), 'Accept-Ranges': 'bytes' },
  });
}
// Mensaje desde la página: guardar una lista de rutas (por ejemplo, la presentación de un dictado) para usarla sin conexión.
self.addEventListener('message', (e) => {
  if (e.data && e.data.tipo === 'guardar' && Array.isArray(e.data.rutas)) {
    e.waitUntil(caches.open(VERSION).then((c) => c.addAll(e.data.rutas)).then(() => e.source && e.source.postMessage({ tipo: 'guardado', rutas: e.data.rutas })).catch((err) => e.source && e.source.postMessage({ tipo: 'error', mensaje: String(err) })));
  }
});
