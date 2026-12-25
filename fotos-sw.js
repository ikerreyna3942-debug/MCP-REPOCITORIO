/*
 * CREATA · App de Fotos por Categoría — Service Worker SOLO para fotos-productos.html
 * - Registrado con scope './fotos-productos' => no controla index.html ni admin.html.
 * - Permite descargar/instalar la aplicación como PWA nativa en Android, iOS, Windows y Mac.
 * - Estrategia "red primero" (Network-First) para HTML, Cache-First para JS/CSS con ?v= y miniaturas de Google Drive.
 */
const CACHE_PREFIX = 'creata-fotos-app-';
const CACHE_NAME = CACHE_PREFIX + 'v44';
const IMG_CACHE_NAME = CACHE_PREFIX + 'img-v44';
const MAX_CACHED_IMAGES = 1200;
const IMG_CACHE_TRIM_EVERY = 25;
let _imgCacheWritesSinceTrim = 0;
const PAGE_URL = './fotos-productos.html';
const NETWORK_TIMEOUT_MS = 4500;
const SHELL_PRECACHE_ASSETS = [
    './fotos-manifest.json?v=4'
];

function isOfflineNow() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isCacheableHost(url) {
    return url.origin === self.location.origin ||
        url.hostname === 'fonts.googleapis.com' ||
        url.hostname === 'fonts.gstatic.com';
}

function isProductImageHost(url) {
    return url.hostname === 'lh3.googleusercontent.com';
}

async function precacheFotosShell() {
    const cache = await caches.open(CACHE_NAME);
    const urls = new Set();
    for (let i = 0; i < SHELL_PRECACHE_ASSETS.length; i++) {
        try {
            urls.add(new URL(SHELL_PRECACHE_ASSETS[i], self.location.href).href);
        } catch (e) {}
    }
    const pageRes = await fetch(PAGE_URL, { cache: 'reload' });
    if (!pageRes || !pageRes.ok) return;
    await cache.put(PAGE_URL, pageRes.clone());
    try {
        const absPageUrl = new URL(PAGE_URL, self.location.href).href;
        await cache.put(absPageUrl, pageRes.clone());
    } catch (e) {}
    const html = await pageRes.text();
    const re = /<(?:script|link)\b([^>]*?)>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
        const attrs = m[1] || '';
        if (/\brel\s*=\s*["'](?:preconnect|dns-prefetch)["']/i.test(attrs)) continue;
        const srcMatch = attrs.match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
        if (!srcMatch || !srcMatch[1]) continue;
        try {
            const u = new URL(srcMatch[1], self.location.href);
            if (!/^https?:$/.test(u.protocol) || !isCacheableHost(u)) continue;
            if (u.origin === self.location.origin && !/\.(?:js|css|json|png)$/i.test(u.pathname)) continue;
            urls.add(u.href);
        } catch (e) {}
    }
    await Promise.all(Array.from(urls).map(async (href) => {
        try {
            const sameOrigin = new URL(href).origin === self.location.origin;
            const req = new Request(href, sameOrigin ? { cache: 'reload' } : { mode: 'no-cors' });
            const res = await fetch(req);
            if (res && (res.ok || res.type === 'opaque')) await cache.put(href, res);
        } catch (e) {}
    }));
}

self.addEventListener('install', (event) => {
    event.waitUntil(precacheFotosShell().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME && k !== IMG_CACHE_NAME)
            .map((k) => caches.delete(k)));
        await self.clients.claim();
    })());
});

async function fetchWithTimeout(request, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(request, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function trimImageCache(cache) {
    try {
        const keys = await cache.keys();
        if (keys.length <= MAX_CACHED_IMAGES) return;
        const removeCount = keys.length - MAX_CACHED_IMAGES;
        for (let i = 0; i < removeCount; i++) {
            await cache.delete(keys[i]);
        }
    } catch (e) {}
}

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (!req || req.method !== 'GET') return;

    let url;
    try {
        url = new URL(req.url);
    } catch (e) {
        return;
    }

    if (isProductImageHost(url)) {
        event.respondWith((async () => {
            const cache = await caches.open(IMG_CACHE_NAME);
            const cached = await cache.match(req);
            if (cached) {
                return cached;
            }
            if (isOfflineNow()) {
                return Response.error();
            }
            try {
                const res = await fetch(req);
                // Guardar respuestas válidas u opacas (<img> cross-origin sin CORS en lh3.googleusercontent.com)
                const ct = (res && res.headers && res.headers.get('content-type') || '').toLowerCase();
                if (res && (res.type === 'opaque' || (res.ok && (!ct || ct.startsWith('image/'))))) {
                    const shouldTrim = (++_imgCacheWritesSinceTrim >= IMG_CACHE_TRIM_EVERY);
                    if (shouldTrim) _imgCacheWritesSinceTrim = 0;
                    const writeTask = cache.put(req, res.clone())
                        .then(() => (shouldTrim ? trimImageCache(cache) : undefined))
                        .catch(() => {});
                    if (typeof event.waitUntil === 'function') {
                        event.waitUntil(writeTask);
                    } else {
                        await writeTask;
                    }
                }
                return res;
            } catch (e) {
                return Response.error();
            }
        })());
        return;
    }

    if (!isCacheableHost(url)) return;

    if (req.mode === 'navigate' || url.pathname.endsWith('/fotos-productos.html')) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = (await cache.match(req, { ignoreSearch: true })) || (await cache.match(PAGE_URL));
            if (isOfflineNow() && cached) {
                return cached;
            }
            try {
                // Solo aplicar timeout corto si YA tenemos copia en caché; si no hay caché, esperar la red lenta sin matar la carga
                const freshReq = new Request(req, { cache: 'no-cache' });
                const netRes = cached
                    ? await fetchWithTimeout(freshReq, NETWORK_TIMEOUT_MS)
                    : await fetch(freshReq);
                if (netRes && netRes.ok) {
                    cache.put(PAGE_URL, netRes.clone()).catch(() => {});
                    return netRes;
                }
            } catch (e) {}
            if (cached) return cached;
            try {
                return await fetch(req);
            } catch (e2) {
                return Response.error();
            }
        })());
        return;
    }

    // JS/CSS locales con hash ?v=: Cache-First (inmutables por hash, como app-creata-sw.js)
    const isVersionedCodeAsset = url.origin === self.location.origin &&
        url.searchParams.has('v') &&
        /\.(?:js|css)$/i.test(url.pathname);
    if (isVersionedCodeAsset) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(req);
            if (cached) return cached;
            if (isOfflineNow()) {
                const offlineFallback = await cache.match(req, { ignoreSearch: true });
                return offlineFallback || Response.error();
            }
            try {
                const netRes = await fetch(req);
                if (netRes && netRes.ok) {
                    const putTask = cache.put(req, netRes.clone()).catch(() => {});
                    if (typeof event.waitUntil === 'function') {
                        event.waitUntil(putTask);
                    }
                    return netRes;
                }
                const fallback = await cache.match(req, { ignoreSearch: true });
                return fallback || netRes;
            } catch (e) {
                const fallback = await cache.match(req, { ignoreSearch: true });
                return fallback || Response.error();
            }
        })());
        return;
    }

    // CSS, JS, manifest sin ?v= del mismo origen: Network-First (siempre código fresco sin abortar si no hay copia en caché)
    if (url.origin === self.location.origin && /\.(?:js|css|json)$/i.test(url.pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
            if (isOfflineNow() && cached) {
                return cached;
            }
            try {
                const freshReq = new Request(req, { cache: 'no-cache' });
                const netRes = cached
                    ? await fetchWithTimeout(freshReq, NETWORK_TIMEOUT_MS)
                    : await fetch(freshReq);
                if (netRes && netRes.ok) {
                    cache.put(req, netRes.clone()).catch(() => {});
                    return netRes;
                }
            } catch (e) {}
            if (cached) return cached;
            try {
                return await fetch(req);
            } catch (e2) {
                return Response.error();
            }
        })());
        return;
    }

    // Fuentes e íconos estáticos: Stale-While-Revalidate
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
        if (isOfflineNow() && cached) {
            return cached;
        }
        const networkPromise = fetch(req).then((netRes) => {
            if (netRes && (netRes.ok || netRes.type === 'opaque')) {
                cache.put(req, netRes.clone()).catch(() => {});
            }
            return netRes;
        }).catch(() => null);

        if (cached) {
            if (typeof event.waitUntil === 'function') {
                event.waitUntil(networkPromise.catch(() => {}));
            } else {
                networkPromise.catch(() => {});
            }
            return cached;
        }
        const netRes = await networkPromise;
        return netRes || Response.error();
    })());
});
