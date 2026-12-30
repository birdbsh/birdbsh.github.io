// 모아 보기: 일주일, 한 달, 분기, 반년, 1년
import { Store } from './store.js?v=16';
import { $, esc, MOOD, local, key, today, move, nice, clean, filled, avg, state, tile, tell, look, kind } from './core.js?v=16';
const KIND = { week: '일주일', month: '한 달', quarter: '분기', half: '반년', year: '1년' }, MON = { month: 1, quarter: 3, half: 6, year: 12 };
let type = 'month', off = 0, who = null, pick = '', turn = 0;
function span(t, n) {
  const d = local(today()); if (t === 'week') { const a = move(today(), -d.getDay() + n * 7), b = move(a, 6), s = k => nice(k).replace(/ .요일/, ''); return { a, b, name: `${s(a)} ~ ${s(b)}` }; }
  const L = MON[t], s = new Date(d.getFullYear(), Math.floor(d.getMonth() / L) * L + n * L, 1), e = new Date(s.getFullYear(), s.getMonth() + L, 0), y = s.getFullYear() + '년';
  return { a: key(s), b: key(e), s, name: t === 'month' ? `${y} ${s.getMonth() + 1}월` : t === 'quarter' ? `${y} ${s.getMonth() / 3 + 1}분기` : t === 'half' ? `${y} ${s.getMonth() ? '하반기' : '상반기'}` : y };
}
const M = l => avg(l.map(p => p.m).filter(Boolean)), S = l => avg(l.map(state).filter(Boolean)), one = x => x.toFixed(1);
const cell = (k, p, big) => `<div class="day">${p ? `<button type="button" class="${kind(p.m, state(p))}" style="${look(p.m, state(p))}" data-pick="${k}" ${big ? '' : 'tabindex="-1"'} aria-pressed="${pick === k}" aria-label="${nice(k)}, ${tell(p.m, state(p))}" title="${nice(k)}, ${tell(p.m, state(p))}"></button>` : `<i class="no${k > today() ? ' soon' : ''}"></i>`}${big ? `<small>${+k.slice(8)}</small>` : ''}</div>`;
const WD = [...'일월화수목금토'], wd = `<div class="grid wd" aria-hidden="true">${WD.map(x => `<small>${x}</small>`).join('')}</div>`;
function month(d, by, big) {
  const y = d.getFullYear(), m = d.getMonth(), n = new Date(y, m + 1, 0).getDate(), ks = Array.from({ length: n }, (_, i) => key(new Date(y, m, i + 1))), l = ks.map(k => by[k]).filter(Boolean);
  return `<div class="mon">${big ? wd : `<h3>${m + 1}월${l.length ? tile(M(l), S(l)) : ''}</h3>`}<div class="grid">${'<div></div>'.repeat(d.getDay())}${ks.map(k => cell(k, by[k], big)).join('')}</div></div>`;
}
const bars = (rows, total) => `<ul class="bars">${rows.map(([t, n, c]) => `<li><span>${esc(t)}</span><span class="track"><i style="width:${total ? n / total * 100 : 0}%;${c ? `background:${c}` : ''}"></i></span><b>${n}일</b></li>`).join('')}</ul>`;
const count = l => { const o = new Map(); l.flat().forEach(x => o.set(x, (o.get(x) || 0) + 1)); return [...o].sort((a, b) => b[1] - a[1]); };
const diff = (a, b, what) => { if (a == null || b == null) return ''; const d = +(a - b).toFixed(1); return `${what} ${d ? `${one(Math.abs(d))} ${d > 0 ? '올랐고' : '내렸고'}` : '그대로고'}`; };

export async function drawStats(names, me) {
  const root = $('#stat'), t = ++turn; if (!names.some(x => x[0] === who)) who = me; const cur = span(type, off), pre = span(type, off - 1);
  if (!root.firstChild) root.innerHTML = '<div class="wrap"><div class="title"><button type="button" class="back" data-back="1" aria-label="뒤로"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500"/></svg></button><h1>모아 보기</h1></div><div class="seg five5" id="kinds" role="group" aria-label="기간"></div><div class="tabs" id="whos" role="group" aria-label="사람 고르기"></div><div class="date"><button type="button" class="step" data-off="-1" aria-label="이전 기간">‹</button><h2 id="pname"></h2><button type="button" class="step" data-off="1" aria-label="다음 기간">›</button></div><div id="sbody"></div></div>';
  $('#kinds').innerHTML = Object.entries(KIND).map(([k, v]) => `<button type="button" id="k-${k}" data-kind="${k}" aria-pressed="${k === type}">${v}</button>`).join('');
  $('#whos').innerHTML = names.length > 1 ? names.map(([id, n], i) => `<button type="button" id="p-${i}" data-person="${esc(id)}" aria-pressed="${id === who}">${esc(n)}${id === me ? ' (나)' : ''}</button>`).join('') : '';
  $('#pname').textContent = cur.name; $('[data-off="1"]').disabled = off >= 0;
  if (!me) { $('#sbody').innerHTML = '<p class="tip">기록을 불러오는 중입니다.</p>'; return; }
  let raw; try { raw = await Store.range(who, pre.a, cur.b); } catch { if (t === turn) $('#sbody').innerHTML = '<p class="tip">기록을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 열어 주세요.</p>'; return; }
  if (t !== turn) return;
  const live = (Store.days[who] || []).filter(p => p.day >= pre.a && p.day <= cur.b), has = new Set(live.map(p => p.day)); // 방금 올라온 글도 바로 넣는다
  const all = [...live, ...raw.filter(p => !has.has(p.day))].map(x => ({ ...clean(x), day: x.day })).filter(filled), l = all.filter(p => p.day >= cur.a && p.day <= cur.b).sort((a, b) => a.day < b.day ? -1 : 1), old = all.filter(p => p.day < cur.a), by = Object.fromEntries(l.map(p => [p.day, p]));
  if (pick && !by[pick]) pick = '';
  const last = cur.b < today() ? cur.b : today(), days = Math.round((local(last) - local(cur.a)) / 864e5) + 1, m = M(l), s = S(l);
  const map = type === 'week' ? `<div class="mon week">${wd}<div class="grid">${Array.from({ length: 7 }, (_, i) => move(cur.a, i)).map(k => cell(k, by[k], true)).join('')}</div></div>`
    : `<div class="mons ${type}">${Array.from({ length: MON[type] }, (_, i) => month(new Date(cur.s.getFullYear(), cur.s.getMonth() + i, 1), by, type === 'month')).join('')}</div>`;
  const p = by[pick], got = p ? `<b>${nice(pick)}</b> ${tell(p.m, state(p))}${p.feel.length ? `. ${esc(p.feel.join(', '))}` : ''} <button type="button" class="text" data-open="${pick}">일기 보기</button>` : l.length ? '칸을 누르면 그날 일기가 나옵니다.' : '이 기간에는 기록이 없습니다.';
  const legend = `<div class="legend"><span>${[1, 2, 3, 4, 5].map(i => tile(i, 1)).join('')} 색은 기분, 노랄수록 좋음</span><span>${[1, 2, 3, 4, 5].map(i => `<i class="cell shape" style="border-radius:${(i - 1) * 12.5}%"></i>`).join('')} 모양은 몸 상태, 둥글수록 좋음</span></div>`;
  let h = `${raw.part ? '<p class="tip">인터넷이 끊겨 이 기기에 남아 있는 기록만으로 계산했습니다.</p>' : ''}${map}<p class="got" role="status">${got}</p>${legend}`;
  if (l.length) {
    const cmp = l.length > 2 && old.length > 2 ? [diff(m, M(old), '기분은'), diff(s, S(old), '몸 상태는')].filter(Boolean).join(', ').replace(/(올랐|내렸)고$/, '$1습니다').replace(/그대로고$/, '그대로입니다') : '';
    h += `<section class="mean"><div class="bigone">${tile(m, s)}</div><div><h2>이 기간의 평균</h2><p>${m ? `기분 <b>${one(m)}</b>` : ''}${m && s ? ', ' : ''}${s ? `몸 상태 <b>${one(s)}</b>` : ''} <span class="sub">(5점 만점)</span></p><p>${days}일 가운데 <b>${l.length}일</b> 기록했습니다.</p>${cmp ? `<p>바로 앞 기간보다 ${cmp}.</p>` : ''}</div></section><div class="two">`;
    if (m) h += `<section><h2>기분</h2>${bars([5, 4, 3, 2, 1].map(i => [MOOD[i - 1][1], l.filter(p => p.m === i).length, MOOD[i - 1][0]]), l.length)}</section>`;
    const f = count(l.map(p => p.feel)).slice(0, 8), b = count(l.map(p => p.body)).slice(0, 8);
    if (f.length) h += `<section><h2>자주 느낀 감정</h2>${bars(f, l.length)}</section>`;
    if (type !== 'week' && l.length > 6) h += `<section><h2>요일별 평균</h2><div class="mon"><div class="grid">${WD.map((w, i) => { const q = l.filter(p => local(p.day).getDay() === i); return `<div class="day">${q.length ? `<i class="${kind(M(q), S(q))}" style="${look(M(q), S(q))}" role="img" aria-label="${w}요일 평균 ${tell(M(q), S(q))}" title="${tell(M(q), S(q))}"></i>` : '<i class="no"></i>'}<small>${w}</small><small class="sub">${q.length}일</small></div>`; }).join('')}</div></div></section>`;
    if (b.length) h += `<section><h2>몸</h2>${bars(b, l.length)}</section>`;
    const g = l.filter(p => p.st >= 4 && p.m), z = l.filter(p => p.st && p.st <= 2 && p.m); if (g.length > 2 && z.length > 2) h += `<section><h2>긴장과 기분</h2><p>느긋한 날 ${g.length}일의 기분은 평균 <b>${one(M(g))}</b>, 긴장한 날 ${z.length}일은 <b>${one(M(z))}</b>입니다.</p></section>`;
    h += `</div><details${$('#tbl')?.open ? ' open' : ''} id="tbl"><summary>표로 보기</summary><div class="scroll"><table><thead><tr><th>날짜</th><th>기분</th><th>몸 상태</th><th>감정</th></tr></thead><tbody>${[...l].reverse().map(p => `<tr><td>${nice(p.day)}</td><td>${p.m ? MOOD[p.m - 1][1] : ''}</td><td>${state(p) ? one(state(p)) : ''}</td><td>${esc(p.feel.join(', '))}</td></tr>`).join('')}</tbody></table></div></details>`;
  }
  if ($('#sbody')._h !== h) { const a = document.activeElement?.dataset?.pick; $('#sbody').innerHTML = h; $('#sbody')._h = h; if (a) $(`[data-pick="${a}"]`)?.focus({ preventScroll: true }); }
}
export function statsClick(d) { // 눌린 단추가 이 화면 것이면 true
  if (d.kind) { type = d.kind; off = 0; pick = ''; } else if (d.off) { off = Math.min(0, off + +d.off); pick = ''; } else if (d.person) { who = d.person; pick = ''; } else if (d.pick) pick = pick === d.pick ? '' : d.pick; else return false; return true;
}
export const statsWho = () => who;
