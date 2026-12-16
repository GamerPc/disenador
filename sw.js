/* Service worker del Diseñador: permite instalarlo y abrirlo aunque falle el internet.
   VERSION la pone construir.py; cuando cambia, el navegador baja la versión nueva. */
const VERSION = '4f704bbfc1';
const CACHE = 'disenador-' + VERSION;
const BASE = ['./', 'index.html', 'config.js', 'js/app.js', 'js/video.js', 'js/almacen-local.js', 'js/pwa.js', 'js/nube.js', 'js/escuela.js', 'js/equipo.js', 'js/mp4-muxer.js', 'manifest.webmanifest',
  'icons/icono-192.png', 'icons/icono-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png'];
const LIBRERIAS = ['https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];   // jsPDF se guarda para usarlo sin internet, pero la página no lo espera
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com)\//;
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(BASE.map(u => new Request(u, { cache:'reload' })));   // siempre lo más nuevo, sin la memoria del navegador
    await Promise.all(LIBRERIAS.map(u => c.add(u).catch(() => null)));   // si no se pueden, se guardan al usarlas
    await self.skipWaiting();   // la versión nueva entra en cuanto se descarga
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('disenador-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin === location.origin){
    if (r.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')){
      // la página: primero internet (para ver lo nuevo), si no hay, la guardada
      e.respondWith(fetch(r, { cache:'no-cache' }).then(res => { const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); return res; })
        .catch(() => caches.match(r).then(x => x || caches.match('index.html'))));
      return;
    }
    // archivos de la app: primero internet (revisando si cambiaron); sin internet, la copia guardada
    e.respondWith(fetch(r, { cache:'no-cache' }).then(res => { if (res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname.replace(/^.*\/disenador\//, ''), copia).catch(() => {})); } return res; })
      .catch(() => caches.match(r, { ignoreSearch:true }).then(x => x || Promise.reject(new Error('sin conexión')))));
    return;
  }
  if (CDN.test(r.url)){
    e.respondWith(caches.match(r).then(x => x || fetch(r).then(res => { if (res.ok || res.type === 'opaque'){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); } return res; })));
  }
  // lo demás (la nube, Google) va directo a internet
});
// Al tocar una notificación de la escuela: abre (o trae al frente) el Diseñador y muestra el aviso
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const aviso = e.notification.data && e.notification.data.aviso;
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const c = abiertas.find(x => new URL(x.url).pathname.replace(/index\.html$/, '') === new URL(self.registration.scope).pathname) || abiertas[0];
    if (c){ await c.focus(); c.postMessage({ abrirAviso:aviso || true }); return; }
    await self.clients.openWindow('./?aviso=' + encodeURIComponent(aviso || ''));
  })());
});
