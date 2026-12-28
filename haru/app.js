import { Store } from './store.js?v=5';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const MOOD = [['#27408b','가라앉음'],['#5b6fb5','처짐'],['#e8a5b3','보통'],['#f28a2e','괜찮음'],['#f7c52b','아주 좋음']];
const ENERGY = [['#4a2545','방전'],['#8a2f5c','부족'],['#d23b68','보통'],['#ff7f8c','충분'],['#ffe9e2','넘침']];
const SLEEP = ['거의 못 잠','설침','보통','잘 잠','푹 잠'], STRESS = ['느긋함','조금 있음','보통','빡빡함','터질 듯'];
const FEEL = '기쁨 설렘 뿌듯함 고마움 편안함 재미있음 무덤덤 심심함 멍함 불안 초조 답답함 서운함 외로움 슬픔 짜증 화남 후회'.split(' ');
const BODY = ['멀쩡함','피곤함','머리 아픔','속 불편','감기 기운','근육통','눈 피로','배고픔'];
const WHEN = ['아침','낮','저녁','밤'], HOW = ['좋았음','그냥 그럼','별로였음'];
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`, today = () => key(new Date());
const local = k => { const [y, m, d] = k.split('-'); return new Date(y, m - 1, d); }, move = (k, n) => { const d = local(k); d.setDate(d.getDate() + n); return key(d); };
const nice = k => { const d = local(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };
const isDate = k => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && key(local(k)) === k;
const clock = t => { const d = new Date(t), h = d.getHours(); return `${key(d) === today() ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 `}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, 0)}`; };
const say = m => { $('#say').textContent = m; clearTimeout(say.t); say.t = setTimeout(() => $('#say').textContent = '', m.length > 80 ? 20000 : 3500); };
const disk = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* 다른 사람이 쓴 값도 들어오므로 형식을 확인하고 쓴다 */
const int = (x, n) => Number.isInteger(x) && x >= 1 && x <= n ? x : null, str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', arr = x => Array.isArray(x) ? x : [];
const clean = (o = {}) => ({ m: int(o.m, 5), e: int(o.e, 5), sl: int(o.sl, 5), st: int(o.st, 5), feel: FEEL.filter(x => arr(o.feel).includes(x)), body: BODY.filter(x => arr(o.body).includes(x)),
  ev: arr(o.ev).slice(0, 10).map(v => ({ w: int(v?.w, 4), x: str(v?.x, 500), g: int(v?.g, 3) })), note: str(o.note, 2000), at: Number.isFinite(o.at) ? o.at : 0 });
const filled = d => !!(d.m || d.e || d.sl || d.st || d.feel.length || d.body.length || d.note.trim() || d.ev.some(v => v.x.trim()));
const nickOf = id => str(Store.people[id]?.nick, 12) || '이름 없음';
const posts = () => Object.entries(Store.days).flatMap(([uid, a]) => a.filter(p => isDate(p.id)).map(p => ({ ...clean(p), uid, day: p.id }))).filter(filled);
const talks = () => Object.entries(Store.talk).flatMap(([uid, a]) => a.filter(t => typeof t.text === 'string' && Number.isFinite(t.at)).map(t => ({ uid, id: t.id, to: t.to, day: t.day, at: t.at, text: t.text.slice(0, 1000) }))).sort((a, b) => a.at - b.at);

/* 색 네모 */
const sq = d => { const a = d.m && MOOD[d.m - 1][0], b = d.e && ENERGY[d.e - 1][0];
  if (!b) return [78, 54, 30].map((w, i) => `<i class="sq" style="width:${w}%;bottom:${7 + i * 5}%;border:2px solid ${a ? '#ffffff88' : '#d23b68'}"></i>`).join('');
  return `<i class="sq" style="width:${44 + d.e * 6}%;bottom:7%;background:${a ? `color-mix(in oklab,${a},${b})` : 'var(--line)'}"></i><i class="sq" style="width:${18 + d.e * 6}%;bottom:12%;background:${b}"></i>`; };
const back = d => d.m ? MOOD[d.m - 1][0] : 'var(--soft)';

/* ── 내 기록 ── */
const DK = 'haru-hankan-draft-2'; let drafts = disk.get(DK) || {}, day = today(), D, sending = false, view = 'write';
const mine = k => { const p = (Store.days[Store.me] || []).find(p => p.id === k); return p ? clean(p) : Store.older[k] ? clean(Store.older[k]) : null; };
const load = () => { D = clean(drafts[day] || mine(day) || {}); if (!D.ev.length) D.ev.push({ w: null, x: '', g: null }); };
const keep = () => { drafts[day] = D; disk.set(DK, drafts); btn(); };
const btn = () => { const b = $('#post'); if (b) { b.disabled = sending || !filled(D); b.textContent = sending ? '올리는 중' : mine(day) ? '고친 내용 올리기' : '모두에게 올리기'; } const s = $('#dst'); if (s) s.textContent = drafts[day] ? '아직 올리지 않은 내용이 있습니다. 이 기기에 임시로 저장됩니다.' : mine(day) ? '올린 기록입니다.' : ''; };
const swatch = (id, t, set) => `<fieldset><legend>${t}</legend><div class="five">${set.map((x, i) => `<button type="button" id="${id}${i + 1}" data-one="${id}" data-v="${i + 1}" aria-pressed="${D[id] === i + 1}"><i style="background:${x[0]}"></i>${x[1]}</button>`).join('')}</div></fieldset>`;
const seg = (id, t, set) => `<fieldset><legend>${t}</legend><div class="seg">${set.map((x, i) => `<button type="button" id="${id}${i + 1}" data-one="${id}" data-v="${i + 1}" aria-pressed="${D[id] === i + 1}">${x}</button>`).join('')}</div></fieldset>`;
const chips = (id, t, set) => `<fieldset><legend>${t}</legend><div class="chips">${set.map((x, i) => `<button type="button" id="${id}-${i}" data-many="${id}" data-x="${x}" aria-pressed="${D[id].includes(x)}">${x}</button>`).join('')}</div></fieldset>`;
const evRow = (v, i) => `<li><div class="chips" role="group" aria-label="${i + 1}번째 일의 시간">${WHEN.map((w, j) => `<button type="button" id="w${i}-${j}" data-ev="${i}" data-f="w" data-v="${j + 1}" aria-pressed="${v.w === j + 1}">${w}</button>`).join('')}</div>
  <textarea id="x${i}" data-evx="${i}" rows="2" maxlength="500" aria-label="${i + 1}번째 있었던 일" placeholder="무슨 일이 있었나요?">${esc(v.x)}</textarea>
  <div class="row between"><div class="chips" role="group" aria-label="${i + 1}번째 일이 어땠는지">${HOW.map((w, j) => `<button type="button" id="g${i}-${j}" data-ev="${i}" data-f="g" data-v="${j + 1}" aria-pressed="${v.g === j + 1}">${w}</button>`).join('')}</div>${D.ev.length > 1 ? `<button type="button" class="text" data-rm="${i}" aria-label="${i + 1}번째 일 빼기">빼기</button>` : ''}</div></li>`;
function drawWrite() {
  const f = document.activeElement?.id;
  $('#write').innerHTML = `<div class="home"><div class="field" id="field"><div class="big" id="big"></div></div><div class="panel">
  <div class="date"><button type="button" class="btn line" id="pd" aria-label="하루 전">이전</button><h1>${nice(day)}</h1><button type="button" class="btn line" id="nd" aria-label="하루 뒤" ${day >= today() ? 'disabled' : ''}>다음</button></div>
  <section><h2>기분</h2>${swatch('m', '전체적으로', MOOD)}${chips('feel', '어떤 감정이 있었나요? 여러 개 골라도 됩니다', FEEL)}</section>
  <section><h2>상태</h2>${swatch('e', '에너지', ENERGY)}${seg('sl', '잠', SLEEP)}${seg('st', '긴장과 스트레스', STRESS)}${chips('body', '몸', BODY)}</section>
  <section><h2>있었던 일</h2><ol class="evs">${D.ev.map(evRow).join('')}</ol>${D.ev.length < 10 ? '<button type="button" class="btn line" id="addev">일 하나 더 적기</button>' : ''}
  <div><label for="long">더 하고 싶은 말</label><textarea id="long" rows="5" maxlength="2000" placeholder="길게 적어도 됩니다.">${esc(D.note)}</textarea></div></section>
  <div class="send"><button type="button" class="btn" id="post"></button><p class="sub">초대 링크를 가진 사람 모두에게 보입니다. <span id="dst"></span></p></div></div></div>`;
  paint(); btn(); if (f) document.getElementById(f)?.focus({ preventScroll: true });
}
function paint() { $('#field').style.background = back(D); $('#big').innerHTML = sq(D); }

/* 이름 */
const askNick = force => new Promise(ok => { const n = Store.people[Store.me]?.nick; if (n && !force) return ok(true); const d = $('#dlg'); $('#nick').value = n || ''; d.returnValue = ''; d.showModal();
  d.onclose = async () => { const v = $('#nick').value.trim(); if (d.returnValue !== 'ok' || !v) return ok(false); try { if (await Store.setNick(v) === 'later') later(); Store.people[Store.me] = { nick: v }; ok(true); } catch { blocked(); ok(false); } }; });
const later = () => say('인터넷 연결이 느리거나 끊겨 있습니다. 연결되면 자동으로 올라갑니다');
const blocked = () => say('저장하지 못했습니다. 쓸 권한이 있는지, 인터넷이 연결됐는지 확인하세요. 적은 내용은 그대로 있습니다');
const ready = () => { if (Store.canWrite && live) return true; say($('#note').textContent || '아직 연결 중입니다. 잠시 뒤 다시 눌러 주세요'); return false; };
async function post() {
  if (sending || !ready() || !await askNick()) return;
  const k = day, body = clean(D); body.ev = body.ev.map(v => ({ ...v, x: v.x.trim() })).filter(v => v.x); body.note = body.note.trim(); body.at = mine(k)?.at || Date.now();
  sending = true; btn();
  try { const w = await Store.saveDay(k, body, !mine(k)); delete drafts[k]; disk.set(DK, drafts); (Store.days[Store.me] ||= []); if (!mine(k)) Store.days[Store.me].unshift({ ...body, id: k, uid: Store.me }); sending = false; load(); who = ''; to('all'); w === 'later' ? later() : say('올렸습니다'); }
  catch { sending = false; blocked(); } btn();
}

/* ── 모두의 기록 ── */
let who = '', max = 20, live = false; const cards = new Map(), text = {}; let sure = '';
const SK = 'haru-hankan-seen'; let seen = disk.get(SK) || 0;
const body = p => { const st = [p.e && `에너지 ${ENERGY[p.e - 1][1]}`, p.sl && `잠은 ${SLEEP[p.sl - 1]}`, p.st && `긴장 ${STRESS[p.st - 1]}`, ...p.body].filter(Boolean), id = p.uid + p.day;
  return `<div class="who"><div class="tile" style="background:${back(p)}">${sq(p)}</div><div><h3>${esc(nickOf(p.uid))}</h3>${p.m ? `<p class="mood">${MOOD[p.m - 1][1]}</p>` : ''}${p.feel.length ? `<p>${p.feel.join(', ')}</p>` : ''}${st.length ? `<p class="sub">${st.join(', ')}</p>` : ''}</div></div>
  ${p.ev.some(v => v.x) ? `<ul class="done">${p.ev.filter(v => v.x).map(v => `<li>${v.w ? `<b>${WHEN[v.w - 1]}</b>` : ''}<div><p>${esc(v.x)}</p>${v.g ? `<p class="sub">${HOW[v.g - 1]}</p>` : ''}</div></li>`).join('')}</ul>` : ''}${p.note ? `<p class="long">${esc(p.note)}</p>` : ''}
  ${p.uid === Store.me ? `<div class="row"><button class="text" data-fix="${p.day}">고치기</button>${del('p', p.uid, p.day)}</div>` : ''}`; };
const del = (t, uid, id) => { const k = [t, uid, id].join('|'); return `<button class="text" data-del="${esc(k)}">${sure === k ? '정말 지우기' : '지우기'}</button>`; };
const line = t => `<li class="${t.uid === Store.me ? 'me' : ''}"><p class="sub"><b>${esc(nickOf(t.uid))}</b> ${clock(t.at)}</p><p class="long">${esc(t.text)}</p>${t.uid === Store.me || t.to === Store.me ? del('t', t.uid, t.id) : ''}</li>`;
const put = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
function card(k, make) { let el = cards.get(k); if (!el) { el = make(); cards.set(k, el); } return el; }
function drawAll() {
  const root = $('#all'); if (!root.firstChild) root.innerHTML = '<div class="wrap"><div class="head"><h1>모두의 기록</h1></div><div class="chips" id="people" role="group" aria-label="사람 고르기"></div><p id="empty" class="tip"></p><div id="feed"></div><button class="btn line" id="more">더 보기</button></div>';
  const all = posts(), tk = talks(), ids = [...new Set(all.map(p => p.uid))]; if (who && !ids.includes(who)) who = '';
  const list = all.filter(p => !who || p.uid === who).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at), page = list.slice(0, max);
  put($('#people'), ids.length > 1 ? ['', ...ids].map(i => `<button data-who="${esc(i)}" aria-pressed="${who === i}">${i ? esc(nickOf(i)) : '모두'}</button>`).join('') : '');
  $('#empty').hidden = !!list.length; $('#empty').textContent = live ? '아직 올라온 기록이 없습니다. 내 기록에서 첫 칸을 올려 보세요.' : '기록을 불러오는 중입니다.'; $('#more').hidden = list.length <= max && !Store.more;
  const want = [], keys = new Set(); let last = '';
  for (const p of page) {
    if (p.day !== last) { last = p.day; const k = 'd' + p.day; keys.add(k); want.push(card(k, () => { const h = document.createElement('h2'); h.className = 'dh'; h.textContent = nice(p.day); return h; })); }
    const k = p.uid + '/' + p.day; keys.add(k);
    const el = card(k, () => { const a = document.createElement('article'); a.innerHTML = `<div class="body"></div><section class="talk"><ul></ul><form data-to="${esc(p.uid)}" data-day="${p.day}"><textarea rows="1" maxlength="1000"></textarea><button class="btn">보내기</button></form></section>`; const t = $('textarea', a); t.value = text[k] || ''; t.oninput = () => { text[k] = t.value; grow(t); }; return a; });
    put($('.body', el), body(p)); const c = tk.filter(t => t.to === p.uid && t.day === p.day); put($('ul', $('.talk', el)), c.map(line).join(''));
    const t = $('.talk textarea', el), hint = c.length ? '이어서 말하기' : `${nickOf(p.uid)}님의 하루에 말 걸기`; t.placeholder = hint; t.setAttribute('aria-label', hint); el.dataset.empty = !c.length; want.push(el);
  }
  for (const [k, el] of cards) if (!keys.has(k)) { el.remove(); cards.delete(k); }
  want.forEach((el, i) => { const c = $('#feed').children[i]; if (c !== el) $('#feed').insertBefore(el, c || null); });
  const n = [...all, ...tk].filter(x => x.uid !== Store.me && x.at > seen).length, on = view === 'all';
  if (on && !document.hidden && live) { seen = Date.now(); disk.set(SK, seen); } const b = $('#fresh'); b.hidden = on || !n; b.textContent = n; b.setAttribute('aria-label', `새 글 ${n}개`);
}
const grow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
async function talk(f) {
  const t = $('textarea', f), v = t.value.trim(); if (!v || f._busy || !ready() || !await askNick()) return; f._busy = true;
  try { if (await Store.say(f.dataset.to, f.dataset.day, v) === 'later') later(); t.value = ''; delete text[f.dataset.to + '/' + f.dataset.day]; grow(t); } catch { blocked(); } f._busy = false;
}

/* 이동과 입력 */
function show(top) { const all = view === 'all'; $('#write').hidden = all; $('#all').hidden = !all; $$('nav [data-view]').forEach(a => (a.dataset.view === 'all') === all ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); drawAll(); if (!all) drawWrite(); if (top) scrollTo(0, 0); }
// 주소의 # 뒤는 방 열쇠라서 그대로 두고, 화면 이동은 기록(state)으로만 남긴다
const to = v => { if (v !== view) { view = v; history.pushState({ v }, ''); } show(true); };
const go = async k => { if (live && !mine(k) && Store.more) try { await Store.fetchDay(k); } catch { return say('그날 기록을 불러오지 못했습니다. 인터넷 연결을 확인하세요'); } day = k; load(); to('write'); };
addEventListener('popstate', e => { view = e.state?.v || 'write'; show(true); });
addEventListener('hashchange', () => { const r = Store.findRoom(location.hash); if (r && r !== Store.room) location.reload(); });
const copy = async (t, m) => { try { await navigator.clipboard.writeText(t); say(m); } catch { say('복사가 막혀 있습니다. 브라우저 권한을 확인하세요'); } };
addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.one) { const v = +d.v; D[d.one] = D[d.one] === v ? null : v; $$(`[data-one=${d.one}]`).forEach(x => x.setAttribute('aria-pressed', D[d.one] === +x.dataset.v)); paint(); keep(); }
  else if (d.many) { const a = D[d.many], i = a.indexOf(d.x); i < 0 ? a.push(d.x) : a.splice(i, 1); b.setAttribute('aria-pressed', i < 0); keep(); }
  else if (d.ev) { const v = D.ev[d.ev]; v[d.f] = v[d.f] === +d.v ? null : +d.v; $$(`[data-ev="${d.ev}"][data-f=${d.f}]`).forEach(x => x.setAttribute('aria-pressed', v[d.f] === +x.dataset.v)); keep(); }
  else if (d.rm) { D.ev.splice(d.rm, 1); keep(); drawWrite(); }
  else if (b.id === 'addev') { D.ev.push({ w: null, x: '', g: null }); keep(); drawWrite(); $('#x' + (D.ev.length - 1)).focus(); }
  else if (b.id === 'pd') go(move(day, -1)); else if (b.id === 'nd') go(move(day, 1));
  else if (b.id === 'post') post();
  else if (d.view) to(d.view);
  else if (b.id === 'setup') { $('#myname').textContent = Store.people[Store.me] ? nickOf(Store.me) : '아직 없음'; $('#ck').value = ''; bell(); $('#set').showModal(); }
  else if (d.sound) { try { await Store.setSound(d.sound); } catch { say('이 브라우저가 설정 저장을 막고 있습니다'); } bell(); }
  else if (d.bell) { const on = d.bell === 'on'; if (d.bell === 'no') { disk.set('haru-hankan-nobell', 1); return hint(); } if (!ready()) return; b.disabled = true;
    try { if (on) { if (!await Store.bellOn()) say('알림이 막혀 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요'); else await tryBell(); } else { await Store.bellOff(); say('알림을 껐습니다'); } } catch (x) { console.warn(x); say(`알림을 바꾸지 못했습니다. 이 문구를 만든 사람에게 보내 주세요: ${String(x.code || x.name)} ${String(x.message).slice(0, 120)}`); } b.disabled = false; bell(); hint(); }
  else if (b.id === 'belltest') { b.disabled = true; try { await tryBell(); } catch (x) { say('시험 알림을 보내지 못했습니다. ' + String(x.message).slice(0, 150)); } b.disabled = false; }
  else if (b.id === 'rename') { $('#set').close(); if (ready() && await askNick(true)) drawAll(); }
  else if (b.id === 'invite') { $('#set').close(); copy(Store.link(), '초대 링크를 복사했습니다'); }
  else if (b.id === 'code') { $('#set').close(); Store.code ? copy(Store.code, '이어쓰기 코드를 복사했습니다. 메모장에 보관하세요') : say('아직 연결 중입니다. 잠시 뒤 다시 해 주세요'); }
  else if (b.id === 'usecode') { if (await Store.useCode($('#ck').value)) location.reload(); else { $('#set').close(); say('코드가 맞지 않습니다. 24자를 모두 붙여 넣었는지 확인하세요'); } }
  else if (b.id === 'more') { max += 20; if (Store.more && max > 60) Store.loadMore(changed, failed); drawAll(); }
  else if (d.who !== undefined) { who = d.who; max = 20; drawAll(); }
  else if (d.fix) go(d.fix);
  else if (d.del) { if (sure !== d.del) { sure = d.del; drawAll(); setTimeout(() => { if (sure === d.del) { sure = ''; drawAll(); } }, 4000); return; } sure = ''; const [t, u, i] = d.del.split('|'); try { await (t === 'p' ? Store.delDay(u, i) : Store.delTalk(u, i)); say('지웠습니다'); } catch { blocked(); } drawAll(); }
});
addEventListener('input', e => { const t = e.target; if (t.dataset.evx) D.ev[t.dataset.evx].x = t.value; else if (t.id === 'long') D.note = t.value; else return; keep(); });
addEventListener('submit', e => { if (e.target.dataset.to) { e.preventDefault(); talk(e.target); } });
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches && e.target.closest('.talk form')) { e.preventDefault(); talk(e.target.form); } });
let now = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== now) { if (day === now) { day = today(); load(); } now = today(); show(); } else drawAll(); });

const note = m => { $('#note').textContent = m; $('#note').hidden = !m; };
let was = null;
const changed = sure => { if (sure) { live = true; if (['slow', 'lost'].includes($('#note').dataset.k)) note(''); hint(); } drawAll(); btn(); const s = JSON.stringify(mine(day)); if (s !== was) { was = s; if (!drafts[day] && !$('#write').contains(document.activeElement)) { load(); if (view === 'write') drawWrite(); } } };
const failed = k => { $('#note').dataset.k = k; note({ none: '아직 저장소가 연결되지 않았습니다.', login: '접속하지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요. 적던 기록은 이 기기에 남아 있습니다.', key: '초대 링크가 맞지 않습니다. 링크를 다시 받아 주세요.', slow: '기록을 불러오는 데 시간이 걸리고 있습니다. 계속 시도하는 중입니다.', lost: '연결이 끊겼습니다. 페이지를 새로 열어 주세요. 적던 기록은 이 기기에 남아 있습니다.' }[k]); };
// 아이폰의 홈 화면 앱과 카카오톡 같은 앱 속 브라우저는 저장 공간이 따로라서, 이름을 정하기 전에 알려 준다
const tryBell = async () => { const r = await Store.bellTest(); say(r === 'ok' ? '알림을 켰습니다. 곧 시험 알림이 옵니다' : `알림은 켰지만 시험 알림을 보내지 못했습니다. 이 문구를 만든 사람에게 보내 주세요: ${r}`); };
function bell() {
  const can = Store.bellCan(), on = Store.bell(), ios = /iPhone|iPad/.test(navigator.userAgent); $('#belltext').textContent = on ? '켜져 있습니다. 다른 사람이 기록이나 말을 올리면 알려 드립니다.' : can ? Notification.permission === 'denied' ? '막혀 있습니다. 휴대폰 설정에서 이 앱의 알림을 허용해 주세요.' : '꺼져 있습니다.' : ios ? '아이폰은 홈 화면에 추가한 아이콘으로 열어야 켤 수 있습니다(iOS 16.4 이상).' : '이 브라우저에서는 알림을 쓸 수 없습니다. 크롬으로 열어 주세요.';
  const b = $('#bell'); b.hidden = !can; b.textContent = on ? '알림 끄기' : '알림 켜기'; b.dataset.bell = on ? 'off' : 'on';
  $('#sound').hidden = $('#belltest').hidden = !on; $$('[data-sound]').forEach(x => x.setAttribute('aria-pressed', x.dataset.sound === Store.sound()));
}
function hint() {
  const u = navigator.userAgent, h = $('#hint'), ios = /iPhone|iPad/.test(u), app = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
  h.hidden = true;
  const inside = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(u);
  if (app || Store.people[Store.me] || !(ios || inside)) { if (!Store.bellCan() || Store.bell() || Notification.permission === 'denied' || disk.get('haru-hankan-nobell')) return; put(h, '<p>다른 사람이 글을 올리면 앱을 닫아 두어도 알려 드립니다. 이 기기에서 한 번 켜 주세요.</p><div class="row"><button class="btn" data-bell="on">알림 켜기</button><button class="btn line" data-bell="no">괜찮아요</button></div>'); h.hidden = false; return; }
  h._h = null;
  if (/KAKAOTALK/i.test(u)) h.innerHTML = `<p>카카오톡 안에서 열렸습니다. 바로가기를 만들 수 있도록 원래 쓰는 브라우저로 옮긴 뒤 시작하세요.</p><p><a href="kakaotalk://web/openExternal?url=${encodeURIComponent(Store.link())}">브라우저로 열기</a></p>`;
  else if (/Instagram|FBAN|FBAV|Line\//.test(u)) h.innerHTML = '<p>다른 앱 안에서 열렸습니다. 메뉴에서 사파리나 크롬으로 연 뒤 시작하세요.</p>';
  else if (ios) h.innerHTML = '<p>먼저 공유 버튼에서 “홈 화면에 추가”를 하고, 새로 생긴 아이콘으로 들어가 시작하세요. 아이폰은 사파리와 홈 화면 앱의 저장 공간이 따로라서, 여기서 시작하면 다른 사람으로 나뉩니다.</p>';
  else return; h.hidden = false;
}
$('#gf').addEventListener('submit', e => { e.preventDefault(); const r = Store.findRoom($('#gk').value.trim()); if (r) location.hash = r; else say('초대 링크 전체를 붙여 넣어 주세요'); });
if (location.search === '?all') { view = 'all'; history.replaceState({ v: 'all' }, '', location.pathname + location.hash); } else view = history.state?.v || 'write'; load();
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'all' && Store.room) { if ($('#set').open) $('#set').close(); to('all'); } });
if (Store.pickRoom()) { show(); hint(); setTimeout(() => live || $('#note').textContent || failed('slow'), 10000); Store.open(changed, failed); }
else { $('#gate').hidden = false; $('nav').hidden = true; $('#write').hidden = true; }
