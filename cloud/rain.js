// 구름 관측으로 뒤이은 비·눈의 확률을 낸다. 계수는 rain-data.js, 만드는 방법은 tools/rainfit.py
function rainFeatures(i) {
  const d = i.date, c = i.okta, has = k => i.clouds.includes(k), a = 2 * Math.PI * (d.getMonth() + .5) / 12, x = { one: 1 };
  for (const k of ['Ci', 'Cc', 'Cs', 'Ac', 'As', 'Ns', 'Cb', 'Cu', 'Sc', 'St', 'Fr']) x[k] = +has(k);
  Object.assign(x, { clear: +(c === 0), cov35: +(c >= 3 && c <= 5), cov67: +(c === 6 || c === 7), cov8: +(c === 8), cov8clean: +(c === 8 && !['Sc', 'St', 'Ns', 'Fr', 'Cb', 'Cu'].some(has)), wet: +i.wet, s1: Math.sin(a), c1: Math.cos(a), s2: Math.sin(2 * a), c2: Math.cos(2 * a) });
  if (i.dp !== null) { const h = d.getHours() / 3 + d.getMinutes() / 180, j = Math.floor(h), t = RAIN.tide[j] + (RAIN.tide[(j + 1) % 8] - RAIN.tide[j]) * (h - j), v = i.dp - t; x.fall = Math.min(4, Math.max(0, -v)); x.rise = Math.min(4, Math.max(0, v)); }
  if (i.wind !== null) { const calm = i.wind < .5 || i.dir === null, b = (lo, hi) => +(!calm && i.dir >= lo && i.dir < hi); Object.assign(x, { wE: b(45, 135), wS: b(135, 225), wW: b(225, 315), wCalm: +calm }); }
  return x;
}
function rainPredict(i) {
  const key = (i.dp !== null ? 'P' : '') + (i.wind !== null ? 'W' : ''), names = [...RAIN.base, ...[...key].flatMap(k => RAIN.groups[k])], x = rainFeatures(i), B = RAIN.coef[key];
  const p = B.map(b => 1 / (1 + Math.exp(-names.reduce((s, n, j) => s + b[j] * x[n], 0))));
  const part = list => list.reduce((s, n) => { const j = names.indexOf(n); return j < 0 ? s : s + B[0][j] * (x[n] - RAIN.mean[n]); }, 0);
  return { p, key, x, part, usual: RAIN.clim[i.date.getMonth()] };
}
const wetBulb = (t, h) => t * Math.atan(.151977 * Math.sqrt(h + 8.313659)) + Math.atan(t + h) - Math.atan(h - 1.676331) + .00391838 * h ** 1.5 * Math.atan(.023101 * h) - 4.686035; // Stull(2011)
const snowChance = (t, h) => 1 / (1 + Math.exp(-(RAIN.snow[0] + RAIN.snow[1] * wetBulb(t, h))));
