/* 비 예측 화면 */
const FC = { ...Object.fromEntries(ORDER.map(k => [k, CLOUDS[k].ko])), Fr: '비구름 밑 조각구름' };
const FCK = 'cloud-study-fc', fcBlank = () => ({ clouds: [], okta: null, wet: false, now: '', past: '', dir: '', temp: '', hum: '' });
let fc = fcBlank(); try { fc = Object.assign(fc, JSON.parse(sessionStorage.getItem(FCK) || '{}')); } catch {}
const pct = v => v < .05 ? '5% 아래' : Math.round(v * 10) * 10 + '%';
const n1 = s => s === '' || !isFinite(+s) ? null : +s;
function fcInput() {
  const a = n1(fc.now), b = n1(fc.past), ok = v => v !== null && v > 700 && v < 1090, dp = ok(a) && ok(b) && Math.abs(a - b) <= 15 ? a - b : null, i = DIRS.indexOf(fc.dir);
  return { clouds: fc.clouds, okta: fc.okta, wet: fc.wet, date: new Date(), dp, dir: i < 0 ? null : i * 45, wind: fc.dir === '' ? null : i < 0 ? 0 : 3, bad: (fc.now !== '' && fc.past !== '') && dp === null };
}
const shown = (p, h) => h ? Math.min(p, .5) : p;
function fcKind() {
  const t = n1(fc.temp), h = n1(fc.hum), has = k => fc.clouds.includes(k), m = new Date().getMonth() + 1; let s = '';
  if (t !== null && h !== null && h >= 5 && h <= 100) { const q = snowChance(t, h); s = q > .8 ? '내린다면 눈입니다.' : q < .2 ? '내린다면 비입니다.' : '내린다면 비와 눈의 경계입니다. 습구온도가 0.7도쯤이라 진눈깨비가 될 수 있습니다.'; if (t - wetBulb(t, h) > 3 && q > .2) s += ' 지금 기온은 높아 보여도 공기가 건조해 떨어지는 동안 식습니다.'; }
  else if (t !== null && t >= 7) s = '내린다면 비입니다.'; else if (t !== null && t <= -3) s = '내린다면 눈입니다.'; else if (t !== null) s = '비인지 눈인지는 습도까지 넣어야 가를 수 있습니다.';
  const w = has('Cb') ? '짧고 강한 소나기 꼴입니다.' : has('Ns') || has('Fr') ? '몇 시간씩 이어지는 꼴입니다.' : has('As') ? '약하게 시작해 길게 이어지는 꼴입니다.' : has('St') ? '이슬비 꼴입니다.' : has('Cu') && m >= 5 && m <= 9 ? '온다면 지나가는 소나기입니다.' : '';
  return [w, s].filter(Boolean).join(' ');
}
function fcReasons(r, i) {
  const L = [], add = (names, up, down) => { const v = r.part(names); if (Math.abs(v) >= .15) L.push([v, v > 0 ? up : down]); };
  for (const k of i.clouds) add([k], `${FC[k]}이 있다`, ['Ci', 'Cs', 'Cc'].includes(k) ? `${FC[k]}은 높은 구름이라 6시간 안에는 이르다` : `${FC[k]}이 있다`);
  add(['clear', 'cov35', 'cov67', 'cov8', 'cov8clean'], `하늘이 ${i.okta}옥타 덮였다`, i.okta ? `하늘이 ${i.okta}옥타만 덮였다` : '구름이 없다');
  if (i.wet) add(['wet'], '이미 내리고 있다', '');
  if (i.dp !== null) { const v = r.x.rise - r.x.fall, d = Math.abs(v).toFixed(1); add(['fall', 'rise'], v < 0 ? `기압이 이 시각 평소보다 ${d}hPa 더 떨어졌다` : '', `기압이 이 시각 평소보다 ${v >= 0 ? d + 'hPa 높게 움직였다' : '크게 떨어지지 않았다'}`); }
  if (i.wind !== null) add(['wE', 'wS', 'wW', 'wCalm'], `${fc.dir}풍이 분다`, fc.dir === '없음' ? '바람이 없다' : `${fc.dir}풍이 분다`);
  return L.filter(x => x[1]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
}
/* 바깥 예보: Open-Meteo. 막히거나 바뀌면 여기만 고친다 */
const WXURL = 'https://api.open-meteo.com/v1/forecast', WXK = 'cloud-study-place', SITE = 'https://birdbsh.github.io/cloud/', stormP = '<p class="alarm">예보에 6시간 안 뇌우가 있습니다. 천둥이 들리면 바로 실내로 갑니다.</p>';
const PLACES = { 서울: [37.57, 126.98], 인천: [37.46, 126.71], 수원: [37.26, 127.03], 춘천: [37.88, 127.73], 강릉: [37.75, 128.88], 청주: [36.64, 127.49], 대전: [36.35, 127.38], 전주: [35.82, 127.15], 광주: [35.16, 126.85], 대구: [35.87, 128.6], 포항: [36.02, 129.34], 울산: [35.54, 129.31], 부산: [35.18, 129.08], 창원: [35.23, 128.68], 제주: [33.5, 126.53] };
let wx = null, wxRun = 0;
const wxT = s => +new Date(s + ':00+09:00');
function wxWindows(now) {
  if (!wx || now - wx.got > 36e5) return null;
  const H = wx.hourly, T = H.time.map(wxT); // 시간별 값은 그 시각까지 한 시간 동안의 양이다
  return [[0, 6], [6, 12], [12, 24]].map(([a, b]) => {
    const I = T.map((_, j) => j).filter(j => T[j] > +now + a * 36e5 && T[j] <= +now + b * 36e5), P = I.map(j => H.precipitation_probability[j]).filter(v => v !== null), C = I.map(j => H.weather_code[j]);
    return { p: P.length ? Math.max(...P) / 100 : null, mm: I.reduce((s, j) => s + (H.precipitation[j] || 0), 0), storm: C.some(c => c >= 95), snow: C.some(c => c >= 71 && c <= 77 || c === 85 || c === 86) };
  });
}
async function wxLoad(la, lo, name) {
  const id = ++wxRun, say = t => { if (id === wxRun) $('#wxmsg').innerHTML = t; }; wx = null; say('예보를 받는 중입니다.'); drawFc();
  try {
    const r = await fetch(`${WXURL}?latitude=${la}&longitude=${lo}&timezone=Asia%2FSeoul&past_hours=5&forecast_hours=26&wind_speed_unit=ms&current=temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,wind_direction_10m&hourly=precipitation_probability,precipitation,weather_code,pressure_msl`, { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Error(r.status === 429 ? 'many' : 'http');
    const d = await r.json(), c = d.current, t = wxT(c.time) - 3 * 36e5, T = d.hourly.time.map(wxT), j = T.findIndex((x, n) => x <= t && T[n + 1] > t), q = d.hourly.pressure_msl;
    if (id !== wxRun) return;
    wx = { ...d, got: Date.now() };
    const past = j >= 0 && q[j] !== null && q[j + 1] !== null ? q[j] + (q[j + 1] - q[j]) * (t - T[j]) / 36e5 : null, put = (k, v, n = 0) => { if (v !== null && v !== undefined) fc[k] = n === null ? v : (+v).toFixed(n); };
    if (past !== null && c.pressure_msl !== null) { put('now', c.pressure_msl, 1); put('past', past, 1); }
    if (c.wind_speed_10m !== null && c.wind_direction_10m !== null) put('dir', c.wind_speed_10m < .5 ? '없음' : DIRS[Math.round(c.wind_direction_10m / 45) % 8], null);
    put('temp', c.temperature_2m, 1); put('hum', c.relative_humidity_2m);
    say(`${name} 예보를 받았습니다. 기압·바람·기온·습도도 채웠으니 구름만 고르면 됩니다. 직접 잰 값이 있으면 고쳐 쓰세요.`); fcUpd();
  } catch (e) { say(window.claude ? `이 화면에서는 바깥 예보를 받을 수 없습니다. <a href="${SITE}#rain">웹사이트</a>에서 열면 됩니다.` : e.message === 'many' ? '예보 서버가 붐빕니다. 몇 분 뒤에 다시 눌러 주세요.' : '예보를 받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요. 구름으로 하는 예측은 그대로 쓸 수 있습니다.'); drawFc(); }
}
$('#wxplace').innerHTML = Object.keys(PLACES).map(k => `<option>${k}</option>`).join('');
try { const k = localStorage.getItem(WXK); if (PLACES[k]) $('#wxplace').value = k; } catch {}
$('#wxform').onsubmit = e => { e.preventDefault(); const k = $('#wxplace').value; try { localStorage.setItem(WXK, k); } catch {} wxLoad(...PLACES[k], k); };
$('#wxgeo').onclick = () => { // 위치는 약 1km로 뭉뚱그려 예보 서버에만 보내고 저장하지 않는다
  if (!navigator.geolocation) { $('#wxmsg').textContent = '이 브라우저는 위치를 알려 주지 않습니다. 도시를 골라 주세요.'; return; }
  $('#wxmsg').textContent = '위치를 확인하는 중입니다.';
  navigator.geolocation.getCurrentPosition(g => wxLoad(g.coords.latitude.toFixed(2), g.coords.longitude.toFixed(2), '내 위치'), () => { $('#wxmsg').textContent = '위치를 받지 못했습니다. 도시를 골라 주세요.'; }, { timeout: 10000, maximumAge: 6e5 });
};
function drawFc() {
  const i = fcInput(), box = $('#fcout'), m = i.date.getMonth() + 1, usual = RAIN.clim[m - 1], hour = h => new Date(+i.date + h * 36e5), hh = d => (d.getDate() !== i.date.getDate() ? '내일 ' : '') + d.getHours() + '시';
  $('#fcbad').hidden = !i.bad; $('#fcsave').disabled = i.okta === null;
  const W = wxWindows(i.date), ext = h => W ? `<div class="ext"><span>예보 <b>${W[h].p === null ? '확률 없음' : Math.round(W[h].p * 100) + '%'}</b>${W[h].mm >= .1 ? `, ${W[h].snow ? '물로 바꿔 ' : ''}${W[h].mm.toFixed(1)}mm` : ''}</span><div class="gauge"><div style="width:${(W[h].p || 0) * 100}%"></div></div></div>` : '';
  const bars = p => `<div class="wins">${[[0, 6], [6, 12], [12, 24]].map(([a, b], h) => { const v = p ? shown(p[h], h) : usual[h]; return `<div><span class="when">${a ? hh(hour(a)) : '지금'}~${hh(hour(b))}</span><b>${p ? (h && p[h] >= .5 ? '50%쯤' : pct(v)) : pct(v)}</b><div class="gauge"><div style="width:${v * 100}%"></div><i style="left:${usual[h] * 100}%"></i></div>${ext(h)}</div>`; }).join('')}</div><p class="tick">세로선은 ${m}월 평소 비율입니다.</p>`;
  if (i.okta === null) { box.innerHTML = `<h2>하늘을 덮은 정도를 골라 주세요</h2><p>고르기 전에는 ${m}월에 비·눈이 온 평소 비율을 보여 줍니다.</p>${bars(null)}${W && W[0].storm ? stormP : ''}`; return; }
  const r = rainPredict(i), p = r.p, R = fcReasons(r, i), late = Math.max(shown(p[1], 1) / usual[1], shown(p[2], 2) / usual[2]);
  const E = W ? W.map(w => w.p || 0) : [0, 0, 0], wetName = k => W[k].snow ? '눈' : '비';
  const head = !i.wet && p[0] < .25 && E[0] >= .5 ? `하늘은 아직이지만 6시간 안에 ${wetName(0)} 예보가 있습니다` : !i.wet && p[0] < .25 && E[1] >= .5 ? `당장은 아니지만 ${hh(hour(6))} 뒤에 ${wetName(1)} 예보가 있습니다` : !i.wet && p[0] < .25 && E[2] >= .5 ? `당장은 아니지만 ${hh(hour(12))} 뒤에 ${wetName(2)} 예보가 있습니다` : i.wet ? (p[0] >= .5 ? '비·눈이 6시간 안에 계속되거나 다시 올 가능성이 큽니다' : '곧 그칠 가능성이 있습니다') : p[0] >= .5 ? '6시간 안에 올 가능성이 큽니다' : p[0] >= .25 ? '우산을 챙기는 편이 낫습니다' : late >= 1.5 && p[2] >= .25 ? '당장은 아니지만 늦게 올 수 있습니다' : p[0] >= .1 ? '6시간 안에는 안 올 가능성이 더 큽니다' : '6시간 안에는 비 걱정이 적습니다';
  const storm = i.clouds.includes('Cb'), vs = W && W[0].p !== null ? W[0].p >= .5 && p[0] < .25 ? '이럴 때는 예보를 따르세요. 비구름이 아직 멀리 있을 수 있습니다.' : W[0].p < .2 && p[0] >= .5 ? '하늘은 비 쪽인데 예보는 낮습니다. 나가기 전에 기상청 레이더를 확인하세요.' : '' : '';
  box.innerHTML = `<h2>${head}</h2>${bars(p)}${vs ? `<p><b>${vs}</b></p>` : ''}${W && W[0].storm ? stormP : ''}${storm ? '<p class="alarm">적란운이 보이면 확률과 상관없이 실내로 갑니다. 이 계산은 적란운 기록이 적어 소나기와 벼락을 잘 잡지 못합니다.</p>' : ''}${fcKind() ? `<p>${fcKind()}</p>` : ''}
  ${R.length ? `<div class="why2">${[['확률을 올린 것', R.filter(x => x[0] > 0)], ['확률을 내린 것', R.filter(x => x[0] < 0)]].filter(g => g[1].length).map(g => `<div><h3>${g[0]}</h3><ul>${g[1].slice(0, 4).map(x => `<li>${x[1]}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}`;
}
function drawFcForm() {
  const act = document.activeElement?.dataset?.q, chip = (id, list, on, set, name) => { $(id).innerHTML = list.map(x => `<button type="button" data-q="${id}${x}" aria-pressed="${on(x)}">${name(x)}</button>`).join(''); $$(id + ' button').forEach((b, n) => b.onclick = () => { set(list[n]); fcUpd(); }); };
  chip('#fcClouds', Object.keys(FC), k => fc.clouds.includes(k), k => { fc.clouds = fc.clouds.includes(k) ? fc.clouds.filter(x => x !== k) : [...fc.clouds, k]; if (fc.okta === 0 && fc.clouds.length) fc.okta = null; }, k => FC[k] + (k === 'Fr' ? '' : ' ' + k));
  chip('#fcWet', [false, true], v => fc.wet === v, v => fc.wet = v, v => v ? '내린다' : '안 내린다');
  $('#fcOkta').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => `<button type="button" data-q="ok${n}" aria-pressed="${fc.okta === n}" aria-label="${n}옥타">${oktaSvg(n)}${n}</button>`).join('');
  $$('#fcOkta button').forEach((b, n) => b.onclick = () => { fc.okta = n; if (!n) fc.clouds = []; fcUpd(); });
  for (const k of ['now', 'past', 'dir', 'temp', 'hum']) { const e = $('#fc-' + k); if (e !== document.activeElement) e.value = fc[k]; }
  const L = Store.obs()[0], fresh = L && L.okta !== null && L.okta <= 8 && Math.abs(Date.now() - new Date(L.at)) < 3 * 36e5; $('#fcload').hidden = !fresh;
  if (act) $$('#v-rain [data-q]').find(b => b.dataset.q === act)?.focus();
}
const fcKeep = () => { try { sessionStorage.setItem(FCK, JSON.stringify(fc)); } catch {} };
const fcUpd = () => { fcKeep(); drawFcForm(); drawFc(); };
$('#fc-dir').innerHTML = '<option value="">모름</option><option>없음</option>' + DIRS.map(d => `<option>${d}</option>`).join('');
for (const k of ['now', 'past', 'dir', 'temp', 'hum']) $('#fc-' + k).addEventListener('input', e => { fc[k] = e.target.value; fcKeep(); drawFc(); });
$('#fcload').onclick = () => { const o = Store.obs()[0]; Object.assign(fc, { clouds: [...o.clouds], okta: o.okta, wet: o.ev.some(x => ['이슬비', '비', '눈', '소나기', '우박'].includes(x)), dir: o.dir || '', temp: o.temp || '', hum: o.hum || '' }); fcUpd(); };
$('#fcreset').onclick = () => { fc = fcBlank(); fcUpd(); };
$('#fcsave').onclick = () => {
  const i = fcInput(), p = rainPredict(i).p.map((v, h) => +shown(v, h).toFixed(3));
  Store.add({ id: 'o' + Date.now().toString(36), at: localIso(new Date()), okta: fc.okta, clouds: [...fc.clouds], sun: '', change: [], ev: fc.wet ? ['비·눈'] : [], dir: DIRS.includes(fc.dir) ? fc.dir : '', wind: '', temp: fc.temp, hum: fc.hum, place: '', memo: i.dp === null ? '' : `3시간 기압 변화 ${i.dp.toFixed(1)}hPa`, fc: p, made: Date.now() });
  $('#fcmsg').textContent = '일지에 저장했습니다. 6시간 뒤 일지에서 실제로 왔는지 적으면 아래에 성적이 쌓입니다.';
};
function drawScore() {
  const L = Store.obs().filter(o => o.fc && typeof o.out === 'boolean'), wait = Store.obs().filter(o => o.fc && typeof o.out !== 'boolean').length;
  if (!L.length) { $('#fcscore').innerHTML = `<p>${wait ? `결과를 기다리는 예측이 ${wait}개 있습니다. 6시간이 지나면 <a href="#log">일지</a>에서 결과를 적습니다.` : '아직 저장한 예측이 없습니다.'}</p>`; return; }
  const e = L.reduce((s, o) => s + o.fc[0], 0), n = L.filter(o => o.out).length, b = f => L.reduce((s, o) => s + (f(o) - o.out) ** 2, 0), mine = b(o => o.fc[0]), base = b(o => RAIN.clim[new Date(o.at).getMonth()][0]);
  $('#fcscore').innerHTML = `<p><b>예측 ${L.length}번. 계산으로는 ${e.toFixed(1)}번쯤 와야 했고 실제로는 ${n}번 왔습니다.</b></p><p>${L.length < 20 ? '20번은 쌓여야 맞는지 틀린지 말할 수 있습니다.' : mine < base ? '달마다의 평소 비율만 보는 것보다 오차가 작습니다.' : '달마다의 평소 비율만 보는 것보다 나을 것이 없습니다. 우리 동네에는 이 식이 덜 맞을 수 있습니다.'}</p>`;
}
Store.on(() => { drawFcForm(); drawScore(); });
{
  const f = RAIN.freq, p = v => Math.round(v * 100), row = (k, name, cls = '') => `<div class="fr ${cls}"><span>${name}</span><div class="two2"><div style="width:${f[k][1] * 160}%"></div><em>${p(f[k][1])}%</em></div><div class="two2 far"><div style="width:${f[k][3] * 160}%"></div><em>${p(f[k][3])}%</em></div></div>`;
  $('#fcfreq').innerHTML = `<div class="fr hd"><span>보인 구름</span><span>6시간 안</span><span>12~24시간 뒤</span></div>` + Object.keys(FC).filter(k => f[k][0] >= 300).sort((a, b) => f[b][1] - f[a][1]).map(k => row(k, FC[k])).join('') + row('one', '전체 평균', 'avg');
  $('#fcrel').innerHTML = RAIN.rel[0].map(r => `<tr><td>${p(r[0])}%</td><td>${p(r[1])}%</td><td>${r[2].toLocaleString('ko-KR')}번</td></tr>`).join('');
}
drawFcForm(); drawFc(); drawScore();
