// 모든 활동은 고칠 수 없는 기록(event)으로 쌓는다. 두 기기의 기록은 id로 합치면 끝난다.
// 메모와 다이어리만 예외로, 고치면 마지막 글만 남기고 지우면 지웠다는 표시만 남긴다.
import { dayKey, isDay } from './day.js';
import { isDiary } from './diary.js';
import { isSpot, isTag, MEMO_MAX, SPOTS_MAX, TAGS_MAX } from './memos.js';
import { parsePassage, parseRef } from './passages.js';

export const NOTE_MAX = 300;
export const GOALS = [1, 2, 3, 5];

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function makeEvent(type, data = {}, now = new Date()) {
  return { id: newId(), ts: now.getTime(), day: dayKey(now), type, ...data };
}

const isRefs = (a) => Array.isArray(a) && a.length <= 50 && a.every((r) => typeof r === 'string' && parseRef(r));
const isPassage = (p) => typeof p === 'string' && !!parsePassage(p);
const isRef = (r) => typeof r === 'string' && !!parseRef(r);

const isId = (s) => typeof s === 'string' && /^[\w-]{6,64}$/.test(s);
const isList = (a, max, ok) => Array.isArray(a) && a.length <= max && a.every(ok);

const SHAPES = {
  setup: (e) => typeof e.course === 'string' && /^[a-z]{1,20}$/.test(e.course) && GOALS.includes(e.goal),
  read: (e) => isPassage(e.passage),
  quiz: (e) => isPassage(e.passage) && isRefs(e.missed),
  keep: (e) => isRef(e.ref) && (e.note === undefined || (typeof e.note === 'string' && e.note.length <= NOTE_MAX)),
  unkeep: (e) => isRef(e.ref),
  wear: (e) => ['head', 'neck', 'side', 'bg'].includes(e.slot) && (e.item === null || (typeof e.item === 'string' && /^[a-z-]{2,30}$/.test(e.item))),
  memo: (e) => isId(e.memo) && typeof e.text === 'string' && e.text.trim() !== '' && e.text.length <= MEMO_MAX && isList(e.spots, SPOTS_MAX, isSpot) && isList(e.tags, TAGS_MAX, isTag) && typeof e.pin === 'boolean' && isDay(e.made),
  unmemo: (e) => isId(e.memo),
  diary: isDiary,
  undiary: (e) => isId(e.diary),
  review: (e) => isRef(e.ref) && typeof e.ok === 'boolean',
};

export function isEvent(e) {
  return !!e && typeof e === 'object' && isId(e.id) &&
    Number.isFinite(e.ts) && isDay(e.day) && Object.hasOwn(SHAPES, e.type) && SHAPES[e.type](e);
}

export function mergeEvents(a, b) {
  const byId = new Map();
  for (const e of [...a, ...b]) if (!byId.has(e.id)) byId.set(e.id, e);
  const list = [...byId.values()].sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : 1));
  const own = (e) => (e.type.endsWith('memo') ? `m ${e.memo}` : e.type.endsWith('diary') ? `d ${e.diary}` : null);
  const last = new Map(); // 메모나 다이어리 → 마지막 기록
  for (const e of list) if (own(e)) last.set(own(e), e);
  return list.filter((e) => !own(e) || last.get(own(e)) === e);
}
