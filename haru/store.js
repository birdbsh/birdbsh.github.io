// 저장소(Firebase). 화면(app.js)은 이 파일의 함수만 부른다.
//   rooms/<방 열쇠>/people/<사람>          {nick}
//   rooms/<방 열쇠>/days/<사람>_<날짜>      그날 기록
//   rooms/<방 열쇠>/talk/<id>             {uid, to, day, text, at}
//     공감도 talk에 like_<사람>_<대상> 이름으로 넣는다. 다시 누르면 지운다
//   rooms/<방 열쇠>/push/<사람>_<기기>       {uid, token} 알림 받을 기기. 토큰 뒤에 ' 끈종류'가 붙는다(d 기록, t 말, l 공감, c 대화)
//   rooms/<방 열쇠>/chat/<id>             {uid, text, at, pic?, w?, h?} 자유 대화. 사진은 pics/<pic>에 {uid, data}로 따로 둔다
//   rooms/<방 열쇠>/cfg/push              알림 발송 전용 키. 서버가 없어 글 쓴 기기가 직접 보낸다. 이 키로는 알림 발송만 된다
// 방 열쇠는 초대 링크의 # 뒤에 있다. 규칙 원본은 공개 레포에 두지 않는다(열쇠가 들어 있음).
const V = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const LS = { get(k) { try { return localStorage.getItem('haru-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('haru-' + k, v); return true; } catch { return false; } } };
const newCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghijklmnopqrstuvwxyz234567'[x & 31]).join('');
let F, A, db, auth, it, pass = null, stops = [], lim = 100, tries = 0, wait = 0, cb, up, down; let clim = 50, cstop, ctry = 0; const pics = new Map(), told = new Set(); let dead = false; const kept = new Map(); let opened = new Promise((a, b) => { up = a; down = b; }); opened.catch(() => {}); // 거부되면 몇 번 다시 해 본 뒤에 링크가 틀렸다고 알린다
export const Store = {
  me: null, canWrite: false, people: {}, days: {}, talk: {}, chat: [], chatMore: false, chatDown: false, older: {}, more: false, room: null, name: null,
  findRoom(s) { const m = String(s).match(/#?([a-z2-7]{24})$/); return m ? m[1] : null; },
  pickRoom() { const r = this.findRoom(location.hash) || LS.get('room'); if (!r) return false; this.room = r; this.name = LS.get('name'); LS.set('room', r); if (location.hash !== '#' + r) history.replaceState(history.state, '', '#' + r); return true; },
  link() { return location.origin + location.pathname + '#' + this.room; },
  async open(changed, failed, chat) {
    cb = [changed, failed, chat];
    if (!window.FB) return failed('none');
    try {
      const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map(x => import(V + x + '.js'))); A = a; F = f;
      it = app.getApps()[0] || app.initializeApp(window.FB); auth = A.getAuth(it);
      if (!db) db = F.initializeFirestore(it, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      if (window.FB_EMU && !it._emu) { it._emu = 1; A.connectAuthEmulator(auth, 'http://127.0.0.1:' + window.FB_EMU[0], { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', window.FB_EMU[1]); }
      await auth.authStateReady();
      up(); if (!this.name) return; // 이름 화면에서 enter()를 부를 때까지 기다린다
      const id = await this._id(this.name); if (auth.currentUser?.email !== id.mail) await A.signInWithEmailAndPassword(auth, id.mail, id.pass).catch(e => { if (e.code !== 'auth/invalid-credential' && e.code !== 'auth/user-not-found') throw e; return A.createUserWithEmailAndPassword(auth, id.mail, id.pass); });
    } catch (e) { console.error(e); dead = true; down(e); return failed('login'); }
    this._go();
  },
  _go() {
    this.me = auth.currentUser.uid; this.canWrite = true; F.setDoc(F.doc(this._col('people'), this.me), { nick: this.name }).catch(() => {}); if (this.bell()) this.bellOn().catch(() => {});
    this._watch(...cb); this._chat(); setTimeout(() => this._pass().catch(() => {}), 2500); // 발송 허가를 미리 받아 두어, 글을 올리자마자 닫아도 알림이 덜 빠지게 한다
  },
  // 이름이 곧 계정이다. 방 열쇠를 섞으므로 링크가 없는 사람은 이름을 알아도 들어올 수 없다. 링크가 있는 사람끼리는 서로 믿는다
  async _id(name) { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.room + '|' + name.normalize('NFC').replace(/\s/g, '').toLowerCase())))].map(x => x.toString(16).padStart(2, 0)).join(''); return { mail: 'n' + h.slice(0, 24) + '@haru.invalid', pass: h.slice(24) }; },
  async enter(name, sure) { // 처음 보는 이름이면 만들고, 있는 이름이면 'taken'. 본인이라고 확인하면 sure로 다시 부른다
    if (dead) { dead = false; opened = new Promise((a, b) => { up = a; down = b; }); opened.catch(() => {}); this.open(...cb); } // 처음 연결에 실패했으면 다시 해 본다
    await opened; const id = await this._id(name), old = auth.currentUser?.uid;
    if (sure) await A.signInWithEmailAndPassword(auth, id.mail, id.pass);
    else try { await A.createUserWithEmailAndPassword(auth, id.mail, id.pass); } catch (e) { if (e.code === 'auth/email-already-in-use') return 'taken'; throw e; }
    const nick = sure && (await Promise.race([F.getDoc(F.doc(this._col('people'), auth.currentUser.uid)).catch(() => null), new Promise(r => setTimeout(r, 3000, null))]))?.data()?.nick; if (nick) name = nick; // 띄어쓰기만 다르게 적어도 처음 정한 이름을 쓴다
    this.name = name; LS.set('name', name); if (old && old !== auth.currentUser.uid) this._drop(old); this._go(); return 'ok';
  },
  _drop(uid) { const d = LS.get('dev'); return d ? F.deleteDoc(F.doc(this._col('push'), uid + '_' + d)).catch(() => {}) : null; }, // 이 기기의 예전 사람 알림 등록을 지운다
  async leave() { stops.forEach(f => f()); cstop?.(); await Promise.race([this._drop(this.me), new Promise(r => setTimeout(r, 3000))]); await A.signOut(auth); try { localStorage.removeItem('haru-name'); localStorage.removeItem('haru-draft-3'); localStorage.removeItem('haru-feel'); } catch {} },
  // 한 사람의 기간 기록. 문서 이름이 <사람>_<날짜>라서 이름 범위로 그 사람 것만 읽는다
  async range(uid, a, b) { const k = uid + a + b, c = kept.get(k); if (c && c.until > Date.now()) return c.list; const D = this._col('days'), i = F.documentId(), s = await F.getDocs(F.query(D, F.where(i, '>=', uid + '_' + a), F.where(i, '<=', uid + '_' + b))); const list = s.docs.map(d => d.data()); if (s.metadata.fromCache) list.part = true; else kept.set(k, { list, until: Date.now() + 12e4 }); return list; },
  _col(n) { return F.collection(db, 'rooms', this.room, n); },
  _watch(changed, failed) {
    stops.forEach(f => f()); const by = s => { const o = {}; for (const d of s.docs) { const v = d.data(); (o[v.uid] ||= []).push({ ...v, id: v.day }); } return o; };
    const on = (q, f) => F.onSnapshot(q, { includeMetadataChanges: true }, s => { f(s); changed(!s.metadata.fromCache); }, e => again(e.code));
    const again = c => { if (c !== 'permission-denied') return failed('lost'); if (wait) return; if (tries++ > 3) return failed('key'); wait = setTimeout(() => { wait = 0; this._watch(changed, failed); }, tries * 1200); };
    stops = [on(this._col('people'), s => { this.people = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); }),
      on(F.query(this._col('days'), F.orderBy('day', 'desc'), F.limit(lim)), s => { this.days = by(s); this.more = s.size === lim; if (!s.metadata.fromCache) this.busy = false; }),
      on(F.query(this._col('talk'), F.orderBy('at', 'desc'), F.limit(lim * 4)), s => { const o = {}; for (const d of s.docs) { const v = d.data(); (o[v.uid] ||= []).push({ ...v, id: d.id }); } this.talk = o; })];
  },
  // 대화가 막혀도 기록은 그대로 쓸 수 있게 따로 지켜본다
  _chat() {
    cstop?.(); cstop = F.onSnapshot(F.query(this._col('chat'), F.orderBy('at', 'desc'), F.limit(clim)), { includeMetadataChanges: true }, s => { this.chat = s.docs.map(d => ({ ...d.data(), id: d.id })); this.chatMore = s.size === clim; this.chatDown = false; ctry = 0; cb[2](); },
      e => { console.warn('대화', e.code); if (ctry++ < 5) setTimeout(() => this._chat(), ctry * 1500); else { this.chatDown = true; cb[2](); } });
  },
  moreChat() { clim += 50; this._chat(); },
  chatSend(text, p) { // 글과 사진을 한 번에 넣어 한쪽만 올라가는 일이 없게 한다
    const b = F.writeBatch(db), m = F.doc(this._col('chat')), v = { uid: this.me, text, at: Date.now() };
    if (p) { const r = F.doc(this._col('pics')); b.set(r, { uid: this.me, data: F.Bytes.fromUint8Array(p.data) }); Object.assign(v, { pic: r.id, w: p.w, h: p.h }); pics.set(r.id, Promise.resolve(p.url)); }
    b.set(m, v); return this._w(b.commit(), () => this._tell(p ? '사진을 보냈습니다' : '새 대화가 있습니다', 'chat', 'c'));
  },
  chatDel(id) { const m = this.chat.find(x => x.id === id), b = F.writeBatch(db); b.delete(F.doc(this._col('chat'), id)); if (m?.pic) b.delete(F.doc(this._col('pics'), m.pic)); return this._w(b.commit()); },
  pic(id) { // 사진은 바뀌지 않으므로 기기에 있으면 다시 받지 않는다
    if (!pics.has(id)) { const r = F.doc(this._col('pics'), id), p = F.getDocFromCache(r).then(d => d.exists() ? d : F.getDoc(r), () => F.getDoc(r)).then(d => d.exists() ? URL.createObjectURL(new Blob([d.data().data.toUint8Array()], { type: 'image/jpeg' })) : null); p.catch(() => pics.delete(id)); pics.set(id, p); } return pics.get(id);
  },
  loadMore() { if (this.busy) return; this.busy = true; lim += 100; this._watch(...cb); },
  // 목록에 없는 오래된 내 기록을 불러온다. 빈 화면에서 덮어쓰는 일을 막기 위한 것
  async fetchDay(day) { const d = await F.getDoc(F.doc(this._col('days'), this.me + '_' + day)); if (d.exists()) this.older[day] = d.data(); },
  // 인터넷이 끊겨 있으면 쓰기가 기기에 쌓였다가 나중에 올라간다. 그때는 'later'를 돌려준다
  _w(p, tell) { if (tell) p.then(tell).catch(e => console.warn('알림 발송 실패', e.message)); return Promise.race([p.then(() => 'ok'), new Promise(r => setTimeout(r, navigator.onLine ? 8000 : 300, 'later'))]); },
  saveDay(day, body, isNew) { delete this.older[day]; kept.clear(); return this._w(F.setDoc(F.doc(this._col('days'), this.me + '_' + day), { ...body, day, uid: this.me }), isNew && (() => this._tell('새 기록을 올렸습니다', 'd' + this.me + day, 'd'))); },
  say(to, day, text) { return this._w(F.setDoc(F.doc(this._col('talk')), { uid: this.me, to, day, text, at: Date.now() }), () => this._tell('새 말을 남겼습니다', 't' + to + day, 't')); },
  delDay(uid, day) { delete this.older[day]; kept.clear(); return this._w(F.deleteDoc(F.doc(this._col('days'), uid + '_' + day))); },
  async like(target, by, owner, day, text, on) {
    const ref = F.doc(this._col('talk'), 'like_' + this.me + '_' + target); if (!on) return this._w(F.deleteDoc(ref));
    const first = !told.has(target); told.add(target); // 눌렀다 뗐다 해도 알림은 한 번만
    return this._w(F.setDoc(ref, { uid: this.me, to: owner, day, text, at: Date.now() }), first && (() => this._tell('내 글에 공감했습니다', 'l' + target, 'l', by)));
  },
  delTalk(uid, id) { return this._w(F.deleteDoc(F.doc(this._col('talk'), id))); },

  /* 알림 */
  bellCan: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  bell() { return this.bellCan() && Notification.permission === 'granted' && LS.get('bell') === '1'; },
  _dev() { let d = LS.get('dev'); if (!d) LS.set('dev', d = newCode().slice(0, 12)); return this.me + '_' + d; },
  async bellOn() { // 권한 창은 누른 직후에만 뜨므로 맨 먼저 묻는다
    if (await Notification.requestPermission() !== 'granted') return false;
    const M = await import(V + 'messaging.js'), reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const token = await M.getToken(M.getMessaging(it), { serviceWorkerRegistration: reg });
    await F.setDoc(F.doc(this._col('push'), this._dev()), { uid: this.me, token: token + (this.offs() ? ' ' + this.offs() : '') }); this.token = token; // 서버에서 지워졌을 수 있어 열 때마다 다시 적는다
    LS.set('bell', '1'); return true;
  },
  offs: () => LS.get('off') || '', // 이 기기에서 끈 알림 종류
  async setKind(k) { const old = this.offs(); LS.set('off', old.includes(k) ? old.replace(k, '') : old + k); try { if (!await this.bellOn()) throw Error('막힘'); } catch (e) { LS.set('off', old); throw e; } },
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
  async _tell(body, tag, kind, only) { // 나를 뺀 모두에게. only가 있으면 그 사람에게만
    const all = (await F.getDocs(this._col('push'))).docs.map(d => { const v = d.data(), [token, off = ''] = String(v.token).split(' '); return { ref: d.ref, uid: v.uid, token, off }; }), mine = new Set(all.filter(x => x.uid === this.me).map(x => x.token)), seen = new Set();
    const list = all.filter(x => x.uid !== this.me && (!only || x.uid === only) && !x.off.includes(kind) && !mine.has(x.token) && !seen.has(x.token) && seen.add(x.token)); if (!list.length) return;
    await Promise.all(list.map(async x => {
      const r = await this._send(x.token, { title: this.people[this.me]?.nick || '하루 한 칸', body, tag, view: kind === 'c' ? 'chat' : 'all' });
      if (r === 'gone') await F.deleteDoc(x.ref); else if (r !== 'ok') console.warn('알림 발송 실패', r);
    }));
  }
};
