// 대화: 기록과 상관없이 자유롭게 주고받는 방. 사진도 보낸다
import { Store } from './store.js?v=10';
import { $, esc, key, nice } from './core.js?v=10';
const rows = new Map(), picks = []; let sure = '', ctx, first = true, busy = false, seenPic, hold = null;
const time = t => { const d = new Date(t), h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
const linked = s => s.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => i % 2 ? `<a href="${esc(x)}" target="_blank" rel="noopener noreferrer">${esc(x)}</a>` : esc(x)).join('');
export const messages = () => Store.chat.filter(m => typeof m.text === 'string' && Number.isFinite(m.at)).sort((a, b) => a.at - b.at);

/* 사진: 긴 변 1280px, 400KB 아래의 JPEG로 줄인다. 다시 그리므로 촬영 위치 같은 숨은 정보도 빠진다 */
async function shrink(file) {
  const im = await createImageBitmap(file, { imageOrientation: 'from-image' }); let side = 1280, q = .82;
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, side / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size < 4e5) return { data: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height, url: URL.createObjectURL(b) };
    if (q > .6) q -= .12; else side *= .8;
  }
  throw Error('사진이 너무 큼');
}
function drawPicks() { $('#picks').innerHTML = picks.map((p, i) => `<div><img src="${p.url}" alt="보낼 사진 ${i + 1}"><button type="button" class="text" data-unpick="${i}" aria-label="사진 ${i + 1} 빼기">빼기</button></div>`).join(''); $('#picks').hidden = !picks.length; }
export async function addPics(files) {
  const l = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)); if (!l.length) return;
  if (picks.length + l.length > 5) ctx.say('사진은 한 번에 5장까지 보낼 수 있습니다');
  for (const f of l.slice(0, 5 - picks.length)) try { picks.push(await shrink(f)); } catch { ctx.say('이 사진은 열 수 없습니다. JPG나 PNG로 바꿔서 보내 주세요'); }
  drawPicks();
}
export async function send() {
  const t = $('#ct'), text = t.value.trim(); if (busy || !text && !picks.length) return; busy = true; $('#cs').disabled = true;
  try {
    if (await ctx.ready()) {
      const l = picks.length ? [...picks] : [null]; let late = false; // 글은 첫 사진과 함께 보낸다
      for (const [i, p] of l.entries()) { if (await Store.chatSend(i ? '' : text, p) === 'later') late = true; if (!i) { t.value = ''; ctx.grow(t); } if (p) picks.splice(picks.indexOf(p), 1); }
      if (late) ctx.later(); drawPicks(); bottom();
    }
  } catch (e) { console.warn(e); drawPicks(); ctx.blocked(); }
  busy = false; $('#cs').disabled = false; if (matchMedia('(pointer:fine)').matches) t.focus();
}
const bottom = () => { const l = $('#clist'); l.scrollTop = l.scrollHeight; };
const seePic = el => { // 화면에 들어올 때 내려받는다
  seenPic ||= new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; seenPic.unobserve(e.target); const b = e.target; try { const u = await Store.pic(b.dataset.pic); if (u) b.innerHTML = `<img src="${u}" alt="${esc(b.dataset.by)}님이 보낸 사진">`; else b.textContent = '지워진 사진'; } catch { b.textContent = '사진을 불러오지 못했습니다'; setTimeout(() => b.isConnected && seenPic.observe(b), 5000); } }), { root: $('#clist'), rootMargin: '400px' });
  seenPic.observe(el);
};

export function drawChat(c) {
  ctx = c; const root = $('#chat');
  if (!root.firstChild) {
    root.innerHTML = `<h1 class="hide">대화</h1><div id="clist" tabindex="0" aria-label="대화 내용"><button type="button" class="btn line" id="cmore" hidden>이전 대화 보기</button><p id="cnone" class="sub"></p><div id="crows" role="log"></div></div>
      <form id="cf"><div id="picks" hidden></div><div class="row nowrap"><label class="btn line" id="cpl"><span>사진</span><input type="file" id="cp" accept="image/*" multiple></label><textarea id="ct" rows="1" maxlength="1000" aria-label="대화 쓰기" placeholder="편하게 말하세요"></textarea><button class="btn" id="cs">보내기</button></div></form>`;
    $('#cp').onchange = async e => { await addPics(e.target.files); e.target.value = ''; };
    $('#ct').oninput = e => ctx.grow(e.target);
    $('#ct').onpaste = e => { if (e.clipboardData.files.length) { e.preventDefault(); addPics(e.clipboardData.files); } };
    for (const e of ['wheel', 'touchmove', 'keydown']) $('#clist').addEventListener(e, () => { hold = null; }, { passive: true });
    $('#cs').onpointerdown = e => e.preventDefault(); // 휴대폰 자판이 내려가지 않게
  }
  const list = messages(), L = $('#clist'), near = first || L.scrollHeight - L.scrollTop - L.clientHeight < 120, edge = L.getBoundingClientRect().top, keep = hold && hold.until > Date.now() && hold.el.isConnected ? hold : null, seat = keep ? keep.el : near ? null : [...L.querySelectorAll('.msg')].find(e => e.getBoundingClientRect().bottom > edge), y0 = keep ? keep.y : seat?.getBoundingClientRect().top; // 보던 첫 메시지
  $('#cmore').hidden = !Store.chatMore; $('#cnone').hidden = !!list.length; $('#cnone').textContent = Store.chatDown ? '대화를 불러오지 못했습니다. 앱을 껐다 켜 주세요.' : c.live ? '아직 대화가 없습니다. 먼저 말을 걸어 보세요.' : '대화를 불러오는 중입니다.';
  const want = [], keys = new Set(); let day = '', prev = null;
  const row = (k, cls) => { let el = rows.get(k); if (!el) { el = document.createElement('div'); rows.set(k, el); } el.className = cls; keys.add(k); want.push(el); return el; };
  const put = (el, h) => { if (el._h === h) return; el._h = h; el.innerHTML = h; };
  for (const m of list) {
    const d = key(new Date(m.at)); if (d !== day) { day = d; prev = null; put(row('d' + d, 'cday'), `<span>${nice(d)}</span>`); }
    const mine = m.uid === Store.me, more = prev && prev.uid === m.uid && m.at - prev.at < 3e5; prev = m;
    const el = row(m.id, `msg${mine ? ' mine' : ''}${more ? ' more' : ''}`), who = c.nickOf(m.uid), w = +m.w || 4, h = +m.h || 3;
    if (!el.firstChild) { el.innerHTML = '<b class="mn"></b><div class="mb"></div><div class="mf row"></div>'; if (typeof m.pic === 'string' && m.pic) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pic'; b.dataset.pic = m.pic; b.dataset.by = who; b.setAttribute('aria-label', `${who}님이 보낸 사진 크게 보기`); b.style.aspectRatio = `${w}/${h}`; b.style.width = `min(100%,${Math.round(Math.min(280, 320 * w / h))}px)`; el.insertBefore(b, el.children[1]); el._pic = b; } }
    el.children[0].textContent = more || mine ? '' : who; const b = $('.mb', el); b.hidden = !m.text; put(b, linked(m.text.slice(0, 1000)));
    put($('.mf', el), `<span class="sub">${time(m.at)}</span>${c.heart('c' + m.id, m.uid, m.uid, d)}${mine ? `<button type="button" class="text" data-cdel="${m.id}">${sure === m.id ? '정말 지우기' : '지우기'}</button>` : ''}`);
  }
  for (const [k, el] of rows) if (!keys.has(k)) { el.remove(); rows.delete(k); }
  const R = $('#crows'); want.forEach((el, i) => { if (R.children[i] !== el) R.insertBefore(el, R.children[i] || null); if (el._pic) { seePic(el._pic); el._pic = null; } });
  if (near && !keep) { bottom(); if (list.length) first = false; } else if (seat?.isConnected) L.scrollTop += seat.getBoundingClientRect().top - y0; // 이전 대화를 붙여도 보던 자리를 지킨다
}
export async function chatClick(b, d) { // 이 화면의 단추면 true
  if (b.id === 'cmore') { const el = $('#crows .msg'); if (el) hold = { el, y: el.getBoundingClientRect().top, until: Date.now() + 4000 }; Store.moreChat(); } // 나눠서 도착해도 보던 메시지를 붙잡아 둔다
  else if (d.unpick) { picks.splice(d.unpick, 1); drawPicks(); }
  else if (d.cdel) { if (sure !== d.cdel) { sure = d.cdel; drawChat(ctx); setTimeout(() => { if (sure === d.cdel) { sure = ''; drawChat(ctx); } }, 4000); return true; } sure = ''; try { await Store.chatDel(d.cdel); } catch { ctx.blocked(); } }
  else if (d.pic) { const u = await Store.pic(d.pic).catch(() => null); if (!u) return true; $('#pvi').src = u; $('#pvi').alt = `${d.by}님이 보낸 사진`; $('#pvs').href = u; $('#pv').showModal(); }
  else return false; return true;
}
export const chatShown = () => { first = true; };
