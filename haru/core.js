// 여러 화면이 같이 쓰는 것: 날짜, 기록 형식, 칸 그리기
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
export const MOOD = [['#2b4fae','가라앉음'],['#6f93cf','처짐'],['#b4bdb8','보통'],['#e3cf86','괜찮음'],['#f9c31f','아주 좋음']];
export const ENERGY = ['방전','부족','보통','충분','넘침'], STRESS = ['터질 듯','빡빡함','보통','조금 있음','느긋함']; // 모두 왼쪽이 힘든 쪽
export const STATE = ['많이 힘듦','힘든 편','보통','좋은 편','아주 좋음'], HOW = ['좋았음','그냥 그럼','별로였음'];
// 분류 이름: 낱말들
export const FEELS = { '신나는': ['기쁨','설렘','뿌듯함','재미있음','신남','감동'], '편안한': ['편안함','고마움','따뜻함','홀가분함','든든함'], '그저 그런': ['무덤덤','심심함','멍함','귀찮음'], '불안한': ['불안','초조','답답함','걱정','부담스러움'], '슬픈': ['슬픔','외로움','서운함','후회','허전함'], '화나는': ['화남','짜증','억울함','질투'] };
export const BODIES = { '몸 전체': ['멀쩡함','개운함','피곤함','졸림','기운 없음','감기 기운','열남','추움'], '머리와 얼굴': ['머리 아픔','어지러움','눈 피로','코막힘','목 아픔','기침'], '어깨와 허리': ['어깨 결림','목 뻐근함','허리 아픔'], '배': ['속 불편','배 아픔','메스꺼움','배고픔','배부름','입맛 없음'], '팔과 다리': ['근육통','다리 부음','손발 차가움','쥐 남','다침'] };
export const FEEL = Object.values(FEELS).flat(), BODY = Object.values(BODIES).flat();
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`, today = () => key(new Date());
export const local = k => { const [y, m, d] = k.split('-'); return new Date(y, m - 1, d); }, move = (k, n) => { const d = local(k); d.setDate(d.getDate() + n); return key(d); };
export const nice = k => { const d = local(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };
export const isDate = k => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && key(local(k)) === k;
export const dayName = k => k === today() ? '오늘' : k === move(today(), -1) ? '어제' : nice(k);
const PATH = { back: 'M9.500 6 4.500 11l5 5M4.500 11H15a4.500 4.500 0 0 1 4.500 4.500V18', off: 'M7 7l10 10M17 7 7 17', heart: 'M12 20s-7.7-4.7-7.7-10.3A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.7 2.5C19.7 15.3 12 20 12 20z', reply: 'M6 4.5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.5L7 20v-3.5H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z', photo: 'M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM4 16.5l4.5-4.5 4 4 2.5-2.500 5 5M15.500 9h.01', more: 'M6 12h.01M12 12h.01M18 12h.01' };
export const icon = n => `<svg class="ic ic-${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH[n]}"/></svg>`;
export const word = s => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 12);

/* 다른 사람이 쓴 값도 들어오므로 형식을 확인하고 쓴다 */
const int = (x, n) => Number.isInteger(x) && x >= 1 && x <= n ? x : null, arr = x => Array.isArray(x) ? x : [];
export const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
export const clean = (o = {}) => ({ m: int(o.m, 5), e: int(o.e, 5), st: int(o.st, 5), feel: [...new Set(arr(o.feel).filter(x => typeof x === 'string').map(word).filter(Boolean))].slice(0, 30), body: BODY.filter(x => arr(o.body).includes(x)),
  ev: arr(o.ev).filter(v => !v?.q).slice(0, 9).map(v => ({ x: str(v?.x, 500), g: int(v?.g, 3) })), note: str(o.note, 5000), pics: arr(o.pics).filter(p => typeof p?.id === 'string' && p.id).slice(0, 5).map(p => ({ id: p.id.slice(0, 40), w: +p.w || 4, h: +p.h || 3 })), worry: str(o.worry, 2000) || str(arr(o.ev).find(v => v?.q)?.x, 2000), at: Number.isFinite(o.at) ? o.at : 0 });
// 일기 팁: 네 가지 물음에 답하면 [소제목, 답]을 이어 붙인 글 하나가 된다. 저장하는 칸은 그냥 일기와 같다
export const TIP = [['기억에 남은 순간', '어떤 순간이 기억에 남았나요?', '점심때 친구가 먼저 말을 걸어 줬다'], ['그때의 감정', '그때 어떤 감정을 느꼈나요?', '반갑고 조금 놀랐다'], ['그렇게 느낀 이유', '왜 그런 감정을 느꼈나요?', '요즘 혼자 먹는 날이 많았다'], ['나에 대해 알게 된 것', '나에 대해 무엇을 알게 됐나요?', '먼저 다가와 주는 걸 좋아한다']];
export const tipJoin = a => a.map((x, i) => x.trim() && TIP[i][0] + '\n' + x.trim()).filter(Boolean).join('\n\n');
export const tipSplit = s => { // 팁으로 쓴 글이 아니면 null
  const a = ['', '', '', '']; let n = -1;
  for (const [j, x] of s.split('\n').entries()) { const i = TIP.findIndex((t, i) => i > n && t[0] === x); if (i >= 0 && (!j || a[n]?.endsWith('\n\n'))) n = i; else if (n < 0) return null; else a[n] += x + '\n'; }
  return a.map(x => x.trim());
};
export const tipShow = s => { const a = tipSplit(s); return a ? a.map((x, i) => x && `<b>${TIP[i][0]}</b>\n${esc(x)}`).filter(Boolean).join('\n\n') : esc(s); };
// 서버에는 고민을 ev 목록 안에 q 표시로 넣는다(보안 규칙이 정한 칸만 쓸 수 있어서)
export const pack = ({ worry, ...d }) => ({ ...d, ev: [...d.ev.map(v => ({ ...v, x: v.x.trim() })).filter(v => v.x), ...(worry.trim() ? [{ q: 1, x: worry.trim() }] : [])], note: d.note.trim() });
export const filled = d => !!(d.m || d.e || d.worry.trim() || d.st || d.feel.length || d.body.length || d.note.trim() || d.pics.length || d.ev.some(v => v.x.trim()));
export const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export const state = d => avg([d.e, d.st].filter(Boolean)); // 1(힘듦)~5(좋음)

/* 칸: 색은 기분(파랑→노랑), 모양은 상태(네모→동그라미). 안 적은 쪽은 테두리로 알린다 */
export const color = m => { const i = Math.min(3, Math.floor(m) - 1), f = m - 1 - i; return f ? `color-mix(in oklab,${MOOD[i][0]},${MOOD[i + 1][0]} ${Math.round(f * 100)}%)` : MOOD[i][0]; };
export const round = s => `${((s - 1) * 12.5).toFixed(1)}%`;
export const look = (m, s) => `${m ? `background:${color(m)};` : ''}border-radius:${round(s || 3)}`;
export const kind = (m, s) => 'cell' + (m ? '' : ' nom') + (s ? '' : ' nos');
export const tile = (m, s) => `<i class="${kind(m, s)}" style="${look(m, s)}"></i>`;
export const tell = (m, s) => [m ? `기분 ${MOOD[Math.round(m) - 1][1]}` : '기분 안 적음', s ? `몸 상태 ${STATE[Math.round(s) - 1]}` : '몸 상태 안 적음'].join(', ');
