import { Store } from './store.js?v=11';
import { $, $$, esc, MOOD, ENERGY, STRESS, FEELS, BODIES, FEEL, pack, HOW, key, today, move, local, nice, dayName, icon, isDate, word, str, clean, filled, state, round, tile, tell } from './core.js?v=11';
import { drawChat, chatClick, enterRoom, send, tidy } from './chat.js?v=11';
import { pick, strip, frame, lazy, big } from './pics.js?v=11';
import { drawStats, statsClick, statsWho } from './stats.js?v=11';
const clock = t => { const d = new Date(t), h = d.getHours(); return `${key(d) === today() ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 `}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
const say = m => { $('#say').textContent = m; clearTimeout(say.t); say.t = setTimeout(() => $('#say').textContent = '', m.length > 80 ? 20000 : 3500); };
const disk = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const nickOf = id => str(Store.people[id]?.nick, 12) || '이름 없음';
const posts = () => Object.entries(Store.days).flatMap(([uid, a]) => a.filter(p => isDate(p.id)).map(p => ({ ...clean(p), uid, day: p.id }))).filter(filled);
const LIKE = '\u2665공감:', isLike = t => t.startsWith(LIKE), allTalk = () => { const m = new Map(); for (const t of [...Object.values(Store.extra), ...Object.values(Store.talk).flat()]) m.set(t.id, t); return [...m.values()].filter(t => typeof t.text === 'string' && Number.isFinite(t.at)).map(t => ({ uid: t.uid, id: t.id, to: t.to, day: t.day, at: t.at, text: t.text.slice(0, 1000) })).sort((a, b) => a.at - b.at); }, talks = () => allTalk().filter(t => !isLike(t.text));
// 공감: 대상마다 누른 사람 모음. 대상은 기록(d사람_날짜)이나 말(t아이디)
const likes = () => { const o = {}; for (const t of allTalk()) if (isLike(t.text)) (o[t.text.slice(LIKE.length)] ||= new Set()).add(t.uid); return o; };


/* ── 화면 이동: at = {v: 화면, id: 고민 방, uid·day: 일기} ── */
const TAB = { diary: 'diary', write: 'diary', day: 'diary', stat: 'diary', worry: 'worry', room: 'worry', chat: 'chat' };
const parse = s => { const m = String(s).match(/^room-(\w{1,40})$/); return m ? { v: 'room', id: m[1] } : { v: ['chat', 'worry'].includes(s) ? s : 'diary' }; }; // 알림이 여는 화면
let at = { v: 'diary' }, live = false;
const show = top => {
  const v = at.v, on = !!Store.name, talky = v === 'chat' || v === 'room'; document.body.classList.toggle('chatting', on && talky); document.body.classList.toggle('inner', on && ['write', 'day', 'stat', 'room'].includes(v));
  for (const x of ['diary', 'write', 'day', 'stat', 'worry']) $('#' + x).hidden = !on || x !== v; $('#chat').hidden = !on || !talky; $('#who').hidden = on; $('nav').hidden = $('#setup').hidden = !on;
  $$('nav [data-view]').forEach(a => a.dataset.view === TAB[v] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (!on) return;
  if (v === 'room') { if (Store.msgsOf !== at.id) seenIn = rseen[at.id] || 0; Store.openRoom(at.id); } else if (Store.msgsOf) Store.closeRoom(); if (talky) enterRoom(v === 'room' ? at.id : null);
  if (v === 'write') drawWrite(); render(); if (top) scrollTo(0, 0);
};
const to = (s, swap) => { const n = typeof s === 'string' ? parse(s) : s; if (JSON.stringify(n) !== JSON.stringify(at) || swap) { at = n; swap ? history.replaceState({ ...n, inside: history.state?.inside }, '') : history.pushState({ ...n, inside: 1 }, ''); } show(true); };
const back = () => history.state?.inside ? history.back() : to(TAB[at.v], true);
const settle = s => { at = s && TAB[s.v] ? { v: s.v, ...(s.id && { id: s.id }), ...(s.uid && { uid: s.uid }), ...(s.day && { day: s.day }) } : { v: 'diary' }; if (at.v === 'write') { day = at.day || today(); load(); } if (at.v === 'day') old = null; };
addEventListener('popstate', e => { settle(e.state); show(true); if (at.v === 'day') openDay(at.uid, at.day, true); });
const BACK = '<button type="button" class="back" data-back="1" aria-label="뒤로"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500"/></svg></button>';
const render = () => { liked = likes(); const v = at.v; if (v === 'diary') drawDiary(); else if (v === 'day') drawDay(); else if (v === 'worry') drawWorry(); else if (v === 'room' || v === 'chat') drawTalk(); else if (v === 'stat') { clearTimeout(render.t); render.t = setTimeout(() => at.v === 'stat' && drawStats(people(), live && Store.me), live ? 60 : 0); } badges(); };

/* ── 일기 쓰기 ── */
const DK = 'haru-draft-3'; let drafts = disk.get(DK) || {}, day = today(), wipe = false, D, sending = false; const fresh = {}; // fresh: 아직 안 올린 사진(날짜별)
const mine = k => { const p = (Store.days[Store.me] || []).find(p => p.id === k); return p ? clean(p) : Store.older[k] ? clean(Store.older[k]) : null; };
// 예전에 '상황'과 '고민'으로 나눠 적은 글은 고칠 때 본문에 이어 붙인다. 너무 길면 나뉜 채로 둔다
const join = d => { const t = [d.note, ...d.ev.filter(v => v.x.trim()).map(v => v.x + (v.g ? ` (${HOW[v.g - 1]})` : '')), d.worry && '고민: ' + d.worry].filter(Boolean).join('\n\n'); return t.length > 5000 ? d : { ...d, note: t, ev: [], worry: '' }; };
const load = () => { D = join(clean(drafts[day] || mine(day) || {})); };
const keep = () => { drafts[day] = D; disk.set(DK, drafts); btn(); };
const btn = () => { const b = $('#post'); if (!b) return; const up = mine(day), n = fresh[day]?.length; b.disabled = sending || !(filled(D) || n); b.textContent = sending ? '올리는 중' : up ? '고친 일기 올리기' : '일기 올리기'; $('#dst').textContent = n ? '아직 안 올렸습니다. 사진은 올려야 남습니다.' : drafts[day] ? '임시로 저장했습니다. 아직 안 올렸습니다.' : up ? '올린 일기입니다. 고치면 바로 바뀝니다.' : '올리면 초대 링크를 가진 사람 모두에게 보입니다.'; };
const opts = (id, f) => f.map((x, i) => `<button type="button" id="${id}${i + 1}" data-one="${id}" data-v="${i + 1}" aria-pressed="${D[id] === i + 1}">${x}</button>`).join('');
const shapes = (id, t, set) => `<fieldset><legend>${t}</legend><div class="five">${opts(id, set.map((x, i) => `<i class="shape" style="border-radius:${round(i + 1)}"></i>${x}`))}</div></fieldset>`;
const chips = (id, set) => set.map(x => `<button type="button" data-many="${id}" data-x="${esc(x)}" aria-pressed="${D[id].includes(x)}">${esc(x)}</button>`).join('');
// 분류를 고르면 그 안의 낱말만 보여 준다. 감정은 고른 기분에 맞는 분류를 먼저 연다
const MY = '직접', opened = {}, groups = id => id === 'body' ? BODIES : { ...FEELS, [MY]: own() };
const groupOf = id => opened[id] || (id === 'body' ? '몸 전체' : !D.m ? '신나는' : ['슬픈','불안한','그저 그런','편안한','신나는'][D.m - 1]);
function picker(id) {
  const G = groups(id), g = groupOf(id), o = G[g];
  return `<div class="tabs" role="group" aria-label="${id === 'body' ? '몸' : '감정'} 분류">${Object.entries(G).map(([k, l], i) => { const n = l.filter(x => D[id].includes(x)).length; return `<button type="button" id="${id}g${i}" data-group="${id}" data-g="${k}" aria-pressed="${k === g}">${k}${n ? ` <b aria-label="${n}개 고름">${n}</b>` : ''}</button>`; }).join('')}</div>
  <div class="chips words" role="group" aria-label="${g}">${g === MY && wipe ? o.map((x, i) => `<button type="button" id="dw-${i}" data-drop="${esc(x)}">${esc(x)} 빼기</button>`).join('') : chips(id, o)}</div>
  ${g === MY ? `<form id="ff" class="row nowrap"><input id="nf" maxlength="12" autocomplete="off" aria-label="새 감정 (12자까지)" placeholder="예: 벅참"><button class="btn line">추가</button></form>${o.length ? `<button type="button" class="text" id="wipe">${wipe ? '다 뺐어요' : '목록에서 빼기'}</button>` : ''}` : ''}`;
}
const redraw = id => { const el = $('#pk-' + id); if (!el) return; const f = document.activeElement, k = f?.id, x = f?.dataset?.x; el.innerHTML = picker(id); (k ? document.getElementById(k) : x && $$('[data-x]', el).find(b => b.dataset.x === x))?.focus({ preventScroll: true }); };
// 내가 만든 감정: 이 기기에 적어 둔 것과, 내 지난 기록에 쓴 것을 합친다(기기를 옮겨도 나온다)
const FK = 'haru-feel', own = () => { const o = disk.get(FK) || {}, hide = o.hide || []; return [...new Set([...(o.add || []), ...(Store.days[Store.me] || []).flatMap(p => clean(p).feel), ...D.feel])].filter(x => !FEEL.includes(x) && (!hide.includes(x) || D.feel.includes(x))).slice(0, 40); };
function addFeel(v) { const x = word(v); if (!x) return; if (D.feel.length >= 30) return say('감정은 30개까지 고를 수 있습니다'); const o = disk.get(FK) || {}; if (!FEEL.includes(x)) disk.set(FK, { add: [...new Set([...(o.add || []), x])], hide: (o.hide || []).filter(y => y !== x) }); if (!D.feel.includes(x)) D.feel.push(x); keep(); redraw('feel'); $('#nf').focus(); }
function dropFeel(x) { const o = disk.get(FK) || {}; disk.set(FK, { add: (o.add || []).filter(y => y !== x), hide: [...new Set([...(o.hide || []), x])] }); D.feel = D.feel.filter(y => y !== x); if (!own().length) wipe = false; keep(); redraw('feel'); }

function drawWrite() {
  const o = $('#extra')?.open || false, n = [D.e, D.st, ...D.feel, ...D.body].filter(Boolean).length;
  $('#write').innerHTML = `<div class="wrap narrow"><div class="date">${BACK.replace('aria-label="뒤로"', 'aria-label="닫기"').replace(/ d="[^"]+"/, ' d="M6 6l12 12M18 6 6 18"')}<span class="gap"></span><button type="button" class="step" id="pd" aria-label="하루 전">‹</button><h1>${nice(day)}</h1><button type="button" class="step" id="nd" aria-label="하루 뒤" ${day >= today() ? 'disabled' : ''}>›</button><span class="gap"></span><span class="back"></span></div>
  <textarea id="long" class="paper" maxlength="5000" aria-label="일기" placeholder="오늘 하루를 자유롭게 적어 보세요.">${esc(D.note)}</textarea>
  <div id="wpicks" class="strip" hidden></div><div><label class="file wide">${icon('photo')}<span>사진 넣기</span><input type="file" id="wfile" accept="image/*" multiple></label></div>
  <fieldset><legend>오늘 기분</legend><div class="five">${opts('m', MOOD.map(x => `<i style="background:${x[0]}"></i>${x[1]}`))}</div></fieldset>
  <details id="extra"${o ? ' open' : ''}><summary>감정과 몸 상태도 적기${n ? ` (${n}개 고름)` : ''}</summary><div class="more"><div><h3>감정</h3><div id="pk-feel">${picker('feel')}</div></div>${shapes('e', '에너지', ENERGY)}${shapes('st', '긴장', STRESS)}<div><h3>몸</h3><div id="pk-body">${picker('body')}</div></div></div></details>
  <div class="send"><button type="button" class="btn" id="post"></button><p class="sub" id="dst"></p></div></div>`;
  drawPicks(); btn(); grow($('#long'));
}
const drawPicks = () => { const l = [...D.pics, ...(fresh[day] || [])], el = $('#wpicks'); if (!el) return; el.innerHTML = strip(l); el.hidden = !l.length; lazy(el); };
async function addPics(files) { const k = day, l = fresh[k] ||= []; await pick(files, l, 5 - D.pics.length, say); if (k === day) { drawPicks(); btn(); } }
let aim = ''; // 불러오는 중에 또 누르면 마지막에 고른 날로 간다
async function go(k, swap) {
  aim = k; if (live && !mine(k) && Store.more) try { await Store.fetchDay(k); } catch { aim = ''; return say('그날 일기를 불러오지 못했습니다. 인터넷 연결을 확인하세요'); }
  if (aim !== k) return; aim = ''; day = k; wipe = false; opened.feel = opened.body = ''; load(); to({ v: 'write', day: k }, swap);
}

/* 올리기 */
const later = () => say('인터넷 연결이 느리거나 끊겨 있습니다. 연결되면 자동으로 올라갑니다');
const blocked = () => say('저장하지 못했습니다. 쓸 권한이 있는지, 인터넷이 연결됐는지 확인하세요. 적은 내용은 그대로 있습니다');
let waiting = false;
// 연결 중이면 잠깐 기다렸다가 이어서 한다. 기다리는 동안 또 눌러도 한 번만 한다.
// 새 일기(k)는 서버 것을 한 번 확인한 뒤에만 올린다. 다른 기기에서 쓴 같은 날 일기를 덮어쓰지 않으려는 것이다
const ready = async k => {
  const ok = () => Store.canWrite && (!k || live || !!mine(k)); if (ok()) return true; if (waiting) return false; waiting = true; say('연결하는 중입니다');
  for (let i = 0; i < 50 && !ok() && (navigator.onLine || i < 5); i++) await new Promise(r => setTimeout(r, 200)); waiting = false;
  say(ok() ? '' : k ? '아직 올리지 못했습니다. 쓴 글은 이 기기에 남아 있으니 인터넷이 연결되면 다시 눌러 주세요' : '아직 연결되지 않았습니다. 잠시 뒤 다시 눌러 주세요'); return ok();
};
async function post() {
  if (sending || !await ready(day)) return;
  const k = day, was = mine(k), body = pack(clean(D)), add = fresh[k] || [], drop = (was?.pics || []).map(p => p.id).filter(id => !body.pics.some(p => p.id === id)); body.at = was?.at || Date.now();
  sending = true; btn();
  try { const w = await Store.saveDay(k, body, !was, add, drop); delete drafts[k]; delete fresh[k]; disk.set(DK, drafts); sending = false; load(); if (at.v === 'write') { who = ''; to('diary', true); } w === 'later' ? later() : say('일기를 올렸습니다'); }
  catch (e) { console.warn(e); sending = false; blocked(); } btn();
}

/* ── 일기 모음 ── */
let who = '', max = 20, sure = '', old = null; const cards = new Map(), text = {}, open = new Set(), full = new Set();
const SK = 'haru-hankan-seen'; let seen = disk.get(SK) || 0;
const body = (p, k, whole, n) => { const st = [p.e && `에너지 ${ENERGY[p.e - 1]}`, p.st && `긴장 ${STRESS[p.st - 1]}`, ...p.body].filter(Boolean), long = p.note.length > 350 || p.note.split('\n').length > 10, cut = long && !whole && !full.has(k), mood = [p.m && MOOD[p.m - 1][1], ...p.feel].filter(Boolean).join(', ');
  return `<div class="by">${p.m || state(p) ? `<div class="tile" role="img" aria-label="${tell(p.m, state(p))}">${tile(p.m, state(p))}</div>` : ''}<div><h3>${esc(nickOf(p.uid))}</h3>${mood ? `<p class="sub">${esc(mood)}</p>` : ''}</div></div>
  ${p.note ? `<p class="long${cut ? ' cut' : ''}">${esc(p.note)}</p>${cut ? `<button type="button" class="text" data-full="${esc(k)}">더 읽기</button>` : ''}` : ''}${p.pics.length ? `<div class="shots">${p.pics.map(x => frame(x, nickOf(p.uid))).join('')}</div>` : ''}
  ${p.ev.some(v => v.x) ? `<ul class="done">${p.ev.filter(v => v.x).map(v => `<li class="long">${esc(v.x)}${v.g ? ` <span class="sub">${HOW[v.g - 1]}</span>` : ''}</li>`).join('')}</ul>` : ''}${p.worry ? `<div class="quote"><h4>고민</h4><p class="long">${esc(p.worry)}</p></div>` : ''}${st.length ? `<p class="sub">${st.join(', ')}</p>` : ''}
  <div class="row acts">${heart('d' + p.uid + '_' + p.day, p.uid, p.uid, p.day)}<button type="button" class="act" data-re="${esc(k)}" aria-expanded="${open.has(k)}">${icon('reply')}답글${n ? ' ' + n : ''}</button>${p.uid === Store.me ? `<button class="text" data-write="${p.day}">고치기</button>${del('p', p.uid, p.day)}` : ''}</div>`; };
const del = (t, uid, id) => { const k = [t, uid, id].join('|'); return `<button class="text" data-del="${esc(k)}">${sure === k ? '정말 지우기' : '지우기'}</button>`; };
// 공감 단추. 내 글에는 받은 공감만 보인다
let liked = {}; const heart = (id, by, owner, day, small) => { const u = [...(liked[id] || [])], on = u.includes(Store.me), names = u.map(nickOf).join(', '), n = u.length || ''; return by === Store.me ? (n ? `<button type="button" class="act got-like" data-names="${esc(names)}">${icon('heart')}<span aria-hidden="true">${n}</span><span class="hide">공감 ${n}: ${esc(names)}</span></button>` : '') : `<button type="button" class="act" data-like="${esc(id)}" data-by="${esc(by)}" data-owner="${esc(owner)}" data-on="${day}" aria-pressed="${on}" title="${esc(names)}">${icon('heart')}<span${small ? ' class="hide"' : ''}>공감</span>${n && ` ${n}`}</button>`; };
async function like(b) {
  const d = b.dataset, on = b.getAttribute('aria-pressed') === 'true'; if (b._busy || !await ready()) return; b._busy = true;
  try { if (await Store.like(d.like, d.by, d.owner, d.on, LIKE + d.like, !on, at.v === 'room' ? 'room-' + at.id : TAB[at.v]) === 'later') later(); await again(); } catch { blocked(); } b._busy = false;
}
const line = t => `<li><div><p class="sub"><b>${esc(nickOf(t.uid))}</b> ${clock(t.at)}</p><p class="long">${esc(t.text)}</p></div><div class="acts">${heart('t' + t.id, t.uid, t.to, t.day, true)}${t.uid === Store.me || t.to === Store.me ? del('t', t.uid, t.id) : ''}</div></li>`;
const put = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
function article(p, whole) { // 일기 하나와 답글
  const k = p.uid + '/' + p.day, id = (whole ? '1' : '0') + k; let el = cards.get(id);
  if (!el) { el = document.createElement('article'); el.innerHTML = `<div class="body"></div><ul class="talk"></ul><form data-to="${esc(p.uid)}" data-day="${p.day}"><div class="chips quick"></div><div class="row nowrap"><textarea rows="1" maxlength="1000" placeholder="답글 쓰기" aria-label="${esc(nickOf(p.uid))}님의 일기에 답글 쓰기"></textarea><button class="btn">보내기</button></div></form>`; const t = $('textarea', el); t.oninput = () => { text[k] = t.value; grow(t); }; cards.set(id, el); }
  const c = talks().filter(t => t.to === p.uid && t.day === p.day), t = $('textarea', el); if (t !== document.activeElement && t.value !== (text[k] || '')) t.value = text[k] || '';
  put($('.body', el), body(p, k, whole, c.length)); put($('.talk', el), c.map(line).join('')); $('form', el).hidden = !open.has(k) && !whole;
  put($('.quick', el), p.uid === Store.me || c.some(x => x.uid === Store.me) ? '' : ['고생했어요', '잘했어요', '힘내요'].map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')); return el;
}
const week = () => { const by = Object.fromEntries((Store.days[Store.me] || []).map(p => [p.id, clean(p)])); return Array.from({ length: 7 }, (_, i) => move(today(), i - 6)).map(k => { const p = by[k], w = '일월화수목금토'[local(k).getDay()]; return `<button type="button" data-mine="${k}" aria-label="${nice(k)}, ${p ? '쓴 일기 보기' : '일기 쓰기'}">${p ? tile(p.m, state(p)) : '<i class="no"></i>'}<small>${k === today() ? '오늘' : w}</small></button>`; }).join(''); };
function drawDiary() {
  const root = $('#diary'); if (!root.firstChild) root.innerHTML = '<div class="wrap cols"><section class="side"><div class="row between"><h1 id="tdate"></h1><button type="button" class="text" data-go="stat">모아 보기</button></div><div id="week"></div><button type="button" class="btn" id="start"></button></section><section class="main"><div class="tabs" id="people" role="group" aria-label="누구 일기를 볼까요"></div><p id="empty" class="sub"></p><div id="feed"></div><button class="btn line" id="more">더 보기</button></section></div>';
  const t = today(), has = mine(t); put($('#tdate'), nice(t)); put($('#start'), drafts[t] ? '쓰던 일기 이어 쓰기' : has ? '오늘 일기 고치기' : '오늘 일기 쓰기'); $('#start').classList.toggle('line', !!has && !drafts[t]); put($('#week'), week());
  const all = posts(), ids = [...new Set(all.map(p => p.uid))]; if (who && !ids.includes(who)) who = '';
  const list = all.filter(p => !who || p.uid === who).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at);
  put($('#people'), ids.length > 1 ? ['', ...ids].map(i => `<button data-who="${esc(i)}" aria-pressed="${who === i}">${i ? esc(nickOf(i)) : '모두'}</button>`).join('') : '');
  $('#empty').hidden = !!list.length; $('#empty').textContent = live ? '아직 올라온 일기가 없습니다. 첫 일기를 써 보세요.' : '일기를 불러오는 중입니다.'; const wait = list.length <= max && Store.busy; $('#more').hidden = list.length <= max && !Store.more && !Store.busy; $('#more').disabled = !!wait; $('#more').textContent = wait ? '불러오는 중' : '더 보기';
  const want = []; let last = ''; for (const p of list.slice(0, max)) { if (p.day !== last) { last = p.day; let h = cards.get('d' + p.day); if (!h) { h = document.createElement('h2'); h.className = 'dh'; cards.set('d' + p.day, h); } h.textContent = dayName(p.day); want.push(h); } want.push(article(p)); }
  const F = $('#feed'), set = new Set(want); [...F.children].forEach(el => set.has(el) || el.remove()); want.forEach((el, i) => { if (F.children[i] !== el) F.insertBefore(el, F.children[i] || null); }); lazy(F);
}
/* 일기 하나만 보기. 목록에 없는 오래된 것은 따로 불러온다 */
const found = () => posts().find(p => p.uid === at.uid && p.day === at.day) || (old?.uid === at.uid && old?.day === at.day && !old.none ? old : null);
const again = async () => { if (at.v !== 'day' || posts().some(p => p.uid === at.uid && p.day === at.day)) return; const { uid, day: k } = at, p = await Store.dayOf(uid, k); old = p ? { ...clean(p), uid, day: k } : { uid, day: k, none: 1 }; render(); };
async function openDay(uid, k, stay) { old = null; if (!stay) to({ v: 'day', uid, day: k }); try { if (live || !stay) await again(); } catch { say('그날 일기를 불러오지 못했습니다. 인터넷 연결을 확인하세요'); } }
function drawDay() { const root = $('#day'); if (!root.firstChild) root.innerHTML = `<div class="wrap narrow"><div class="title">${BACK}<h1 id="dayt"></h1></div><p id="dayn" class="sub"></p><div id="dayb"></div></div>`; const p = found(); $('#dayt').textContent = nice(at.day); $('#dayn').hidden = !!p; $('#dayn').textContent = old?.none ? '지워진 일기입니다.' : '일기를 불러오는 중입니다.'; const el = p && article(p, true), B = $('#dayb'); if (B.firstChild !== el) el ? B.replaceChildren(el) : B.replaceChildren(); lazy(B); }
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 3 + 'px'; };
async function talk(f, quick) { // 보내자마자 칸을 비워 이어서 쓸 수 있게 하고, 실패하면 쓴 글을 되돌린다
  const t = $('textarea', f), k = f.dataset.to + '/' + f.dataset.day; if (!(quick || t.value.trim()) || !await ready()) return; const v = quick || t.value.trim(); if (!v) return;
  if (!quick) { t.value = ''; delete text[k]; grow(t); }
  try { if (await Store.say(f.dataset.to, f.dataset.day, v) === 'later') later(); await again(); } catch { if (!quick && !t.value) { t.value = text[k] = v; grow(t); } blocked(); }
}

/* ── 고민 ── 고민마다 대화방(room)이 하나씩 있다 */
const WK = 'haru-worry-draft', WS = 'haru-worry-seen', RS = 'haru-room-seen'; let wseen = disk.get(WS) || 0, rseen = disk.get(RS) || {}, seenIn = 0;
const worries = () => Store.worries.filter(w => typeof w.text === 'string' && Number.isFinite(w.at)), replies = id => tidy(Store.recent.filter(m => m.room === id)), news = id => replies(id).filter(m => m.uid !== Store.me && m.at > (rseen[id] || 0)).length;
function drawWorry() {
  const root = $('#worry'); if (!root.firstChild) { root.innerHTML = '<div class="wrap narrow"><h1>고민</h1><form id="wform"><textarea id="wtext" rows="1" maxlength="2000" aria-label="고민 쓰기" placeholder="털어놓고 싶은 고민을 적어 보세요."></textarea><div class="row between"><p class="sub">이름과 함께 모두에게 보입니다.</p><button class="btn" id="wsend">고민 올리기</button></div></form><p id="wnone" class="sub"></p><ul id="wlist"></ul></div>'; const t = $('#wtext'); t.value = disk.get(WK) || ''; const has = () => $('#wform').classList.toggle('has', !!t.value.trim()); has(); $('#wsend').disabled = !t.value.trim(); t.oninput = () => { has(); disk.set(WK, t.value); $('#wsend').disabled = !t.value.trim(); grow(t); }; }
  const l = worries().map(w => { const r = replies(w.id); return { ...w, r, last: r.at(-1)?.at || w.at }; }).sort((a, b) => b.last - a.last); // 최근에 말이 오간 방이 위로
  $('#wnone').hidden = !!l.length; $('#wnone').textContent = Store.down.worry ? '고민을 불러오지 못했습니다. 앱을 껐다 켜 주세요.' : live ? '아직 올라온 고민이 없습니다.' : '고민을 불러오는 중입니다.';
  put($('#wlist'), l.map(w => { const n = news(w.id), z = w.r.at(-1); return `<li><button type="button" data-room="${esc(w.id)}"><span class="sub"><b>${esc(nickOf(w.uid))}</b> ${clock(w.at)}</span><span class="long cut">${esc(w.text)}</span><span class="last">${z ? `<span class="sub">${esc(nickOf(z.uid))}: ${esc(z.text || '사진')}</span>` : ''}${n ? `<b class="badge">새 답글 ${n}</b>` : `<b>${w.r.length ? `답글 ${w.r.length}${Store.recent.length > 199 ? '+' : ''}` : '첫 답글 남기기'}</b>`}</span></button></li>`; }).join(''));
  if (!document.hidden && live && l.length) { wseen = Math.max(wseen, ...l.map(w => w.at)); disk.set(WS, wseen); }
}
async function addWorry() { const t = $('#wtext'), v = t.value.trim(), b = $('#wsend'); if (!v || b.disabled || !await ready()) return; b.disabled = true; try { const r = await Store.addWorry(v); t.value = ''; $('#wform').classList.remove('has'); t.blur(); disk.set(WK, ''); grow(t); r === 'later' ? later() : say('고민을 올렸습니다'); } catch (e) { console.warn(e); blocked(); } b.disabled = !t.value.trim(); }

/* ── 대화(자유 대화와 고민 방) ── */
const CK = 'haru-chat-seen'; let chatSeen = disk.get(CK) || 0; const chats = () => tidy(Store.chat);
function drawTalk() {
  const base = { nickOf, heart, say, later, blocked, ready, grow };
  if (at.v === 'chat') { const l = chats(); drawChat({ ...base, live, list: l, more: Store.chatMore, down: Store.down.chat, head: '', top: '', hint: '편하게 말하세요', empty: '아직 대화가 없습니다. 먼저 말을 걸어 보세요.', seen: 0 }); if (!document.hidden && l.length) { chatSeen = Math.max(chatSeen, l.at(-1).at); disk.set(CK, chatSeen); } return; }
  const w = worries().find(x => x.id === at.id), l = tidy(Store.msgs), k = ['w', w?.uid, at.id].join('|'); $('#chat').classList.toggle('gone', !w && !!Store.wlive);
  drawChat({ ...base, live: Store.msgsLive, list: l, more: false, down: Store.down.room, seen: seenIn, hint: '답글 쓰기', empty: w ? '아직 답글이 없습니다. 첫 답글을 남겨 보세요.' : '', tellTo: [...new Set([w?.uid, ...l.map(m => m.uid)])].filter(u => u && u !== Store.me),
    head: `<div class="title">${BACK}<h1>${w ? esc(nickOf(w.uid)) + (w.uid === Store.me ? ' (나)' : '') + '의 고민' : '고민'}</h1>${w?.uid === Store.me ? `<button type="button" class="text" data-wdel="${esc(at.id)}">${sure === k ? '답글까지 모두 지우기' : '고민 지우기'}</button>` : ''}</div>`,
    top: w ? `<div class="said"><p class="long">${esc(w.text)}</p><p class="sub">${clock(w.at)}</p><div class="row acts">${heart('w' + w.id, w.uid, w.uid, key(new Date(w.at)))}</div></div>` : Store.wlive ? '<p class="sub">지워진 고민입니다.</p>' : '' });
  if (!document.hidden && l.length) { rseen[at.id] = Math.max(rseen[at.id] || 0, l.at(-1).at); disk.set(RS, rseen); }
}
async function delWorry(id) { const k = ['w', Store.me, id].join('|'); if (sure !== k) { sure = k; render(); setTimeout(() => { if (sure === k) { sure = ''; render(); } }, 4000); return; } sure = ''; if (!await ready()) return; try { const r = await Store.delWorry(id); to('worry', true); r === 'later' ? later() : say('고민을 지웠습니다'); } catch (e) { console.warn(e); blocked(); } }

/* 탭에 붙는 새 글 수 */
function badges() {
  const set = (id, n, on, what) => { const b = $(id); b.hidden = on || !n; b.textContent = n > 49 ? '50+' : n; b.setAttribute('aria-label', `${what} ${n}개`); }, on = at.v === 'diary';
  set('#fresh', [...posts(), ...talks()].filter(x => x.uid !== Store.me && x.at > seen).length, on, '새 글'); if (on && !document.hidden && live) { seen = Date.now(); disk.set(SK, seen); }
  const W = worries(); set('#wfresh', W.filter(w => w.uid !== Store.me && w.at > wseen).length + W.reduce((n, w) => n + news(w.id), 0), at.v === 'worry', '새 고민과 답글');
  set('#cfresh', chats().filter(m => m.uid !== Store.me && m.at > chatSeen).length, at.v === 'chat', '새 대화');
}
const people = () => { const ids = new Set(posts().map(p => p.uid)); ids.delete(Store.me); return [[Store.me, nickOf(Store.me)], ...[...ids].map(i => [i, nickOf(i)])]; };
addEventListener('hashchange', () => { const r = Store.findRoom(location.hash); if (r && r !== Store.room) location.reload(); });
const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); say(m); } catch { say('복사가 막혀 있습니다. 브라우저 권한을 확인하세요'); } };
addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.back) back();
  else if (d.names) say(`공감한 사람: ${d.names}`);
  else if (d.pic) big(b);
  else if (b.closest('#chat') && (b.id === 'cmore' || d.cmenu || d.unpick || d.cdel)) await chatClick(b, d);
  else if (d.unpick) { const i = +d.unpick, n = D.pics.length; if (i < n) { D.pics.splice(i, 1); keep(); } else fresh[day].splice(i - n, 1); drawPicks(); btn(); }
  else if (statsClick(d)) render();
  else if (d.open) openDay(statsWho(), d.open);
  else if (d.go) to({ v: d.go });
  else if (b.id === 'start') go(today());
  else if (d.mine) mine(d.mine) ? openDay(Store.me, d.mine) : go(d.mine);
  else if (d.write) go(d.write);
  else if (d.room) to({ v: 'room', id: d.room });
  else if (d.wdel) delWorry(d.wdel);
  else if (d.full) { full.add(d.full); render(); }
  else if (d.re) { open.has(d.re) ? open.delete(d.re) : open.add(d.re); if (at.v === 'day') $('#dayb textarea').focus(); else { const el = b.closest('article'); render(); if (open.has(d.re)) $('textarea', el).focus(); } }
  else if (d.group) { opened[d.group] = d.g; wipe = false; redraw(d.group); }
  else if (d.like) like(b);
  else if (d.kindof) { b.disabled = true; try { await Store.setKind(d.kindof); } catch { say('설정을 바꾸지 못했습니다. 인터넷 연결을 확인하세요'); } b.disabled = false; bell(); }
  else if (d.drop) dropFeel(d.drop);
  else if (b.id === 'wipe') { wipe = !wipe; redraw('feel'); }
  else if (d.one) { const v = +d.v; D[d.one] = D[d.one] === v ? null : v; $$(`[data-one=${d.one}]`).forEach(x => x.setAttribute('aria-pressed', D[d.one] === +x.dataset.v)); keep(); if (d.one === 'm' && !D.feel.length) { opened.feel = ''; redraw('feel'); } }
  else if (d.many) { const a = D[d.many], i = a.indexOf(d.x); i < 0 ? a.push(d.x) : a.splice(i, 1); keep(); redraw(d.many); }
  else if (b.id === 'pd') go(move(aim || day, -1), true); else if (b.id === 'nd') { const n = move(aim || day, 1); if (n <= today()) go(n, true); }
  else if (b.id === 'post') post();
  else if (d.view) to(d.view);
  else if (b.id === 'setup') { $('#myname').textContent = Store.name; bell(); $('#set').showModal(); }
  else if (d.sound) { try { await Store.setSound(d.sound); } catch { say('이 브라우저가 설정 저장을 막고 있습니다'); } bell(); }
  else if (d.bell) { const on = d.bell === 'on'; if (d.bell === 'home') { disk.set('haru-nohome', 1); return hint(); } if (d.bell === 'no') { disk.set('haru-hankan-nobell', 1); return hint(); } if (!await ready()) return; b.disabled = true;
    try { if (on) { if (!await Store.bellOn()) say('알림이 막혀 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요'); else await tryBell(); } else { await Store.bellOff(); say('알림을 껐습니다'); } } catch (x) { console.warn(x); say(`알림을 바꾸지 못했습니다. 이 문구를 만든 사람에게 보내 주세요: ${String(x.code || x.name)} ${String(x.message).slice(0, 120)}`); } b.disabled = false; bell(); hint(); }
  else if (b.id === 'belltest') { b.disabled = true; try { await tryBell(); } catch (x) { say('시험 알림을 보내지 못했습니다. ' + String(x.message).slice(0, 150)); } b.disabled = false; }
  else if (b.id === 'leave') { if (!await ready()) return; if ((Object.keys(drafts).length || disk.get(WK) || Object.values(fresh).some(l => l.length)) && !b._sure) { b._sure = 1; b.textContent = '올리지 않은 글을 버리고 나가기'; return; } b.disabled = true; await Store.leave(); [WK, WS, RS, CK, SK].forEach(k => { try { localStorage.removeItem(k); } catch {} }); location.reload(); }
  else if (b.id === 'invite') { $('#set').close(); if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: '하루 한 칸', text: '하루 한 칸에서 같이 기록해요', url: Store.link() }); } catch (x) { if (x.name !== 'AbortError') copy(Store.link(), '초대 링크를 복사했습니다'); } } else copy(Store.link(), '초대 링크를 복사했습니다'); }
  else if (d.install) { const x = inst; if (!x) return; inst = null; x.prompt(); await x.userChoice.catch(() => {}); setInst(); hint(); }
  else if (b.id === 'notme') nameStep();
  else if (b.id === 'more') { max += 20; if (Store.more && (who || max + 40 > posts().length)) Store.loadMore(); render(); }
  else if (d.quick) talk(b.closest('form'), d.quick);
  else if (d.who !== undefined) { who = d.who; max = 20; render(); }
  else if (d.del) { if (sure !== d.del) { sure = d.del; render(); setTimeout(() => { if (sure === d.del) { sure = ''; render(); } }, 4000); return; } sure = ''; const [t, u, i] = d.del.split('|'); try { const p = t === 'p' && (posts().find(p => p.uid === u && p.day === i) || found()); await (t === 'p' ? Store.delDay(u, i, p?.pics.map(x => x.id)) : Store.delTalk(u, i)); say('지웠습니다'); if (t === 'p') { delete drafts[i]; disk.set(DK, drafts); if (at.v === 'day') return back(); } else await again(); } catch { blocked(); } render(); }
});
addEventListener('input', e => { if (e.target.id === 'long') { D.note = e.target.value; const y = scrollY; grow(e.target); scrollTo(0, y); keep(); } });
addEventListener('change', async e => { if (e.target.id === 'wfile') { await addPics(e.target.files); e.target.value = ''; } });
addEventListener('submit', e => { if (e.target.id === 'cf') { e.preventDefault(); send(); } else if (e.target.id === 'ff') { e.preventDefault(); addFeel($('#nf').value); } else if (e.target.id === 'wform') { e.preventDefault(); addWorry(); } else if (e.target.id === 'wf') { e.preventDefault(); enter(); } else if (e.target.dataset.to) { e.preventDefault(); talk(e.target); } });
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches && e.target.closest('article form,#cf')) { e.preventDefault(); e.target.id === 'ct' ? send() : talk(e.target.form); } });
let now = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== now) { if (day === now && at.v !== 'write') { day = today(); load(); } now = today(); } if (Store.name) render(); });

const note = m => { $('#note').textContent = m; $('#note').hidden = !m; };
let was = null;
const changed = sure => {
  if (sure && !live) { live = true; if (at.v === 'day') openDay(at.uid, at.day, true); } if (sure) { if (['slow', 'lost'].includes($('#note').dataset.k)) note(''); hint(); }
  const s = JSON.stringify(mine(day)); if (s !== was) { was = s; if (!drafts[day] && !fresh[day]?.length && !$('#write').contains(document.activeElement)) { load(); if (at.v === 'write') drawWrite(); } } render(); btn();
};
/* 이름으로 들어가기 */
let sureName = '';
function nameStep(taken) { sureName = taken || ''; $('#wt').textContent = taken ? `${taken} 님의 글이 이미 있습니다. 본인인가요?` : '본명을 적어 주세요'; $('#wp').textContent = taken ? '본인이면 그대로 이어서 씁니다. 이름이 같은 다른 사람이면 이름 뒤에 숫자나 반을 붙여 주세요.' : '이름으로 누구 글인지 알아봅니다. 다른 기기에서도 같은 이름을 적으면 이어집니다.'; $('#wb').textContent = taken ? '네, 이어서 쓰기' : '시작하기'; $('#notme').hidden = !taken; $('#nameline').hidden = !!taken; if (!taken) $('#nick').focus(); }
async function enter() {
  const n = sureName || word($('#nick').value), b = $('#wb'); if (!n || b.disabled) return; b.disabled = true;
  try { const r = await Store.enter(n, !!sureName); if (r === 'taken') nameStep(n); else { note(''); load(); show(true); hint(); } } catch (x) { console.warn(x); say('들어가지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요'); } b.disabled = false;
}
const failed = k => { $('#note').dataset.k = k; note({ none: '아직 저장소가 연결되지 않았습니다.', login: '접속하지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요. 적던 글은 이 기기에 남아 있습니다.', key: '초대 링크가 맞지 않습니다. 링크를 다시 받아 주세요.', slow: '글을 불러오는 데 시간이 걸리고 있습니다. 계속 시도하는 중입니다.', lost: '연결이 끊겼습니다. 페이지를 새로 열어 주세요. 적던 글은 이 기기에 남아 있습니다.' }[k]); };
// 안드로이드와 PC 크롬은 단추로 바로 설치한다. 아이폰은 설치 정보를 주면 주소의 열쇠가 빠져서 넣지 않는다
let inst = null; const setInst = () => { $('#install').hidden = !inst; $('#howto').hidden = !!inst; };
if (!/iPhone|iPad|Macintosh/.test(navigator.userAgent)) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.json'; document.head.append(l); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; setInst(); if (Store.room) hint(); });
addEventListener('appinstalled', () => { inst = null; setInst(); hint(); });
const tryBell = async () => { const r = await Store.bellTest(); say(r === 'ok' ? '알림을 켰습니다. 곧 시험 알림이 옵니다' : `알림은 켰지만 시험 알림을 보내지 못했습니다. 이 문구를 만든 사람에게 보내 주세요: ${r}`); };
function bell() {
  const can = Store.bellCan(), on = Store.bell(), ios = /iPhone|iPad/.test(navigator.userAgent); $('#belltext').textContent = on ? '켜져 있습니다. 아래에서 고른 소식을 알려 드립니다.' : can ? Notification.permission === 'denied' ? '막혀 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요.' : '꺼져 있습니다.' : ios ? '아이폰은 홈 화면에 추가한 아이콘으로 열어야 켤 수 있습니다(iOS 16.4 이상).' : '이 브라우저에서는 알림을 쓸 수 없습니다. 크롬으로 열어 주세요.';
  const b = $('#bell'); b.hidden = !can; b.textContent = on ? '알림 끄기' : '알림 켜기'; b.dataset.bell = on ? 'off' : 'on';
  $('#sound').hidden = $('#belltest').hidden = !on; $$('[data-kindof]').forEach(x => x.setAttribute('aria-pressed', !Store.offs().includes(x.dataset.kindof))); $$('[data-sound]').forEach(x => x.setAttribute('aria-pressed', x.dataset.sound === Store.sound()));
}
function hint() {
  const u = navigator.userAgent, h = $('#hint'), ios = /iPhone|iPad/.test(u), app = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  h.hidden = true;
  const inside = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(u);
  if (!Store.name && !ios && !inside) return;
  if (inst && !app && !inside && Store.name && !disk.get('haru-nohome')) { put(h, '<p>앱으로 깔아 두면 홈 화면에서 바로 열 수 있습니다.</p><div class="row"><button class="btn" data-install="1">앱 설치</button><button class="btn line" data-bell="home">괜찮아요</button></div>'); h.hidden = false; return; }
  if (app || !(ios || inside)) { if (!Store.bellCan() || Store.bell() || Notification.permission === 'denied' || disk.get('haru-hankan-nobell')) return; put(h, '<p>다른 사람이 글을 올리면 알려 드릴까요?</p><div class="row"><button class="btn" data-bell="on">알림 켜기</button><button class="btn line" data-bell="no">괜찮아요</button></div>'); h.hidden = false; return; }
  h._h = null; if (Store.name && disk.get('haru-nohome')) return;
  if (/KAKAOTALK/i.test(u)) h.innerHTML = `<p>카카오톡 안에서 열렸습니다. 바로가기를 만들고 알림을 받으려면 원래 쓰는 브라우저로 옮긴 뒤 시작하세요.</p><p><a href="kakaotalk://web/openExternal?url=${encodeURIComponent(Store.link())}">브라우저로 열기</a></p>`;
  else if (/Instagram|FBAN|FBAV|Line\//.test(u)) h.innerHTML = '<p>다른 앱 안에서 열렸습니다. 메뉴에서 사파리나 크롬으로 연 뒤 시작하세요.</p>';
  else if (ios) h.innerHTML = '<p>공유 버튼에서 “홈 화면에 추가”를 하고 그 아이콘으로 여세요. 그래야 알림이 옵니다.</p>';
  else return; if (Store.name) h.innerHTML += '<div class="row"><button class="btn line" data-bell="home">닫기</button></div>'; h.hidden = false;
}
$('#gf').addEventListener('submit', e => { e.preventDefault(); const r = Store.findRoom($('#gk').value.trim()); if (r) location.hash = r; else say('초대 링크 전체를 붙여 넣어 주세요'); });
if (/^\?(all|diary|chat|worry|room-\w{1,40})$/.test(location.search)) { at = parse(location.search.slice(1)); history.replaceState(at, '', location.pathname + location.hash); load(); } else { settle(history.state); load(); }
navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data === 'string' && Store.room) { $$('dialog[open]').forEach(d => d.close()); to(e.data); } });
if (Store.pickRoom()) { show(); hint(); setTimeout(() => live || !Store.name || $('#note').textContent || failed('slow'), 10000); Store.open(changed, failed, render); }
else { $('#gate').hidden = false; $('nav').hidden = true; $('#setup').hidden = true; $('#who').hidden = true; }
