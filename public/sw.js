// Service worker لشفاء: يجعل الموقع قابلًا للتثبيت ويعرض إشعارات النظام.
// لا يخزّن أي استجابة من /api ولا بيانات طبية. صفحة التنقل فقط تُخزَّن كنسخة احتياطية عند انقطاع الإنترنت.
const VER = 'shefaa-v1';
const SHELL = ['/', '/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VER).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.mode !== 'navigate') return;
  const u = new URL(r.url);
  if (u.pathname.startsWith('/api') || u.pathname.startsWith('/e/')) return;
  e.respondWith(fetch(r).catch(() => caches.match('/')));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
