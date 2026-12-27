// 기록 저장소. 지금은 이 기기(localStorage)에만 둔다.
// 서버가 생기면 append와 mergeIn 사이에 올리기·받기만 끼우면 된다.
import { makeEvent, isEvent, mergeEvents } from './core/events.js';
import { reduce } from './core/progress.js';
import { dayKey } from './core/day.js';

const EVENTS = 'haru-manna.events';
const PREFS = 'haru-manna.prefs';
const PREF_VALUES = { sound: [true, false], theme: ['auto', 'light', 'dark'], text: ['small', 'normal', 'large'], hint: [true, false] };
const DEFAULTS = { sound: true, theme: 'auto', text: 'normal', hint: true };

function readEvents() {
  const raw = localStorage.getItem(EVENTS);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) throw new Error('not a list');
    return mergeEvents(list.filter(isEvent), []);
  } catch {
    localStorage.setItem(`${EVENTS}.broken`, raw); // 깨진 기록은 덮어쓰지 않고 따로 남긴다
    return [];
  }
}

function readPrefs() {
  const p = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS) ?? '{}');
    for (const k in PREF_VALUES) if (PREF_VALUES[k].includes(saved[k])) p[k] = saved[k];
  } catch { /* 기본값 사용 */ }
  return p;
}

export const store = {
  events: [],
  prefs: { ...DEFAULTS },
  onError: () => {},

  init() {
    try {
      this.events = readEvents();
      this.prefs = readPrefs();
    } catch {
      this.onError();
    }
    this.applyPrefs();
  },

  save(list) {
    try {
      // 다른 탭에서 그사이 쌓인 기록을 잃지 않도록 합쳐서 쓴다
      this.events = mergeEvents(readEvents(), list);
      localStorage.setItem(EVENTS, JSON.stringify(this.events));
      return true;
    } catch {
      this.events = mergeEvents(this.events, list);
      this.onError();
      return false;
    }
  },

  /** after: 이 시각보다 늦은 기록으로 남긴다. 기기 시계가 뒤로 가도 고친 메모가 옛 글에 지지 않는다 */
  append(type, data, after = 0) {
    return this.appendAll([[type, data, after]]);
  },
  appendAll(list) {
    return this.save([...this.events, ...list.map(([type, data, after = 0]) => makeEvent(type, data, new Date(Math.max(Date.now(), after + 1))))]);
  },

  /** 백업 불러오기. 이미 있는 기록은 건너뛰고 새 기록만 더한다. */
  mergeIn(text) {
    const data = JSON.parse(text);
    if (data?.app !== 'haru-manna' || !Array.isArray(data.events)) throw new Error('not a backup');
    const valid = data.events.filter(isEvent);
    const before = this.events.length;
    if (!this.save([...this.events, ...valid])) throw new Error('storage');
    return { added: this.events.length - before, skipped: data.events.length - valid.length };
  },

  export() {
    return JSON.stringify({ app: 'haru-manna', version: 1, events: this.events });
  },

  state(day = dayKey()) {
    return reduce(this.events, day);
  },

  setPref(key, value) {
    this.prefs[key] = value;
    try {
      localStorage.setItem(PREFS, JSON.stringify(this.prefs));
    } catch {
      this.onError();
    }
    this.applyPrefs();
  },

  applyPrefs() {
    const root = globalThis.document?.documentElement;
    if (!root) return;
    root.dataset.theme = this.prefs.theme;
    root.dataset.text = this.prefs.text;
  },
};
