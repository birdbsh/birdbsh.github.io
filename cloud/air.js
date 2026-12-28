// 공기 덩어리 계산. 둘레 공기는 지상부터 11km 까지 일정한 감률, 그 위는 등온으로 단순화했다.
const G = 9.81, CP = 1004, RD = 287, LV = 2.5e6, EPS = .622, DRY = 9.8;
const esat = t => 6.112 * Math.exp(17.67 * t / (t + 243.5));       // hPa
const press = z => 1013 * Math.exp(-z / 8);                        // z: km
function moistRate(t, z) {                                          // 도/km
  const K = t + 273.15, e = esat(t), r = EPS * e / Math.max(press(z) - e, 1);
  return 1000 * G * (1 + LV * r / (RD * K)) / (CP + LV * LV * r * EPS / (RD * K * K));
}
function lift(T, Td, gam, up) {
  Td = Math.min(Td, T);
  const lcl = .125 * (T - Td), dz = .05, env = z => T - gam * Math.min(z, 11), pts = [];
  let tp = T, lfc = null, el = null, cape = 0, cin = 0, neg = 0;
  for (let z = 0; z <= 14 + 1e-9; z += dz) {
    const te = env(z);
    pts.push([z, te, tp]);
    const b = G * (tp - te) / (te + 273.15) * dz * 1000;            // J/kg
    if (el === null) {
      if (tp - te > .02 && z >= Math.min(lcl, .1)) { if (lfc === null) { lfc = z; cin = neg; } cape += b; }
      else if (lfc !== null && tp < te && cape > 5) el = z;
      else if (lfc === null) neg += b;
      if (lfc !== null && cape <= 5 && tp < te) { lfc = null; cape = 0; }
    }
    tp -= (z < lcl ? DRY : moistRate(tp, z)) * dz;
  }
  if (lfc !== null && el === null) el = 14;
  const gm = moistRate(T - DRY * lcl, lcl);
  const cls = gam > DRY ? 'abs' : gam > gm ? 'cond' : 'stable';
  const free = lfc !== null && up >= lfc - 1e-6, top = free ? el : up;
  const cloud = top > lcl + .02;
  return { lcl, lfc, el, cape, cin: lfc === null ? null : cin, gm, cls, free, top, cloud, pts };
}
if (typeof module !== 'undefined') module.exports = { lift, moistRate };
