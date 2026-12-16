const CACHE_NAME = 'vs-vendor-pwa-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.includes('/api/') || url.search.includes('route=') || url.pathname.endsWith('.php')) {
    return;
  }
  const isNavOrHtml = event.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isNavOrHtml) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    try {
      payload = { title: '🚛 Điều động mới - VS Vendor', body: event.data ? event.data.text() : '' };
    } catch (_) {}
  }

  const title = payload.title || '🚛 Điều động kế hoạch mới - VS Vendor';
  const body = payload.body || 'Nhà xe vừa được điều động một kế hoạch mới. Bấm để xem chi tiết!';
  const tag = payload.tag || ('vs-vendor-po-' + (payload.idPo || Date.now()));

  const notifPromise = (async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windowClients) {
      if (client.url.startsWith(self.registration.scope)) {
        try {
          client.postMessage({ type: 'VS_PUSH_RECEIVED', payload });
        } catch (_) {}
      }
    }
    await self.registration.showNotification(title, {
      body,
      icon: './icon.svg',
      badge: './icon.svg',
      tag,
      renotify: false,
      vibrate: [200, 100, 200],
      data: {
        url: payload.url || './',
        idPo: payload.idPo || '',
        tripDate: payload.tripDate || '',
        isTest: Boolean(payload.isTest),
        tag
      }
    });
  })();

  event.waitUntil(notifPromise);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const relUrl = (data.url || './').replace(/^\//, './');
  const targetUrl = new URL(relUrl, self.registration.scope).href;

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windowClients) {
      if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
        await client.focus();
        try {
          client.postMessage({ type: 'VS_NOTIFICATION_CLICK', data });
        } catch (_) {}
        return;
      }
    }
    if (self.clients.openWindow) {
      await self.clients.openWindow(targetUrl);
    }
  })());
});
