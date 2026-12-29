// 기록 → 현재 상태. 순수 함수이므로 기기가 달라도 같은 기록이면 같은 결과가 나온다.
import { addDays, diffDays } from './day.js';
import { parsePassage } from './passages.js';

export const INTERVALS = [1, 3, 7, 16, 35]; // 복습 간격(일)
export const SPARE_EVERY = 6; // 이만큼 읽으면 여분 만나 하나
export const SPARE_MAX = 2;

export function computeStreak(readDays, today) {
  const days = [...readDays].filter((d) => d <= today).sort();
  const covered = new Set();
  let streak = 0, best = 0, spare = 0, sinceSpare = 0;
  if (days.length) {
    const read = new Set(days);
    const span = diffDays(days[0], today);
    for (let i = 0; i <= span; i++) {
      const d = addDays(days[0], i);
      if (read.has(d)) {
        streak++;
        best = Math.max(best, streak);
        if (++sinceSpare === SPARE_EVERY) {
          sinceSpare = 0;
          spare = Math.min(SPARE_MAX, spare + 1);
        }
      } else if (d !== today) {
        if (streak > 0 && spare > 0) {
          spare--;
          covered.add(d);
        } else {
          streak = 0;
          sinceSpare = 0;
        }
      }
    }
  }
  return { streak, best, spare, covered, untilSpare: SPARE_EVERY - sinceSpare };
}

export function reduce(events, today) {
  const s = {
    course: null, goal: 1,
    readDays: new Map(), // 날짜 → 그날 읽은 본문 수
    verses: new Map(), // "권.장" → 읽은 절 번호 집합
    kept: new Map(), // 구절 → { note, day }
    cards: new Map(), // 담은 구절의 복습 일정 → { box, due }
    memos: new Map(), // 메모 id → { id, text, spots, tags, pin, made, day, ts }
    diaries: new Map(), // 다이어리 id → { id, look, pieces, auto, dress, made, day, ts }
    worn: {}, // 자리 → 입은 물건 id
    lessons: 0, reviews: 0, lastPassage: null,
  };
  // 'quiz'는 문제 풀기가 있던 때의 기록이다. 지우지 않고 지나친다
  for (const e of events) {
    if (e.type === 'setup') {
      s.course = e.course;
      s.goal = e.goal;
    } else if (e.type === 'read') {
      const p = parsePassage(e.passage);
      const key = `${p.book}.${p.chapter}`;
      if (!s.verses.has(key)) s.verses.set(key, new Set());
      const set = s.verses.get(key);
      for (let v = p.start; v <= p.end; v++) set.add(v);
      s.readDays.set(e.day, (s.readDays.get(e.day) ?? 0) + 1);
      s.lessons++;
      s.lastPassage = e.passage;
    } else if (e.type === 'keep') {
      s.kept.set(e.ref, { note: e.note ?? '', day: e.day });
      if (!s.cards.has(e.ref)) s.cards.set(e.ref, { box: 0, due: addDays(e.day, INTERVALS[0]) });
    } else if (e.type === 'unkeep') {
      s.kept.delete(e.ref);
      s.cards.delete(e.ref);
    } else if (e.type === 'memo') {
      s.memos.set(e.memo, { id: e.memo, text: e.text, spots: e.spots, tags: e.tags, pin: e.pin, made: e.made, day: e.day, ts: e.ts });
    } else if (e.type === 'unmemo') {
      s.memos.delete(e.memo);
    } else if (e.type === 'diary') {
      s.diaries.set(e.diary, { id: e.diary, look: e.look, pieces: e.pieces, auto: e.auto, dress: e.dress, made: e.made, day: e.day, ts: e.ts });
    } else if (e.type === 'undiary') {
      s.diaries.delete(e.diary);
    } else if (e.type === 'wear') {
      s.worn[e.slot] = e.item;
    } else if (e.type === 'review') {
      const c = s.cards.get(e.ref);
      if (!c) continue;
      s.reviews++;
      if (!e.ok) c.box = 0;
      else if (++c.box >= INTERVALS.length) {
        c.due = null; // 다섯 번을 다 기억해 냈으면 복습을 마친다. 담은 구절은 계속 남는다
        continue;
      }
      c.due = addDays(e.day, INTERVALS[c.box]);
    }
  }
  Object.assign(s, computeStreak(s.readDays.keys(), today));
  s.today = today;
  s.todayCount = s.readDays.get(today) ?? 0;
  s.due = [...s.cards].filter(([, c]) => c.due && c.due <= today).sort((a, b) => (a[1].due < b[1].due ? -1 : 1)).map(([ref]) => ref);
  s.verseCount = [...s.verses.values()].reduce((n, set) => n + set.size, 0);
  return s;
}

/** 오늘 하늘이 얼마나 밝은가. 0(새벽) ~ 1(해가 뜸) */
export const daylight = (s) => Math.min(1, s.todayCount / s.goal);

export function isPassageDone(state, id) {
  const p = parsePassage(id);
  const set = state.verses.get(`${p.book}.${p.chapter}`);
  if (!set) return false;
  for (let v = p.start; v <= p.end; v++) if (!set.has(v)) return false;
  return true;
}

export function bookProgress(state, book) {
  let read = 0, total = 0;
  book.chapters.forEach(([n], i) => {
    total += n;
    read += state.verses.get(`${book.id}.${i + 1}`)?.size ?? 0;
  });
  return { read, total, ratio: read / total };
}
