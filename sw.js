/* Коммунал Про: офлайн-режим и обновления. Версия 3a812a318c27 */
const VERSION = '3a812a318c27';
const CORE_CACHE = 'kp-core-' + VERSION;
const RUNTIME_CACHE = 'kp-runtime-v1';
const PRECACHE = ["./","./assets/index-D5cC3yD3.css","./assets/index-DRrdVxPs.js","./icons/apple-touch-icon.png","./icons/favicon-32.png","./icons/favicon.ico","./icons/icon-128.png","./icons/icon-144.png","./icons/icon-152.png","./icons/icon-167.png","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-256.png","./icons/icon-384.png","./icons/icon-48.png","./icons/icon-512.png","./icons/icon-72.png","./icons/icon-96.png","./icons/maskable-192.png","./icons/maskable-512.png","./icons/monochrome-512.png","./index.html","./install.html","./install.js","./manifest.webmanifest"];

self.addEventListener('install', (event) => {
  // Новая версия ждёт, пока пользователь нажмёт «Обновить» (сообщение SKIP_WAITING)
  event.waitUntil(caches.open(CORE_CACHE).then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('kp-core-') && k !== CORE_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(req);
  const network = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Страницы: сначала сеть (свежая версия), без интернета открывается сохранённое приложение
    if (req.mode === 'navigate') {
      event.respondWith((async () => {
        try { return await withTimeout(fetch(req), 4000); }
        catch (e) { return (await caches.match('./index.html')) || Response.error(); }
      })());
      return;
    }
    // Файлы приложения: из сохранённых, иначе из сети
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') { const c = await caches.open(RUNTIME_CACHE); c.put(req, res.clone()); }
        return res;
      } catch (e) { return Response.error(); }
    })());
    return;
  }

  // Шрифты Google: сохраняем, чтобы текст выглядел так же без интернета
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(req));
  }
  // Остальное (база Supabase, WhatsApp) идёт напрямую в сеть
});
