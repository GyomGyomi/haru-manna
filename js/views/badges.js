import { bookProgress } from '../core/progress.js';

const finished = (s, index, ids) => ids.filter((id) => bookProgress(s, index[id - 1]).ratio === 1).length;
const ALL = Array.from({ length: 66 }, (_, i) => i + 1);

const BADGES = [
  { id: 'first', name: '첫 아침', desc: '첫 본문을 읽음', got: (s) => s.lessons >= 1 },
  { id: 'd3', name: '사흘 길', desc: '3일 연속', got: (s) => s.best >= 3 },
  { id: 'd7', name: '일곱 날', desc: '7일 연속', got: (s) => s.best >= 7 },
  { id: 'd30', name: '한 달', desc: '30일 연속', got: (s) => s.best >= 30 },
  { id: 'd40', name: '사십 일', desc: '40일 연속', got: (s) => s.best >= 40 },
  { id: 'd100', name: '백 일', desc: '100일 연속', got: (s) => s.best >= 100 },
  { id: 'v500', name: '오백 절', desc: '500절을 읽음', got: (s) => s.verseCount >= 500 },
  { id: 'v3000', name: '삼천 절', desc: '3,000절을 읽음', got: (s) => s.verseCount >= 3000 },
  { id: 'k10', name: '마음판', desc: '구절 10개를 담음', got: (s) => s.kept.size >= 10 },
  { id: 'b1', name: '첫 완독', desc: '성경 한 권을 다 읽음', got: (s, i) => finished(s, i, ALL) >= 1 },
  { id: 'g4', name: '네 복음서', desc: '사복음서를 다 읽음', got: (s, i) => finished(s, i, [40, 41, 42, 43]) === 4 },
  { id: 'nt', name: '신약 완독', desc: '신약 27권을 다 읽음', got: (s, i) => finished(s, i, ALL.slice(39)) === 27 },
  { id: 'all', name: '통독', desc: '성경 66권을 다 읽음', got: (s, i) => finished(s, i, ALL) === 66 },
];
export const earned = (state, index) => BADGES.filter((b) => b.got(state, index));
export const allBadges = (state, index) => BADGES.map((b) => ({ ...b, on: b.got(state, index) }));
