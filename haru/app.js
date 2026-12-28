import { Store } from './store.js?v=10';
import { $, $$, esc, MOOD, ENERGY, STRESS, FEELS, BODIES, FEEL, pack, HOW, key, today, move, nice, isDate, word, str, clean, filled, state, round, look, kind, tile, tell } from './core.js?v=10';
import { drawChat, chatClick, chatShown, messages, send } from './chat.js?v=10';
import { drawStats, statsClick, statsWho } from './stats.js?v=10';
const clock = t => { const d = new Date(t), h = d.getHours(); return `${key(d) === today() ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 `}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
const say = m => { $('#say').textContent = m; clearTimeout(say.t); say.t = setTimeout(() => $('#say').textContent = '', m.length > 80 ? 20000 : 3500); };
const disk = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const nickOf = id => str(Store.people[id]?.nick, 12) || '이름 없음';
const posts = () => Object.entries(Store.days).flatMap(([uid, a]) => a.filter(p => isDate(p.id)).map(p => ({ ...clean(p), uid, day: p.id }))).filter(filled);
const LIKE = '\u2665공감:', isLike = t => t.startsWith(LIKE), allTalk = () => Object.entries(Store.talk).flatMap(([uid, a]) => a.filter(t => typeof t.text === 'string' && Number.isFinite(t.at)).map(t => ({ uid, id: t.id, to: t.to, day: t.day, at: t.at, text: t.text.slice(0, 1000) }))).sort((a, b) => a.at - b.at), talks = () => allTalk().filter(t => !isLike(t.text));
// 공감: 대상마다 누른 사람 모음. 대상은 기록(d사람_날짜)이나 말(t아이디)
const likes = () => { const o = {}; for (const t of allTalk()) if (isLike(t.text)) (o[t.text.slice(LIKE.length)] ||= new Set()).add(t.uid); return o; };

/* ── 내 기록 ── */
const DK = 'haru-draft-3'; let drafts = disk.get(DK) || {}, day = today(), step = 0, wipe = false, edit = false, D, sending = false, view = 'write';
const mine = k => { const p = (Store.days[Store.me] || []).find(p => p.id === k); return p ? clean(p) : Store.older[k] ? clean(Store.older[k]) : null; };
const load = () => { D = clean(drafts[day] || mine(day) || {}); if (!D.ev.length) D.ev.push({ x: '', g: null }); };
const keep = () => { drafts[day] = D; disk.set(DK, drafts); btn(); };
const btn = () => { const t = sending ? '올리는 중' : mine(day) ? '고친 내용 올리기' : '모두에게 올리기'; $$('[data-post]').forEach(b => { b.disabled = sending || !filled(D); b.textContent = b.id === 'post' ? t : sending || mine(day) ? t : '여기까지만 올리기'; }); const e = $('#early'); if (e) e.hidden = !filled(D); const n = $('#nx'); if (n) n.textContent = has[step]() ? '다음' : '건너뛰기'; const s = $('#dst'); if (s) s.textContent = drafts[day] ? '이 기기에 임시로 저장했습니다. 아직 올리지 않았습니다.' : mine(day) ? '올린 기록입니다.' : ''; };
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
function addFeel(v) { const x = word(v); if (!x) return; if (D.feel.length >= 30) return say('감정은 30개까지 고를 수 있습니다'); const o = disk.get(FK) || {}; if (!FEEL.includes(x)) disk.set(FK, { add: [...new Set([...(o.add || []), x])], hide: (o.hide || []).filter(y => y !== x) }); if (!D.feel.includes(x)) D.feel.push(x); keep(); drawWrite(); $('#nf').focus(); }
function dropFeel(x) { const o = disk.get(FK) || {}; disk.set(FK, { add: (o.add || []).filter(y => y !== x), hide: [...new Set([...(o.hide || []), x])] }); D.feel = D.feel.filter(y => y !== x); if (!own().length) wipe = false; keep(); drawWrite(); }
const evRow = (v, i) => `<li><textarea id="x${i}" data-evx="${i}" rows="2" maxlength="500" aria-label="${i + 1}번째 있었던 일" placeholder="무슨 일이 있었나요?">${esc(v.x)}</textarea>
  <div class="row between"><div class="chips" role="group" aria-label="${i + 1}번째 일이 어땠는지">${HOW.map((w, j) => `<button type="button" id="g${i}-${j}" data-ev="${i}" data-f="g" data-v="${j + 1}" aria-pressed="${v.g === j + 1}">${w}</button>`).join('')}</div>${D.ev.length > 1 ? `<button type="button" class="text" data-rm="${i}" aria-label="${i + 1}번째 일 빼기">빼기</button>` : ''}</div></li>`;
const has = [() => D.m || D.feel.length, () => D.e || D.st || D.body.length, () => D.ev.some(v => v.x.trim()) || D.note.trim(), () => D.worry.trim()];
const STEP = [
  ['느낌', '오늘 느낌은 어땠나요?', () => `<div class="five" role="group" aria-label="기분">${opts('m', MOOD.map(x => `<i style="background:${x[0]}"></i>${x[1]}`))}</div><div><h3>어떤 감정이었나요?</h3><div id="pk-feel">${picker('feel')}</div></div>`],
  ['상태', '상태는 어땠나요?', () => shapes('e', '에너지', ENERGY) + shapes('st', '긴장', STRESS) + `<div><h3>몸은 어땠나요?</h3><div id="pk-body">${picker('body')}</div></div>`],
  ['상황', '무슨 일이 있었나요?', () => `<ol class="evs">${D.ev.map(evRow).join('')}</ol>${D.ev.length < 9 ? '<div><button type="button" class="btn line" id="addev">일 하나 더 적기</button></div>' : ''}<details id="more-note"${D.note ? ' open' : ''}><summary>길게 쓰기</summary><textarea id="long" rows="5" maxlength="2000" aria-label="길게 쓰기" placeholder="하고 싶은 말을 적으세요.">${esc(D.note)}</textarea></details>`],
  ['고민', '털어놓고 싶은 고민이 있나요?', () => `<textarea id="worry" rows="8" maxlength="2000" aria-label="고민" placeholder="정리하지 않아도 됩니다. 떠오르는 대로 적으세요.">${esc(D.worry)}</textarea><p class="sub">고민도 초대 링크를 가진 사람 모두에게 보입니다.</p>`]];
const dateBar = () => `<div class="date"><button type="button" class="btn line" id="pd" aria-label="하루 전">‹</button><h1>${day === today() ? '<small>오늘</small> ' : ''}${nice(day)}</h1><button type="button" class="btn line" id="nd" aria-label="하루 뒤" ${day >= today() ? 'disabled' : ''}>›</button></div>`;
function drawDone(p) { // 이미 올린 날은 질문 대신 올린 기록을 보여 준다
  $('#write').innerHTML = `<div class="wrap fin">${dateBar()}<div class="card">${body(p)}</div>${day === today() ? '<p class="sub">오늘 기록을 올렸습니다. 내일 또 적어 주세요.</p>' : ''}<div class="row"><button type="button" class="btn" data-view="all">모두의 기록 보기</button><button type="button" class="btn line" data-view="stat">내 통계 보기</button></div></div>`;
}
function drawWrite() {
  liked = likes();
  const up = mine(day); if (up && !edit && !drafts[day]) return drawDone({ ...up, uid: Store.me, day });
  const f = document.activeElement?.id, end = step === STEP.length - 1, [, q, make] = STEP[step];
  $('#write').innerHTML = `<div class="home"><div class="field"><div class="big" id="big" role="img"></div></div><div class="panel">
  ${dateBar()}
  <div class="steps" role="group" aria-label="단계">${STEP.map((x, i) => `<button type="button" id="s${i}" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}>${x[0]}</button>`).join('')}</div>
  <section class="q"><h2 id="q" tabindex="-1">${q}</h2>${make()}</section>
  <div class="send"><div class="row">${step ? `<button type="button" class="btn line" data-step="${step - 1}" id="bk">이전</button>` : ''}${end ? '<button type="button" class="btn" id="post" data-post></button>' : `<button type="button" class="btn" data-step="${step + 1}" id="nx">다음</button><button type="button" class="text" id="early" data-post></button>`}</div><p class="sub" id="dst"></p></div></div></div>`;
  paint(); btn(); if (f) document.getElementById(f)?.focus({ preventScroll: true });
}
function paint() { if (!$('#big')) return; const s = state(D), b = $('#big'); b.innerHTML = tile(D.m, s); b.parentElement.classList.toggle('none', !D.m && !s); b.setAttribute('aria-label', '오늘의 칸. ' + tell(D.m, s)); }
function goStep(n) { history.pushState({ v: 'write', s: n }, ''); setStep(n); }
function setStep(n) { step = n; wipe = false; drawWrite(); const h = $('#q'); h.focus({ preventScroll: true }); if (h.getBoundingClientRect().top < 0 || innerWidth <= 700) $('.date').scrollIntoView({ block: 'start' }); }

/* 올리기 */
const later = () => say('인터넷 연결이 느리거나 끊겨 있습니다. 연결되면 자동으로 올라갑니다');
const blocked = () => say('저장하지 못했습니다. 쓸 권한이 있는지, 인터넷이 연결됐는지 확인하세요. 적은 내용은 그대로 있습니다');
const ok = () => Store.canWrite && live; let waiting = false;
const ready = async () => { // 연결 중이면 잠깐 기다렸다가 이어서 한다. 기다리는 동안 또 눌러도 한 번만 한다
  if (ok()) return true; if (waiting) return false; waiting = true; say('연결하는 중입니다'); for (let i = 0; i < 50 && !ok() && !$('#note').textContent; i++) await new Promise(r => setTimeout(r, 200)); waiting = false;
  say(ok() ? '' : $('#note').textContent || '아직 연결되지 않았습니다. 잠시 뒤 다시 눌러 주세요'); return ok(); };
async function post() {
  if (sending || !await ready()) return;
  const k = day, body = pack(clean(D)); body.at = mine(k)?.at || Date.now();
  sending = true; btn();
  try { const w = await Store.saveDay(k, body, !mine(k)); delete drafts[k]; disk.set(DK, drafts); (Store.days[Store.me] ||= []); if (!mine(k)) Store.days[Store.me].unshift({ ...body, id: k, uid: Store.me }); sending = false; step = 0; edit = false; load(); who = ''; to('all'); w === 'later' ? later() : say('올렸습니다'); }
  catch { sending = false; blocked(); } btn();
}

/* ── 모두의 기록 ── */
let who = '', max = 20, live = false; const cards = new Map(), text = {}; let sure = '';
const SK = 'haru-hankan-seen'; let seen = disk.get(SK) || 0;
const body = p => { const st = [p.e && `에너지 ${ENERGY[p.e - 1]}`, p.st && `긴장 ${STRESS[p.st - 1]}`, ...p.body].filter(Boolean), id = p.uid + p.day;
  return `<div class="who"><div class="tile" role="img" aria-label="${tell(p.m, state(p))}">${tile(p.m, state(p))}</div><div><h3>${esc(nickOf(p.uid))}</h3>${p.m ? `<p class="mood">${MOOD[p.m - 1][1]}</p>` : ''}${p.feel.length ? `<p>${esc(p.feel.join(', '))}</p>` : ''}${st.length ? `<p class="sub">${st.join(', ')}</p>` : ''}</div></div>
  ${p.ev.some(v => v.x) ? `<ul class="done">${p.ev.filter(v => v.x).map(v => `<li><div><p>${esc(v.x)}</p>${v.g ? `<p class="sub">${HOW[v.g - 1]}</p>` : ''}</div></li>`).join('')}</ul>` : ''}${p.note ? `<p class="long">${esc(p.note)}</p>` : ''}${p.worry ? `<div class="worry"><h4>고민</h4><p class="long">${esc(p.worry)}</p></div>` : ''}
  <div class="row acts">${heart('d' + p.uid + '_' + p.day, p.uid, p.uid, p.day)}${p.uid === Store.me ? `<button class="text" data-fix="${p.day}">고치기</button>${del('p', p.uid, p.day)}` : ''}</div>`; };
const del = (t, uid, id) => { const k = [t, uid, id].join('|'); return `<button class="text" data-del="${esc(k)}">${sure === k ? '정말 지우기' : '지우기'}</button>`; };
// 공감 단추. 내 글에는 받은 공감만 보인다
let liked = {}; const heart = (id, by, owner, day) => { const u = [...(liked[id] || [])], on = u.includes(Store.me), names = u.map(nickOf).join(', '); return by === Store.me ? (u.length ? `<span class="sub">공감 ${u.length}: ${esc(names)}</span>` : '') : `<button type="button" class="like" data-like="${esc(id)}" data-by="${esc(by)}" data-owner="${esc(owner)}" data-on="${day}" aria-pressed="${on}" title="${esc(names)}">공감${u.length ? ' ' + u.length : ''}</button>`; };
async function like(b) {
  const d = b.dataset, on = b.getAttribute('aria-pressed') === 'true'; if (b._busy || !await ready()) return; b._busy = true;
  try { if (await Store.like(d.like, d.by, d.owner, d.on, LIKE + d.like, !on) === 'later') later(); } catch { blocked(); } b._busy = false;
}
const line = t => `<li class="${t.uid === Store.me ? 'me' : ''}"><p class="sub"><b>${esc(nickOf(t.uid))}</b> ${clock(t.at)}</p><p class="long">${esc(t.text)}</p><div class="row acts">${heart('t' + t.id, t.uid, t.to, t.day)}${t.uid === Store.me || t.to === Store.me ? del('t', t.uid, t.id) : ''}</div></li>`;
const put = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
function card(k, make) { let el = cards.get(k); if (!el) { el = make(); cards.set(k, el); } return el; }
function drawAll() {
  liked = likes();
  const root = $('#all'); if (!root.firstChild) root.innerHTML = '<div class="wrap"><div class="head"><h1>모두의 기록</h1></div><div class="chips" id="people" role="group" aria-label="사람 고르기"></div><p id="empty" class="tip"></p><div id="feed"></div><button class="btn line" id="more">더 보기</button></div>';
  const all = posts(), tk = talks(), ids = [...new Set(all.map(p => p.uid))]; if (who && !ids.includes(who)) who = '';
  const list = all.filter(p => !who || p.uid === who).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at), page = list.slice(0, max);
  put($('#people'), ids.length > 1 ? ['', ...ids].map(i => `<button data-who="${esc(i)}" aria-pressed="${who === i}">${i ? esc(nickOf(i)) : '모두'}</button>`).join('') : '');
  $('#empty').hidden = !!list.length; $('#empty').textContent = live ? '아직 올라온 기록이 없습니다. 내 기록에서 첫 칸을 올려 보세요.' : '기록을 불러오는 중입니다.'; $('#more').hidden = list.length <= max && !Store.more;
  const want = [], keys = new Set(); let last = '';
  for (const p of page) {
    if (p.day !== last) { last = p.day; const k = 'd' + p.day; keys.add(k); want.push(card(k, () => { const h = document.createElement('h2'); h.className = 'dh'; h.textContent = nice(p.day); return h; })); }
    const k = p.uid + '/' + p.day; keys.add(k);
    const el = card(k, () => { const a = document.createElement('article'); a.innerHTML = `<div class="body"></div><section class="talk"><ul></ul><form data-to="${esc(p.uid)}" data-day="${p.day}"><textarea rows="1" maxlength="1000"></textarea><button class="btn">보내기</button></form><div class="chips quick"></div></section>`; const t = $('textarea', a); t.value = text[k] || ''; t.oninput = () => { text[k] = t.value; grow(t); }; return a; });
    put($('.body', el), body(p)); const c = tk.filter(t => t.to === p.uid && t.day === p.day); put($('ul', $('.talk', el)), c.map(line).join(''));
    const t = $('.talk textarea', el), hint = c.length ? '이어서 말하기' : `${nickOf(p.uid)}님의 하루에 말 걸기`; t.placeholder = hint; t.setAttribute('aria-label', hint); el.dataset.empty = !c.length; put($('.quick', el), p.uid === Store.me || c.some(x => x.uid === Store.me) ? '' : ['고생했어요', '잘했어요', '힘내요'].map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')); want.push(el);
  }
  for (const [k, el] of cards) if (!keys.has(k)) { el.remove(); cards.delete(k); }
  want.forEach((el, i) => { const c = $('#feed').children[i]; if (c !== el) $('#feed').insertBefore(el, c || null); });
  const n = [...all, ...tk].filter(x => x.uid !== Store.me && x.at > seen).length, on = view === 'all';
  if (on && !document.hidden && live) { seen = Date.now(); disk.set(SK, seen); } const b = $('#fresh'); b.hidden = on || !n; b.textContent = n; b.setAttribute('aria-label', `새 글 ${n}개`);
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
async function talk(f, quick) {
  const t = $('textarea', f), v = quick || t.value.trim(); if (!v || f._busy || !await ready()) return; f._busy = true;
  try { if (await Store.say(f.dataset.to, f.dataset.day, v) === 'later') later(); if (!quick) { t.value = ''; delete text[f.dataset.to + '/' + f.dataset.day]; grow(t); } } catch { blocked(); } f._busy = false;
}

/* 이동과 입력 */
const people = () => { const ids = new Set(posts().map(p => p.uid)); ids.delete(Store.me); return [[Store.me, nickOf(Store.me)], ...[...ids].map(i => [i, nickOf(i)])]; };
const CK = 'haru-chat-seen'; let chatSeen = disk.get(CK) || 0;
const chat = () => { // 대화 화면과 안 읽은 수
  if (!Store.name) return; liked = likes(); const l = messages(), on = view === 'chat'; if (on) drawChat({ live, nickOf, heart, say, later, blocked, ready, grow });
  if (on && !document.hidden && l.length) { chatSeen = Math.max(chatSeen, l.at(-1).at); disk.set(CK, chatSeen); }
  const n = l.filter(m => m.uid !== Store.me && m.at > chatSeen).length, b = $('#cfresh'); b.hidden = on || !n; b.textContent = n > 49 ? '50+' : n; b.setAttribute('aria-label', `새 대화 ${n}개`);
};
const stat = () => drawStats(people(), live && Store.me);
function show(top) { document.body.classList.toggle('chatting', view === 'chat' && !!Store.name); for (const v of ['write', 'all', 'chat', 'stat']) $('#' + v).hidden = v !== view || !Store.name; $('#who').hidden = !!Store.name; $('nav').hidden = !Store.name; $$('nav [data-view]').forEach(a => a.dataset.view === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (!Store.name) return; drawAll(); if (view === 'write') drawWrite(); if (view === 'stat') stat(); if (view === 'chat') chatShown(); chat(); if (top) scrollTo(0, 0); }
// 주소의 # 뒤는 방 열쇠라서 그대로 두고, 화면 이동은 기록(state)으로만 남긴다
const to = v => { if (v !== view) { view = v; history.pushState({ v }, ''); } show(true); };
let aim = ''; // 불러오는 중에 또 누르면 마지막에 고른 날로 간다
const go = async (k, fix) => { aim = k; if (live && !mine(k) && Store.more) try { await Store.fetchDay(k); } catch { aim = ''; return say('그날 기록을 불러오지 못했습니다. 인터넷 연결을 확인하세요'); } if (aim !== k) return; aim = ''; day = k; step = 0; wipe = false; opened.feel = opened.body = ''; edit = !!fix; load(); to('write'); };
addEventListener('popstate', e => { const v = e.state?.v || 'write', s = Math.min(STEP.length - 1, e.state?.s || 0); if (v === 'write' && view === 'write' && Store.name && $('#q')) return setStep(s); view = v; if (v === 'write') step = s; show(true); });
addEventListener('hashchange', () => { const r = Store.findRoom(location.hash); if (r && r !== Store.room) location.reload(); });
const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); say(m); } catch { say('복사가 막혀 있습니다. 브라우저 권한을 확인하세요'); } };
addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.closest('#chat') && !d.like) { await chatClick(b, d); return; }
  if (statsClick(d)) stat();
  else if (d.open) { const w = statsWho(); if (w === Store.me) return go(d.open); who = w; max = 1e4; to('all'); const el = cards.get(w + '/' + d.open); el ? el.scrollIntoView() : say('오래된 기록입니다. 아래 더 보기를 눌러 찾아 주세요'); }
  else if (d.step) goStep(+d.step);
  else if (d.group) { opened[d.group] = d.g; wipe = false; redraw(d.group); }
  else if (d.like) like(b);
  else if (d.kindof) { b.disabled = true; try { await Store.setKind(d.kindof); } catch { say('설정을 바꾸지 못했습니다. 인터넷 연결을 확인하세요'); } b.disabled = false; bell(); }
  else if (d.drop) dropFeel(d.drop);
  else if (b.id === 'wipe') { wipe = !wipe; drawWrite(); }
  else if (d.one) { const v = +d.v; D[d.one] = D[d.one] === v ? null : v; $$(`[data-one=${d.one}]`).forEach(x => x.setAttribute('aria-pressed', D[d.one] === +x.dataset.v)); paint(); keep(); if (d.one === 'm' && !D.feel.length) { opened.feel = ''; redraw('feel'); } }
  else if (d.many) { const a = D[d.many], i = a.indexOf(d.x); i < 0 ? a.push(d.x) : a.splice(i, 1); keep(); redraw(d.many); }
  else if (d.ev) { const v = D.ev[d.ev]; v[d.f] = v[d.f] === +d.v ? null : +d.v; $$(`[data-ev="${d.ev}"][data-f=${d.f}]`).forEach(x => x.setAttribute('aria-pressed', v[d.f] === +x.dataset.v)); keep(); }
  else if (d.rm) { D.ev.splice(d.rm, 1); keep(); drawWrite(); }
  else if (b.id === 'addev') { D.ev.push({ x: '', g: null }); keep(); drawWrite(); $('#x' + (D.ev.length - 1)).focus(); }
  else if (b.id === 'pd') go(move(aim || day, -1)); else if (b.id === 'nd') { const n = move(aim || day, 1); if (n <= today()) go(n); }
  else if (d.post !== undefined) post();
  else if (d.view) to(d.view);
  else if (b.id === 'setup') { $('#myname').textContent = Store.name; bell(); $('#set').showModal(); }
  else if (d.sound) { try { await Store.setSound(d.sound); } catch { say('이 브라우저가 설정 저장을 막고 있습니다'); } bell(); }
  else if (d.bell) { const on = d.bell === 'on'; if (d.bell === 'home') { disk.set('haru-nohome', 1); return hint(); } if (d.bell === 'no') { disk.set('haru-hankan-nobell', 1); return hint(); } if (!await ready()) return; b.disabled = true;
    try { if (on) { if (!await Store.bellOn()) say('알림이 막혀 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요'); else await tryBell(); } else { await Store.bellOff(); say('알림을 껐습니다'); } } catch (x) { console.warn(x); say(`알림을 바꾸지 못했습니다. 이 문구를 만든 사람에게 보내 주세요: ${String(x.code || x.name)} ${String(x.message).slice(0, 120)}`); } b.disabled = false; bell(); hint(); }
  else if (b.id === 'belltest') { b.disabled = true; try { await tryBell(); } catch (x) { say('시험 알림을 보내지 못했습니다. ' + String(x.message).slice(0, 150)); } b.disabled = false; }
  else if (b.id === 'leave') { if (!await ready()) return; if (Object.keys(drafts).length && !b._sure) { b._sure = 1; b.textContent = '올리지 않은 글을 버리고 나가기'; return; } b.disabled = true; await Store.leave(); location.reload(); }
  else if (b.id === 'invite') { $('#set').close(); if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: '하루 한 칸', text: '하루 한 칸에서 같이 기록해요', url: Store.link() }); } catch (x) { if (x.name !== 'AbortError') copy(Store.link(), '초대 링크를 복사했습니다'); } } else copy(Store.link(), '초대 링크를 복사했습니다'); }
  else if (d.install) { const x = inst; if (!x) return; inst = null; x.prompt(); await x.userChoice.catch(() => {}); setInst(); hint(); }
  else if (b.id === 'notme') nameStep();
  else if (b.id === 'more') { max += 20; if (Store.more && (who || max + 40 > posts().length)) Store.loadMore(); drawAll(); }
  else if (d.quick) talk($('form', b.closest('.talk')), d.quick);
  else if (d.who !== undefined) { who = d.who; max = 20; drawAll(); }
  else if (d.fix) go(d.fix, true);
  else if (d.del) { if (sure !== d.del) { const re = () => { drawAll(); if ($('.fin') && view === 'write') drawWrite(); }; sure = d.del; re(); setTimeout(() => { if (sure === d.del) { sure = ''; re(); } }, 4000); return; } sure = ''; const [t, u, i] = d.del.split('|'), fin = view === 'write'; try { await (t === 'p' ? Store.delDay(u, i) : Store.delTalk(u, i)); say('지웠습니다'); if (fin && Store.days[u]) Store.days[u] = Store.days[u].filter(p => p.id !== i); } catch { blocked(); } drawAll(); if (fin) { step = 0; load(); drawWrite(); } }
});
addEventListener('input', e => { const t = e.target; if (t.dataset.evx) D.ev[t.dataset.evx].x = t.value; else if (t.id === 'long') D.note = t.value; else if (t.id === 'worry') D.worry = t.value; else return; keep(); });
addEventListener('submit', e => { if (e.target.id === 'cf') { e.preventDefault(); send(); } else if (e.target.id === 'ff') { e.preventDefault(); addFeel($('#nf').value); } else if (e.target.id === 'wf') { e.preventDefault(); enter(); } else if (e.target.dataset.to) { e.preventDefault(); talk(e.target); } });
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches && e.target.closest('.talk form,#cf')) { e.preventDefault(); e.target.id === 'ct' ? send() : talk(e.target.form); } });
let now = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== now) { if (day === now) { day = today(); load(); } now = today(); show(); } else { drawAll(); chat(); } });

const note = m => { $('#note').textContent = m; $('#note').hidden = !m; };
let was = null;
const changed = sure => { if (sure) { live = true; if (['slow', 'lost'].includes($('#note').dataset.k)) note(''); hint(); } drawAll(); chat(); btn(); const s = JSON.stringify(mine(day)); if (s !== was) { was = s; if (!drafts[day] && !$('#write').contains(document.activeElement)) { load(); if (view === 'write') drawWrite(); } } if (view === 'stat' && live) { clearTimeout(stat.t); stat.t = setTimeout(stat, 300); } };
/* 이름으로 들어가기 */
let sureName = '';
function nameStep(taken) { sureName = taken || ''; $('#wt').textContent = taken ? `${taken} 님의 기록이 이미 있습니다. 본인인가요?` : '본명을 적어 주세요'; $('#wp').textContent = taken ? '본인이면 그대로 이어서 씁니다. 이름이 같은 다른 사람이면 이름 뒤에 숫자나 반을 붙여 주세요.' : '이름으로 누구 기록인지 알아봅니다. 다른 기기에서도 같은 이름을 적으면 이어집니다.'; $('#wb').textContent = taken ? '네, 이어서 쓰기' : '시작하기'; $('#notme').hidden = !taken; $('#nameline').hidden = !!taken; if (!taken) $('#nick').focus(); }
async function enter() {
  const n = sureName || word($('#nick').value), b = $('#wb'); if (!n || b.disabled) return; b.disabled = true;
  try { const r = await Store.enter(n, !!sureName); if (r === 'taken') nameStep(n); else { note(''); load(); show(true); hint(); } } catch (x) { console.warn(x); say('들어가지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요'); } b.disabled = false;
}
const failed = k => { $('#note').dataset.k = k; note({ none: '아직 저장소가 연결되지 않았습니다.', login: '접속하지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요. 적던 기록은 이 기기에 남아 있습니다.', key: '초대 링크가 맞지 않습니다. 링크를 다시 받아 주세요.', slow: '기록을 불러오는 데 시간이 걸리고 있습니다. 계속 시도하는 중입니다.', lost: '연결이 끊겼습니다. 페이지를 새로 열어 주세요. 적던 기록은 이 기기에 남아 있습니다.' }[k]); };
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
if (['?all', '?chat'].includes(location.search)) { view = location.search.slice(1); history.replaceState({ v: view }, '', location.pathname + location.hash); } else view = history.state?.v || 'write'; load();
navigator.serviceWorker?.addEventListener('message', e => { if (['all', 'chat'].includes(e.data) && Store.room) { $$('dialog[open]').forEach(d => d.close()); to(e.data); } });
if (Store.pickRoom()) { show(); hint(); setTimeout(() => live || !Store.name || $('#note').textContent || failed('slow'), 10000); Store.open(changed, failed, chat); }
else { $('#gate').hidden = false; $('nav').hidden = true; $('#write').hidden = true; $('#who').hidden = true; }
