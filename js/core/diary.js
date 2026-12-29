// 다이어리: 모은 메모와 구절을 조각으로 놓고 꾸민 것. 화면과 무관한 규칙
// 메모는 옮겨 적지 않고 가리키기만 한다. 메모를 고치면 여기서도 바뀌고, 지우면 여기서도 사라진다.
import { dateLabel, isDay } from './day.js';
import { isSpot, MEMO_MAX, place, spotIn, spotLabel } from './memos.js';
import { parsePassage, parseRef } from './passages.js';

export const TITLE_MAX = 60;
export const PIECES_MAX = 300;
export const STICKERS_MAX = 12; // 조각 하나에
export const GONE_MAX = 1000;

/** 종이 색: [이름, 바탕, 글씨, 무늬, 흐린 글씨] */
export const PAPERS = {
  white: ['흰 종이', '#ffffff', '#24333a', '#d5e0e4', '#5a6b72'],
  barley: ['보리', '#fbf2dc', '#3a2f1c', '#e6d5ab', '#6f6146'],
  dawn: ['아침', '#e6f3f8', '#1c3541', '#bfdbe6', '#4b6672'],
  petal: ['꽃잎', '#fdecef', '#42262d', '#f3ccd4', '#7a555e'],
  sprout: ['새싹', '#edf5e1', '#28361c', '#cfdfb8', '#566745'],
  night: ['밤', '#1b2f52', '#eef3fc', '#3a5180', '#b3c2df'],
};
export const GRIDS = { plain: '무지', line: '줄', grid: '모눈', dot: '점' };
export const FONTS = { batang: '바탕', gothic: '고딕', round: '동글', hand: '손글씨', brush: '붓펜' };
export const SIZES = { small: '작게', normal: '보통', large: '크게' };
/** 꾸밈 색: [이름, 짙은 색(흰 글씨가 보임), 옅은 색(검은 글씨가 보임)] */
export const TINTS = {
  honey: ['꿀', '#8a5c00', '#ffe6a6'],
  sea: ['바다', '#1d647a', '#cfe9f1'],
  pomegranate: ['석류', '#a52b47', '#fbd8df'],
  olive: ['감람', '#4f6a1e', '#dfebc4'],
  grape: ['포도', '#61428c', '#e6dcf5'],
  clay: ['흙', '#84502b', '#f0dcca'],
};
export const FRAMES = { plain: '그대로', slip: '색 쪽지', tape: '테이프', box: '테두리', bar: '옆줄' };
export const ALIGNS = { left: '왼쪽', center: '가운데', right: '오른쪽' };
const KINDS = ['title', 'memo', 'verse', 'text', 'head', 'break'];

export const LOOK = { paper: 'white', grid: 'dot', font: 'batang', size: 'normal', tint: 'honey', frame: 'tape', date: true, spot: true, verse: true };
/** 한 번에 입히는 모양. 무엇을 보일지(날짜, 구절)는 건드리지 않는다 */
export const SETS = {
  basic: ['기본', { paper: 'white', grid: 'dot', font: 'batang', tint: 'honey', frame: 'tape' }],
  flower: ['들꽃', { paper: 'petal', grid: 'plain', font: 'hand', tint: 'pomegranate', frame: 'slip' }],
  night: ['별밤', { paper: 'night', grid: 'dot', font: 'batang', tint: 'honey', frame: 'plain' }],
  school: ['공책', { paper: 'white', grid: 'line', font: 'gothic', tint: 'sea', frame: 'plain' }],
  letter: ['편지', { paper: 'barley', grid: 'plain', font: 'brush', tint: 'clay', frame: 'box' }],
  garden: ['텃밭', { paper: 'sprout', grid: 'grid', font: 'round', tint: 'olive', frame: 'slip' }],
  shore: ['바닷가', { paper: 'dawn', grid: 'plain', font: 'round', tint: 'sea', frame: 'tape' }],
  table: ['식탁', { paper: 'barley', grid: 'dot', font: 'hand', tint: 'grape', frame: 'slip' }],
};

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const isId = (s) => typeof s === 'string' && /^[\w-]{6,64}$/.test(s);
const within = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;

/** 붙인 스티커: x, y는 조각의 너비와 높이에 견준 가운데 자리(%), w는 너비(%), r은 기울기(도) */
const isSticker = (s) => !!s && typeof s.s === 'string' && /^[a-z-]{2,30}$/.test(s.s) && within(s.x, 0, 100) && within(s.y, -50, 150) && within(s.w, 5, 90) && within(s.r, -180, 180);
export const isLook = (l) => !!l && has(PAPERS, l.paper) && has(GRIDS, l.grid) && has(FONTS, l.font) && has(SIZES, l.size) && has(TINTS, l.tint) && has(FRAMES, l.frame) && ['date', 'spot', 'verse'].every((k) => typeof l[k] === 'boolean');

function isPiece(b, i) {
  if (!b || !isId(b.id) || !KINDS.includes(b.kind) || (b.kind === 'title') !== (i === 0)) return false;
  if ((b.frame !== undefined && !has(FRAMES, b.frame)) || (b.tint !== undefined && !has(TINTS, b.tint)) || (b.align !== undefined && !has(ALIGNS, b.align))) return false;
  if (![undefined, 'auto', 'me'].includes(b.by) || ![undefined, true].includes(b.sum) || ![undefined, true].includes(b.note)) return false;
  if (!Array.isArray(b.stickers) || b.stickers.length > STICKERS_MAX || !b.stickers.every(isSticker)) return false;
  if (b.kind === 'memo') return isId(b.memo);
  if (b.kind === 'verse') return isSpot(b.spot);
  if (b.kind === 'break') return true;
  return typeof b.text === 'string' && b.text.trim() !== '' && b.text.length <= (b.kind === 'text' ? MEMO_MAX : TITLE_MAX);
}
/** 저절로 채우는 양식. gone: 사람이 뺀 것들 */
const isAuto = (a) => a === undefined || (!!a && ['month', 'year', 'tag', 'book', 'kept'].includes(a.form) && typeof a.key === 'string' && a.key !== '' && a.key.length <= 20 && Array.isArray(a.gone) && a.gone.length <= GONE_MAX && a.gone.every((s) => typeof s === 'string' && s.length <= 80));
/** 알아서 꾸민 모양과 그 차례 */
const isDress = (d) => d === undefined || (!!d && has(SETS, d.theme) && Number.isInteger(d.seed) && within(d.seed, 0, 1e9));
export const isDiary = (e) => isAuto(e.auto) && isDress(e.dress) && isId(e.diary) && isLook(e.look) && Array.isArray(e.pieces) && e.pieces.length >= 1 && e.pieces.length <= PIECES_MAX && e.pieces.every(isPiece) && isDay(e.made);

export const piece = (id, kind, more = {}) => ({ id, kind, ...more, stickers: [] });
export const titleOf = (d) => d.pieces[0].text;
/** 표지나 조각에 실제로 보이는 모양 */
export const frameOf = (look, b) => b.frame ?? (b.kind === 'memo' ? look.frame : b.kind === 'verse' ? 'bar' : 'plain');

/**
 * 조각의 윗변에 걸친 스티커(y가 0)에 내줄 자리: { at: 'crown'(가운데 위) | 'corner'(오른쪽 위), w: 스티커 너비(%) }
 * 끌어서 옮긴 스티커는 자리를 내주지 않고 글 위에 얹힌다
 */
export function roomOf(b) {
  const top = b.stickers.filter((s) => s.y === 0 && s.x >= 50);
  if (!top.length) return null;
  return { at: top.some((s) => s.x === 50) ? 'crown' : 'corner', w: Math.max(...top.map((s) => s.w)) };
}

/** 스티커 너비 1%가 넓은 종이에서 가질 수 있는 가장 큰 크기(px). 휴대폰에서 꾸민 비율이 A4에서도 비슷하게 남는다 */
export const STICKER_PX = 4;

/** 메모를 다이어리에 놓을 순서로. 'date'는 처음 쓴 날, 'bible'은 성경 순서(구절 없는 메모는 뒤) */
export const inOrder = (memos, by) => [...memos].sort((a, b) => (by === 'bible' && place(a) !== place(b) ? place(a) - place(b) : a.made < b.made ? -1 : a.made > b.made ? 1 : a.ts - b.ts));

/** 고른 메모 → 조각. heads가 참이면 달이나 성경 책이 바뀌는 곳에 소제목을 넣는다 */
export function gather(index, memos, { by = 'date', heads = false, newId }) {
  const list = inOrder(memos, by);
  const group = (m) => {
    if (by === 'date') return `${Number(m.made.slice(0, 4))}년 ${Number(m.made.slice(5, 7))}월`;
    const s = m.spots.find((x) => spotIn(index, x));
    return s ? index[(parseRef(s) ?? parsePassage(s)).book - 1].name : '그 밖의 메모';
  };
  const mixed = heads && new Set(list.map(group)).size > 1;
  let last = null;
  return list.flatMap((m) => {
    const g = group(m);
    const head = mixed && g !== last ? [piece(newId(), 'head', { text: g })] : [];
    last = g;
    return [...head, piece(newId(), 'memo', { memo: m.id })];
  });
}

/** 보여 주는 데 필요한 본문의 자리들 */
export const spotsNeeded = (diary, memos) => [...new Set(diary.pieces.flatMap((b) => (b.kind === 'verse' ? [b.spot] : b.kind === 'memo' && diary.look.verse ? memos.get(b.memo)?.spots ?? [] : [])))];

const range = (s) => parsePassage(s) ?? { start: parseRef(s).verse, end: parseRef(s).verse };

/**
 * 조각마다 보일 글. 화면, 워드, 글 파일이 모두 이것을 쓴다. 지운 메모의 조각은 빠진다.
 * verses(spot): 그 자리의 절들 [글, …], kept: 담은 구절과 그때 적은 한 줄
 */
export function lay(index, { look, pieces, auto }, memos, verses, kept = new Map()) {
  const said = (s, whole) => {
    const { start } = range(s);
    const list = verses(s);
    if (list.length === 1) return list[0];
    return whole ? list.map((t, i) => `${start + i} ${t}`).join(' ') : `${list[0]} …`;
  };
  const year = ['month', 'year'].includes(auto?.form) ? auto.key : ''; // 한 해의 다이어리에는 날짜마다 해를 적지 않는다
  return pieces.flatMap((b) => {
    const out = (parts) => [{ ...b, frame: frameOf(look, b), tint: b.tint ?? look.tint, align: b.align ?? 'left', parts }];
    if (b.kind === 'break') return out([]);
    if (b.kind === 'verse') return spotIn(index, b.spot) ? out([{ as: 'verse', text: said(b.spot, true) }, { as: 'from', text: spotLabel(index, b.spot) }, ...(b.note && kept.get(b.spot)?.note.trim() ? [{ as: 'body', text: kept.get(b.spot).note.trim() }] : [])]) : [];
    if (b.kind !== 'memo') return out([{ as: b.kind === 'text' ? 'body' : b.kind, text: b.text.trim() }]);
    const m = memos.get(b.memo);
    if (!m) return [];
    const spots = m.spots.filter((s) => spotIn(index, s));
    const about = [look.date && dateLabel(m.made, year), look.spot && spots.map((s) => spotLabel(index, s)).join(', ')].filter(Boolean).join('   ');
    return out([...(about ? [{ as: 'when', text: about }] : []),
      ...(look.verse ? spots.map((s) => ({ as: 'verse', text: said(s, false) + (look.spot ? '' : ` (${spotLabel(index, s)})`) })) : []),
      { as: 'body', text: m.text.trim() }]);
  });
}

export const SOURCE = '성경 본문: 개역한글';
export const hasScripture = (laid) => laid.some((b) => b.parts.some((p) => p.as === 'verse'));

export function diaryText(laid) {
  const show = { title: (t) => `${t}\n${'='.repeat(Math.min(40, t.length * 2))}`, head: (t) => `[ ${t} ]`, from: (t) => `(${t})` };
  const body = laid.filter((b) => b.parts.length).map((b) => b.parts.map((p) => (show[p.as] ?? String)(p.text)).join('\n')).join('\n\n');
  return `${body}\n${hasScripture(laid) ? `\n${SOURCE}\n` : ''}`;
}
/** 파일 이름에 쓸 수 없는 글자를 뺀다 */
export const fileName = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, '') || '다이어리';
