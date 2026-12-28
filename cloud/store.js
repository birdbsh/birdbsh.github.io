// 저장: 이 브라우저(localStorage)에 먼저 쓰고, 로그인한 화면이면 개인 저장소(db)에도 맞춘다.
const Store = (() => {
  const K = 'cloud-study-v1', subs = [];
  let s = { prog: {}, obs: {}, gone: [] }, db = null, base = '', busy = false, again = false, status = '이 기기에만 저장됩니다.';
  try { s = Object.assign(s, JSON.parse(localStorage.getItem(K) || '{}')); } catch {}
  const local = () => { try { localStorage.setItem(K, JSON.stringify(s)); } catch { status = '이 브라우저에서는 저장이 막혀 있어 닫으면 사라집니다.'; } };
  const tell = () => subs.forEach(f => f());
  const newer = (a, b) => { const o = { ...a }; for (const k in b) if (!o[k] || (b[k].t || 0) > (o[k].t || 0)) o[k] = b[k]; return o; };
  async function push() {
    if (!db) return; if (busy) { again = true; return; } busy = true;
    try { await db.doc(base + '/progress').set({ items: s.prog }); status = '내 계정에 저장됩니다. 다른 기기에서도 이어집니다.'; }
    catch { status = '계정 저장에 실패해 이 기기에만 저장했습니다.'; }
    busy = false; if (again) { again = false; push(); } else tell();
  }
  const sendObs = async o => { try { await db.doc(base + '/lists/obs/' + o.id).set(o); s.obs[o.id] && (s.obs[o.id].sent = 1); local(); } catch { status = '계정 저장에 실패해 이 기기에만 저장했습니다.'; tell(); } };
  async function dropObs(id) { try { await db.doc(base + '/lists/obs/' + id).delete(); s.gone = s.gone.filter(x => x !== id); local(); } catch {} }
  (async () => {
    try {
      const [d, u] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
      const id = d && u && await u.id(); if (!id) return;
      const b = 'data/users/' + id, snap = await d.doc(b + '/progress').get();
      if (!snap.exists && snap.metadata?.fromCache) return;
      if (snap.exists) s.prog = newer(s.prog, snap.data().items || {});
      db = d; base = b; local(); push();
      s.gone.forEach(dropObs);
      Object.values(s.obs).filter(o => !o.sent).forEach(sendObs);
      d.collection(b + '/lists/obs').onSnapshot(q => {
        const got = {}; q.docs.forEach(x => { const o = x.data(); if (o.id && !s.gone.includes(o.id)) got[o.id] = { ...o, sent: 1 }; });
        if (!q.metadata?.fromCache) for (const k in s.obs) if (s.obs[k].sent && !got[k]) delete s.obs[k];
        Object.assign(s.obs, got); local(); tell();
      }, () => {});
    } catch {}
  })();
  return {
    get prog() { return s.prog; }, get status() { return status; },
    obs: () => Object.values(s.obs).sort((a, b) => a.at < b.at ? 1 : -1),
    mark(id, v) { s.prog[id] = { ...v, t: Date.now() }; local(); push(); },
    add(o) { s.gone = s.gone.filter(x => x !== o.id); s.obs[o.id] = { ...o, sent: 0 }; local(); if (db) sendObs(o); tell(); },
    del(id) { delete s.obs[id]; s.gone.push(id); local(); if (db) dropObs(id); tell(); },
    on(f) { subs.push(f); },
  };
})();
