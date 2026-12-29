// 알아서 만드는 다이어리: 기록으로 양식을 채우고(fill), 글에 어울리게 꾸민다(dress). 화면과 무관한 규칙
// 글은 지어내지 않는다. 채우는 것은 본인의 메모와 담은 구절, 그리고 기록에서 센 숫자뿐이다.
import { dateLabel } from './day.js';
import { inOrder, piece, PIECES_MAX, SETS } from './diary.js';
import { place, spotIn } from './memos.js';
import { parsePassage, parseRef } from './passages.js';

/* ---- 양식 ---- */

const monthName = (k) => `${Number(k.slice(0, 4))}년 ${Number(k.slice(5, 7))}월`;
const bookOf = (s) => (parseRef(s) ?? parsePassage(s)).book;
const memo = (m) => ({ kind: 'memo', memo: m.id, made: m.made, at: place(m) });
const verse = ([spot, k]) => ({ kind: 'verse', spot, note: true, made: k.day, at: place({ spots: [spot] }) });
const head = (text) => ({ kind: 'head', text });
const byDay = (a, b) => (a.made < b.made ? -1 : a.made > b.made ? 1 : 0);
/** 이름이 바뀌는 곳마다 소제목을 넣는다. 한 가지뿐이면 넣지 않는다 */
function grouped(items, name) {
  if (new Set(items.map(name)).size < 2) return items;
  return items.flatMap((x, i) => (i && name(x) === name(items[i - 1]) ? [x] : [head(name(x)), x]));
}
const counts = (list) => list.filter(([, n]) => n).map(([name, n, unit]) => `${name} ${n}${unit}`).join(', ');

/**
 * 양식 하나를 지금 기록으로 채운다 → { title, sum, items } (넣을 것이 없으면 items가 비어 있다)
 * form: month('2026-12') | year('2026') | tag(묶음 이름) | book('19') | kept('all')
 */
export function fill(index, state, { form, key }) {
  const memos = inOrder(state.memos.values(), 'date');
  const kept = [...state.kept].filter(([s]) => spotIn(index, s));
  const span = (list) => {
    const days = list.map((x) => x.made).sort();
    return !days.length ? '' : days[0] === days.at(-1) ? dateLabel(days[0]) : `${dateLabel(days[0])}부터 ${dateLabel(days.at(-1), days[0])}까지`;
  };
  if (form === 'month' || form === 'year') {
    const during = (day) => day.startsWith(`${key}-`);
    const m = memos.filter((x) => during(x.made)).map(memo);
    const v = kept.filter(([, k]) => during(k.day)).map(verse).sort(byDay);
    const sum = counts([['읽은 날', [...state.readDays.keys()].filter(during).length, '일'], ['남긴 메모', m.length, '개'], ['담은 구절', v.length, '개']]);
    if (form === 'year') return { title: `${Number(key)}년의 말씀 노트`, sum, items: grouped([...v, ...m].sort(byDay), (x) => `${Number(x.made.slice(5, 7))}월`) };
    return { title: `${monthName(key)} 말씀 노트`, sum, items: v.length && m.length ? [head('마음에 담은 구절'), ...v, head('남긴 메모'), ...m] : [...v, ...m] };
  }
  if (form === 'tag') {
    const m = memos.filter((x) => x.tags.includes(key)).map(memo);
    return { title: `${key} 모음`, sum: [span(m), `메모 ${m.length}개`].join('\n'), items: grouped(m, (x) => monthName(x.made)) };
  }
  if (form === 'book') {
    const first = (m) => m.spots.find((s) => spotIn(index, s));
    const m = memos.filter((x) => first(x) && bookOf(first(x)) === Number(key)).map(memo);
    const v = kept.filter(([s]) => bookOf(s) === Number(key)).map(verse);
    return { title: `${index[key - 1]?.name ?? ''} 묵상`, sum: counts([['남긴 메모', m.length, '개'], ['담은 구절', v.length, '개']]), items: [...v, ...m].sort((a, b) => a.at - b.at) };
  }
  const v = kept.map(verse).sort((a, b) => a.at - b.at);
  return { title: '마음에 담은 구절', sum: `구절 ${v.length}개`, items: grouped(v, (x) => index[bookOf(x.spot) - 1].name) };
}

const size = (f) => f.items.filter((x) => x.kind !== 'head').length;
const sameForm = (a, b) => a?.form === b.form && a?.key === b.key;

/** 지금 기록으로 만들 만한 양식들. 이미 만든 것은 저절로 채워지므로 다시 권하지 않는다 */
export function suggest(index, state) {
  const now = state.today.slice(0, 7);
  const last = now.endsWith('-01') ? `${now.slice(0, 4) - 1}-12` : `${now.slice(0, 5)}${String(now.slice(5) - 1).padStart(2, '0')}`;
  const top = (list) => {
    const n = new Map();
    for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
    return [...n].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => String(k));
  };
  const memos = [...state.memos.values()];
  const books = [...memos.map((m) => m.spots.find((s) => spotIn(index, s))).filter(Boolean), ...[...state.kept.keys()].filter((s) => spotIn(index, s))].map(bookOf);
  const months = new Set([...memos.map((m) => m.made), ...[...state.kept.values()].map((k) => k.day)].map((d) => d.slice(0, 7)));
  const years = [...new Set([now, last].map((m) => m.slice(0, 4)))].filter((y) => [...months].filter((m) => m.startsWith(y)).length > 1);
  return [
    ...[now, last].filter((m) => months.has(m)).map((key) => ({ form: 'month', key })),
    ...years.map((key) => ({ form: 'year', key })),
    ...top(memos.flatMap((m) => m.tags)).map((key) => ({ form: 'tag', key })),
    ...top(books).map((key) => ({ form: 'book', key })),
    ...(state.kept.size > 2 ? [{ form: 'kept', key: 'all' }] : []),
  ].filter((f) => ![...state.diaries.values()].some((d) => sameForm(d.auto, f)))
    .map((f) => ({ ...f, ...fill(index, state, f) })).filter(size);
}

/** 조각이 무엇을 담았는지. 저절로 채운 것을 사람이 뺐는지 알아보는 데 쓴다 */
export const keyOf = (b) => (b.sum ? 'sum' : b.kind === 'memo' ? `m ${b.memo}` : b.kind === 'verse' ? `v ${b.spot}` : b.kind === 'head' ? `h ${b.text}` : null);

/**
 * 양식에 새로 생긴 기록을 채운다 → { pieces, added }
 * 이미 있는 조각의 자리와 꾸밈은 그대로 두고, 사람이 뺀 것(auto.gone)은 다시 넣지 않는다
 */
export function refill(index, state, { auto, pieces }, newId) {
  const { sum, items } = fill(index, state, auto);
  const out = pieces.map((b) => (b.sum && sum ? { ...b, text: sum } : b));
  const gone = new Set(auto.gone);
  const want = [...(sum ? [{ kind: 'text', sum: true, text: sum }] : []), ...items];
  let after = 0; // 바로 앞의 것이 놓인 자리. 처음에는 제목
  let added = 0;
  for (const { made, at, kind, ...x } of want) {
    const key = keyOf({ kind, ...x });
    const here = out.findIndex((b) => keyOf(b) === key);
    if (here >= 0) after = here;
    else if (!gone.has(key) && out.length < PIECES_MAX) {
      out.splice(++after, 0, piece(newId(), kind, x));
      if (kind === 'memo' || kind === 'verse') added++;
    }
  }
  return { pieces: out, added };
}
/** 아직 다이어리에 들어가지 않은 새 기록의 수 */
export const waiting = (index, state, d) => (d.auto ? refill(index, state, d, () => 'waiting').added : 0);

/* ---- 꾸밈 ---- */

/** 글에 나온 말 → 스티커. 다른 낱말의 일부를 잘못 집지 않게, 짧은 말은 어절 첫머리에서만 찾는다 */
const W = '(?:^|[\\s"\'(,.])';
const WORDS = [
  ['item-ark', /방주|노아/], ['item-lamb', new RegExp(`목자|양 ?떼|어린 ?양|${W}양[을이의들]`)], ['item-lion-cub', /사자 ?굴|사자들|다니엘/], ['item-manna-basket', new RegExp(`${W}만나[를가](?:\\s|$)`)],
  ['cross', /십자가|보혈|구원|부활|대속/], ['dove', /비둘기|성령|평안|평화|화평|평강/], ['rainbow', /무지개|언약|약속/], ['grape', /포도/],
  ['bread', new RegExp(`${W}떡|빵|일용할|양식[을이은]|${W}밥`)], ['fish', /물고기|바다|그물|갈릴리/], ['letter', /편지/], ['lamp', new RegExp(`등불|등잔|촛불|기도|${W}빛`)],
  ['heart', /사랑|긍휼|자비/], ['flower', new RegExp(`꽃|감사|기쁨|기뻐|기쁘|${W}봄[이에날]`)], ['sprig', new RegExp(`나무|푸른|초장|풀밭|열매|새싹|잎[이사을]|${W}씨[를가앗]`)],
  ['star', new RegExp(`${W}(?:뭇)?별[이을들과은]`)], ['moon', new RegExp(`달빛|보름달|단잠|잠들|${W}밤[에이을,]`)], ['sun', new RegExp(`아침|새벽|햇[빛살볕]|${W}해가`)], ['cloud', /구름|하늘/],
];
/** 무거운 글에는 들뜬 그림을 붙이지 않는다 */
const HEAVY = /슬프|슬픔|슬퍼|눈물|울었|죽음|죽었|죽은|돌아가[셨신]|장례|아프|아파|아픈|병원|수술|힘들|힘든|외로|두려|괴로|고통|미안|회개/;
const CALM = new Set(['cross', 'dove', 'lamp', 'sprig', 'moon', 'cloud']);
export const wordsIn = (text) => WORDS.filter(([, re]) => re.test(text)).map(([s]) => s);

/**
 * 모양마다의 꾸밈 버릇
 *   frames, tints: 메모에 돌아가며 입힐 모양과 색, verse: 구절의 모양, pool: 어울리는 스티커, bird: 표지의 참새
 *   cover: crown(제목 위 가운데에 셋), corner(제목 오른쪽 위에 하나)
 */
export const HABITS = {
  basic: { frames: ['tape', 'slip', 'plain'], tints: ['honey', 'sea', 'olive'], verse: 'bar', pool: ['sun', 'sprig', 'star'], bird: 'bird-awake', cover: 'crown' },
  flower: { frames: ['slip', 'tape', 'box'], tints: ['pomegranate', 'olive', 'grape'], verse: 'box', pool: ['flower', 'heart', 'sprig'], bird: 'bird-happy', cover: 'crown' },
  night: { frames: ['plain', 'box'], tints: ['honey', 'sea'], verse: 'box', pool: ['star', 'moon', 'lamp', 'cloud'], bird: 'bird-sleep', cover: 'crown' },
  school: { frames: ['plain', 'bar'], tints: ['sea', 'pomegranate'], verse: 'bar', pool: ['star', 'letter', 'sprig'], bird: 'bird-awake', cover: 'corner' },
  letter: { frames: ['box', 'plain'], tints: ['clay', 'pomegranate'], verse: 'plain', pool: ['letter', 'dove', 'heart', 'lamp'], bird: 'bird-awake', cover: 'corner' },
  garden: { frames: ['slip', 'tape'], tints: ['olive', 'honey', 'clay'], verse: 'box', pool: ['sprig', 'flower', 'sun', 'grape'], bird: 'bird-happy', cover: 'crown' },
  shore: { frames: ['tape', 'slip'], tints: ['sea', 'honey'], verse: 'plain', pool: ['fish', 'cloud', 'rainbow', 'dove'], bird: 'bird-happy', cover: 'crown' },
  table: { frames: ['slip', 'box'], tints: ['grape', 'clay', 'honey'], verse: 'bar', pool: ['bread', 'grape', 'fish', 'lamp'], bird: 'bird-awake', cover: 'corner' },
};
const SEASON = ['night', 'night', 'garden', 'flower', 'flower', 'garden', 'shore', 'shore', 'table', 'table', 'letter', 'night'];

/** 이 글에 어울리는 순서로 늘어놓은 모양들. 점수가 같으면 철에 맞는 것이 먼저다 */
export function themesFor(texts, day) {
  const hits = texts.flatMap(wordsIn);
  const score = (k) => HABITS[k].pool.reduce((n, s) => n + hits.filter((h) => h === s).length, 0) / Math.max(1, texts.length) + (SEASON[Number(day.slice(5, 7)) - 1] === k ? 0.25 : 0);
  return Object.keys(HABITS).sort((a, b) => score(b) - score(a));
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; // 비슷한 글자열도 고르게 흩어지게
  return Math.imul(h, 2246822519) >>> 0;
}

/**
 * 조각들을 꾸며 새 조각들로 돌려준다.
 *   own: 직접 꾸민 조각(by: 'me')은 언제나 그대로 둔다. all이 거짓이면 아직 꾸미지 않은 조각만 꾸민다
 *   words(b): [본인의 글, 성경 본문], have: 쓸 수 있는 스티커 id의 Set
 * 스티커는 y: 0(조각의 윗변)에만 붙인다. 이 자리의 스티커는 화면이 글을 비켜 준다(roomOf)
 */
export function dress(pieces, { theme, seed, words, have, all = true }) {
  const h = HABITS[theme];
  const pool = h.pool.filter((s) => have.has(s));
  let recent = [];
  let bare = 1; // 스티커 없이 지나온 조각 수
  let turn = seed;
  return pieces.map((b) => {
    const pick = hash(`${seed} ${b.id}`);
    const from = (list, salt = 0) => list[(pick + salt) % list.length];
    const tilt = (pick % 9) + 4;
    let out = b;
    if (b.by !== 'me' && (all || b.by !== 'auto') && b.kind !== 'break') {
      const { frame, tint, align, ...rest } = b;
      out = { ...rest, by: 'auto', stickers: [] };
      if (b.kind === 'title') {
        const things = [...have].filter((s) => s.startsWith('item-'));
        const side = things.length ? from(things) : from(pool, 1);
        out.align = h.cover === 'crown' ? 'center' : 'left';
        out.stickers = h.cover === 'crown'
          ? [{ s: from(pool), x: 21, y: 0, w: 17, r: -tilt }, { s: h.bird, x: 50, y: 0, w: 26, r: 0 }, { s: side === from(pool) ? from(pool, 1) : side, x: 79, y: 0, w: 17, r: tilt }]
          : [{ s: h.bird, x: 88, y: 0, w: 24, r: 6 }];
      } else if (b.sum) {
        out.align = h.cover === 'crown' ? 'center' : 'left';
      } else if (b.kind !== 'head') {
        const [mine, scripture] = words(b);
        const text = b.kind === 'verse' ? scripture : mine;
        const heavy = HEAVY.test(mine);
        const short = b.kind === 'verse' ? text.length <= 140 : text.trim().length <= 44 && !text.trim().includes('\n') && !scripture;
        out.frame = b.kind === 'verse' ? h.verse : h.frames[turn % h.frames.length];
        out.tint = h.tints[turn % h.tints.length];
        if (short && out.frame !== 'bar') {
          out.align = 'center';
          if (out.frame === 'tape') out.frame = 'slip'; // 테이프와 스티커가 같은 자리에 겹치지 않게
        }
        turn++;
        const fresh = (list) => list.filter((s) => have.has(s) && !recent.includes(s) && (!heavy || CALM.has(s)));
        const told = [fresh(wordsIn(mine)), fresh(wordsIn(scripture))].find((l) => l.length);
        const s = told ? from(told) : !heavy && bare > 1 && fresh(pool).length ? from(fresh(pool)) : null;
        if (s) out.stickers = [out.align === 'center' ? { s, x: 50, y: 0, w: 16, r: (pick % 11) - 5 } : { s, x: 90, y: 0, w: 16, r: pick % 2 ? tilt : -tilt }];
      }
    }
    if (out.kind !== 'title' && out.kind !== 'head' && out.kind !== 'break' && !out.sum) {
      bare = out.stickers.length ? 0 : bare + 1;
      recent = [...out.stickers.map((s) => s.s), ...recent].slice(0, 2);
    }
    return out;
  });
}

/** 전체 모양과 조각을 함께 꾸민다. 다이어리의 look, dress, pieces에 덮어쓸 값을 돌려준다 */
export function redress(diary, { theme, seed, words, have }) {
  // 자동 꾸밈이 생기기 전에 만든 다이어리에서는 손댄 조각을 직접 꾸민 것으로 본다
  const pieces = diary.dress ? diary.pieces : diary.pieces.map((b) => (b.stickers.length || b.frame || b.tint || b.align ? { ...b, by: 'me' } : b));
  return { look: { ...diary.look, ...SETS[theme][1] }, dress: { theme, seed }, pieces: dress(pieces, { theme, seed, words, have }) };
}
