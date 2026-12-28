import { store } from './store.js';
import { loadIndex } from './bible.js';
import { dayKey } from './core/day.js';
import { icon, toast } from './ui/dom.js';
import { hush } from './ui/sound.js';
import { start } from './views/start.js';
import { home } from './views/home.js';
import { lesson } from './views/lesson.js';
import { review } from './views/review.js';
import { bible } from './views/bible.js';
import { notes } from './views/notes.js';
import { record } from './views/record.js';
import { dict } from './views/dict.js';
import { closeSheet, tapVerse } from './ui/sheet.js';
import { markMemos, openMemo } from './ui/memo.js';
import { nest } from './views/nest.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
const ROUTES = { '': home, start, read: lesson, review, bible, record, nest, dict, notes };
const TABS = [['', 'path', '길'], ['review', 'review', '복습'], ['bible', 'bible', '성경'], ['notes', 'note', '노트'], ['record', 'record', '기록']];

const ctx = {
  index: null,
  go: (path) => {
    if (location.hash === `#/${path}`) render();
    else location.hash = `#/${path}`;
  },
  refresh: () => render({ keepScroll: true }),
  /** 화면 조각을 새로 그린다. 레슨처럼 한 화면 안에서 단계가 바뀔 때 쓴다. */
  paint: (html) => {
    app.innerHTML = html;
  },
};

let current = null;
let shownDay = dayKey();
let ticket = 0;

async function render({ keepScroll = false } = {}) {
  const mine = ++ticket;
  hush();
  closeSheet();
  current?.leave?.();
  const [name = '', ...params] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const state = store.state();
  shownDay = state.today;
  if (!state.course && name !== 'start' && name !== 'read') return location.replace('#/start');
  const make = Object.hasOwn(ROUTES, name) ? ROUTES[name] : home;
  const y = scrollY;
  let view;
  try {
    view = await make(ctx, params, state);
  } catch (err) {
    console.error(err);
    view = {
      html: `<main class="page narrow"><h1>본문을 불러오지 못했어요</h1><p>인터넷 연결을 확인한 뒤 다시 시도하세요.</p>
        <button class="btn" data-act="retry">다시 시도</button></main>`,
      act: { retry: () => render() },
    };
  }
  if (mine !== ticket) return; // 그사이 다른 화면으로 옮겨 갔다
  current = view;
  if (view.html) app.innerHTML = view.html;
  nav.hidden = !!view.full;
  document.body.classList.toggle('full', !!view.full);
  nav.innerHTML = TABS.map(([path, ic, label]) => {
    const on = path === (view.tab ?? name);
    const badge = path === 'review' && state.due.length ? `<span class="badge" aria-label="복습할 구절 ${state.due.length}개">${state.due.length}</span>` : '';
    return `<a href="#/${path}"${on ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${badge}</a>`;
  }).join('');
  document.title = view.title ? `${view.title} | 하루만나` : '하루만나';
  scrollTo(0, keepScroll ? y : 0);
  view.mount?.(app);
}

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.dataset.act === 'verse') tapVerse(ctx.index, el, ev); // 어느 화면에서든 절을 누르면 영어와 원문
  else if (el.dataset.act === 'memo') openMemo(ctx.index, el.dataset);
  else current?.act?.[el.dataset.act]?.(el, ev);
});
// 메모가 바뀌면 목록을 다시 그린다. 읽는 중이면 자리를 지키고 표시만 고친다
let stale = false;
const memoChanged = () => {
  if (current?.memoChanged) return current.memoChanged();
  if (current?.full) return markMemos(app);
  stale = !!document.querySelector('dialog[open]'); // 그사이 다른 창을 열었으면 그 창이 닫힌 뒤에 그린다
  if (!stale) ctx.refresh();
};
document.addEventListener('memo-change', memoChanged);
document.addEventListener('close', () => stale && memoChanged(), true);
/** 읽는 중이거나 창을 열어 둔 때에는 화면을 멋대로 다시 그리지 않는다 */
const busy = () => current?.full || !!document.querySelector('dialog[open]');
app.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-change]');
  if (el) current?.act?.[el.dataset.change]?.(el, ev);
});
addEventListener('keydown', (ev) => current?.key?.(ev));
addEventListener('hashchange', () => render());
addEventListener('storage', (ev) => {
  if (ev.key?.startsWith('haru-manna')) {
    store.init();
    if (!busy()) ctx.refresh();
    else current?.sync?.(); // 다른 탭에서 고친 다이어리
  }
});
// 앱을 켜 둔 채 날이 바뀌면 새 하루로 다시 그린다
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && dayKey() !== shownDay && !busy()) ctx.refresh();
});

store.onError = () => toast('기록을 저장하지 못했어요. 브라우저 저장 공간이나 비공개 모드를 확인하세요');
store.init();
try {
  ctx.index = await loadIndex();
  await render();
} catch (err) {
  console.error(err);
  app.innerHTML = '<main class="page narrow"><h1>앱을 열지 못했어요</h1><p>인터넷 연결을 확인하고 화면을 새로 고치세요.</p></main>';
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('오프라인 저장을 켜지 못함', e));
