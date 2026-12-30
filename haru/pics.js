// 사진: 줄이기, 필요할 때 불러오기, 크게 보기. 일기와 대화가 같이 쓴다
import { Store } from './store.js?v=11';
import { $, $$, esc } from './core.js?v=11';
// 긴 변 1280px, 400KB 아래의 JPEG로 줄인다. 다시 그리므로 촬영 위치 같은 숨은 정보도 빠진다
export async function shrink(file) {
  const im = await createImageBitmap(file, { imageOrientation: 'from-image' }); let side = 1280, q = .82;
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, side / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size < 4e5) return { data: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height, url: URL.createObjectURL(b) };
    if (q > .6) q -= .12; else side *= .8;
  }
  throw Error('사진이 너무 큼');
}
export async function pick(files, list, max, say) { // 고른 파일을 줄여 list에 더한다
  const l = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name)), room = Math.max(0, max - list.length); if (!l.length) return;
  if (l.length > room) say('사진은 한 번에 5장까지 넣을 수 있습니다');
  for (const f of l.slice(0, room)) try { list.push(await shrink(f)); } catch { say('이 사진은 열 수 없습니다. JPG나 PNG로 바꿔서 넣어 주세요'); }
}
export const strip = (list, from = 0) => list.map((p, i) => `<div>${p.url ? `<img src="${p.url}" alt="넣을 사진 ${from + i + 1}">` : frame(p, '나')}<button type="button" class="text" data-unpick="${from + i}" aria-label="사진 ${from + i + 1} 빼기">빼기</button></div>`).join('');
export const frame = (p, by) => { const u = Store.picNow(p.id), w = +p.w || 4, h = +p.h || 3; return `<button type="button" class="pic" data-pic="${esc(p.id)}" data-by="${esc(by)}" aria-label="${esc(by)}님의 사진 크게 보기" style="aspect-ratio:${w}/${h};width:min(100%,${Math.round(Math.min(280, 320 * w / h))}px)">${u ? `<img src="${u}" alt="">` : ''}</button>`; };
let io; export function lazy(root) { // 화면에 들어올 때 내려받는다
  io ||= new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; const b = e.target; io.unobserve(b);
    try { const u = await Store.pic(b.dataset.pic); if (u) b.innerHTML = `<img src="${u}" alt="">`; else b.textContent = '지워진 사진'; } catch { b.textContent = '사진을 불러오지 못했습니다'; setTimeout(() => b.isConnected && io.observe(b), 5000); }
  }), { rootMargin: '400px' });
  $$('.pic:empty', root).forEach(b => io.observe(b));
}
export async function big(b) { const u = await Store.pic(b.dataset.pic).catch(() => null); if (!u) return; $('#pvi').src = u; $('#pvi').alt = b.dataset.by + '님의 사진'; $('#pvs').href = u; $('#pv').showModal(); }
