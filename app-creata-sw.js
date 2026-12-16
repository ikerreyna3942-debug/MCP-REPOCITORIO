const CACHE_NAME = 'creata-app4-shell-v42';
const SHELL_ASSETS = [
  './app-creata.html',
  './app-creata-styles.css',
  './app-creata.js',
  './app-creata-manifest.json',
  './creata-logo.js',
  './creata-back-nav.js',
  './inventario-icon-192.png',
  './inventario-icon-512.png',
  './inventario-apple-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        SHELL_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' }))
            .then((res) => (res && res.ok ? cache.put(asset, res.clone()) : null))
            .catch(() => {})
        )
      )
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('creata-app4-shell-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Las peticiones de comprobación, version.json o recarga forzada (?r=, ?_r=, ?chk=, reload/no-store) van directo a red sin caché
  if (
    url.pathname.endsWith('/version.json') ||
    url.searchParams.has('r') ||
    url.searchParams.has('_r') ||
    url.searchParams.has('chk') ||
    req.cache === 'reload' ||
    req.cache === 'no-store'
  ) {
    event.respondWith(
      fetch(new Request(req, { cache: req.cache === 'reload' ? 'reload' : 'no-store' })).catch(() => fetch(req))
    );
    return;
  }

  // Ronda 11 (M4): Assets versionados por hash de contenido (?v=...) se sirven Cache-First para arranque veloz
  const isVersionedCodeAsset = url.searchParams.has('v') && /\.(?:js|css)$/i.test(url.pathname);
  if (isVersionedCodeAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        return Response.error();
      }
    })());
    return;
  }

  if (!url.pathname.includes('app-creata') && !url.pathname.includes('creata-logo') && !url.pathname.includes('creata-back-nav')) return;

  // HTML y archivos sin ?v= siguen siendo Network-First para detectar versiones nuevas inmediatamente
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const fresh = await fetch(new Request(req, { cache: 'no-cache' }));
      if (fresh && fresh.ok) {
        cache.put(req, fresh.clone()).catch(() => {});
        return fresh;
      }
      const fallback = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
      return fallback || fresh;
    } catch (e) {
      const cached = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('./app-creata.html') : null);
      if (cached) return cached;
      return Response.error();
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (let i = 0; i < clientList.length; i++) {
        const c = clientList[i];
        if (c && 'focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./app-creata.html');
    })
  );
});
