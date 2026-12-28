/* 별 보기: 오늘 밤 언제, 어디에, 무엇이 보이나. 천체 위치는 astronomy.js(Astronomy Engine)로 계산한다 */
const NT = (() => {
  const A = Astronomy, MIN = 6e4, HR = 36e5, STEP = 5 * MIN;
  const kst = d => new Date(+d + 9 * HR), hm = d => kst(d).toISOString().slice(11, 16), ymd = d => kst(d).toISOString().slice(0, 10), md = d => `${kst(d).getUTCMonth() + 1}월 ${kst(d).getUTCDate()}일`, noon = s => new Date(s + 'T12:00:00+09:00');
  const dir = az => DIRS[Math.round(az / 45) % 8], pc = v => Math.round(v * 100) + '%';
  const PL = [['Moon', '달'], ['Mercury', '수성'], ['Venus', '금성'], ['Mars', '화성'], ['Jupiter', '목성'], ['Saturn', '토성']];
  const COL = { Moon: '#fff6d8', Mercury: '#d9d2c5', Venus: '#fffbe6', Mars: '#ff9d6b', Jupiter: '#ffe3b0', Saturn: '#f3d98c' };
  // [이름, 자리, 도구(0 맨눈 1 쌍안경 2 망원경), 볼 것, 달빛에 약한가]
  const T = { M45: ['플레이아데스성단', 0, '맨눈으로 별 예닐곱 개, 쌍안경으로 수십 개', 0], M44: ['프레세페성단', 1, '맨눈에는 뿌연 점, 쌍안경에서 별로 갈라진다', 0], M31: ['안드로메다은하', 1, '길쭉하고 뿌연 빛. 약 250만 광년 떨어져 있다', 1], M42: ['오리온대성운', 1, '오리온 허리띠 아래 뿌연 빛. 망원경이면 가운데 별 네 개', 0], M8: ['석호성운', 1, '은하수 안의 밝은 성운', 1], M7: ['프톨레마이오스성단', 1, '전갈 꼬리 위. 남쪽이 트인 곳에서 본다', 0], M6: ['나비성단', 1, 'M7 바로 위의 작은 별 무리', 0], M35: ['쌍둥이자리 산개성단', 1, '쌍둥이 발끝의 별 무리', 0], M41: ['큰개자리 산개성단', 1, '시리우스에서 4도 아래', 0], M37: ['마차부자리 산개성단', 1, '작고 촘촘한 별 무리', 1], M11: ['야생오리성단', 2, '별이 빽빽한 삼각형', 0], M13: ['헤르쿨레스 구상성단', 2, '쌍안경에는 솜뭉치, 구경 15cm부터 가장자리가 별로 보인다', 1], M22: ['궁수자리 구상성단', 2, '여름 남쪽 하늘의 큰 구상성단', 1], M5: ['뱀자리 구상성단', 2, '봄부터 여름까지 보기 좋다', 1], M3: ['사냥개자리 구상성단', 2, '봄 하늘의 밝은 구상성단', 1], M27: ['아령성운', 2, '사과 속처럼 가운데가 잘록하다', 1], M57: ['고리성운', 2, '100배쯤에서 작은 도넛', 0], M51: ['소용돌이은하', 2, '어두운 곳에서만 뿌연 두 덩이', 1], M81: ['보데은하', 2, '옆의 M82와 한 시야에 든다', 1] };
  const X = [['NGC 869·884', '페르세우스 이중성단', [35.2, 57.13], 1, '별 무리 두 개가 나란하다', 0], ['알비레오', '백조 부리의 이중성', [292.68, 27.96], 2, '노란 별과 파란 별', 0], ['미자르·알코르', '북두칠성 손잡이의 두 별', [200.98, 54.93], 0, '맨눈으로 둘로 갈라지는지 시험해 본다', 0]];
  const TG = [...Object.entries(T).map(([k, v]) => ({ id: k, n: v[0], p: SKYMAP.mes[k], tool: v[1], d: v[2], dim: v[3] })), ...X.map(v => ({ id: v[0], n: v[1], p: v[2], tool: v[3], d: v[4], dim: v[5] }))];
  const SHOWERS = [['사분의자리', 283.15, 80], ['거문고자리', 32.32, 18], ['물병자리 에타', 45.5, 50], ['페르세우스자리', 140, 100], ['오리온자리', 208, 20], ['사자자리', 235.27, 15], ['쌍둥이자리', 262.2, 150], ['작은곰자리', 270.7, 10]];
  const vec = (ra, de) => { const a = ra * Math.PI / 180, d = de * Math.PI / 180; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
  SKYMAP.stars.forEach(s => s.v = vec(s[0], s[1])); Object.values(SKYMAP.cons).forEach(c => { c.v = vec(...c.p); c.L = c.l.map(l => l.map(p => vec(...p))); }); TG.forEach(t => t.v = vec(...t.p));
  let place = { n: '서울', la: 37.57, lo: 126.98 }, day = '', N = null, cur = 0, face = '남', goal = 'star', mode = 'see', eye = { clouds: [], okta: null }, wx = null, run = 0, hits = [];
  const obs = () => new A.Observer(place.la, place.lo, 0);
  // J2000 방향을 그 시각 그 장소의 고도·방위로
  const frame = t => { const m = A.Rotation_EQJ_HOR(new Date(t), obs()).rot; return v => { const x = m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], y = m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], z = m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]; return { alt: Math.asin(Math.max(-1, Math.min(1, z))) * 180 / Math.PI, az: (Math.atan2(-y, x) * 180 / Math.PI + 360) % 360 }; }; };
  const body = (b, t) => { const o = obs(), d = new Date(t), e = A.Equator(b, d, o, true, true), h = A.Horizon(d, o, e.ra, e.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; };
  const lit = t => A.Illumination('Moon', new Date(t)).phase_fraction;

  function build(d, step) {
    const o = obs(), s = noon(d), set = +A.SearchRiseSet('Sun', o, -1, s, 1).date, rise = +A.SearchRiseSet('Sun', o, 1, s, 1).date;
    const alt = (dn, a) => +A.SearchAltitude('Sun', o, dn, s, 1, a).date, near = dn => { const r = A.SearchRiseSet('Moon', o, dn, s, 1); return r && +r.date; };
    const S = []; for (let t = Math.ceil(set / step) * step; t < rise; t += step) S.push({ t, sun: body('Sun', t).alt, moon: body('Moon', t) });
    const n = { set, rise, d0: alt(-1, -18), d1: alt(1, -18), mr: near(1), ms: near(-1), lit: lit((set + rise) / 2), S, step };
    S.forEach((x, k) => { x.dark = x.t >= n.d0 && x.t <= n.d1; x.free = x.moon.alt < 0 || n.lit < .1; x.c = cloudAt(x.t); x.up = k % Math.max(1, Math.round(15 * MIN / step)) ? S[k - 1].up : x.moon.alt >= 15 || ['Venus', 'Mars', 'Jupiter', 'Saturn'].some(b => body(b, x.t).alt >= 15); });
    n.S.forEach(x => { x.see = x.c ? score(goal, x, x.c, n.lit, 'see') : null; x.cam = x.c ? score(goal, x, x.c, n.lit, 'cam') : null; x.s = x[mode]; });
    return n;
  }
  /* 관측 점수. 100점에서 구름, 어둠, 달빛, 바람, 이슬 순서로 곱해 깎는다. 관측 결과로 맞춘 값이 아니라 정해 둔 규칙이다.
     pow: 두꺼운 구름에 얼마나 민감한가, thin: 높은 얇은 구름에 잃는 몫, moon: 보름달에 잃는 몫, sun: 0점이 되는 해 고도와 다 어두운 해 고도, wind: 초속 4m를 넘는 1m마다 잃는 몫 */
  const GOAL = { // see 는 눈으로 볼 때, cam 은 찍을 때
    star: { n: '별자리·성단', see: { pow: 1.3, thin: .6, moon: .35, sun: [-8, -15], wind: .03, dew: .08 }, cam: { pow: 1.7, thin: .7, moon: .45, sun: [-10, -18], wind: .06, dew: .15 } },
    planet: { n: '달·행성', see: { pow: 1, thin: .35, moon: 0, sun: [-4, -8], wind: .06, dew: .08 }, cam: { pow: 1.2, thin: .5, moon: 0, sun: [-4, -8], wind: .08, dew: .15 } },
    faint: { n: '은하·성운·은하수', see: { pow: 1.6, thin: .85, moon: .8, sun: [-12, -18], wind: .03, dew: .08 }, cam: { pow: 2, thin: .9, moon: .7, sun: [-14, -18], wind: .08, dew: .15 } } };
  const MODE = { see: '관측', cam: '촬영' };
  const cut = v => Math.max(0, Math.min(1, v));
  function score(k, x, c, l, m) {
    const g = GOAL[k][m], f = { '구름': cut(1 - c.L) ** g.pow * (1 - g.thin * c.high / 100), '비·눈': c.rain >= 30 ? 1 - c.rain / 100 : 1, '덜 어두운 하늘': cut((x.sun - g.sun[0]) / (g.sun[1] - g.sun[0])), '달빛': 1 - g.moon * l * cut(x.moon.alt / 15), '볼 행성이 없음': k === 'planet' && !x.up ? 0 : 1, '바람': c.wind === null ? 1 : 1 - Math.min(.4, Math.max(0, c.wind - 4) * g.wind), '이슬·서리': c.dew !== null && c.temp - c.dew <= 2 ? 1 - g.dew : 1 };
    let v = 100; const loss = {}; for (const n in f) { const w = v * f[n]; loss[n] = v - w; v = w; } return { v, loss };
  }
  const tier = v => v >= 75 ? ['별 보기 좋습니다', 'g4'] : v >= 50 ? ['볼 만합니다', 'g3'] : v >= 25 ? ['밝은 것만 볼 만합니다', 'g2'] : ['쉬는 편이 낫습니다', 'g1'];
  const camTier = v => [v >= 75 ? '찍기 좋습니다' : v >= 50 ? '찍어 볼 만합니다' : v >= 25 ? '버리는 사진이 많겠습니다' : '촬영은 쉬는 편이 낫습니다', tier(v)[1]];
  // 이어진 2시간 평균이 가장 높은 곳과, 그 둘레에서 점수가 크게 떨어지지 않는 구간
  function top(n, kind = mode) {
    const now = Date.now(), live = now > n.set && now < n.rise, S = n.S.filter(x => x[kind] && (!live || x.t >= now - n.step)); if (S.length * n.step < HR / 2 || (!live && S.length < n.S.length * .9)) return null;
    const w = Math.min(S.length, Math.round(2 * HR / n.step)); let b = -1, at = 0; for (let i = 0; i + w <= S.length; i++) { let m = 0; for (let k = i; k < i + w; k++) m += S[k][kind].v; if (m / w > b + 1e-6) { b = m / w; at = i; } }
    let p = at, q = at + w - 1; const ok = x => x[kind].v >= b * .85; while (p > 0 && ok(S[p - 1])) p--; while (q < S.length - 1 && ok(S[q + 1])) q++; while (p < q && !ok(S[p])) p++; while (q > p && !ok(S[q])) q--;
    const loss = {}; for (let k = at; k < at + w; k++) for (const n in S[k][kind].loss) loss[n] = (loss[n] || 0) + S[k][kind].loss[n] / w;
    return { v: Math.round(b), a: S[p].t, b: S[q].t, loss };
  }
  function compute() {
    N = build(day, STEP); const now = Date.now(); N.tops = { see: top(N, 'see'), cam: top(N, 'cam') }; N.top = N.tops[mode]; N.best = N.top ? (N.top.v >= 10 ? { ...N.top, k: 'score' } : null) : pick();
    cur = now > N.set && now < N.rise ? Math.round(now / STEP) * STEP : N.best ? N.best.a : Math.min(N.set + 2 * HR, N.rise);
    cur = Math.max(N.S[0].t, Math.min(N.S.at(-1).t, cur));
  }
  const cloudAt = t => { if (!wx) return null; const j = wx.T.findIndex(x => x > t - HR / 2 && x <= t + HR / 2); if (j < 0 || wx.h.cloud_cover[j] === null) return null; const g = k => wx.h[k][j]; return { all: g('cloud_cover'), low: Math.max(g('cloud_cover_low'), g('cloud_cover_mid')), L: 1 - (1 - g('cloud_cover_low') / 100) * (1 - g('cloud_cover_mid') / 100), high: g('cloud_cover_high'), temp: g('temperature_2m'), dew: g('dew_point_2m'), wind: g('wind_speed_10m'), rain: g('precipitation_probability') }; };
  function runs(ok) { const R = []; let a = null; N.S.forEach((x, i) => { if (ok(x) && a === null) a = x.t; if (a !== null && (!ok(x) || i === N.S.length - 1)) { const e = ok(x) ? x.t : N.S[i - 1].t; if (e - a >= 30 * MIN) R.push({ a, b: e }); a = null; } }); return R.sort((x, y) => (y.b - y.a) - (x.b - x.a)); }
  const known = () => N.S.some(x => x.c);
  // 구름을 모를 때는 어둠과 달만으로 고른다
  function pick() { const a = runs(x => x.dark && x.free)[0]; if (a) return { ...a, k: 'dark' }; const b = runs(x => x.dark)[0]; return b ? { ...b, k: 'moon' } : null; }
  const span = r => `${hm(r.a)}~${hm(r.b)}`;
  function phaseSvg(t, size) { // 북반구에서 본 모양: 차오를 때 오른쪽이 밝다
    const p = A.MoonPhase(new Date(t)), w = p < 180, k = Math.cos(p * Math.PI / 180), r = 20; // k=1 삭, -1 망
    return `<svg viewBox="-22 -22 44 44" width="${size}" height="${size}" aria-hidden="true"><circle r="20" fill="#33475c"/><path transform="scale(${w ? 1 : -1},1)" d="M0 -${r}A${r} ${r} 0 0 1 0 ${r}A${Math.abs(k) * r} ${r} 0 0 ${k > 0 ? 0 : 1} 0 -${r}Z" fill="#fff6d8"/><circle r="20" fill="none" stroke="#ffffff66"/></svg>`;
  }
  const phaseName = t => { const p = A.MoonPhase(new Date(t)); return p < 10 || p > 350 ? '삭(보이지 않는 달)' : p < 80 ? '초승달' : p < 100 ? '상현달' : p < 170 ? '보름으로 차는 달' : p < 190 ? '보름달' : p < 260 ? '보름을 지난 달' : p < 280 ? '하현달' : '그믐달'; };

  function drawHead() {
    const b = N.best, K = known(), out = wx && !N.top, C = N.S.filter(x => x.c && x.dark), mean = k => C.reduce((s, x) => s + x.c[k], 0) / C.length, V = N.top;
    const long = b ? Math.round((b.b - b.a) / HR * 2) / 2 : 0, head = V ? (mode === 'cam' ? camTier : tier)(V.v)[0] : !b ? '' : b.k === 'dark' ? `${span(b)}에 하늘이 가장 어둡습니다` : `${span(b)}, 달빛 아래에서 봅니다`;
    const why = V ? (b ? `<b>${span(b)}</b>에 가장 좋습니다.${mode === 'cam' ? ` 비슷한 조건이 ${long}시간쯤 이어집니다.` : ''} 점수는 가장 좋은 두 시간의 평균입니다.` : '밤새 점수가 10점을 넘는 때가 없습니다.') : `구름을 아직 따지지 않아 점수를 매기지 않았습니다.${b && b.k === 'moon' ? ` 달이 ${pc(N.lit)} 찼습니다.` : ''}`;
    const lost = V ? Object.entries(V.loss).filter(x => x[1] >= 1.5).sort((a, c) => c[1] - a[1]) : [];
    const W = []; if (C.length) {
      const gap = Math.min(...C.map(x => x.c.temp - x.c.dew)), wind = Math.max(...C.map(x => x.c.wind)), cold = Math.min(...C.map(x => x.c.temp)), rain = Math.max(...C.map(x => x.c.rain ?? 0));
      if (rain >= 30) W.push(`비·눈 확률이 ${rain}%까지 오릅니다. 장비를 덮을 것을 챙기세요.`);
      if (mean('high') >= 30 && mean('low') < 30) W.push('높은 구름이 얇게 깔립니다. 밝은 별은 보여도 은하·성운은 흐려지고 달무리가 질 수 있습니다.');
      if (gap <= 2) W.push(`기온이 이슬점까지 ${Math.max(0, gap).toFixed(0)}도 차이로 내려갑니다. 렌즈에 ${cold <= 0 ? '서리' : '이슬'}가 앉기 쉽습니다.`.replace('이슬가', '이슬이'));
      if (wind >= 5) W.push(`바람이 초속 ${wind.toFixed(0)}m까지 붑니다. ${mode === 'cam' ? '별이 흔들려 찍히니 노출을 짧게 하고 삼각대를 눌러 두세요.' : '망원경이 흔들려 고배율은 어렵습니다.'}`);
      W.push(`어두운 동안 가장 낮은 기온은 ${cold.toFixed(0)}도입니다.`);
    }
    $('#nthead').innerHTML = `${V ? `<div class="scores" role="group" aria-label="점수 종류">${Object.keys(MODE).map(m => `<button type="button" data-m="${m}" aria-pressed="${m === mode}"><span>${MODE[m]}</span><b class="${tier(N.tops[m].v)[1]}">${N.tops[m].v}</b></button>`).join('')}</div>` : ''}<div><h2>${head}</h2><p>${why}</p>${lost.length ? `<p class="lost">깎인 점수: ${lost.map(x => `${x[0]} ${Math.round(x[1])}점`).join(', ')}</p>` : ''}${out ? '<p>이 밤은 예보 범위를 벗어났습니다.</p>' : ''}${W.length ? `<ul>${W.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</div>`;
    $$('#nthead [data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); drawNights(); $('#nthead [aria-pressed=true]')?.focus(); });
    const m = N.S.filter(x => x.moon.alt > 0), at = (t) => t && t > N.set && t < N.rise;
    $('#ntmoon').innerHTML = `${phaseSvg((N.set + N.rise) / 2, 64)}<p><b>${phaseName((N.set + N.rise) / 2)}, ${pc(N.lit)} 밝음</b><br>${!m.length ? '밤새 지평선 아래에 있습니다.' : [at(N.mr) && `${hm(N.mr)}에 뜹니다`, at(N.ms) && `${hm(N.ms)}에 집니다`].filter(Boolean).join(', ') || '밤새 떠 있습니다'}${m.length ? '.' : ''}</p>`;
  }
  const X100 = t => (t - N.set) / (N.rise - N.set) * 100;
  function bars() { // 한 시간씩 묶은 평균
    const H = {}; N.S.forEach(x => { if (x.s) (H[Math.floor(x.t / HR)] ??= []).push(x); });
    return Object.entries(H).map(([h, L]) => { const v = Math.round(L.reduce((s, x) => s + x.s.v, 0) / L.length), a = Math.max(N.set, h * HR), b = Math.min(N.rise, (+h + 1) * HR), w = X100(b) - X100(a); return `<i class="${tier(v)[1]}" style="left:${X100(a)}%;width:calc(${w}% - 2px);height:${Math.max(3, v * .72)}%"></i>${b - a > HR / 2 ? `<u style="left:${X100(a)}%;width:${w}%;bottom:${Math.max(3, v * .72)}%">${v}</u>` : ''}`; }).join('');
  }
  function drawNights() {
    const O = [...$('#ntday').options].slice(0, 9).map(o => o.value); if (!wx) { $('#ntweek').innerHTML = ''; return; }
    $('#ntweek').innerHTML = '<h3>앞으로의 밤</h3><div class="week">' + O.map(d => { const n = d === day ? N : build(d, STEP); return [d, top(n), top(n, 'see'), top(n, 'cam')]; }).filter(x => x[1]).map(([d, v, a, c], i) => `<button type="button" data-d="${d}" aria-pressed="${d === day}"><span>${i ? `${+d.slice(5, 7)}/${+d.slice(8)} ${'일월화수목금토'[noon(d).getUTCDay()]}` : '오늘'}</span>${[['관측', a], ['촬영', c]].map(([n, z]) => `<span class="wk">${n} <b class="${tier(z.v)[1]}">${z.v}</b></span>`).join('')}<span>${v.v >= 10 ? span(v) : ''}</span></button>`).join('') + '</div>';
    $$('#ntweek button').forEach(b => b.onclick = () => { day = b.dataset.d; $('#ntday').value = day; draw(); $$('#ntweek button').forEach(x => x.setAttribute('aria-pressed', x.dataset.d === day)); });
  }
  /* 눈으로 본 구름으로 매기는 점수: 높은 구름은 얇다고 보고, 나머지는 가린다고 본다 */
  function drawEye() {
    const act = document.activeElement?.dataset?.e; $('#eyeClouds').innerHTML = ORDER.map(k => `<button type="button" data-e="${k}" aria-pressed="${eye.clouds.includes(k)}">${CLOUDS[k].ko}</button>`).join('');
    $('#eyeOkta').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => `<button type="button" data-e="o${n}" aria-pressed="${eye.okta === n}" aria-label="${n}옥타">${oktaSvg(n)}${n}</button>`).join('');
    $$('#eyeClouds button').forEach((b, i) => b.onclick = () => { const k = ORDER[i]; eye.clouds = eye.clouds.includes(k) ? eye.clouds.filter(x => x !== k) : [...eye.clouds, k]; if (eye.okta === 0) eye.okta = null; drawEye(); });
    $$('#eyeOkta button').forEach((b, n) => b.onclick = () => { eye.okta = n; if (!n) eye.clouds = []; drawEye(); });
    if (act) $$('#v-night [data-e]').find(b => b.dataset.e === act)?.focus();
    const x = N.S.reduce((a, y) => Math.abs(y.t - cur) < Math.abs(a.t - cur) ? y : a), box = $('#eyeout'); if (eye.okta === null) { box.innerHTML = '<p>하늘을 덮은 정도를 고르면 점수가 나옵니다.</p>'; return; }
    const hi = eye.clouds.filter(k => CLOUDS[k].level === CLOUDS.Ci.level).length, cov = eye.okta / 8, sh = eye.clouds.length ? hi / eye.clouds.length : 0, c = { ...(x.c || { temp: null, dew: null, wind: null }), rain: null, L: cov * (1 - sh), high: cov * sh * 100 }, storm = eye.clouds.includes('Cb');
    const R = Object.keys(GOAL).map(k => [GOAL[k].n, ...Object.keys(MODE).map(m => storm ? 0 : Math.round(score(k, x, c, N.lit, m).v))]);
    box.innerHTML = `<table class="eye3"><thead><tr><th>볼 것</th><th>관측</th><th>촬영</th></tr></thead><tbody>${R.map(r => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map(v => `<td><b class="${tier(v)[1]}">${v}</b></td>`).join('')}</tr>`).join('')}</tbody></table>${storm ? '<p class="alarm">적란운이 보이면 관측도 촬영도 하지 않습니다. 벼락이 칠 수 있습니다.</p>' : ''}<p>${hm(cur)} 기준입니다. 시각은 위의 하늘 지도에서 옮깁니다.${x.s ? ` 같은 때 예보로 매긴 ${GOAL[goal].n} ${MODE[mode]} 점수는 ${Math.round(x.s.v)}점입니다. 많이 다르면 눈으로 본 쪽을 믿으세요.` : ''}</p>`;
  }
  function drawLine() {
    const seg = (f, cls) => { let h = '', a = null; N.S.forEach((x, i) => { const on = f(x), last = i === N.S.length - 1; if (on && a === null) a = i ? x.t : N.set; if (a !== null && (!on || last)) { const b = on ? N.rise : x.t; h += `<i class="${cls}" style="left:${X100(a)}%;width:${X100(b) - X100(a)}%"></i>`; a = null; } }); return h; };
    const cl = k => known() ? `<i style="left:0;width:100%;background:linear-gradient(90deg,${N.S.filter((x, i) => i % 6 === 0).map(x => `rgba(255,255,255,${x.c ? (x.c[k] / 100).toFixed(2) : 0}) ${X100(x.t).toFixed(1)}%`).join(',')})"></i>` : '<em>구름 예보를 가져오면 채워집니다</em>';
    const ticks = []; for (let t = Math.ceil(N.set / HR) * HR; t < N.rise; t += HR) if (kst(t).getUTCHours() % 2 === 0) ticks.push(`<span style="left:${X100(t)}%">${kst(t).getUTCHours()}</span>`);
    const g = `linear-gradient(90deg,#d98a4e,#3f6fa6 ${X100(N.set + (N.d0 - N.set) * .45)}%,#050d18 ${X100(N.d0)}%,#050d18 ${X100(N.d1)}%,#3f6fa6 ${X100(N.rise - (N.rise - N.d1) * .45)}%,#d98a4e)`;
    $('#ntline').innerHTML = `<div class="tl">${known() ? `<span>${MODE[mode]} 점수</span><div class="sc">${bars()}</div>` : ''}<span>하늘</span><div style="background:${g}"></div><span>달</span><div>${seg(x => x.moon.alt > 0, 'mo')}</div><span>낮은·중간 구름</span><div>${cl('low')}</div><span>높은 구름</span><div>${cl('high')}</div>${known() ? '' : `<span>추천</span><div>${N.best ? `<i class="be" style="left:${X100(N.best.a)}%;width:${X100(N.best.b) - X100(N.best.a)}%"></i>` : ''}</div>`}<span></span><div class="ticks">${ticks.join('')}</div><div class="cursor"><b id="ntcur"></b></div></div>
    <p class="tick">해 짐 ${hm(N.set)}, 완전히 어두워짐 ${hm(N.d0)}, 밝아지기 시작 ${hm(N.d1)}, 해 뜸 ${hm(N.rise)}</p>`;
    $('#nthours').innerHTML = known() ? `<details><summary>시간별 숫자로 보기</summary><div class="scroll"><table><thead><tr><th>시각</th><th>관측</th><th>촬영</th><th>구름</th><th>높은 구름</th><th>기온</th><th>바람</th><th>비·눈</th></tr></thead><tbody>${N.S.filter(x => x.c && kst(x.t).getUTCMinutes() === 0).map(x => `<tr><td>${hm(x.t)}</td><td><b>${Math.round(x.see.v)}</b></td><td><b>${Math.round(x.cam.v)}</b></td><td>${x.c.all}%</td><td>${x.c.high}%</td><td>${x.c.temp.toFixed(0)}도</td><td>${x.c.wind.toFixed(0)}m/s</td><td>${x.c.rain === null ? '' : x.c.rain + '%'}</td></tr>`).join('')}</tbody></table></div></details>` : '';
  }
  const moonGlare = t => N.lit > .35 && body('Moon', t).alt > 0;
  function drawList() {
    const P = PL.slice(1).map(([b, n]) => { const L = N.S.filter(x => x.sun < -5).map(x => ({ t: x.t, ...body(b, x.t) })).filter(x => x.alt >= 8); if (!L.length) return [n, null]; const top = L.reduce((a, x) => x.alt > a.alt ? x : a), e = A.Equator(b, new Date(top.t), obs(), false, true), c = SKYMAP.cons[A.Constellation(e.ra, e.dec).symbol]; return [n, { a: L[0].t, b: L.at(-1).t, top, mag: A.Illumination(b, new Date(top.t)).mag, c: c ? c.n : '' }]; });
    const tip = { 수성: '낮고 짧게 보여 지평선이 트인 곳이 필요하다', 금성: '가장 밝다. 망원경으로 보면 달처럼 모양이 변한다', 화성: '붉은빛. 지구와 가까운 때가 아니면 작다', 목성: '쌍안경으로도 큰 위성 네 개가 점으로 보인다', 토성: '30배쯤부터 고리가 갈라져 보인다' };
    $('#ntplanets').innerHTML = P.filter(p => p[1]).map(([n, d]) => `<div class="ob"><h3>${n}</h3><p><b>${hm(d.a)}~${hm(d.b)}</b>, ${hm(d.top.t)}에 ${dir(d.top.az)}쪽 ${Math.round(d.top.alt)}도로 가장 높다. ${d.c ? d.c + ' 안에 있고 ' : ''}밝기 ${d.mag.toFixed(1)}등급. ${tip[n]}.</p></div>`).join('') + (P.some(p => !p[1]) ? `<p class="muted">${P.filter(p => !p[1]).map(p => p[0]).join(', ')}은 이 밤에 해와 가깝거나 너무 낮아 보기 어렵습니다.</p>` : '');
    const W = N.best || { a: N.d0, b: N.d1 }, ts = []; for (let t = W.a; t <= W.b; t += 20 * MIN) ts.push([t, frame(t), moonGlare(t)]);
    const R = TG.map(g => { const top = ts.map(([t, f, m]) => ({ t, m, ...f(g.v) })).reduce((a, x) => x.alt > a.alt ? x : a); return { ...g, top }; }).filter(g => g.top.alt >= 25).sort((a, b) => b.top.alt - a.top.alt);
    $('#nttargets').innerHTML = ['맨눈', '쌍안경', '망원경'].map((n, k) => { const L = R.filter(g => g.tool === k).slice(0, 6); return L.length ? `<div><h3>${n}</h3>${L.map(g => `<div class="ob"><b>${g.n}</b> <span class="muted">${g.id}</span><p>${hm(g.top.t)}에 ${g.top.alt > 75 ? '머리 위' : `${dir(g.top.az)}쪽 ${Math.round(g.top.alt)}도`}. ${g.d}.${g.dim && g.top.m ? ' <span class="act bad">달빛에 묻히기 쉽다</span>' : ''}</p></div>`).join('')}</div>` : ''; }).join('');
  }
  function drawMap() {
    const cv = $('#ntmap'), w = cv.clientWidth; if (!w) return; const q = Math.min(3, devicePixelRatio || 1), R = w / 2 - 20, c = cv.getContext('2d'), rot = DIRS.indexOf(face) * 45; if (cv.width !== Math.round(w * q)) { cv.width = cv.height = Math.round(w * q); } c.setTransform(q, 0, 0, q, 0, 0);
    const xy = h => { const r = (90 - h.alt) / 90 * R, a = (h.az - rot) * Math.PI / 180; return [w / 2 + r * Math.sin(a), w / 2 + r * Math.cos(a)]; }; // 올려다본 하늘: 보는 방향이 아래, 동쪽은 남쪽의 왼쪽
    const sun = body('Sun', cur).alt, F = frame(cur), font = '"Gothic A1",sans-serif'; hits = [];
    c.clearRect(0, 0, w, w); c.beginPath(); c.arc(w / 2, w / 2, R, 0, 7); c.fillStyle = sun > -6 ? '#2d5d92' : sun > -12 ? '#16355a' : sun > -18 ? '#0b203a' : '#050d18'; c.fill(); c.save(); c.clip();
    c.strokeStyle = '#ffffff1f'; c.lineWidth = 1; for (const a of [30, 60]) { c.beginPath(); c.arc(w / 2, w / 2, (90 - a) / 90 * R, 0, 7); c.stroke(); }
    c.strokeStyle = '#7fb2de80'; c.lineWidth = 1; c.beginPath(); for (const k of Object.values(SKYMAP.cons)) for (const l of k.L) { let on = false; for (const v of l) { const h = F(v); if (h.alt < -4) { on = false; continue; } const p = xy(h); on ? c.lineTo(...p) : c.moveTo(...p); on = true; } } c.stroke();
    const lim = sun > -6 ? 1 : sun > -12 ? 3 : w < 420 ? 4.2 : 4.6;
    for (const s of SKYMAP.stars) { if (s[2] > lim) break; const h = F(s.v); if (h.alt < 0) continue; const p = xy(h); c.beginPath(); c.arc(p[0], p[1], Math.max(.6, 3.7 - s[2] * .68), 0, 7); c.fillStyle = s[3] > 1.2 ? '#ffc490' : s[3] > .6 ? '#ffeccb' : s[3] < 0 ? '#c9dcff' : '#fff'; c.fill(); if (s[4]) hits.push([p, s[4], h, s[2]]); }
    const used = [], label = (t, p, col, f, dx = 0, dy = 0) => { c.font = f + ' ' + font; const tw = c.measureText(t).width, x = p[0] + dx - (dx ? 0 : tw / 2), y = p[1] + dy, b = [x - 2, y - 12, x + tw + 2, y + 4]; if (used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]) || Math.hypot(Math.max(Math.abs(b[0] - w / 2), Math.abs(b[2] - w / 2)), y - w / 2) > R) return false; used.push(b); c.fillStyle = col; c.fillText(t, x, y); return true; };
    for (const [b, n] of PL) { const h = body(b, cur); if (h.alt < 0) continue; const p = xy(h); c.beginPath(); c.arc(p[0], p[1], b === 'Moon' ? 9 : 5, 0, 7); c.fillStyle = COL[b]; c.fill(); hits.push([p, n, h, null]); label(n, p, '#ffd58a', '900 15px', b === 'Moon' ? 13 : 9, 5); }
    const cons = (a, b) => Object.values(SKYMAP.cons).forEach(k => { if (k.r < a || k.r > b) return; const h = F(k.v); if (h.alt > 6) { const p = xy(h); for (const y of [0, 16, -16, 30]) if (label(k.n.replace('자리', ''), p, '#a9cdec', '400 13px', 0, y)) break; } });
    cons(1, 1);
    for (const x of hits) if (x[3] !== null && (x[3] < 1.4 || x[1] === '북극성')) label(x[1], x[0], '#fff', '700 13px', 7, 4);
    cons(2, w < 420 ? 2 : 3);
    c.restore(); c.fillStyle = getComputedStyle(cv).color; c.textAlign = 'center'; c.textBaseline = 'middle'; DIRS.forEach((d, i) => { const a = (i * 45 - rot) * Math.PI / 180; c.font = (i % 2 ? '400 13px ' : '900 16px ') + font; c.fillText(d, w / 2 + (R + 11) * Math.sin(a), w / 2 + (R + 11) * Math.cos(a)); }); c.textAlign = 'start'; c.textBaseline = 'alphabetic';
    const up = hits.filter(x => x[3] === null).map(x => `${x[1]} ${dir(x[2].az)}쪽 ${Math.round(x[2].alt)}도`), hi = Object.values(SKYMAP.cons).filter(k => k.r === 1).map(k => [k.n, F(k.v)]).filter(k => k[1].alt > 40).map(k => k[0]);
    cv.setAttribute('aria-label', `${hm(cur)} 하늘 지도. ${up.join(', ')}. 높이 뜬 별자리: ${hi.join(', ')}`);
    $('#nttime').textContent = `${md(cur)} ${hm(cur)}`; $('#ntslide').setAttribute('aria-valuetext', hm(cur)); $('#ntcur').style.left = X100(cur) + '%';
  }
  function drawDays() {
    const base = new Date(Date.now()), k = kst(base), first = k.getUTCHours() < 8 ? new Date(+base - 24 * HR) : base;
    $('#ntday').innerHTML = Array.from({ length: 30 }, (_, i) => { const s = ymd(+first + i * 24 * HR); return `<option value="${s}">${i === 0 ? '오늘 밤, ' : i === 1 ? '내일 밤, ' : ''}${md(noon(s))}(${'일월화수목금토'[noon(s).getUTCDay()]})</option>`; }).join('');
    if (![...$('#ntday').options].some(o => o.value === day)) day = $('#ntday').options[0].value; $('#ntday').value = day;
  }
  function drawEvents() {
    const now = new Date(), R = SHOWERS.map(([n, L, z]) => { const yr = 27 + (now - Date.UTC(2027, 0)) / 3.156e10 /* 표의 황경은 2000년 기준이라 세차만큼 더한다 */, p = +A.SearchSunLongitude((L + yr * .01397) % 360, new Date(+now - 24 * HR), 370).date, two = Math.round((p - 17 * HR) / (24 * HR)) * 24 * HR + 17 * HR; /* 극대에 가장 가까운 새벽 2시(KST) */ return { n, z, p, two, l: lit(two), m: body('Moon', two).alt > 0 }; }).sort((a, b) => a.p - b.p);
    const h = d => { const x = kst(d).getUTCHours(); return x === 0 ? '자정' : x < 6 ? `새벽 ${x}시` : x < 12 ? `아침 ${x}시` : x === 12 ? '낮 12시' : x < 18 ? `오후 ${x - 12}시` : `밤 ${x - 12}시`; };
    $('#ntshow').innerHTML = R.map(s => `<tr><td><b>${s.n}</b></td><td>${kst(s.two).getUTCFullYear()}년 ${md(s.two - 12 * HR)} 밤~${md(s.two)} 새벽</td><td>${md(s.p)} ${h(s.p)}쯤</td><td>${s.z}개</td><td>${s.l < .1 ? '달빛 없음' : `${pc(s.l)}, 새벽 2시에 ${s.m ? '<span class="act bad">떠 있음</span>' : '져 있음'}`}</td></tr>`).join('');
    const E = []; let e = A.SearchLunarEclipse(now); for (let i = 0; i < 24 && E.length < 3; i++) { const alt = body('Moon', +e.peak.date).alt; if (e.kind !== 'penumbral' && alt > 5) E.push([+e.peak.date, e.kind === 'total' ? '개기월식' : `부분월식(지름 방향이 아닌 넓이로 ${pc(e.obscuration)} 가림)`, alt]); e = A.NextLunarEclipse(e.peak); }
    let s = A.SearchLocalSolarEclipse(now, obs()); for (let i = 0; i < 2; i++) { if (s.peak.altitude > 5) E.push([+s.peak.time.date, `${s.kind === 'total' ? '개기' : s.kind === 'annular' ? '금환' : '부분'}일식(해 넓이의 ${pc(s.obscuration)} 가림)`, s.peak.altitude]); s = A.NextLocalSolarEclipse(s.peak.time, obs()); }
    $('#ntecl').innerHTML = E.sort((a, b) => a[0] - b[0]).map(x => `<li><b>${kst(x[0]).getUTCFullYear()}년 ${md(x[0])} ${hm(x[0])}</b> ${x[1].replace('지름 방향이 아닌 넓이로 ', '달 넓이의 ')}, 가장 많이 가릴 때 고도 ${Math.round(x[2])}도</li>`).join('');
  }
  const slide = () => { const s = $('#ntslide'); s.min = 0; s.max = N.S.length - 1; s.value = N.S.findIndex(x => x.t >= cur); };
  function draw() { compute(); drawHead(); drawLine(); drawList(); slide(); drawMap(); drawEye(); }
  let shownFor = '';
  function open() { drawDays(); draw(); drawNights(); if (!wx || Date.now() - wx.got > HR) load(); const k = place.la + ',' + place.lo; if (shownFor !== k) { shownFor = k; setTimeout(drawEvents, 30); } }
  async function load() {
    const id = ++run, say = t => { if (id === run) $('#ntmsg').innerHTML = t; }; say('구름 예보를 받는 중입니다.');
    try {
      const r = await fetch(`${WXURL}?latitude=${place.la}&longitude=${place.lo}&timezone=Asia%2FSeoul&past_days=1&forecast_days=9&wind_speed_unit=ms&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,temperature_2m,dew_point_2m,wind_speed_10m,precipitation_probability`, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw Error(r.status === 429 ? 'many' : 'http'); const d = await r.json(); if (id !== run) return;
      wx = { got: Date.now(), h: d.hourly, T: d.hourly.time.map(wxT) }; say(`${place.n} 구름 예보를 받았습니다. 8일 뒤 밤까지 볼 수 있고, 사흘 뒤부터는 크게 바뀔 수 있습니다.`); draw(); drawNights();
    } catch (e) { say(window.claude ? `이 화면에서는 구름 예보를 받을 수 없습니다. <a href="${SITE}#night">웹사이트</a>에서 열면 됩니다. 달과 별 계산은 여기서도 맞습니다.` : e.message === 'many' ? '예보 서버가 붐빕니다. 몇 분 뒤에 다시 눌러 주세요.' : '구름 예보를 받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요. 달과 별 계산은 인터넷 없이도 됩니다.'); }
  }
  const move = (n, la, lo) => { place = { n, la: +la, lo: +lo }; wx = null; run++; $('#ntmsg').textContent = ''; open(); };
  const red = on => { document.documentElement.classList.toggle('red', on); $('#redoff').hidden = !on; $('#ntred').setAttribute('aria-pressed', on); try { on ? sessionStorage.setItem('cloud-study-red', 1) : sessionStorage.removeItem('cloud-study-red'); } catch {} };
  $('#ntplace').innerHTML = Object.keys(PLACES).map(k => `<option>${k}</option>`).join('') + '<option value="" hidden>내 위치</option>';
  try { const k = localStorage.getItem(WXK); if (PLACES[k]) { $('#ntplace').value = k; place = { n: k, la: PLACES[k][0], lo: PLACES[k][1] }; } if (sessionStorage.getItem('cloud-study-red')) red(true); } catch {}
  $('#ntplace').onchange = e => { const k = e.target.value; try { localStorage.setItem(WXK, k); } catch {} move(k, ...PLACES[k]); };
  $('#ntform').onsubmit = e => { e.preventDefault(); load(); };
  $('#ntgeo').onclick = () => { const m = $('#ntmsg'); if (!navigator.geolocation) { m.textContent = '이 브라우저는 위치를 알려 주지 않습니다. 도시를 골라 주세요.'; return; } m.textContent = '위치를 확인하는 중입니다.'; navigator.geolocation.getCurrentPosition(g => { $('#ntplace').value = ''; move('내 위치', g.coords.latitude.toFixed(2), g.coords.longitude.toFixed(2)); }, () => { m.textContent = '위치를 받지 못했습니다. 도시를 골라 주세요.'; }, { timeout: 10000, maximumAge: 6e5 }); };
  $('#ntday').onchange = e => { day = e.target.value; draw(); drawNights(); };
  $('#ntgoal').innerHTML = Object.entries(GOAL).map(([k, g]) => `<button type="button" aria-pressed="${k === goal}">${g.n}</button>`).join('');
  $$('#ntgoal button').forEach((b, i) => b.onclick = () => { goal = Object.keys(GOAL)[i]; $$('#ntgoal button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); drawNights(); });
  $('#ntslide').oninput = e => { cur = N.S[+e.target.value].t; drawMap(); drawEye(); };
  $('#ntface').innerHTML = ['북', '동', '남', '서'].map(d => `<button type="button" aria-pressed="${d === face}">${d}</button>`).join('');
  $$('#ntface button').forEach(b => b.onclick = () => { face = b.textContent; $$('#ntface button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawMap(); });
  $('#ntmap').onclick = e => { const b = e.target.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, n = hits.map(h => [Math.hypot(h[0][0] - x, h[0][1] - y), h]).sort((a, c) => a[0] - c[0])[0]; $('#ntpick').textContent = n && n[0] < 26 ? `${n[1][1]}: ${dir(n[1][2].az)}쪽, 고도 ${Math.round(n[1][2].alt)}도${n[1][3] !== null ? `, ${n[1][3]}등급` : ''}` : '이 근처에는 이름을 붙인 별이 없습니다.'; };
  $('#ntred').onclick = () => red(!document.documentElement.classList.contains('red')); $('#redoff').onclick = () => red(false);
  addEventListener('resize', () => { if (location.hash === '#night' && N) drawMap(); }); document.fonts?.ready.then(() => { if (location.hash === '#night' && N) drawMap(); });
  { const G = [GOAL.planet, GOAL.star, GOAL.faint], z = v => v ? Math.round(v * 100) + '%' : '없음', two = f => G.map(g => `${z(f(g.see))} / ${z(f(g.cam))}`);
    $('#ntrule tbody').innerHTML = [['낮은·중간 구름이 절반', ...two(g => 1 - .5 ** g.pow)], ['높은 얇은 구름이 하늘 전체', ...two(g => g.thin)], ['높이 뜬 보름달', ...two(g => g.moon)], ['바람 초속 8m', ...two(g => Math.min(.4, 4 * g.wind))], ['이슬이 맺힐 만큼 습함', ...two(g => g.dew)], ['비·눈 확률 30%부터', '확률만큼', '확률만큼', '확률만큼']].map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join(''); }
  rows('#ntcloud', NIGHT.map(r => [`<b>${r[0]}</b>`, r[1], r[2]]));
  return { open, debug: () => ({ N, place, day, frame, body, wx }) };
})();
route();
