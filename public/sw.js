const CACHE = 'motora-static-v3';
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data?.json() || {};
  } catch {
    /* Fall back to a generic alert. */
  }
  const path = /^(conversas|mural|agenda|alarmes|relatos|admin)(\/[a-zA-Z0-9_-]+)?$/.test(data.path)
    ? data.path
    : 'inicio';
  event.waitUntil(
    self.registration.showNotification(data.title || 'Motora Barretos', {
      body: data.body || 'Confira as novidades da comunidade.',
      icon: '/icone-192.png',
      tag: data.tag || 'motora',
      data: { path },
      lang: 'pt-BR',
      // Alarme: vibra forte, avisa de novo e fica na tela até a pessoa tocar.
      ...(data.alarm
        ? { requireInteraction: true, renotify: true, vibrate: [600, 200, 600, 200, 600, 200, 1200] }
        : {}),
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL('/#' + (event.notification.data?.path || 'inicio'), self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const opened = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (opened) {
        await opened.navigate(url);
        return opened.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
const base = ['/offline.html', '/marca.svg', '/icone-192.png', '/icone-512.png'];
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(base))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith('motora-static-') && k !== CACHE).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/'))
    return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
    return;
  }
  if (
    base.includes(url.pathname) ||
    url.pathname.startsWith('/img/') ||
    url.pathname.startsWith('/_next/static/media/')
  ) {
    event.respondWith(
      (async () => {
        const store = await caches.open(CACHE);
        const response = await store.match(request);
        if (response) return response;
        const fresh = await fetch(request);
        if (fresh.ok) await store.put(request, fresh.clone());
        return fresh;
      })(),
    );
  }
});
