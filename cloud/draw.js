// 그림 파일은 tools/render.js 가 tools/draw.js 로 만든다. 여기에는 원리 화면에서 실시간으로 그리는 것만 둔다.
let uid = 0;
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const f1 = n => n.toFixed(1);

function puff(cx, base, w, h, o = {}) {
  const r = rng(o.seed || 7), id = 'c' + uid++, n = o.n || 9, c = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) * 2 - 1, top = h * Math.pow(1 - t * t * .86, .7);
    const rad = Math.min(w / n * 1.25, top * .62) * (.85 + r() * .35);
    for (let y = rad * .3; y < top; y += rad * .8) c.push([cx + t * (w / 2 - rad * .7) + (r() - .5) * rad * .5, base - y, rad]);
  }
  c.sort((p, q) => p[1] - q[1]);
  const [lit, mid, sh] = [o.lit || '#fff', o.mid || '#d3e0ea', o.shade || '#8ea8c0'];
  return `<clipPath id="${id}"><rect x="-200" y="-300" width="900" height="${base + 300}"/></clipPath><radialGradient id="${id}g" cx=".36" cy=".22" r=".85"><stop stop-color="${lit}"/><stop offset=".34" stop-color="${lit}"/><stop offset=".66" stop-color="${mid}"/><stop offset="1" stop-color="${sh}"/></radialGradient>
  <g clip-path="url(#${id})" filter="url(#rough)"><g fill="url(#${id}g)">${c.map(a => `<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(a[2])}"/>`).join('')}</g></g>`;
}
const rain = (x0, x1, y0, y1, n, o = .6, c = '#dbe8f2') => { const r = rng(n * 31 + 5); let s = ''; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0) * .6, l = (y1 - y0) * (.2 + r() * .2); s += `M${f1(x)} ${f1(y)}l${f1(-l * .18)} ${f1(l)}`; } return `<path d="${s}" stroke="${c}" stroke-width="1.6" opacity="${o}" stroke-linecap="round"/>`; };
const scene = (k, label) => `<img src="art/scene-${k}.webp" alt="${label || '구름 그림'}" loading="lazy">`;
const cut = k => `<img src="art/cut-${k}.webp" alt="">`;
