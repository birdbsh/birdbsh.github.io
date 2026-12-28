const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rareOf = Object.fromEntries(RARE.map(r => [r.id, r]));
const nameOf = k => (CLOUDS[k] || rareOf[k]).ko;
const photosOf = k => PHOTOS.filter(p => p.k === k);
const img = p => `<img src="photos/${p.f}" alt="${esc(p.alt)}" loading="lazy">`;
const pic = (k, i = 0) => { const p = photosOf(k); return p.length ? img(p[i % p.length]) : scene(k, nameOf(k)); };
const label = t => t.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => c.dataset.l = t.tHead.rows[0].cells[i].textContent));
const rows = (id, data) => { const t = $(id); t.tBodies[0].innerHTML = data.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join(''); label(t); };

/* 화면 전환 */
const VIEWS = ['sky', 'tell', 'air', 'weather', 'rain', 'night', 'quiz', 'log'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'sky';
  VIEWS.forEach(x => $('#v-' + x).hidden = x !== v);
  $$('#nav a').forEach(a => { const on = a.hash === '#' + v; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) $('#nav').scrollLeft = a.offsetLeft - 60; });
  if (v === 'air') drawAir(); if (v === 'quiz') quizHome(); if (v === 'weather') drawStory(); if (v === 'night' && typeof NT !== 'undefined') NT.open();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });

/* 도감 */
const POS = { // [왼쪽%, 위%, 너비%] 넓은 화면 / 휴대폰
  Ci: [[0, 4, 21], [0, 2, 47]], Cc: [[28, 5, 19], [53, 3, 45]], Cs: [[51, 1, 23], [1, 16.5, 46]],
  Ac: [[1, 34, 21], [0, 35, 46]], As: [[25, 38, 22], [0, 47, 46]], Ns: [[50, 40, 22], [0, 59, 46]],
  Cb: [[75, 8, 25], [50, 21, 50]], Cu: [[1, 65, 22], [52, 73, 47]], Sc: [[27, 65, 22], [0, 76, 47]], St: [[52, 66, 22], [26, 87, 47]] };
const wide = matchMedia('(min-width:761px)');
function drawSky() {
  const m = wide.matches ? 0 : 1, lv = m ? [0, 33.5, 73] : [0, 32, 64];
  $('#skymap').innerHTML = [['상층', '약 5~13km'], ['중층', '약 2~7km'], ['하층', '약 2km 아래']].map((l, i) => `<div class="lv" style="top:${lv[i]}%"><b>${l[0]}</b><span>${l[1]}</span></div>`).join('') +
    ORDER.map(k => { const p = POS[k][m]; return `<button data-k="${k}" class="${k === 'Cb' ? 'tall' : ''}" style="left:${p[0]}%;top:${p[1]}%;width:${p[2]}%">${k === 'Cb' ? '<img src="art/tall-Cb.webp" alt="">' : cut(k)}<span class="nm">${CLOUDS[k].ko}<small><span class="lat">${CLOUDS[k].la} </span>${k}</small></span></button>`; }).join('');
}
function openCloud(k) {
  const c = CLOUDS[k], ph = photosOf(k), v = c.vs && PAIRS.find(p => (p.a === k && p.b === c.vs) || (p.b === k && p.a === c.vs));
  $('#dlgb').innerHTML = `<h2 id="dlgh" style="margin-top:0">${c.ko} <span class="muted">${c.la} (${k})</span></h2><p class="muted">${LEVELS[c.level]}, 다른 이름: ${c.other}</p>
  <div class="strip">${ph.map(p => `<figure><div class="pic">${img(p)}</div><figcaption>${esc(p.au)}, ${esc(p.lic)}</figcaption></figure>`).join('')}<figure><div class="pic">${scene(k, c.ko + ' 그림')}</div><figcaption>특징을 강조한 그림</figcaption></figure></div>
  <dl class="dl"><dt>생김새</dt><dd>${c.look}</dd><dt>해</dt><dd>${c.sun}</dd><dt>비·눈</dt><dd>${c.rain}</dd><dt>날씨 신호</dt><dd>${c.sign}</dd><dt>높이</dt><dd>${c.h}</dd><dt>성분</dt><dd>${c.made}</dd>
  ${c.sub.length ? `<dt>종</dt><dd><ul class="sub">${c.sub.map(s => `<li>${s[0]}: ${s[1]}</li>`).join('')}</ul></dd>` : ''}
  ${v ? `<dt>헷갈리면</dt><dd><b>${nameOf(c.vs)}과 견준다. ${v.q}</b><br>${nameOf(v.a)}: ${v.x}<br>${nameOf(v.b)}: ${v.y}</dd>` : ''}</dl>`;
  $('#dlg').showModal(); $('#dlg').scrollTop = 0;
}
function openRare(id) {
  const r = rareOf[id];
  $('#dlgb').innerHTML = `<h2 id="dlgh" style="margin-top:0">${r.ko}</h2><div class="strip">${photosOf(id).map(p => `<figure><div class="pic">${img(p)}</div><figcaption>${esc(p.au)}, ${esc(p.lic)}</figcaption></figure>`).join('')}<figure><div class="pic">${scene(id, r.ko + ' 그림')}</div><figcaption>특징을 강조한 그림</figcaption></figure></div><p style="margin-top:14px">${r.p}</p><p class="act ${r.danger ? 'bad' : ''}">${r.act}</p>`;
  $('#dlg').showModal();
}
$('#dlgx').onclick = () => $('#dlg').close();
$('#dlg').onclick = e => { if (e.target === $('#dlg')) $('#dlg').close(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-k]'), r = e.target.closest('[data-rare]'); if (b) openCloud(b.dataset.k); if (r) openRare(r.dataset.rare); });
function drawTable() {
  const m = $('#mask').checked, cell = t => m ? `<button class="masked" data-t="${esc(t)}">눌러서 보기</button>` : t;
  $('#maskhint').hidden = !m;
  rows('#tbl', ORDER.map(k => { const c = CLOUDS[k]; return [`<span class="thumb">${pic(k)}</span><button class="link" data-k="${k}">${c.ko}</button><br><span class="muted">${c.la}, ${LEVELS[c.level]}</span>`, cell(c.look), cell(c.sun), cell(c.rain)]; }));
}
$('#mask').onchange = drawTable;
$('#tbl').addEventListener('click', e => { const b = e.target.closest('.masked'); if (b) b.replaceWith(b.dataset.t); });

/* 구별하기 */
let trail = [];
function drawKey() {
  const last = trail.at(-1), at = last ? last.to : 'start', crumbs = trail.length ? `<div class="trail">${trail.map(t => `<span>${t.txt}</span>`).join('')}</div>` : '';
  const back = trail.length ? `<div class="btns"><button class="sec" id="kback">한 단계 뒤로</button><button class="sec" id="kzero">처음부터</button></div>` : '';
  if (at[0] === '=') {
    const k = at.slice(1), c = CLOUDS[k];
    $('#key').innerHTML = crumbs + `<div class="result"><div class="pic">${pic(k)}</div><div><h2>${nameOf(k)}일 가능성이 큽니다</h2><p>${c ? c.look : rareOf[k].p}</p><p>${c ? c.sign : rareOf[k].act}</p><div class="btns">${c ? `<button class="main" data-k="${k}">자세히 보기</button>` : ''}<button class="sec" id="klog">관측 일지에 적기</button></div></div></div>` + back;
    $('#klog').onclick = () => { if (c && !draft.clouds.includes(k)) draft.clouds.push(k); saveDraft(); drawForm(); location.hash = 'log'; };
  } else {
    const n = KEY[at];
    $('#key').innerHTML = crumbs + `<h2>${n.q}</h2>${n.note ? `<p class="muted">${n.note}</p>` : ''}<div class="opts">${n.a.map((a, i) => `<button class="opt" data-i="${i}"><b>${a[0]}</b><span>${a[1]}</span></button>`).join('')}</div>` + back;
    $$('#key .opt').forEach(b => b.onclick = () => { const a = n.a[b.dataset.i]; trail.push({ txt: a[0], to: a[2] }); drawKey(); });
  }
  if (trail.length) { $('#kback').onclick = () => { trail.pop(); drawKey(); }; $('#kzero').onclick = () => { trail = []; drawKey(); }; }
}
let pair = 0;
function drawPair() {
  $('#pairnav').innerHTML = PAIRS.map((p, i) => `<button aria-pressed="${i === pair}" data-i="${i}">${nameOf(p.a)} / ${nameOf(p.b)}</button>`).join('');
  $$('#pairnav button').forEach(b => b.onclick = () => { pair = +b.dataset.i; drawPair(); $$('#pairnav button')[pair].focus(); });
  const p = PAIRS[pair]; $('#pair').innerHTML = `<p class="pairq">${p.q}</p><div class="duo">${[['a', 'x'], ['b', 'y']].map(([n, t]) => `<div><div class="pic">${pic(p[n], 1)}</div><h3>${nameOf(p[n])}</h3><p>${p[t]}</p></div>`).join('')}</div>`;
}

/* 원리 */
const PRE = [['여름 오후 소나기', 32, 23, 6.8, 2.6], ['장마철 층구름', 24, 22, 4, 1.6], ['뚜껑에 눌린 날', 30, 20, 6.4, 1.5], ['건조한 봄날', 22, 3, 8, 1.8], ['맑은 겨울 밤', -3, -6, 3, .3]];
const air = { T: 32, D: 23, G: 6.8, L: 2.6 }; let anim = 0;
$('#presets').innerHTML = PRE.map((p, i) => `<button data-i="${i}">${p[0]}</button>`).join('');
$$('#presets button').forEach(b => b.onclick = () => { [, air.T, air.D, air.G, air.L] = PRE[b.dataset.i]; drawAir(); });
['T', 'D', 'G', 'L'].forEach(k => $('#s' + k).oninput = e => { air[k] = +e.target.value; if (k === 'D' && air.D > air.T) air.T = Math.min(36, air.D); if (k === 'T' && air.D > air.T) air.D = air.T; drawAir(); });
const km = z => z < 1 ? Math.round(z * 100) * 10 + 'm' : z.toFixed(1) + 'km';
function drawAir() {
  const r = lift(air.T, air.D, air.G, air.L), Z = 14;
  for (const k of ['T', 'D', 'G', 'L']) $('#s' + k).value = air[k];
  $('#oT').textContent = air.T + '도'; $('#oD').textContent = air.D + '도'; $('#oG').textContent = air.G.toFixed(1) + '도/km'; $('#oL').textContent = km(air.L);
  $$('#presets button').forEach((b, i) => b.setAttribute('aria-pressed', PRE[i].slice(1).every((v, j) => v === [air.T, air.D, air.G, air.L][j])));
  const W = $('#chart').clientWidth || 500, H = $('#chart').clientHeight || 400, x0 = 44, y1 = H - 40, tmax = air.T + 4, tmin = Math.min(...r.pts.filter(p => p[0] <= Math.max(r.top + 1, 4)).map(p => Math.min(p[1], p[2]))) - 4, zmax = Math.min(Z, Math.max(5, r.top + 1.5));
  const X = t => x0 + (t - tmin) / (tmax - tmin) * (W - x0 - 12), Y = z => y1 - z / zmax * (y1 - 14), P = r.pts.filter(p => p[0] <= zmax + .01);
  const line = i => P.map((p, j) => (j ? 'L' : 'M') + X(p[i]).toFixed(1) + ' ' + Y(p[0]).toFixed(1)).join('');
  const area = (a, b, cls) => { const q = P.filter(p => p[0] >= a - .01 && p[0] <= b + .01); return q.length > 1 ? `<path d="${q.map((p, j) => (j ? 'L' : 'M') + X(p[1]) + ' ' + Y(p[0])).join('')}${q.reverse().map(p => 'L' + X(p[2]) + ' ' + Y(p[0])).join('')}Z" fill="${cls}"/>` : ''; };
  let g = '';
  for (let z = 0; z <= zmax; z += zmax > 8 ? 2 : 1) g += `<path d="M${x0} ${Y(z)}H${W}" stroke="var(--line)"/><text x="${x0 - 8}" y="${Y(z) + 5}" text-anchor="end">${z}</text>`;
  const st = tmax - tmin > 50 ? 20 : 10; for (let t = Math.ceil(tmin / st) * st; t <= tmax; t += st) g += `<text x="${X(t)}" y="${H - 20}" text-anchor="middle">${t}</text>`;
  const mark = (z, t, up) => z > .05 && z < zmax ? `<path d="M${x0} ${Y(z)}H${W}" stroke="var(--mut)" stroke-dasharray="5 4"/><text x="${W - 4}" y="${Y(z) + (up ? -6 : 16)}" text-anchor="end" font-weight="700">${t}</text>` : '';
  const near = r.lfc !== null && Math.abs(r.lfc - r.lcl) < zmax / 12;
  $('#chart').setAttribute('viewBox', `0 0 ${W} ${H}`);
  $('#chart').innerHTML = `<g font-size="13" fill="currentColor">${r.lfc !== null ? area(0, r.lfc, 'light-dark(#9cc6e6,#2f6796)') + area(r.lfc, Math.min(r.el, zmax), 'light-dark(#f7b48f,#8a4324)') : area(0, Math.min(air.L, zmax), 'light-dark(#9cc6e6,#2f6796)')}${g}
   <path d="${line(1)}" fill="none" stroke="var(--ink)" stroke-width="3"/><path d="${line(2)}" fill="none" stroke="var(--hot)" stroke-width="3"/>
   ${mark(r.lcl, near ? '구름 밑면, 바로 위부터 스스로 솟음' : '구름 밑면', 0)}${r.lfc !== null && !near ? mark(r.lfc, '스스로 솟기 시작', 1) : ''}${r.free ? mark(r.el, '구름 꼭대기', 1) : ''}
   <text x="4" y="12">km</text><text x="${W - 4}" y="${H - 3}" text-anchor="end">온도(도)</text></g>`;
  // 구름 기둥
  const h = 400, yy = z => h - 26 - z / zmax * (h - 40), base = yy(r.lcl), th = base - yy(r.top); let c = '';
  if (r.cloud) c = th < 46 ? `<g transform="translate(-60 ${base - th})"><rect x="40" width="260" height="${Math.max(8, th)}" rx="${Math.min(16, th / 2)}" fill="#dfe8ef" filter="url(#rough)"/></g>` : puff(100, base, r.top > 8 ? 130 : 110, th, { seed: 13, n: 5, shade: r.top > 7 ? '#6d8299' : '#9fb6cb' }) + (r.top > 9 ? `<ellipse cx="100" cy="${yy(r.top) + 12}" rx="96" ry="13" fill="#f4f8fb" filter="url(#rough)"/>` : '') + (th > 150 ? `<g transform="translate(0 ${base})">${rain(50, 150, 4, h - base - 20, 26, .8)}</g>` : '');
  const py = yy(Math.min(r.top, zmax));
  $('#column').innerHTML = `<svg viewBox="0 0 200 ${h}" preserveAspectRatio="xMidYMax slice">${c}<rect y="${h - 26}" width="200" height="26" fill="#2c6249"/>${r.cloud ? '' : `<circle cx="100" cy="${py}" r="17" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="6 5"/>`}</svg>`;
  const txt = { stable: '절대 안정', cond: '조건부 불안정', abs: '절대 불안정' }[r.cls];
  let head, body;
  if (!r.cloud) { head = '구름이 생기지 않습니다'; body = `공기가 ${km(r.top)}까지만 올라갔는데 구름 밑면은 ${km(r.lcl)}입니다. ${r.lcl > 1.5 ? '공기가 건조해 훨씬 더 올라가야 포화됩니다.' : '조금만 더 밀어 올리면 구름이 됩니다.'}`; }
  else if (r.free) { const d = r.top - r.lcl; head = r.top > 8 ? '적란운까지 자랍니다' : d > 2.5 ? '웅대적운으로 자랍니다' : '작은 적운이 생깁니다'; body = `${km(r.lfc)}를 넘는 순간 둘레보다 따뜻해져 스스로 솟습니다. 둘레와 온도가 다시 같아지는 ${km(r.el)} 부근에서 멈춥니다.`; }
  else { head = '얕은 층구름에서 멈춥니다'; body = r.lfc === null ? `포화된 뒤에도 둘레보다 차가워 스스로 솟지 못합니다. 억지로 밀어 올린 ${km(r.top)}까지만 구름이 되어 층운·층적운처럼 퍼집니다.` : `${km(r.lfc)}까지 올려야 스스로 솟는데 ${km(r.top)}에서 힘이 빠졌습니다. 에너지는 있지만 뚜껑을 뚫지 못한 상태입니다. 밀어 올리는 높이를 키워 보세요.`; }
  $('#column').setAttribute('aria-label', head);
  $('#verdict').innerHTML = `<strong>${head}</strong><p>${body}</p><div class="nums"><div><span>안정도</span><b>${txt}</b></div><div><span>습윤 단열 감률 (구름 밑면)</span><b>${r.gm.toFixed(1)}도/km</b></div><div><span>CAPE</span><b>${Math.round(r.cape / 10) * 10} J/kg</b></div><div><span>CIN</span><b>${r.cin === null ? '해당 없음' : Math.max(0, Math.round(-r.cin)) + ' J/kg'}</b></div></div>`;
  const pc = v => (Math.min(11, Math.max(2, v)) - 2) / 9 * 100, a = pc(r.gm), b = pc(DRY);
  $('#stab').innerHTML = `<div class="bar"><div style="width:${a}%;background:#2f78b4;color:#fff"><p><b>절대 안정</b><span>층운·층적운</span></p></div><div style="width:${b - a}%;background:#f0b796;color:#3b1a08"><p><b>조건부 불안정</b><span>포화되면 적운</span></p></div><div style="width:${100 - b}%;background:#c8400a;color:#fff"><p><b>절대 불안정</b></p></div><i style="left:calc(${pc(air.G)}% - 2px)"><span>둘레 공기 ${air.G.toFixed(1)}</span></i></div><p class="muted">왼쪽 경계가 습윤 단열 감률 ${r.gm.toFixed(1)}도/km, 오른쪽 경계가 건조 단열 감률 9.8도/km입니다. 둘레 공기의 감률이 어느 칸에 드는지로 판단합니다. 절대 불안정은 실제로는 한낮 땅바닥 가까운 얕은 층에서만 잠깐 나타납니다. 11km 위는 온도가 일정하고 그 아래는 감률이 고르다고 단순화한 계산이라 실제 예보에는 쓰지 않습니다.</p>`;
}
new ResizeObserver(() => { if (!$('#v-air').hidden) { cancelAnimationFrame(anim); anim = requestAnimationFrame(drawAir); } }).observe($('#chart'));

/* 날씨 읽기 */
let story = 'warm', stage = 0;
const nest = (k, x, y, w, h) => `<image href="art/cut-${k}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
let profDrawn = '';
function drawStory() {
  const S = STORIES[story], c = S.s[stage], X = story === 'warm' ? [905, 715, 500, 275, 80] : [80, 270, 465, 690, 910];
  $('#storynav').innerHTML = Object.entries(STORIES).map(([k, v]) => `<button data-s="${k}" aria-pressed="${k === story}">${v.name}</button>`).join('');
  $$('#storynav button').forEach(b => b.onclick = () => { story = b.dataset.s; stage = 0; drawStory(); });
  $('#storylead').textContent = S.lead; $('#storypic').innerHTML = scene(c[0], c[1]);
  $('#storytext').innerHTML = `<h2>${c[1]}</h2><p>${c[2]}</p><p class="do">${c[3]}</p>`;
  $('#stage').value = stage; $('#stage').setAttribute('aria-valuetext', c[1]); $('#prev').disabled = stage === 0; $('#next').disabled = stage === 4;
  if (profDrawn !== story) {
    profDrawn = story;
    const g = '<rect y="226" width="1000" height="34" fill="#2c6249"/>';
    $('#profile').innerHTML = `<svg viewBox="0 0 1000 280" role="img" aria-label="${S.name}의 옆모습">${story === 'warm'
      ? `<path d="M150 226Q420 150 1000 34V226Z" fill="#0d3a63" opacity=".55"/><path d="M150 226Q420 150 1000 34" stroke="#ff9d6c" stroke-width="4" fill="none"/>${nest('St', 20, 170, 130, 56)}${nest('Ns', 190, 84, 180, 132)}${nest('AsP', 400, 66, 190, 90)}${nest('CsP', 620, 34, 180, 66)}${nest('Ci', 820, 6, 170, 62)}<text x="700" y="190" fill="#fff" font-size="19">찬 공기</text><text x="210" y="60" fill="#fff" font-size="19">따뜻한 공기가 타고 오른다</text>`
      : `${nest('Cu1', 10, 150, 150, 80)}${nest('Cu2', 200, 112, 150, 104)}${nest('Cu3', 380, 62, 180, 160)}${nest('Cb', 580, 6, 230, 222)}${nest('Ci', 830, 20, 160, 70)}`}${g}<g id="me"><path d="M0 214l-9 14h18z" fill="#fff"/><text y="250" text-anchor="middle" fill="#fff" font-size="17" font-weight="700">지금 여기</text></g></svg>`;
  }
  $('#me').setAttribute('transform', `translate(${X[stage]} 0)`);
  const pf = $('#profile'); pf.scrollLeft = X[stage] / 1000 * pf.scrollWidth - pf.clientWidth / 2;
}
$('#stage').oninput = e => { stage = +e.target.value; drawStory(); };
$('#prev').onclick = () => { stage--; drawStory(); }; $('#next').onclick = () => { stage++; drawStory(); };

/* 연습: 맞힐수록 간격이 벌어진다 */
const GAP = [0, 1, 3, 7, 14, 30], DAY = 864e5;
const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 6e4) / DAY); };
const ITEMS = [...ORDER.map(k => ({ id: 'p-' + k, topic: '모양 판별', cloud: k })), ...RARE.map(r => ({ id: 'p-' + r.id, topic: '모양 판별', cloud: r.id })), ...QUIZ.map(q => ({ id: q[0], topic: q[1], q: q[2], a: q[3], why: q[4] }))];
const NEAR = { Ci: ['Cs', 'Cc'], Cc: ['Ac', 'Ci'], Cs: ['As', 'Ci', 'St'], Ac: ['Cc', 'Sc'], As: ['Cs', 'Ns', 'St'], Ns: ['As', 'St'], Sc: ['Ac', 'Ns', 'St'], St: ['Ns', 'As'], Cu: ['Cb', 'Sc'], Cb: ['Cu', 'Ns'] };
const shuf = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let run = null;
const dueNow = () => ITEMS.filter(i => Store.prog[i.id] && Store.prog[i.id].d <= today());
function quizHome() {
  if (run) return drawQ();
  const due = dueNow().length, fresh = ITEMS.filter(i => !Store.prog[i.id]).length, topics = [...new Set(ITEMS.map(i => i.topic))];
  $('#quizbox').innerHTML = `<p class="due">${due ? `오늘 복습할 문제가 ${due}개 있습니다.` : fresh ? `아직 안 푼 문제가 ${fresh}개 있습니다.` : '오늘 복습은 끝났습니다.'}</p><p>틀린 문제는 바로 다시 나오고, 맞힌 문제는 1일, 3일, 7일, 14일, 30일로 간격이 벌어집니다. 한 번에 10문제씩 풉니다.</p>
  <div class="btns"><button class="main" data-go="">${due ? '복습 시작' : fresh ? '새 문제 풀기' : '미리 더 풀기'}</button></div>
  <h2>익힌 정도</h2><p class="muted">세 번 이상 간격을 넘긴 문제를 익힌 것으로 셉니다. 주제를 눌러 그것만 풀 수도 있습니다.</p>
  <div class="topics">${topics.map(t => { const l = ITEMS.filter(i => i.topic === t), n = l.filter(i => (Store.prog[i.id]?.b || 0) >= 3).length; return `<div><span>${n} / ${l.length}</span><button class="link" data-go="${t}">${t}</button><div class="meter"><div style="width:${n / l.length * 100}%"></div></div></div>`; }).join('')}</div><p class="muted">${esc(Store.status)}</p>`;
  $$('#quizbox [data-go]').forEach(b => b.onclick = () => startQ(b.dataset.go));
}
function startQ(topic) {
  const L = ITEMS.filter(i => !topic || i.topic === topic), p = Store.prog, now = today();
  const due = shuf(L.filter(i => p[i.id] && p[i.id].d <= now)), fresh = shuf(L.filter(i => !p[i.id])), later = L.filter(i => p[i.id] && p[i.id].d > now).sort((a, b) => p[a.id].d - p[b.id].d);
  run = { q: [...due, ...fresh, ...later].slice(0, 10), n: 0, ok: 0, first: 0, total: 0, seen: {} }; run.total = run.q.length; build(); drawQ();
}
function build() {
  const it = run.q[0]; if (!it) return;
  if (it.cloud) {
    const k = it.cloud, pool = CLOUDS[k] ? ORDER : RARE.map(r => r.id), near = NEAR[k] || (k === 'wall' ? ['shelf', 'fun'] : k === 'shelf' ? ['wall'] : k === 'asp' ? ['und', 'mam'] : []);
    const others = [...near, ...shuf(pool.filter(x => x !== k && !near.includes(x)))].slice(0, 3), c = CLOUDS[k];
    run.cur = { html: `<div class="pic qpic">${pic(k, Math.floor(Math.random() * 9)).replace(/alt="[^"]*"/, 'alt="문제 사진"')}</div><p class="qq">이 구름의 이름은?</p>`, opts: shuf([k, ...others]).map(x => ({ t: nameOf(x) + (CLOUDS[x] ? ` (${x})` : ''), k: x, ok: x === k })), why: c ? `${c.look} 해: ${c.sun}.` : rareOf[k].p, cloud: k };
  } else run.cur = { html: `<p class="qq">${it.q}</p>`, opts: shuf(it.a.map((t, i) => ({ t, ok: i === 0 }))), why: it.why };
  run.cur.pick = null;
}
function drawQ() {
  const it = run.q[0];
  if (!it) {
    const nx = Math.min(...ITEMS.map(i => Store.prog[i.id]?.d ?? 1e9)) - today();
    $('#quizbox').innerHTML = `<p class="due">${run.total}문제 중 ${run.first}개를 한 번에 맞혔습니다.</p><p>${run.first === run.total ? '모두 맞혔습니다.' : '틀린 문제는 다시 풀어 맞힐 때까지 나왔고, 내일 또 나옵니다.'} ${nx > 0 ? `다음 복습은 ${nx}일 뒤입니다.` : ''}</p><div class="btns"><button class="main" id="more">10문제 더</button><button class="sec" id="home">그만하기</button></div>`;
    $('#more').onclick = () => startQ(''); $('#home').onclick = () => { run = null; quizHome(); }; run.end = 1; return;
  }
  const c = run.cur, done = c.pick !== null;
  const pair2 = done && !c.opts[c.pick].ok && c.cloud && PAIRS.find(p => [p.a, p.b].includes(c.cloud) && [p.a, p.b].includes(c.opts[c.pick].k));
  $('#quizbox').innerHTML = `<div class="qhead"><span>${it.topic}</span><span>${run.n} / ${run.total}</span></div><div class="meter"><div style="width:${run.n / run.total * 100}%"></div></div>${c.html}<div class="qopts">${c.opts.map((o, i) => `<button class="opt ${done && o.ok ? 'right' : ''} ${done && i === c.pick && !o.ok ? 'wrong' : ''}" ${done ? 'disabled' : ''} data-i="${i}">${o.t}</button>`).join('')}</div>
  ${done ? `<div class="fb" role="status"><strong>${c.opts[c.pick].ok ? '맞았습니다' : '정답: ' + c.opts.find(o => o.ok).t}</strong><p>${c.why}</p>${pair2 ? `<p><b>${pair2.q}</b> ${nameOf(pair2.a)}: ${pair2.x} ${nameOf(pair2.b)}: ${pair2.y}</p>` : ''}</div>` : ''}<div class="btns">${done ? '<button class="main" id="nx">다음</button>' : ''}<button class="sec" id="quit">그만하기</button></div>`;
  $('#quit').onclick = () => { run = null; quizHome(); };
  if (done) { $('#nx').onclick = () => { const x = run.q.shift(); if (!c.opts[c.pick].ok) run.q.splice(Math.min(3, run.q.length), 0, x); else run.n++; build(); drawQ(); }; $('#nx').focus({ preventScroll: true }); if ($('#nx').getBoundingClientRect().bottom > innerHeight) $('.fb').scrollIntoView({ block: 'nearest' }); }
  else $$('.qopts button').forEach(b => b.onclick = () => {
    c.pick = +b.dataset.i; const ok = c.opts[c.pick].ok, o = Store.prog[it.id] || { b: 0, n: 0, w: 0 }, first = !run.seen[it.id]; run.seen[it.id] = 1;
    if (first) { if (ok) run.first++; const early = o.d > today(), nb = ok ? (early ? o.b : Math.min(5, o.b + 1)) : 0; Store.mark(it.id, { b: nb, d: ok ? (early ? o.d : today() + GAP[nb]) : today() + 1, n: o.n + 1, w: o.w + (ok ? 0 : 1) }); }
    drawQ();
  });
}

/* 관측 일지 */
const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'], SUN = ['또렷하고 그림자 있음', '흐릿하고 그림자 없음', '안 보임', '틈으로 보임'], CH = ['그대로', '늘어남', '두꺼워짐', '낮아짐', '위로 솟음', '흩어짐'], EV = ['이슬비', '비', '눈', '소나기', '우박', '천둥·번개', '햇무리·달무리', '무지개', '채운', '빛내림'];
const blank = () => ({ okta: null, clouds: [], sun: '', change: [], ev: [], f: {} });
let draft = blank(); try { draft = Object.assign(draft, JSON.parse(localStorage.getItem('cloud-study-draft') || '{}')); } catch {}
const FIELDS = ['fDir', 'fWind', 'fTemp', 'fHum', 'fPlace', 'fMemo', 'fTime'];
function saveDraft() { try { localStorage.setItem('cloud-study-draft', JSON.stringify(draft)); } catch {} }
function okta(n, r = 16) {
  const c = 20; let s = `<circle cx="${c}" cy="${c}" r="${r}" fill="var(--bg)" stroke="currentColor" stroke-width="2.4"/>`;
  const pie = q => q >= 4 ? `<circle cx="20" cy="20" r="${r}" fill="currentColor"/>` : `<path d="M20 20V${20 - r}A${r} ${r} 0 ${q > 2 ? 1 : 0} 1 ${q === 1 ? `${20 + r} 20` : q === 2 ? `20 ${20 + r}` : `${20 - r} 20`}Z" fill="currentColor"/>`;
  const l = d => `<path d="${d}" stroke="currentColor" stroke-width="2.6"/>`;
  if (n === 1) s += l(`M20 ${20 - r}V${20 + r}`); if (n === 2) s += pie(1); if (n === 3) s += pie(1) + l(`M20 ${20 - r}V${20 + r}`); if (n === 4) s += pie(2); if (n === 5) s += pie(2) + l(`M${20 - r} 20H20`); if (n === 6) s += pie(3);
  if (n === 7) s += pie(4) + `<path d="M20 ${20 - r}V${20 + r}" stroke="var(--bg)" stroke-width="5"/>`; if (n === 8) s += pie(4); if (n === 9) { const k = r * .7; s += l(`M${20 - k} ${20 - k}L${20 + k} ${20 + k}M${20 + k} ${20 - k}L${20 - k} ${20 + k}`); }
  return s;
}
const oktaSvg = n => `<svg viewBox="0 0 40 40" aria-hidden="true">${okta(n)}</svg>`;
function drawStation() {
  const d = DIRS.indexOf(draft.f.fDir), v = parseFloat(draft.f.fWind), kt = Math.round((v || 0) * 1.944 / 5) * 5; let b = '';
  if (d >= 0 && kt > 0) { let y = 14, k = kt; b = '<path d="M100 84V14"/>'; while (k >= 50) { b += `<path d="M100 ${y}L128 ${y + 6}L100 ${y + 12}Z" fill="currentColor" stroke-width="1"/>`; y += 23; k -= 50; } while (k >= 10) { b += `<path d="M100 ${y}L128 ${y - 9}"/>`; y += 10; k -= 10; } if (k) { if (y === 14) y = 24; b += `<path d="M100 ${y}L114 ${y - 4.5}"/>`; } }
  $('#station').innerHTML = `<g transform="rotate(${d * 45} 100 100)" stroke="currentColor" stroke-width="4" fill="none">${d >= 0 ? b : ''}</g><g transform="translate(75 75) scale(1.25)">${okta(draft.okta)}</g>${draft.f.fTemp && !(d >= 6 && kt > 0) ? `<text x="70" y="82" text-anchor="end" font-size="20" fill="currentColor">${esc(draft.f.fTemp)}</text>` : ''}`;
  const t = [draft.okta === null ? '피복을 고르면 원이 채워집니다.' : draft.okta === 9 ? '하늘이 보이지 않음(9).' : draft.okta + '옥타.'];
  if (d >= 0 && kt > 0) t.push(`${DIRS[d]}쪽에서 부는 바람, 약 ${kt}노트.`); else t.push('바람 방향과 풍속을 넣으면 깃대가 그려집니다.');
  $('#station').setAttribute('aria-label', '관측소 기호: ' + t.join(' ')); $('#stationtext').textContent = '일기도 기호로 쓰면 이렇습니다. ' + t.join(' ');
}
function drawForm() {
  const keep = document.activeElement?.dataset?.f;
  $('#oktas').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-f="o${n}" aria-pressed="${draft.okta === n}" aria-label="${n === 9 ? '9, 하늘이 안 보임' : n + '옥타'}">${oktaSvg(n)}${n}</button>`).join('');
  $$('#oktas button').forEach((b, n) => b.onclick = () => { draft.okta = draft.okta === n ? null : n; upd(); });
  const chips = (id, list, key, names = x => x) => {
    const has = x => Array.isArray(draft[key]) ? draft[key].includes(x) : draft[key] === x;
    $(id).innerHTML = list.map(x => `<button type="button" data-f="${key}${x}" aria-pressed="${has(x)}">${names(x)}</button>`).join('');
    $$(id + ' button').forEach((b, i) => b.onclick = () => { const x = list[i]; if (Array.isArray(draft[key])) draft[key] = has(x) ? draft[key].filter(y => y !== x) : [...draft[key], x]; else draft[key] = has(x) ? '' : x; upd(); });
  };
  chips('#obsClouds', ORDER, 'clouds', k => `${CLOUDS[k].ko} ${k}`); chips('#obsSun', SUN, 'sun'); chips('#obsChange', CH, 'change'); chips('#obsEv', EV, 'ev');
  FIELDS.forEach(f => { if ($('#' + f) !== document.activeElement) $('#' + f).value = draft.f[f] || ''; });
  drawStation(); if (keep) $$('#obs [data-f]').find(b => b.dataset.f === keep)?.focus();
}
const upd = () => { saveDraft(); drawForm(); };
$('#fDir').innerHTML = '<option value="">모름</option>' + DIRS.map(d => `<option>${d}</option>`).join('');
FIELDS.forEach(f => $('#' + f).addEventListener('input', e => { draft.f[f] = e.target.value; saveDraft(); drawStation(); }));
const localIso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
$('#obs').onsubmit = e => {
  e.preventDefault();
  if (draft.okta === null && !draft.clouds.length) { $('#obsmsg').textContent = '하늘을 덮은 정도나 구름을 하나 이상 골라 주세요.'; return; }
  Store.add({ id: 'o' + Date.now().toString(36), at: draft.f.fTime || localIso(new Date()), okta: draft.okta, clouds: draft.clouds, sun: draft.sun, change: draft.change, ev: draft.ev, dir: draft.f.fDir || '', wind: draft.f.fWind || '', temp: draft.f.fTemp || '', hum: draft.f.fHum || '', place: draft.f.fPlace || '', memo: draft.f.fMemo || '' });
  const place = draft.f.fPlace; draft = blank(); draft.f.fPlace = place; saveDraft(); drawForm(); $('#obsmsg').textContent = '기록을 저장했습니다.';
};
// 앞선 24시간 기록과 견줘 읽는다
function reading(o, all) {
  const has = k => o.clouds.includes(k), t = new Date(o.at), before = all.filter(p => p.at < o.at && t - new Date(p.at) <= DAY), rank = { Ci: 1, Cs: 2, As: 3, Ns: 4 }, top = x => Math.max(0, ...x.clouds.map(k => rank[k] || 0));
  if (has('Cb') || o.ev.includes('천둥·번개')) return '뇌우입니다. 실내에 머물고 마지막 천둥에서 30분을 기다리세요.';
  const now = top(o), prev = before.map(top).filter(Boolean), was = prev.length ? Math.min(...prev) : 0;
  if (was && now > was && now >= 2) return now === 4 ? '권운계에서 난층운까지 내려왔습니다. 온난전선형 순서와 맞습니다.' : `${['', '권운', '권층운', '고층운'][was]}에서 ${['', '', '권층운', '고층운'][now]}으로 두꺼워졌습니다. 비·눈이 가까워지는 순서입니다.`;
  if (has('Cu') && o.change.includes('위로 솟음')) return '적운이 솟고 있습니다. 소나기에 대비해 들어갈 곳을 정해 두세요.';
  if (has('As') && o.sun === SUN[0]) return '그림자가 있다면 고층운보다 권층운일 수 있습니다. 다시 확인해 보세요.';
  if (has('Cs') && o.sun === SUN[1]) return '그림자가 없다면 권층운보다 고층운일 수 있습니다. 다시 확인해 보세요.';
  if (o.change.includes('두꺼워짐') && o.change.includes('낮아짐')) return '두꺼워지며 낮아지고 있습니다. 강수 가능성이 커지는 쪽입니다.';
  return '';
}
// 예측을 함께 저장한 기록은 6시간 뒤 결과를 받는다
function outcome(o) {
  const p = `6시간 안 비·눈 확률 ${o.fc[0] < .05 ? '5% 아래' : Math.round(o.fc[0] * 10) * 10 + '%'}`, end = new Date(+new Date(o.at) + 216e5);
  if (typeof o.out === 'boolean') return `<p>${p}, 실제로는 <b>${o.out ? '왔다' : '안 왔다'}</b> <button class="link" data-out="${esc(o.id)}" data-v="">고치기</button></p>`;
  return end > new Date() ? `<p>${p}. ${end.getHours()}시 ${end.getMinutes()}분 뒤에 결과를 적습니다.</p>` : `<p>${p}. 저장한 뒤 6시간 안에 비나 눈이 왔나요?</p><div class="chips"><button data-out="${esc(o.id)}" data-v="1">왔다</button><button data-out="${esc(o.id)}" data-v="0">안 왔다</button></div>`;
}
let undo = null;
function drawObs() {
  const L = Store.obs(); $('#copy').hidden = !L.length; $('#sync').textContent = Store.status;
  $('#obslist').innerHTML = (undo ? `<p>기록을 지웠습니다. <button class="link" id="undo">되돌리기</button></p>` : '') + (L.length ? L.map(o => {
    const r = reading(o, L), x = [o.sun && '해: ' + o.sun, o.change.join(', '), o.ev.join(', '), o.temp && o.temp + '도', o.hum && '습도 ' + o.hum + '%', o.dir && o.dir + '풍 ' + (o.wind ? o.wind + 'm/s' : '')].filter(Boolean).join(' / ');
    return `<div class="entry">${o.okta === null ? '<span></span>' : oktaSvg(o.okta)}<div><p><b>${o.clouds.map(k => CLOUDS[k]?.ko || (k === 'Fr' ? '비구름 밑 조각구름' : esc(k))).join(', ') || (o.okta === 9 ? '하늘이 안 보임' : o.okta === 0 ? '구름 없음' : '구름 이름 없음')}</b></p><p class="muted">${esc(o.at.replace('T', ' '))} ${esc(o.place)}</p>${x ? `<p>${esc(x)}</p>` : ''}${o.memo ? `<p>${esc(o.memo)}</p>` : ''}${r ? `<p class="read1">${r}</p>` : ''}${o.fc ? outcome(o) : ''}</div><button data-del="${esc(o.id)}" aria-label="${esc(o.at.replace('T', ' '))} 기록 지우기">지우기</button></div>`;
  }).join('') : '<p>아직 기록이 없습니다. 지금 창밖을 보고 하늘이 몇 칸 덮였는지부터 골라 보세요.</p>');
  $$('[data-del]').forEach(b => b.onclick = () => { undo = Store.obs().find(o => o.id === b.dataset.del); Store.del(b.dataset.del); });
  $$('[data-out]').forEach(b => b.onclick = () => { const { out, sent, ...o } = Store.obs().find(x => x.id === b.dataset.out); Store.add(b.dataset.v === '' ? o : { ...o, out: b.dataset.v === '1' }); });
  if ($('#undo')) $('#undo').onclick = () => { const o = undo; undo = null; Store.add(o); };
}
$('#copy').onclick = async e => {
  const head = ['시각', '장소', '옥타', '구름', '해', '변화', '현상', '풍향', '풍속', '기온', '습도', '메모', '6시간 비 확률', '실제'], c = v => String(v ?? '').replace(/[\t\n]/g, ' ');
  const t = [head, ...Store.obs().map(o => [o.at, o.place, o.okta, o.clouds.join(' '), o.sun, o.change.join(' '), o.ev.join(' '), o.dir, o.wind, o.temp, o.hum, o.memo, o.fc?.[0], o.out === undefined ? '' : o.out ? '왔음' : '안 옴'])].map(r => r.map(c).join('\t')).join('\n');
  try { await navigator.clipboard.writeText(t); e.target.textContent = '복사했습니다. 엑셀에 붙여 넣으세요'; } catch { e.target.textContent = '복사가 막혀 있습니다'; }
  setTimeout(() => $('#copy').textContent = '표로 복사', 2500);
};
Store.on(() => { drawObs(); if (!$('#v-quiz').hidden && !run) quizHome(); });

/* 처음 그리기 */
drawSky(); wide.onchange = drawSky; drawTable();
rows('#roots', ROOTS.map(r => [`<b>${r[0]}</b>`, ...r.slice(1)])); rows('#light', LIGHT.map(r => [`<b>${r[0]}</b>`, r[1], r[2]])); rows('#sat', SAT.map(r => [`<b>${r[0]}</b>`, ...r.slice(1)]));
$('#rare').innerHTML = RARE.map(r => `<div><div class="pic"><button data-rare="${r.id}" aria-label="${r.ko} 크게 보기">${pic(r.id)}</button></div><h3>${r.ko}</h3><p class="la">${r.la}, ${r.type}</p><p>${r.p}</p><p class="act ${r.danger ? 'bad' : ''}">${r.act}</p></div>`).join('');
$('#species').innerHTML = `<dl class="dl" style="grid-template-columns:minmax(0,9.5em) minmax(0,1fr)">${SPECIES.map(s => `<dt>${s[0]}</dt><dd>${s[1]}<br><span class="muted">${s[2]}</span></dd>`).join('')}</dl>`;
$('#fixes').innerHTML = FIXES.map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('');
$('#sources').innerHTML = SOURCES.map(s => `<li><a href="${s[1]}">${s[0]}</a></li>`).join('');
if (PHOTOS.length) { $('#creditbox').hidden = false; $('#credits').innerHTML = PHOTOS.map(p => `<li>${esc(nameOf(p.k))}: <a href="${esc(p.url)}">${esc(p.title)}</a>, ${esc(p.au)}, ${esc(p.lic)}. ${esc(p.mod)}</li>`).join(''); }
drawKey(); drawPair(); drawStory(); drawForm(); drawObs(); route();
