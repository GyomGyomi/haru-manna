// 하루는 새벽 3시에 바뀐다. 자정 넘어 읽어도 그날 몫이 되도록.
const ROLLOVER_HOURS = 3;
const pad = (n) => String(n).padStart(2, '0');

export function dayKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getHours() < ROLLOVER_HOURS ? 1 : 0));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const toUTC = (key) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
export const addDays = (key, n) => new Date(toUTC(key) + n * 864e5).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
/** 화면에 적는 날짜. today를 주면 올해는 해를 빼고 적는다 */
export const dateLabel = (key, today = '') => `${key.slice(0, 4) === today.slice(0, 4) ? '' : `${Number(key.slice(0, 4))}년 `}${Number(key.slice(5, 7))}월 ${Number(key.slice(8, 10))}일`;
export const weekday = (key) => new Date(toUTC(key)).getUTCDay();
export const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUTC(s)) && addDays(s, 0) === s;
