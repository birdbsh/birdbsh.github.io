// 저장소(Firebase). 화면(app.js)은 이 파일의 함수만 부른다.
//   rooms/<방 열쇠>/people/<사람>          {nick}
//   rooms/<방 열쇠>/days/<사람>_<날짜>      그날 기록
//   rooms/<방 열쇠>/talk/<id>             {uid, to, day, text, at}
// 방 열쇠는 초대 링크의 # 뒤에 있다. 규칙 원본은 공개 레포에 두지 않는다(열쇠가 들어 있음).
const V = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const LS = { get(k) { try { return localStorage.getItem('haru-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('haru-' + k, v); return true; } catch { return false; } } };
const KEY = /[a-z2-7]{24}/, newCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghijklmnopqrstuvwxyz234567'[x & 31]).join('');
let F, A, db, auth, stops = [], lim = 100, tries = 0, wait = 0; // 거부되면 몇 번 다시 해 본 뒤에 링크가 틀렸다고 알린다
export const Store = {
  me: null, canWrite: false, people: {}, days: {}, talk: {}, older: {}, more: false, room: null, code: null,
  findRoom(s) { const m = String(s).match(/#?([a-z2-7]{24})$/); return m ? m[1] : null; },
  pickRoom() { const r = this.findRoom(location.hash) || LS.get('room'); if (!r) return false; this.room = r; LS.set('room', r); if (location.hash !== '#' + r) history.replaceState(history.state, '', '#' + r); return true; },
  link() { return location.origin + location.pathname + '#' + this.room; },
  async open(changed, failed) {
    if (!window.FB) return failed('none');
    try {
      const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map(x => import(V + x + '.js'))); A = a; F = f;
      const it = app.initializeApp(window.FB); auth = A.getAuth(it);
      db = F.initializeFirestore(it, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
      if (window.FB_EMU) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
      await auth.authStateReady(); this.code = LS.get('code');
      if (!auth.currentUser) { if (this.code) await this._in(this.code); else { const c = newCode(); await A.createUserWithEmailAndPassword(auth, this._mail(c), c); this.code = c; LS.set('code', c); } }
      this.me = auth.currentUser.uid; this.canWrite = true;
    } catch (e) { console.error(e); return failed('login'); }
    this._watch(changed, failed);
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
  _w(p) { return Promise.race([p.then(() => 'ok'), new Promise(r => setTimeout(r, navigator.onLine ? 8000 : 300, 'later'))]); },
  setNick(nick) { return this._w(F.setDoc(F.doc(this._col('people'), this.me), { nick })); },
  saveDay(day, body) { delete this.older[day]; return this._w(F.setDoc(F.doc(this._col('days'), this.me + '_' + day), { ...body, day, uid: this.me })); },
  say(to, day, text) { return this._w(F.setDoc(F.doc(this._col('talk')), { uid: this.me, to, day, text, at: Date.now() })); },
  delDay(uid, day) { delete this.older[day]; return this._w(F.deleteDoc(F.doc(this._col('days'), uid + '_' + day))); },
  delTalk(uid, id) { return this._w(F.deleteDoc(F.doc(this._col('talk'), id))); }
};
