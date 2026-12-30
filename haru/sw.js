// 새 글 알림을 띄우고, 누르면 앱을 연다. 내용은 잠금 화면에 보일 수 있어 담지 않는다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
// 무음 설정은 앱이 이 저장 칸에 적어 둔다: on(소리), night(밤 10시~아침 8시만 무음), off(항상 무음)
const quiet = async () => { let v = 'on'; try { v = await (await (await caches.open('haru-set')).match('sound'))?.text() || 'on'; } catch {} const h = new Date().getHours(); return v === 'off' || v === 'night' && (h >= 22 || h < 8); };
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json().data || {}; } catch {}
  e.waitUntil(quiet().then(silent => registration.showNotification(d.title || '하루 한 칸', { body: d.body || '새 글이 올라왔습니다', icon: 'icon.png?v=2', tag: d.tag || 'new', renotify: !silent, silent, data: /^(diary|chat|worry|room-\w{1,40})$/.test(d.view) ? d.view : 'diary' })));
});
self.addEventListener('notificationclick', e => {
  const v = e.notification.data || 'diary'; e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async a => { // 입장 열쇠는 기기에 저장된 것을 앱이 쓴다
    const w = a.find(c => c.url.startsWith(registration.scope)); if (w) { w.postMessage(v); return w.focus(); } return clients.openWindow('./?' + v); }));
});
