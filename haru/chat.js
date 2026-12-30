// 대화방 화면. '대화' 탭(room이 빈 값)과 고민마다 생기는 방(room이 고민 id)이 같이 쓴다
import { Store } from './store.js?v=16';
import { $, esc, key, dayName, icon } from './core.js?v=16';
import { pick, strip, frame, lazy } from './pics.js?v=16';
const rows = new Map(), drafts = {}; let room = null, picks = [], sure = '', menu = '', ctx, first = true, hold = null, re = '';
const quotes = new Map(), short = id => id.split('_re_')[0], first20 = m => (m.text || '사진').replace(/\s+/g, ' ').slice(0, 80); // quotes: 화면에 없는 원래 말을 따로 불러온 것
const time = t => { const d = new Date(t), h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
export const linked = s => s.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => i % 2 ? `<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(x)}</a>` : esc(x)).join('');
export const tidy = l => l.filter(m => typeof m.text === 'string' && Number.isFinite(m.at)).sort((a, b) => a.at - b.at);
const put = (el, h) => { if (el._h === h) return false; el._h = h; el.innerHTML = h; return true; };

const drawPicks = () => { $('#picks').innerHTML = strip(picks); $('#picks').hidden = !picks.length; };
const add = async files => { const to = picks; await pick(files, to, 5, ctx.say); if (to === picks) drawPicks(); };
export async function send() { // 누르자마자 칸을 비워 이어서 보낼 수 있게 하고, 실패하면 쓴 것을 되돌린다
  const t = $('#ct'); if (!t.value.trim() && !picks.length || !await ctx.ready()) return;
  const text = t.value.trim(), l = picks.length ? picks : [null], r = room, to = re, tell = ctx.tellTo; if (!text && !l[0]) return;
  t.value = ''; ctx.grow(t); picks = []; drawPicks(); setRe(''); if (matchMedia('(pointer:fine)').matches) t.focus();
  const jobs = l.map((p, i) => Store.chatSend(i ? '' : text, p, r, tell, i ? '' : to)); bottom(); // 글은 첫 사진과 함께 보낸다
  const got = await Promise.allSettled(jobs), bad = l.filter((p, i) => got[i].status === 'rejected');
  if (bad.length) { console.warn(got.find(x => x.reason)?.reason); if (r === room) { if (got[0].status === 'rejected' && !t.value) { t.value = text; ctx.grow(t); if (to) setRe(to); } picks = [...bad.filter(Boolean), ...picks].slice(0, 5); drawPicks(); } ctx.blocked(); }
  else if (got.some(x => x.value === 'later')) ctx.later();
}
const bottom = () => { const l = $('#clist'); l.scrollTop = l.scrollHeight; };
const find = id => ctx?.list.find(m => short(m.id) === id) || quotes.get(id);
export function setRe(id, focus) { // 답장할 말을 고르거나(id) 그만둔다('')
  re = id; const m = id && find(id), b = $('#rebar'); if (!b) return; if (m) ctx.say(''); else re = ''; b.hidden = !m;
  b.innerHTML = m ? `<div><b>${esc(ctx.nickOf(m.uid))}에게 답장</b><p class="sub">${esc(first20(m))}</p></div><button type="button" class="tiny" id="reoff" aria-label="답장 그만두기">${icon('off')}</button>` : ''; if (focus) $('#ct').focus();
}
const quote = id => { // 답장 위에 붙는 원래 말
  const seen = ctx.list.find(m => short(m.id) === id); if (seen) quotes.delete(id); const m = seen || quotes.get(id); if (!m && !quotes.has(id)) { const r = room; quotes.set(id, undefined); Store.msgOf(id, r).then(x => { quotes.set(id, x); if (r === room) drawChat(ctx); }).catch(() => setTimeout(() => quotes.delete(id), 5000)); }
  return m ? `<button type="button" class="qt" data-jump="${esc(id)}" aria-label="${esc(ctx.nickOf(m.uid))}의 말로 가기: ${esc(first20(m))}"><b>${esc(ctx.nickOf(m.uid))}</b><span>${esc(first20(m))}</span></button>` : `<p class="qt">${quotes.get(id) === null ? '지워진 말' : '불러오는 중'}</p>`;
};
async function jump(id) { // 원래 말로 간다. 위에 더 있으면 불러오며 찾는다
  const r = room, el = () => { const m = ctx.list.find(m => short(m.id) === id); return m && rows.get(m.id); }; hold = null;
  for (let i = 0; i < 20 && !el() && ctx.more; i++) { if (!i) ctx.say('이전 대화에서 찾는 중입니다'); Store.moreChat(); await new Promise(f => setTimeout(f, 600)); if (r !== room) return; }
  const e = el(); if (!e) return ctx.say('원래 말을 찾지 못했습니다'); ctx.say(''); e.scrollIntoView({ block: 'center' }); e.dataset.lit = 1; setTimeout(() => { delete e.dataset.lit; }, 1600);
}
/* 옆으로 밀어서 답장. 왼쪽이든 오른쪽이든 된다 */
let sw = null; const FAR = 56;
function swipe(L) {
  const end = go => { if (!sw) return; const { el, id, x, on } = sw; sw = null; el.style.transform = ''; el.classList.remove('sw', 'far'); if (go && on && Math.abs(x) >= FAR) setRe(id, true); };
  L.addEventListener('touchstart', e => { end(); const el = e.target.closest('.msg'), t = e.touches[0]; if (e.touches.length > 1 || !el || t.clientX < 20 || t.clientX > innerWidth - 20) return; const id = [...rows].find(r => r[1] === el)?.[0]; sw = { el, id: short(id), sx: t.clientX, sy: t.clientY, x: 0, on: false }; }, { passive: true }); // 화면 끝은 휴대폰의 뒤로 가기에 남겨 둔다
  L.addEventListener('touchmove', e => {
    if (!sw) return; const t = e.touches[0], x = t.clientX - sw.sx, y = t.clientY - sw.sy; if (e.touches.length > 1) return end();
    if (!sw.on) { if (Math.abs(y) > 10 && Math.abs(y) >= Math.abs(x)) return end(); if (Math.abs(x) < 10) return; sw.on = true; sw.el.classList.add('sw'); }
    if (e.cancelable) e.preventDefault(); const was = Math.abs(sw.x) >= FAR; sw.x = Math.max(-76, Math.min(76, x)); const far = Math.abs(sw.x) >= FAR; sw.el.style.transform = `translateX(${sw.x}px)`; sw.el.dataset.side = x < 0 ? 'r' : 'l'; sw.el.classList.toggle('far', far); if (far && !was) navigator.vibrate?.(8);
  }, { passive: false });
  L.addEventListener('touchend', () => end(true)); L.addEventListener('touchcancel', () => end());
}
export function enterRoom(r) { // 방을 바꾸면 화면을 비우고, 쓰던 글은 방마다 따로 남긴다
  if (r !== room) { const t = $('#ct'); if (t) { drafts[room] = t.value; t.value = drafts[r] || ''; } room = r; rows.clear(); $('#crows')?.replaceChildren(); picks = []; quotes.clear(); if (t) { setRe(''); drawPicks(); ctx?.grow(t); } hold = null; }
  first = true;
}
const when = (m, r, hush) => { const t = hush && !r ? '' : `<span class="sub">${time(m.at)}</span>`; return !r ? t : r.length ? `<button type="button" class="rd" data-readers="${esc(r.map(ctx.nickOf).join(', '))}"><b>읽음 ${r.length}</b>${t}</button>` : `<span class="rd"><span class="sub">안 읽음</span>${t}</span>`; };
// c: live, list, more, down, top(위에 붙일 글), empty, hint와 화면 도우미들
export function drawChat(c) {
  ctx = c; const root = $('#chat');
  if (!root.firstChild) {
    root.innerHTML = `<div id="chead"></div><div id="clist" tabindex="0" aria-label="대화 내용"><div id="ctop"></div><button type="button" class="btn line" id="cmore" hidden>이전 대화 보기</button><p id="cnone" class="sub"></p><div id="crows" role="log"></div></div>
      <form id="cf"><div id="rebar" hidden></div><div id="picks" class="strip" hidden></div><div class="row nowrap"><label class="file" title="사진 넣기"><span class="hide">사진</span>${icon('photo')}<input type="file" id="cp" accept="image/*" multiple></label><textarea id="ct" rows="1" maxlength="1000"></textarea><button class="btn" id="cs">보내기</button></div></form>`;
    $('#ct').value = drafts[room] || '';
    $('#cp').onchange = async e => { await add(e.target.files); e.target.value = ''; };
    $('#ct').oninput = e => ctx.grow(e.target);
    $('#ct').onpaste = e => { if (e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } };
    for (const e of ['wheel', 'touchmove', 'keydown']) $('#clist').addEventListener(e, () => { hold = null; }, { passive: true });
    swipe($('#clist')); $('#ct').addEventListener('keydown', e => { if (e.key === 'Escape' && re) setRe(''); });
    $('#cs').onpointerdown = e => e.preventDefault(); // 휴대폰 자판이 내려가지 않게
  }
  $('#ct').placeholder = c.hint; $('#ct').setAttribute('aria-label', c.hint); put($('#chead'), c.head); put($('#ctop'), c.top);
  const list = c.list, L = $('#clist'), near = first || L.scrollHeight - L.scrollTop - L.clientHeight < 120, edge = L.getBoundingClientRect().top;
  const keep = hold && hold.until > Date.now() && hold.el.isConnected ? hold : null, seat = keep ? keep.el : near ? null : [...L.querySelectorAll('.msg')].find(e => e.getBoundingClientRect().bottom > edge), y0 = keep ? keep.y : seat?.getBoundingClientRect().top; // 보던 첫 메시지
  $('#cmore').hidden = !c.more; $('#cnone').hidden = !!list.length; $('#cnone').textContent = c.down ? '대화를 불러오지 못했습니다. 앱을 껐다 켜 주세요.' : c.live ? c.empty : '대화를 불러오는 중입니다.';
  const want = [], keys = new Set(); let day = '', prev = null;
  const row = (k, cls) => { let el = rows.get(k); if (!el) { el = document.createElement('div'); rows.set(k, el); } el.className = cls; keys.add(k); want.push(el); return el; };
  // 읽은 사람 수가 달라지는 자리의 마지막 말에만 적는다. 그 위의 말은 같은 사람들이 모두 읽은 것이다
  const mark = new Map(); let was = -1; for (const m of [...list].reverse()) if (m.uid === Store.me) { const r = c.readers(m); if (!r) break; if (r.length !== was) { was = r.length; mark.set(m.id, r); } }
  for (const [i, m] of list.entries()) {
    const d = key(new Date(m.at)); if (d !== day) { day = d; prev = null; put(row('d' + d, 'cday'), `<span>${dayName(d)}</span>`); }
    const mine = m.uid === Store.me, more = prev && prev.uid === m.uid && m.at - prev.at < 3e5, nx = list[i + 1], hush = nx && nx.uid === m.uid && nx.at - m.at < 3e5 && time(nx.at) === time(m.at) && key(new Date(nx.at)) === d; prev = m; // 같은 분에 이어 쓴 말은 마지막에만 시각을 적는다
    const el = row(m.id, `msg${mine ? ' mine' : ''}${more ? ' more' : ''}`), who = c.nickOf(m.uid);
    if (!el.firstChild) el.innerHTML = `<b class="mn"></b><div class="mw"><div class="qs"></div>${typeof m.pic === 'string' && m.pic ? frame({ id: m.pic, w: m.w, h: m.h }, who) : ''}<div class="mb"></div></div><div class="mf"></div><i class="sic" aria-hidden="true">${icon('back')}</i>`;
    $('.mn', el).textContent = more || mine ? '' : who; const to = m.id.split('_re_')[1]; put($('.qs', el), to ? quote(to) : ''); const b = $('.mb', el); b.hidden = !m.text; put(b, linked(m.text.slice(0, 1000)));
    put($('.mf', el), `${c.heart('c' + m.id, m.uid, m.uid, d, true)}${!mine ? '' : menu === m.id ? `<button type="button" class="text" data-cdel="${esc(m.id)}">${sure === m.id ? '정말 지우기' : '지우기'}</button>` : `<button type="button" class="tiny" data-cmenu="${esc(m.id)}" aria-label="내가 보낸 말 지우기 열기">${icon('more')}</button>`}<button type="button" class="tiny rp" data-reply="${esc(short(m.id))}" aria-label="답장하기" title="답장하기">${icon('back')}</button>${when(m, mark.get(m.id), hush)}`);
  }
  for (const [k, el] of rows) if (!keys.has(k)) { el.remove(); rows.delete(k); }
  const R = $('#crows'); want.forEach((el, i) => { if (R.children[i] !== el) R.insertBefore(el, R.children[i] || null); }); lazy(R);
  if (near && !keep) { if (first && room) L.scrollTop = 0; else bottom(); if (list.length) { if (first && room && list.at(-1).at > c.seen) bottom(); first = false; } } else if (seat?.isConnected) L.scrollTop += seat.getBoundingClientRect().top - y0; // 이전 대화를 붙여도 보던 자리를 지킨다
  if (list.length && matchMedia('(pointer:coarse)').matches) try { if (!localStorage.getItem('haru-swipe')) { localStorage.setItem('haru-swipe', 1); c.say('메시지를 옆으로 밀면 답장할 수 있습니다'); } } catch {}
}
export async function chatClick(b, d) {
  if (b.id === 'cmore') { const el = $('#crows .msg'); if (el) hold = { el, y: el.getBoundingClientRect().top, until: Date.now() + 4000 }; Store.moreChat(); } // 나눠서 도착해도 보던 메시지를 붙잡아 둔다
  else if (d.reply) setRe(d.reply, true);
  else if (d.readers) ctx.say(`읽은 사람: ${d.readers}`);
  else if (d.jump) jump(d.jump);
  else if (b.id === 'reoff') { setRe(''); $('#ct').focus(); }
  else if (d.cmenu) { menu = d.cmenu; drawChat(ctx); $(`[data-cdel="${d.cmenu}"]`)?.focus({ preventScroll: true }); setTimeout(() => { if (menu === d.cmenu && sure !== d.cmenu) { menu = ''; drawChat(ctx); } }, 5000); }
  else if (d.unpick) { picks = picks.filter((x, i) => i !== +d.unpick); drawPicks(); }
  else if (d.cdel) { if (sure !== d.cdel) { sure = d.cdel; drawChat(ctx); setTimeout(() => { if (sure === d.cdel) { sure = menu = ''; drawChat(ctx); } }, 4000); return; } sure = ''; try { await Store.chatDel(d.cdel, room); } catch { ctx.blocked(); } }
}
