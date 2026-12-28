// 여러 화면이 같이 쓰는 것: 날짜, 기록 형식, 칸 그리기
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const MOOD = [['#2b4fae','가라앉음'],['#6f93cf','처짐'],['#b4bdb8','보통'],['#e3cf86','괜찮음'],['#f9c31f','아주 좋음']];
export const ENERGY = ['방전','부족','보통','충분','넘침'], SLEEP = ['거의 못 잠','설침','보통','잘 잠','푹 잠'], STRESS = ['터질 듯','빡빡함','보통','조금 있음','느긋함']; // 모두 왼쪽이 힘든 쪽
export const STATE = ['많이 힘듦','힘든 편','보통','좋은 편','아주 좋음'], HOW = ['좋았음','그냥 그럼','별로였음'];
export const FEEL = '기쁨 설렘 뿌듯함 고마움 편안함 재미있음 무덤덤 심심함 멍함 불안 초조 답답함 서운함 외로움 슬픔 짜증 화남 후회'.split(' ');
export const BODY = ['멀쩡함','피곤함','머리 아픔','속 불편','감기 기운','근육통','눈 피로','배고픔'];
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`, today = () => key(new Date());
export const local = k => { const [y, m, d] = k.split('-'); return new Date(y, m - 1, d); }, move = (k, n) => { const d = local(k); d.setDate(d.getDate() + n); return key(d); };
export const nice = k => { const d = local(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };
export const isDate = k => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && key(local(k)) === k;
export const word = s => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 12);

/* 다른 사람이 쓴 값도 들어오므로 형식을 확인하고 쓴다 */
const int = (x, n) => Number.isInteger(x) && x >= 1 && x <= n ? x : null, arr = x => Array.isArray(x) ? x : [];
export const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
export const clean = (o = {}) => ({ m: int(o.m, 5), e: int(o.e, 5), sl: int(o.sl, 5), st: int(o.st, 5), feel: [...new Set(arr(o.feel).filter(x => typeof x === 'string').map(word).filter(Boolean))].slice(0, 30), body: BODY.filter(x => arr(o.body).includes(x)),
  ev: arr(o.ev).slice(0, 10).map(v => ({ x: str(v?.x, 500), g: int(v?.g, 3) })), note: str(o.note, 2000), at: Number.isFinite(o.at) ? o.at : 0 });
export const filled = d => !!(d.m || d.e || d.sl || d.st || d.feel.length || d.body.length || d.note.trim() || d.ev.some(v => v.x.trim()));
export const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export const state = d => avg([d.e, d.sl, d.st].filter(Boolean)); // 1(힘듦)~5(좋음)

/* 칸: 색은 기분(파랑→노랑), 모양은 상태(네모→동그라미). 안 적은 쪽은 테두리로 알린다 */
export const color = m => { const i = Math.min(3, Math.floor(m) - 1), f = m - 1 - i; return f ? `color-mix(in oklab,${MOOD[i][0]},${MOOD[i + 1][0]} ${Math.round(f * 100)}%)` : MOOD[i][0]; };
export const round = s => `${((s - 1) * 12.5).toFixed(1)}%`;
export const look = (m, s) => `${m ? `background:${color(m)};` : ''}border-radius:${round(s || 3)}`;
export const kind = (m, s) => 'cell' + (m ? '' : ' nom') + (s ? '' : ' nos');
export const tile = (m, s) => `<i class="${kind(m, s)}" style="${look(m, s)}"></i>`;
export const tell = (m, s) => [m ? `기분 ${MOOD[Math.round(m) - 1][1]}` : '기분 안 적음', s ? `상태 ${STATE[Math.round(s) - 1]}` : '상태 안 적음'].join(', ');
