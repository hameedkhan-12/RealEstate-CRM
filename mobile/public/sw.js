// Lets the app open without signal and shows notifications.
// Data for reading offline is kept by the app itself (src/offline.ts).
const SHELL = 'shell-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.add('/')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  if (request.mode === 'navigate') {
    // The newest version when online, the last one seen otherwise.
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(SHELL).then((c) => c.put('/', copy)));
      }
      return response;
    }).catch(() => caches.match('/')));
  } else if (url.pathname.startsWith('/assets/')) {
    // File names change with their content, so a saved copy is never outdated.
    event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(save(request, copy));
      }
      return response;
    })));
  }
});

// Keeps the files of the last few versions, not every version ever.
const save = async (request, response) => {
  const cache = await caches.open(SHELL);
  await cache.put(request, response);
  const assets = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/assets/'));
  await Promise.all(assets.slice(0, -24).map((r) => cache.delete(r)));
};

self.addEventListener('push', (event) => {
  const { title, body, tab } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icon-192.png', badge: '/icon-192.png', data: { tab },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { tab } = event.notification.data;
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((open) => {
    if (!open[0]) return self.clients.openWindow(`/#${tab}`);
    open[0].postMessage({ tab });
    return open[0].focus();
  }));
});
