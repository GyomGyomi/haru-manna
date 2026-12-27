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
    cards: new Map(), // 구절 → { box, due, kept, missed }
    lessons: 0, reviews: 0, lastPassage: null,
  };
  const card = (ref, day) => {
    if (!s.cards.has(ref)) s.cards.set(ref, { box: 0, due: addDays(day, INTERVALS[0]), kept: false, missed: false });
    return s.cards.get(ref);
  };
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
    } else if (e.type === 'quiz') {
      for (const ref of e.missed) {
        const c = card(ref, e.day);
        c.missed = true;
        c.box = 0;
        c.due = addDays(e.day, INTERVALS[0]);
      }
    } else if (e.type === 'keep') {
      s.kept.set(e.ref, { note: e.note ?? '', day: e.day });
      card(e.ref, e.day).kept = true;
    } else if (e.type === 'unkeep') {
      s.kept.delete(e.ref);
      const c = s.cards.get(e.ref);
      if (c) {
        c.kept = false;
        if (!c.missed) s.cards.delete(e.ref);
      }
    } else if (e.type === 'review') {
      const c = s.cards.get(e.ref);
      if (!c) continue;
      s.reviews++;
      if (!e.ok) c.box = 0;
      else if (++c.box >= INTERVALS.length) {
        // 다섯 번을 다 기억해 냈으면 복습을 마친다. 담은 구절은 계속 남는다.
        c.due = null;
        c.missed = false;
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
