/* AudibleFF service worker: shows Web Push notifications and handles taps. */
self.addEventListener('install', function() {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
});

function pushIconUrl(path) {
  try {
    return new URL(path, self.registration.scope).href;
  } catch (e) {
    return path;
  }
}

self.addEventListener('push', function(event) {
  var data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      try { data = { body: event.data.text() }; } catch (e2) { data = {}; }
    }
  }
  if (!data || typeof data !== 'object') data = {};
  var title = String(data.title || 'AudibleFF');
  var body = String(data.body || data.text || 'You have a new league notification.');
  var opts = {
    body: body,
    icon: pushIconUrl('./icon-192.png'),
    badge: pushIconUrl('./icon-192.png'),
    tag: String(data.tag || 'audibleff-alert'),
    renotify: true,
    vibrate: [120, 60, 120],
    data: data.data && typeof data.data === 'object' ? data.data : {},
    timestamp: Date.now()
  };
  event.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  var data = event.notification.data && typeof event.notification.data === 'object' ? event.notification.data : {};
  var url = data.url || self.registration.scope;
  event.waitUntil((async function() {
    try {
      var all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (var i = 0; i < all.length; i++) {
        var client = all[i];
        try {
          if (client.focus) await client.focus();
          if (client.postMessage) client.postMessage({ type: 'audibleff-push-click', data: data });
          return;
        } catch (e) {}
      }
    } catch (e) {}
    try {
      if (self.clients.openWindow) await self.clients.openWindow(url);
    } catch (e) {}
  })());
});

self.addEventListener('pushsubscriptionchange', function(event) {
  event.waitUntil((async function() {
    try {
      var sub = event.newSubscription || null;
      if (!sub && event.oldSubscription && event.oldSubscription.options) {
        sub = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: event.oldSubscription.options.applicationServerKey
        });
      }
      var payload = sub && sub.toJSON ? sub.toJSON() : null;
      var all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      all.forEach(function(client) {
        try { client.postMessage({ type: 'audibleff-push-subscription-change', subscription: payload }); } catch (e) {}
      });
    } catch (e) {}
  })());
});
