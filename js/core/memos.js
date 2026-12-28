// 메모: 구절 붙이기, 묶음, 찾기, 글로 내보내기. 화면과 무관한 규칙
import { parsePassage, parseRef, passageId, passageLabel, refLabel } from './passages.js';

export const MEMO_MAX = 5000;
export const SPOTS_MAX = 20;
export const TAGS_MAX = 10;
export const TAG_MAX = 20;

/** 메모를 붙인 자리: 한 절("1.1.3")이거나 본문("1.1.1-5") */
export const isSpot = (s) => typeof s === 'string' && !!(parseRef(s) || parsePassage(s));
export const cleanTag = (s) => s.replace(/\s+/g, ' ').trim().replace(/^#+\s*/, '').slice(0, TAG_MAX).trim();
export const isTag = (s) => typeof s === 'string' && s !== '' && cleanTag(s) === s;

/** 실제로 있는 장과 절인가 */
export function spotIn(index, s) {
  const p = parsePassage(s) ?? parseRef(s);
  const chapter = p && index[p.book - 1]?.chapters[p.chapter - 1];
  return !!chapter && (p.end ?? p.verse) <= chapter[0];
}
export const spotLabel = (index, s) => (parseRef(s) ? refLabel(index, s) : passageLabel(index, s));

const SHORT = '창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계'.split(' ');

function bookOf(index, raw) {
  const name = raw.replace(/\s/g, '').replace(/([123])서$/, (_, n) => `${'일이삼'[n - 1]}서`);
  const exact = index.findIndex((b, i) => b.name === name || SHORT[i] === name);
  if (exact >= 0) return exact + 1;
  if (name === '요한') return 43;
  const starts = index.filter((b) => name.length >= 2 && b.name.startsWith(name));
  return starts.length === 1 ? starts[0].id : 0;
}

/** 손으로 적은 구절("요 3:16", "시편 23편", "눅 2:1-7") → 자리. 없는 구절이면 null */
export function parseSpot(index, text) {
  const m = /^(.*?\D)\s*(\d+)\s*(?:(?:장|편|:|\s)\s*(?:(\d+)\s*절?\s*(?:[-~–]\s*(\d+)\s*절?)?)?)?$/.exec(text.trim());
  if (!m) return null;
  const book = bookOf(index, m[1]);
  const count = index[book - 1]?.chapters[m[2] - 1]?.[0];
  if (!count) return null;
  const from = Number(m[3] ?? 1);
  const to = Number(m[4] ?? m[3] ?? count);
  const spot = m[3] && to === from ? `${book}.${Number(m[2])}.${from}` : passageId(book, Number(m[2]), from, to);
  return isSpot(spot) && spotIn(index, spot) ? spot : null;
}

/** 묶음 이름 → 메모 수. 가나다 순 */
export function tagCounts(memos) {
  const n = new Map();
  for (const m of memos) for (const t of m.tags) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
}

const flat = (s) => s.replace(/\s/g, '').toLowerCase();
/** 성경에서의 차례. 구절이 없으면 맨 뒤 */
export const place = (m) => {
  const p = m.spots.length ? parseRef(m.spots[0]) ?? parsePassage(m.spots[0]) : null;
  return p ? p.book * 1e6 + p.chapter * 1e3 + (p.verse ?? p.start) : Infinity;
};

/** tag: ''는 전체, null은 묶음 없는 메모. 고정한 메모가 늘 먼저다 */
export function findMemos(index, memos, { q = '', tag = '', sort = 'new' } = {}) {
  const want = flat(q);
  return [...memos].filter((m) => (tag === '' || (tag === null ? !m.tags.length : m.tags.includes(tag))) &&
    (!want || flat([m.text, ...m.tags, ...m.spots.filter((s) => spotIn(index, s)).map((s) => spotLabel(index, s))].join('\n')).includes(want)))
    .sort((a, b) => b.pin - a.pin || (sort === 'bible' && place(a) !== place(b) ? place(a) - place(b) : b.ts - a.ts));
}

export function memoText(index, m) {
  const about = [m.spots.filter((s) => spotIn(index, s)).map((s) => spotLabel(index, s)).join(', '), m.tags.map((t) => `#${t}`).join(' ')].filter(Boolean).join('  ');
  return `${about ? `${about}\n` : ''}${m.text}`;
}
export const memosText = (index, memos) => `${memos.map((m) => `${m.made}\n${memoText(index, m)}`).join('\n\n----\n\n')}\n`;
