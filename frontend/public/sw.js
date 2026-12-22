const CACHE_NAME = 'caresync-v9';
const API_CACHE_NAME = 'caresync-api-v9';
let syncedScheduledDoses = [];

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/logo-emblem.png',
  '/logo.png',
  '/favicon.png',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable.png',
  '/icons/apple-touch-icon.png'
];

// Install: precache app shell and immediate activation
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Precaching app shell assets');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate: clean up outdated caches and claim clients immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME && key !== API_CACHE_NAME) {
              console.log('[ServiceWorker] Removing old cache version:', key);
              return caches.delete(key);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Listen for message events (e.g. SKIP_WAITING, CLEAR_CACHE, or TEST_NOTIFICATION)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))));
  }
  if (event.data && event.data.type === 'SYNC_SCHEDULES') {
    syncedScheduledDoses = Array.isArray(event.data.payload?.doses) ? event.data.payload.doses : [];
  }
  if (event.data && (event.data.type === 'TEST_NOTIFICATION' || event.data.type === 'SHOW_NOTIFICATION')) {
    const payload = event.data.payload || {};
    const title = payload.title || 'CareSync • Dose Reminder';
    const options = {
      body: payload.body || 'Time to take Paracetamol 500mg (1 tablet • After Breakfast)',
      icon: '/logo-emblem.png',
      badge: '/favicon.png',
      tag: payload.tag || 'caresync-pwa-test',
      renotify: true,
      requireInteraction: true,
      vibrate: [200, 100, 200],
      data: {
        url: payload.url || '/today',
        doseId: payload.doseId || null,
        timestamp: Date.now()
      },
      actions: [
        { action: 'taken', title: 'Mark Taken' },
        { action: 'snooze', title: 'Snooze 10m' }
      ]
    };
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

// Fetch handler: smart caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests (mutations like POST, PUT, DELETE must hit network)
  if (request.method !== 'GET') {
    return;
  }

  // 1. API GET requests: Network-First with Cache Fallback
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(API_CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          console.log('[ServiceWorker] Network unavailable. Serving cached API data for:', url.pathname);
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          return new Response(
            JSON.stringify({
              success: false,
              offline: true,
              message: 'You are currently offline. Displaying cached medication information.'
            }),
            {
              headers: { 'Content-Type': 'application/json' },
              status: 503
            }
          );
        })
    );
    return;
  }

  // 2. Navigation & HTML: NETWORK-FIRST to prevent stale index.html pointing to obsolete hashed JS chunks
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(request);
          if (cachedResponse) {
            return cachedResponse;
          }
          return caches.match('/index.html');
        })
    );
    return;
  }

  // 3. Static Assets: Cache-First with Network Fallback, but verify content-type
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        const contentType = cachedResponse.headers.get('content-type') || '';
        const isAsset = url.pathname.startsWith('/assets/');
        // If an asset was incorrectly cached as HTML, evict it and fetch fresh
        if (isAsset && contentType.includes('text/html')) {
          caches.open(CACHE_NAME).then((cache) => cache.delete(request));
        } else {
          return cachedResponse;
        }
      }

      return fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            // Guard: If requesting a JS/CSS chunk but server rewrote 404 to index.html, do NOT cache or return as script
            const contentType = networkResponse.headers.get('content-type') || '';
            const isAsset = url.pathname.startsWith('/assets/');
            if (isAsset && contentType.includes('text/html')) {
              console.warn('[ServiceWorker] Refusing to treat HTML rewrite as asset:', url.pathname);
              return new Response('/* Asset Not Found */', {
                status: 404,
                statusText: 'Not Found',
                headers: { 'Content-Type': 'text/plain' }
              });
            }

            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          if (request.headers.get('accept')?.includes('text/html')) {
            return caches.match('/index.html');
          }
        });
    })
  );
});

// Push notification event listener
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'CareSync • Dose Reminder';
  const options = {
    body: data.body || 'You have a medication dose due for confirmation.',
    icon: '/logo-emblem.png',
    badge: '/favicon.png',
    tag: data.tag || 'caresync-dose-reminder',
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/today',
      timestamp: Date.now()
    },
    actions: [
      { action: 'taken', title: 'Mark Taken' },
      { action: 'snooze', title: 'Snooze 10m' }
    ]
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/today';
  const doseId = event.notification.data?.doseId || null;
  const action = event.action;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          if (action) {
            client.postMessage({ type: 'NOTIFICATION_ACTION', action, doseId, targetUrl });
          } else if (client.url && !client.url.includes(targetUrl)) {
            client.navigate?.(targetUrl);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        const query = action && doseId ? `?notifAction=${encodeURIComponent(action)}&doseId=${encodeURIComponent(doseId)}` : '';
        return clients.openWindow(`${targetUrl}${query}`);
      }
    })
  );
});

// Periodic background sync support (when browser permits installed PWAs)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'caresync-dose-check') {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        if (windowClients.length > 0) {
          windowClients.forEach((client) => client.postMessage({ type: 'CHECK_DUE_REMINDERS' }));
        } else if (syncedScheduledDoses.length > 0) {
          const due = syncedScheduledDoses.find((d) => {
            const ts = d.scheduledTime ? new Date(d.scheduledTime).getTime() : 0;
            return ts > 0 && Date.now() >= ts && Date.now() - ts <= 60 * 60 * 1000;
          });
          if (due) {
            return self.registration.showNotification(due.title || 'CareSync • Dose Reminder', {
              body: due.body,
              icon: '/logo-emblem.png',
              badge: '/favicon.png',
              tag: due.tag || 'caresync-dose-reminder',
              renotify: true,
              data: { url: '/today', doseId: due.doseId || null }
            });
          }
        }
      })
    );
  }
});
