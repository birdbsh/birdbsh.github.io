// 저장소(Firebase). 화면(app.js)은 이 파일의 함수만 부른다.
//   rooms/<방 열쇠>/people/<사람>          {nick}
//   rooms/<방 열쇠>/days/<사람>_<날짜>      그날 기록
//   rooms/<방 열쇠>/talk/<id>             {uid, to, day, text, at}
//   rooms/<방 열쇠>/push/<사람>_<기기>       {uid, token} 알림 받을 기기
//   rooms/<방 열쇠>/cfg/push              알림 발송 전용 키. 서버가 없어 글 쓴 기기가 직접 보낸다. 이 키로는 알림 발송만 된다
// 방 열쇠는 초대 링크의 # 뒤에 있다. 규칙 원본은 공개 레포에 두지 않는다(열쇠가 들어 있음).
const V = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const LS = { get(k) { try { return localStorage.getItem('haru-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('haru-' + k, v); return true; } catch { return false; } } };
const KEY = /[a-z2-7]{24}/, newCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghijklmnopqrstuvwxyz234567'[x & 31]).join('');
let F, A, db, auth, it, pass = null, stops = [], lim = 100, tries = 0, wait = 0; // 거부되면 몇 번 다시 해 본 뒤에 링크가 틀렸다고 알린다
export const Store = {
  me: null, canWrite: false, people: {}, days: {}, talk: {}, older: {}, more: false, room: null, code: null,
  findRoom(s) { const m = String(s).match(/#?([a-z2-7]{24})$/); return m ? m[1] : null; },
  pickRoom() { const r = this.findRoom(location.hash) || LS.get('room'); if (!r) return false; this.room = r; LS.set('room', r); if (location.hash !== '#' + r) history.replaceState(history.state, '', '#' + r); return true; },
  link() { return location.origin + location.pathname + '#' + this.room; },
  async open(changed, failed) {
    if (!window.FB) return failed('none');
    try {
      const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map(x => import(V + x + '.js'))); A = a; F = f;
      it = app.initializeApp(window.FB); auth = A.getAuth(it);
      db = F.initializeFirestore(it, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      if (window.FB_EMU) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
      await auth.authStateReady(); this.code = LS.get('code');
      if (!auth.currentUser) { if (this.code) await this._in(this.code); else { const c = newCode(); await A.createUserWithEmailAndPassword(auth, this._mail(c), c); this.code = c; LS.set('code', c); } }
      this.me = auth.currentUser.uid; this.canWrite = true; if (this.bell()) this.bellOn().catch(() => {});
    } catch (e) { console.error(e); return failed('login'); }
    this._watch(changed, failed); setTimeout(() => this._pass().catch(() => {}), 2500); // 발송 허가를 미리 받아 두어, 글을 올리자마자 닫아도 알림이 덜 빠지게 한다
  },
  _mail: c => c.slice(0, 10) + '@haru.invalid', _in(c) { return A.signInWithEmailAndPassword(auth, this._mail(c), c); },
  async useCode(c) { c = c.trim().toLowerCase(); if (!KEY.test(c) || c.length !== 24) return false; try { await this._in(c); } catch { return false; } LS.set('code', c); return true; },
  _col(n) { return F.collection(db, 'rooms', this.room, n); },
  _watch(changed, failed) {
    stops.forEach(f => f()); const by = s => { const o = {}; for (const d of s.docs) { const v = d.data(); (o[v.uid] ||= []).push({ ...v, id: v.day }); } return o; };
    const on = (q, f) => F.onSnapshot(q, { includeMetadataChanges: true }, s => { f(s); changed(!s.metadata.fromCache); }, e => again(e.code));
    const again = c => { if (c !== 'permission-denied') return failed('lost'); if (wait) return; if (tries++ > 3) return failed('key'); wait = setTimeout(() => { wait = 0; this._watch(changed, failed); }, tries * 1200); };
    stops = [on(this._col('people'), s => { this.people = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); }),
      on(F.query(this._col('days'), F.orderBy('day', 'desc'), F.limit(lim)), s => { this.days = by(s); this.more = s.size === lim; }),
      on(F.query(this._col('talk'), F.orderBy('at', 'desc'), F.limit(lim * 2)), s => { const o = {}; for (const d of s.docs) { const v = d.data(); (o[v.uid] ||= []).push({ ...v, id: d.id }); } this.talk = o; })];
  },
  loadMore(changed, failed) { lim += 100; this._watch(changed, failed); },
  // 목록에 없는 오래된 내 기록을 불러온다. 빈 화면에서 덮어쓰는 일을 막기 위한 것
  async fetchDay(day) { const d = await F.getDoc(F.doc(this._col('days'), this.me + '_' + day)); if (d.exists()) this.older[day] = d.data(); },
  // 인터넷이 끊겨 있으면 쓰기가 기기에 쌓였다가 나중에 올라간다. 그때는 'later'를 돌려준다
  _w(p, tell) { if (tell) p.then(tell).catch(e => console.warn('알림 발송 실패', e.message)); return Promise.race([p.then(() => 'ok'), new Promise(r => setTimeout(r, navigator.onLine ? 8000 : 300, 'later'))]); },
  setNick(nick) { return this._w(F.setDoc(F.doc(this._col('people'), this.me), { nick })); },
  saveDay(day, body, isNew) { delete this.older[day]; return this._w(F.setDoc(F.doc(this._col('days'), this.me + '_' + day), { ...body, day, uid: this.me }), isNew && (() => this._tell('새 기록을 올렸습니다', 'd' + this.me + day))); },
  say(to, day, text) { return this._w(F.setDoc(F.doc(this._col('talk')), { uid: this.me, to, day, text, at: Date.now() }), () => this._tell('새 말을 남겼습니다', 't' + to + day)); },
  delDay(uid, day) { delete this.older[day]; return this._w(F.deleteDoc(F.doc(this._col('days'), uid + '_' + day))); },
  delTalk(uid, id) { return this._w(F.deleteDoc(F.doc(this._col('talk'), id))); },

  /* 알림 */
  bellCan: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  bell() { return this.bellCan() && Notification.permission === 'granted' && LS.get('bell') === '1'; },
  _dev() { let d = LS.get('dev'); if (!d) LS.set('dev', d = newCode().slice(0, 12)); return this.me + '_' + d; },
  async bellOn() { // 권한 창은 누른 직후에만 뜨므로 맨 먼저 묻는다
    if (await Notification.requestPermission() !== 'granted') return false;
    const M = await import(V + 'messaging.js'), reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const token = await M.getToken(M.getMessaging(it), { serviceWorkerRegistration: reg });
    await F.setDoc(F.doc(this._col('push'), this._dev()), { uid: this.me, token }); this.token = token; // 서버에서 지워졌을 수 있어 열 때마다 다시 적는다
    LS.set('bell', '1'); return true;
  },
  sound: () => LS.get('sound') || 'on',
  async setSound(v) { await (await caches.open('haru-set')).put('sound', new Response(v)); LS.set('sound', v); },
  async bellOff() { LS.set('bell', '0'); await F.deleteDoc(F.doc(this._col('push'), this._dev())); },
  async _pass() { // 발송 전용 키로 1시간짜리 허가를 받는다
    if (pass && pass.until > Date.now()) return pass; const c = (await F.getDoc(F.doc(this._col('cfg'), 'push'))).data(); if (!c) return null;
    const b = x => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), now = Math.floor(Date.now() / 1000);
    const k = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(c.key.replace(/-----[^-]+-----|\s/g, '')), x => x.charCodeAt()), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const t = b(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b(JSON.stringify({ iss: c.email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: t + '.' + b(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(t))) }) });
    if (!r.ok) throw Error('허가 ' + r.status); return pass = { token: (await r.json()).access_token, until: Date.now() + 3e6 };
  },
  async _send(token, data) { // 결과: ok, gone(없는 기기), 아니면 오류 문구
    const p = await this._pass(); if (!p) return '발송 키 없음';
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${window.FB.projectId}/messages:send`, { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, webpush: { headers: { TTL: '86400', Urgency: 'high' }, data } } }) });
    return r.ok ? 'ok' : r.status === 404 ? 'gone' : r.status + ' ' + (await r.text()).slice(0, 300);
  },
  async bellTest() { if (!this.token) await this.bellOn(); return this._send(this.token, { title: '하루 한 칸', body: '알림이 켜졌습니다', tag: 'test' }); },
  async _tell(body, tag) { // 나를 뺀 모두에게
    const all = (await F.getDocs(this._col('push'))).docs.map(d => ({ ref: d.ref, ...d.data() })), mine = new Set(all.filter(x => x.uid === this.me).map(x => x.token)), seen = new Set();
    const list = all.filter(x => x.uid !== this.me && !mine.has(x.token) && !seen.has(x.token) && seen.add(x.token)); if (!list.length) return;
    await Promise.all(list.map(async x => {
      const r = await this._send(x.token, { title: this.people[this.me]?.nick || '하루 한 칸', body, tag });
      if (r === 'gone') await F.deleteDoc(x.ref); else if (r !== 'ok') console.warn('알림 발송 실패', r);
    }));
  }
};
