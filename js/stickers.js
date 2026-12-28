// 다이어리 스티커. 기본 그림은 여기에 그려 두고, 읽으며 얻은 둥지의 물건과 참새도 스티커로 쓴다
import { ART } from './art.js';
import { ITEMS, isOwned } from './core/items.js';

const line = (d, color, w = 5) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const STAR = 'M50 12l11.5 24.5 26.500 3.500-19.500 18.500 5 27L50 72.500 26.500 85.500l5-27L12 40l26.500-3.500z';
const tape = (color, stripe) => `<path d="M6 8l5 6-5 6 5 6-5 6 5 6-5 6h148l-5-6 5-6-5-6 5-6-5-6 5-6z" fill="${color}" fill-opacity=".86"/>${Array.from({ length: 8 }, (_, i) => `<path d="M${18 + i * 17} 44l14-36" stroke="${stripe}" stroke-width="5" opacity=".7"/>`).join('')}`;

/** [이름, 그림, 처음 붙일 때의 너비(%), 그림 크기, 흰 테두리] */
const DRAWN = {
  sun: ['해', `${Array.from({ length: 8 }, (_, i) => `<path d="M50 6v12" transform="rotate(${i * 45} 50 50)" stroke="#f0a422" stroke-width="7" stroke-linecap="round"/>`).join('')}<circle cx="50" cy="50" r="24" fill="#f9c440"/>`],
  moon: ['달', `<path d="M62 12a39 39 0 1 0 26 56A33 33 0 0 1 62 12z" fill="#f6d879"/><circle cx="42" cy="58" r="5" fill="#e4bd52"/><circle cx="55" cy="74" r="3.500" fill="#e4bd52"/>`],
  star: ['별', `<path d="${STAR}" fill="#f9c440"/>`],
  cloud: ['구름', '<path d="M28 76a17 17 0 0 1-2-34 25 25 0 0 1 47-5 20 20 0 0 1 1 39z" fill="#a9d3e6"/>'],
  rainbow: ['무지개', `${line('M12 74a38 38 0 0 1 76 0', '#d9566f', 9)}${line('M22 74a28 28 0 0 1 56 0', '#f4b83c', 9)}${line('M32 74a18 18 0 0 1 36 0', '#5f9ec0', 9)}`],
  heart: ['하트', '<path d="M50 84C20 62 12 48 12 35a19 19 0 0 1 38-6 19 19 0 0 1 38 6c0 13-8 27-38 49z" fill="#dc5a72"/>'],
  flower: ['들꽃', `${line('M50 52v38', '#6f8f3a')}<path d="M50 78c10-1 16-6 18-14-10 0-17 5-18 14z" fill="#8bab4e"/>${Array.from({ length: 5 }, (_, i) => `<ellipse cx="50" cy="20" rx="10" ry="14" transform="rotate(${i * 72} 50 38)" fill="#f19bae"/>`).join('')}<circle cx="50" cy="38" r="8" fill="#f9c440"/>`],
  sprig: ['잎가지', `${line('M24 88C40 66 56 42 74 12', '#5f7d2c', 4)}${[[38, 66, -28], [50, 48, -28], [61, 31, -28], [39, 68, 100], [51, 50, 100], [62, 32, 100]].map(([x, y, r]) => `<path d="M0 0c-3-10 1-19 9-24 5 9 1 19-9 24z" transform="translate(${x} ${y}) rotate(${r})" fill="#8bab4e"/>`).join('')}`],
  grape: ['포도', `${line('M50 26c0-8 4-13 10-15', '#7b5a36')}<path d="M48 24c-12-10-24-7-30 0 9 7 21 8 30 0z" fill="#8bab4e"/>${[[34, 36], [50, 34], [66, 36], [42, 50], [58, 50], [50, 66], [34, 52], [66, 52], [42, 66], [58, 66], [50, 81]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.500" fill="#8463b0"/><circle cx="${x - 3}" cy="${y - 3}" r="2.500" fill="#b9a0dc"/>`).join('')}`],
  bread: ['빵', `<path d="M12 60c0-19 17-30 38-30s38 11 38 30c0 11-8 15-38 15s-38-4-38-15z" fill="#d99a4e"/>${line('M33 42l6 14M48 39l6 15M63 41l6 14', '#fbe3b8')}`],
  fish: ['물고기', `<path d="M10 50c14-23 42-25 60-4l18-15v38L70 54c-18 21-46 19-60-4z" fill="#5f9ec0"/><circle cx="28" cy="46" r="4" fill="#fff"/>${line('M42 38c6 8 6 16 0 24', '#c3e0ec', 4)}`],
  lamp: ['등불', '<path d="M62 14c12 12 12 20 8 26-4 5-13 5-16-1-3-7 5-13 8-25z" fill="#f59f2f"/><path d="M63 27c5 5 5 9 3 12-2 2-6 2-7-1-1-3 3-6 4-11z" fill="#fde08a"/><path d="M12 56c12-2 18-6 26-10h40c4 0 6 4 3 7C73 66 66 76 50 76S24 68 12 56z" fill="#a96a3d"/><path d="M36 76h28l5 9H31z" fill="#8a5430"/>'],
  dove: ['비둘기', '<path d="M12 40c12 1 20 4 26 9 4-18 16-30 34-33-2 13-7 22-14 28 7 0 13-2 18-6 4-4 10-3 13 2l-8 4c-1 21-16 33-37 33-9 0-17 3-23 8 1-11 5-18 11-22-10-5-16-13-20-23z" fill="#dfeaf0"/><circle cx="78" cy="41" r="2.500" fill="#29424c"/>', 24, 100, '#7fa3b3'],
  cross: ['십자가', '<path d="M43 12h14v22h21v14H57v40H43V48H22V34h21z" fill="#a96a3d"/>'],
  letter: ['편지', `<rect x="12" y="24" width="76" height="54" rx="5" fill="#fbe3b8"/>${line('M15 28l35 28 35-28', '#c98c45', 4)}<path d="M50 68c-9-6-11-10-11-14a5.500 5.500 0 0 1 11-1 5.500 5.500 0 0 1 11 1c0 4-2 8-11 14z" fill="#dc5a72"/>`],
  'tape-honey': ['꿀빛 테이프', tape('#fbd36b', '#fff1c4'), 38, 160, ''],
  'tape-sea': ['바다빛 테이프', tape('#9fd0e2', '#dff1f8'), 38, 160, ''],
  'tape-petal': ['꽃빛 테이프', tape('#f5b3c0', '#fde3e8'), 38, 160, ''],
};

function draw([, shape, , width = 100, edge = '#fff']) {
  const height = width === 100 ? 100 : 52;
  // 같은 그림을 굵은 흰 선으로 한 번 더 깔아, 오려 낸 스티커처럼 보이게 한다
  const back = edge ? `<style>.o *{fill:${edge};stroke:${edge};stroke-width:${edge === '#fff' ? 13 : 5};stroke-linejoin:round}.o [fill=none]{fill:none;stroke-width:17}</style><g class="o">${shape}</g>` : '';
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 4}" height="${height * 4}">${back}${shape}</svg>`)}`;
}

const BIRDS = { 'bird-awake': '참새', 'bird-happy': '기쁜 참새', 'bird-sleep': '잠든 참새' };
const things = ITEMS.filter((i) => i.slot !== 'bg' && ART[i.id]);
const ALL = new Map([
  ...Object.entries(DRAWN).map(([id, d]) => [id, { id, name: d[0], src: draw(d), w: d[2] ?? 20 }]),
  ...Object.entries(BIRDS).map(([id, name]) => [id, { id, name, src: `img/${id}.webp`, w: 28 }]),
  ...things.map((i) => [`item-${i.id}`, { id: `item-${i.id}`, name: i.name, src: ART[i.id].src, w: 28 }]),
]);

export const stickerOf = (id) => ALL.get(id) ?? null;
/** 지금 쓸 수 있는 스티커. 둥지의 물건은 얻은 것만 */
export const stickersFor = (state) => [...ALL.values()].filter((s) => !s.id.startsWith('item-') || isOwned(state, ITEMS.find((i) => `item-${i.id}` === s.id)));
export const lockedCount = (state) => things.filter((i) => !isOwned(state, i)).length;
