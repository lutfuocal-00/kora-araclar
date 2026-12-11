const CACHE_NAME = 'kora-araclar-v16';
const SHARE_CACHE_NAME = 'kora-drop-share-v1';
const PRECACHE_URLS = [
  '/',
  '/araclar',
  '/admin.html',
  '/manifest.webmanifest',
  '/admin-manifest.webmanifest',
  '/favicon.ico',
  '/kora-logo.png',
  '/kora-logo-192.png',
  '/app-icon-192.png',
  '/app-icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== SHARE_CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.method === 'POST' && url.pathname === '/kora-drop-share') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const cache = await caches.open(SHARE_CACHE_NAME);
          const meta = {
            title: formData.get('title') || '',
            text: formData.get('text') || '',
            url: formData.get('url') || '',
          };
          if (meta.title || meta.text || meta.url) {
            await cache.put(
              '/__kora_share_meta__',
              new Response(JSON.stringify(meta), {
                headers: { 'Content-Type': 'application/json' },
              })
            );
          }
          const files = formData.getAll('files');
          let idx = 0;
          for (const file of files) {
            if (file && typeof file.arrayBuffer === 'function' && file.size > 0) {
              const name = encodeURIComponent(file.name || `paylasim-${Date.now()}-${idx}`);
              await cache.put(
                `/__kora_share_file__/${idx}?name=${name}`,
                new Response(file, {
                  headers: { 'Content-Type': file.type || 'application/octet-stream' },
                })
              );
              idx += 1;
            }
          }
        } catch {
          // ignore share target parse errors
        }
        return Response.redirect('/kora-drop?shared=1', 303);
      })()
    );
    return;
  }

  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;

  // Content-hashed Vite assets are immutable: Cache-First for instant repeat loads
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('/');
        }
        return undefined;
      })
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'Kora Yönetici', body: 'Yeni bir bildirim var.', url: '/admin.html' };
  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/app-icon-192.png',
      badge: '/app-icon-192.png',
      tag: data.tag || `kora-admin-${Date.now()}`,
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: data.url || '/admin.html' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/admin.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
