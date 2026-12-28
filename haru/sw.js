// 새 글 알림을 띄우고, 누르면 앱을 연다. 내용은 잠금 화면에 보일 수 있어 담지 않는다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json().data || {}; } catch {}
  e.waitUntil(registration.showNotification(d.title || '하루 한 칸', { body: d.body || '새 글이 올라왔습니다', icon: 'icon.png', tag: d.tag || 'new', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async a => { // 입장 열쇠는 기기에 저장된 것을 앱이 쓴다
    const w = a.find(c => c.url.startsWith(registration.scope)); if (w) { w.postMessage('all'); return w.focus(); } return clients.openWindow('./?all'); }));
});
