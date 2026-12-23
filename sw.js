// Service worker: permite instalar la app y usarla sin conexión.
// Sube el número de versión cuando cambies archivos para forzar la actualización de la caché.
const CACHE = 'carnet-fr-v6';
const AUDIO = 'carnet-audio';   // sin versión: cada archivo se llama como el hash de su texto
const ASSETS = ['./', './index.html', './cards.js','./manifest.webmanifest', './icon-192.png', './icon-512.png'];

// Los audios no se precargan: se guardan la primera vez que se reproducen.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== AUDIO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isPage = req.mode === 'navigate' || /\.(html|js)$/.test(url.pathname);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

  if (url.origin === location.origin && url.pathname.includes('/audio/')) {
    // El navegador pide audio por trozos (206) y eso no se puede guardar: se pide el archivo entero.
    e.respondWith(
      caches.match(url.href).then(hit => hit || fetch(url.href).then(res => {
        if (res.status === 200) { const copy = res.clone(); caches.open(AUDIO).then(c => c.put(url.href, copy)); }
        return res;
      }))
    );
  } else if (isPage) {
    // red primero (para recibir actualizaciones); si no hay conexión, la copia guardada
    e.respondWith(
      fetch(req).then(res => {
        // un error del servidor no pisa la copia buena: se sirve esta
        if (!res.ok) return caches.match(req, {ignoreSearch:true}).then(r => r || res);
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req, {ignoreSearch:true}).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
  } else if (url.origin === location.origin || isFont) {
    // caché primero; si no está, se descarga y se guarda
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque'){   // las fuentes de otro origen llegan opacas
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});
