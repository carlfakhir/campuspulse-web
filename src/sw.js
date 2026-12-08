// Shows reminders and tells the app when one is tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'CampusPulse', {
    body: d.body || '', tag: 'reminder', data: { url: d.url || '/', n: d.n || null },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { url, n } = e.notification.data || {};
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) {
      if (!('focus' in c)) continue;
      try { await c.focus(); c.postMessage({ type: 'tap', n }); return; } catch {}
    }
    await self.clients.openWindow(new URL(url || '/', self.location.origin).href);
  })());
});
