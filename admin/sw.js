const CACHE_NAME = 'vs-admin-pwa-v5';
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
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Không cache các API call để luôn lấy dữ liệu mới nhất
  if (url.pathname.includes('/api/') || url.search.includes('route=') || url.pathname.endsWith('.php')) {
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

// Nhận Web Push từ Server (ngay cả khi đã đóng tab hoặc tắt màn hình mobile)
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    try {
      payload = { title: '🔔 Yêu cầu duyệt mới - VS Admin', body: event.data ? event.data.text() : '' };
    } catch (_) {}
  }

  const title = payload.title || '🔔 Yêu cầu duyệt mới - VS Admin';
  const body = payload.body || 'Có thông tin mới từ Nhà xe / Tài xế chờ duyệt đẩy TMS.';
  const tag = payload.tag || ('vs-admin-' + Date.now());
  const isExport40 = Boolean(payload.isExport40);

  const notifPromise = (async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windowClients) {
      try {
        client.postMessage({ type: 'VS_PUSH_RECEIVED', payload });
      } catch (_) {}
    }
    await self.registration.showNotification(title, {
      body,
      icon: './icon.svg',
      badge: './icon.svg',
      tag,
      renotify: true,
      vibrate: [200, 100, 200],
      data: {
        url: payload.url || (isExport40 ? './?view=x40' : './?view=main'),
        approvalId: payload.approvalId || 0,
        isExport40,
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
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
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
