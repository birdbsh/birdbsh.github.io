// 대화방 화면. '대화' 탭(room이 빈 값)과 고민마다 생기는 방(room이 고민 id)이 같이 쓴다
import { Store } from './store.js?v=11';
import { $, esc, key, dayName, icon } from './core.js?v=11';
import { pick, strip, frame, lazy } from './pics.js?v=11';
const rows = new Map(), drafts = {}; let room = null, picks = [], sure = '', menu = '', ctx, first = true, busy = false, hold = null;
const time = t => { const d = new Date(t), h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
export const linked = s => s.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => i % 2 ? `<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(x)}</a>` : esc(x)).join('');
export const tidy = l => l.filter(m => typeof m.text === 'string' && Number.isFinite(m.at)).sort((a, b) => a.at - b.at);
const put = (el, h) => { if (el._h === h) return false; el._h = h; el.innerHTML = h; return true; };

const drawPicks = () => { $('#picks').innerHTML = strip(picks); $('#picks').hidden = !picks.length; };
const add = async files => { const to = picks; await pick(files, to, 5, ctx.say); if (to === picks) drawPicks(); };
export async function send() {
  const t = $('#ct'), text = t.value.trim(), r = room; if (busy || !text && !picks.length) return; busy = true; $('#cs').disabled = true;
  try {
    if (await ctx.ready()) {
      const l = picks.length ? [...picks] : [null]; let late = false; // 글은 첫 사진과 함께 보낸다
      for (const [i, p] of l.entries()) { if (await Store.chatSend(i ? '' : text, p, r, ctx.tellTo) === 'later') late = true; if (!i && r === room) { t.value = ''; ctx.grow(t); } if (p) picks = picks.filter(x => x !== p); }
      if (late) ctx.later(); if (r === room) { drawPicks(); bottom(); }
    }
  } catch (e) { console.warn(e); drawPicks(); ctx.blocked(); }
  busy = false; $('#cs').disabled = false; if (matchMedia('(pointer:fine)').matches) t.focus();
}
const bottom = () => { const l = $('#clist'); l.scrollTop = l.scrollHeight; };
export function enterRoom(r) { // 방을 바꾸면 화면을 비우고, 쓰던 글은 방마다 따로 남긴다
  if (r !== room) { const t = $('#ct'); if (t) { drafts[room] = t.value; t.value = drafts[r] || ''; } room = r; rows.clear(); $('#crows')?.replaceChildren(); picks = []; if (t) { drawPicks(); ctx?.grow(t); } hold = null; }
  first = true;
}
// c: live, list, more, down, top(위에 붙일 글), empty, hint와 화면 도우미들
export function drawChat(c) {
  ctx = c; const root = $('#chat');
  if (!root.firstChild) {
    root.innerHTML = `<div id="chead"></div><div id="clist" tabindex="0" aria-label="대화 내용"><div id="ctop"></div><button type="button" class="btn line" id="cmore" hidden>이전 대화 보기</button><p id="cnone" class="sub"></p><div id="crows" role="log"></div></div>
      <form id="cf"><div id="picks" class="strip" hidden></div><div class="row nowrap"><label class="file" title="사진 넣기"><span class="hide">사진</span>${icon('photo')}<input type="file" id="cp" accept="image/*" multiple></label><textarea id="ct" rows="1" maxlength="1000"></textarea><button class="btn" id="cs">보내기</button></div></form>`;
    $('#ct').value = drafts[room] || '';
    $('#cp').onchange = async e => { await add(e.target.files); e.target.value = ''; };
    $('#ct').oninput = e => ctx.grow(e.target);
    $('#ct').onpaste = e => { if (e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } };
    for (const e of ['wheel', 'touchmove', 'keydown']) $('#clist').addEventListener(e, () => { hold = null; }, { passive: true });
    $('#cs').onpointerdown = e => e.preventDefault(); // 휴대폰 자판이 내려가지 않게
  }
  $('#ct').placeholder = c.hint; $('#ct').setAttribute('aria-label', c.hint); put($('#chead'), c.head); put($('#ctop'), c.top);
  const list = c.list, L = $('#clist'), near = first || L.scrollHeight - L.scrollTop - L.clientHeight < 120, edge = L.getBoundingClientRect().top;
  const keep = hold && hold.until > Date.now() && hold.el.isConnected ? hold : null, seat = keep ? keep.el : near ? null : [...L.querySelectorAll('.msg')].find(e => e.getBoundingClientRect().bottom > edge), y0 = keep ? keep.y : seat?.getBoundingClientRect().top; // 보던 첫 메시지
  $('#cmore').hidden = !c.more; $('#cnone').hidden = !!list.length; $('#cnone').textContent = c.down ? '대화를 불러오지 못했습니다. 앱을 껐다 켜 주세요.' : c.live ? c.empty : '대화를 불러오는 중입니다.';
  const want = [], keys = new Set(); let day = '', prev = null;
  const row = (k, cls) => { let el = rows.get(k); if (!el) { el = document.createElement('div'); rows.set(k, el); } el.className = cls; keys.add(k); want.push(el); return el; };
  for (const [i, m] of list.entries()) {
    const d = key(new Date(m.at)); if (d !== day) { day = d; prev = null; put(row('d' + d, 'cday'), `<span>${dayName(d)}</span>`); }
    const mine = m.uid === Store.me, more = prev && prev.uid === m.uid && m.at - prev.at < 3e5, nx = list[i + 1], hush = nx && nx.uid === m.uid && nx.at - m.at < 3e5 && time(nx.at) === time(m.at) && key(new Date(nx.at)) === d; prev = m; // 같은 분에 이어 쓴 말은 마지막에만 시각을 적는다
    const el = row(m.id, `msg${mine ? ' mine' : ''}${more ? ' more' : ''}`), who = c.nickOf(m.uid);
    if (!el.firstChild) el.innerHTML = `<b class="mn"></b><div class="mw">${typeof m.pic === 'string' && m.pic ? frame({ id: m.pic, w: m.w, h: m.h }, who) : ''}<div class="mb"></div></div><div class="mf"></div>`;
    $('.mn', el).textContent = more || mine ? '' : who; const b = $('.mb', el); b.hidden = !m.text; put(b, linked(m.text.slice(0, 1000)));
    put($('.mf', el), `${c.heart('c' + m.id, m.uid, m.uid, d, true)}${!mine ? '' : menu === m.id ? `<button type="button" class="text" data-cdel="${esc(m.id)}">${sure === m.id ? '정말 지우기' : '지우기'}</button>` : `<button type="button" class="tiny" data-cmenu="${esc(m.id)}" aria-label="내가 보낸 말 지우기 열기">${icon('more')}</button>`}${hush ? '' : `<span class="sub">${time(m.at)}</span>`}`);
  }
  for (const [k, el] of rows) if (!keys.has(k)) { el.remove(); rows.delete(k); }
  const R = $('#crows'); want.forEach((el, i) => { if (R.children[i] !== el) R.insertBefore(el, R.children[i] || null); }); lazy(R);
  if (near && !keep) { if (first && room) L.scrollTop = 0; else bottom(); if (list.length) { if (first && room && list.at(-1).at > c.seen) bottom(); first = false; } } else if (seat?.isConnected) L.scrollTop += seat.getBoundingClientRect().top - y0; // 이전 대화를 붙여도 보던 자리를 지킨다
}
export async function chatClick(b, d) {
  if (b.id === 'cmore') { const el = $('#crows .msg'); if (el) hold = { el, y: el.getBoundingClientRect().top, until: Date.now() + 4000 }; Store.moreChat(); } // 나눠서 도착해도 보던 메시지를 붙잡아 둔다
  else if (d.cmenu) { menu = d.cmenu; drawChat(ctx); $(`[data-cdel="${d.cmenu}"]`)?.focus({ preventScroll: true }); setTimeout(() => { if (menu === d.cmenu && sure !== d.cmenu) { menu = ''; drawChat(ctx); } }, 5000); }
  else if (d.unpick) { picks = picks.filter((x, i) => i !== +d.unpick); drawPicks(); }
  else if (d.cdel) { if (sure !== d.cdel) { sure = d.cdel; drawChat(ctx); setTimeout(() => { if (sure === d.cdel) { sure = menu = ''; drawChat(ctx); } }, 4000); return; } sure = ''; try { await Store.chatDel(d.cdel, room); } catch { ctx.blocked(); } }
}
