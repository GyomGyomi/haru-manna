// 다이어리에 넣을 것을 고르고 쓰는 창들
import { inOrder } from '../core/diary.js';
import { dateLabel } from '../core/day.js';
import { MEMO_MAX, findMemos, parseSpot, spotIn, spotLabel, tagCounts } from '../core/memos.js';
import { refLabel } from '../core/passages.js';
import { esc, icon } from './dom.js';
import { openSheet } from './sheet.js';

const head = (title, sub = '') => `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1" autofocus>${title}</h2><span>${sub}</span><form method="dialog"><button class="round" aria-label="닫기">${icon('close')}</button></form></div>`;
const row = (value, on, off, html) => `<li><label class="pick${off ? ' off' : ''}"><input type="checkbox" value="${value}"${on ? ' checked' : ''}${off ? ' disabled' : ''}><span>${html}</span></label></li>`;

/** 메모 고르기. used: 이미 들어 있는 메모 id. done(메모들, { by, heads }) */
export function pickMemos(index, state, used, done) {
  const all = inOrder(state.memos.values(), 'date').reverse();
  const tags = tagCounts(all);
  const chosen = new Set();
  let tag = '';
  let q = '';
  const shown = () => {
    const hit = new Set(findMemos(index, all, { q, tag }));
    return all.filter((m) => hit.has(m));
  };
  const free = () => shown().filter((m) => !used.has(m.id));
  const d = openSheet(`${head('메모 고르기')}
    <label class="find"><span class="sr">메모에서 찾기</span><input type="search" placeholder="글, 구절, 묶음으로 찾기" autocomplete="off"></label>
    ${tags.length ? '<div class="chips" id="pick-tags" role="group" aria-label="묶음"></div>' : ''}
    <button class="textlink" data-do="all"></button>
    <ul class="picks" id="picks"></ul>
    <div class="pick-foot"><label>놓는 순서 <select id="pick-by"><option value="date">쓴 날짜 순</option><option value="bible">성경 순서</option></select></label>
      <label class="check"><input type="checkbox" id="pick-heads" checked><span></span></label>
      <button class="btn" data-do="done"></button></div>`, {
    tag(el) {
      tag = tag === el.dataset.tag ? '' : el.dataset.tag;
      draw();
    },
    all() {
      const list = free();
      const on = !list.every((m) => chosen.has(m.id));
      list.forEach((m) => (on ? chosen.add(m.id) : chosen.delete(m.id)));
      draw();
    },
    done() {
      const by = $('#pick-by').value;
      const heads = $('#pick-heads').checked;
      d.close();
      done(all.filter((m) => chosen.has(m.id)), { by, heads });
    },
  });
  d.classList.add('tall');
  const $ = (s) => d.querySelector(s);
  function foot() {
    const list = free();
    const b = $('[data-do="done"]');
    b.disabled = !chosen.size;
    b.textContent = chosen.size ? `메모 ${chosen.size}개 넣기` : '넣을 메모를 고르세요';
    const a = $('[data-do="all"]');
    a.hidden = !list.length;
    a.textContent = list.every((m) => chosen.has(m.id)) ? '고른 것 풀기' : `보이는 메모 ${list.length}개 모두 고르기`;
    $('.check span').textContent = $('#pick-by').value === 'date' ? '달마다 소제목 넣기' : '성경 책마다 소제목 넣기';
  }
  function draw() {
    if (tags.length) $('#pick-tags').innerHTML = tags.map(([t, n]) => `<button class="chip" data-do="tag" data-tag="${esc(t)}" aria-pressed="${t === tag}">${esc(t)} <small>${n}</small></button>`).join('');
    $('#picks').innerHTML = shown().map((m) => {
      const spots = m.spots.filter((s) => spotIn(index, s));
      return row(m.id, chosen.has(m.id), used.has(m.id), `<small>${[dateLabel(m.made, state.today), spots.length ? spotLabel(index, spots[0]) : '', used.has(m.id) ? '이미 넣었어요' : ''].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('')}</small><span class="pick-text">${esc(m.text.trim())}</span>`);
    }).join('') || '<li class="note">맞는 메모가 없어요.</li>';
    foot();
  }
  d.addEventListener('input', (ev) => {
    if (ev.target.type === 'search') {
      q = ev.target.value;
      return draw();
    }
    if (ev.target.closest('#picks')) chosen[ev.target.checked ? 'add' : 'delete'](ev.target.value);
    foot();
  });
  draw();
}

/** 구절 고르기: 담은 구절에서 고르거나 직접 적는다. done(자리들) */
export function pickVerses(index, state, done) {
  const kept = [...state.kept.keys()].reverse();
  const chosen = new Set();
  const typed = [];
  const d = openSheet(`${head('구절 넣기')}
    <form class="add"><label><span class="sr">넣을 구절</span><input type="text" placeholder="예: 요 3:16, 시편 23편" autocomplete="off" enterkeyhint="done"></label><button class="btn quiet small">더하기</button></form><p class="note" id="spot-error" role="alert"></p>
    <ul class="picks" id="picks"></ul>
    <div class="pick-foot"><button class="btn" data-do="done"></button></div>`, {
    done() {
      d.close();
      done([...typed, ...kept].filter((s) => chosen.has(s)));
    },
  });
  d.classList.add('tall');
  const $ = (s) => d.querySelector(s);
  function draw() {
    $('#picks').innerHTML = [...typed, ...kept].map((s) => row(s, chosen.has(s), false, `<span class="pick-text">${esc(s.includes('-') ? spotLabel(index, s) : refLabel(index, s))}</span>`)).join('') || '<li class="note">담은 구절이 아직 없어요. 위에 구절을 적어 넣을 수 있어요.</li>';
    foot();
  }
  function foot() {
    const b = $('[data-do="done"]');
    b.disabled = !chosen.size;
    b.textContent = chosen.size ? `구절 ${chosen.size}개 넣기` : '넣을 구절을 고르세요';
  }
  $('#picks').addEventListener('change', (ev) => {
    chosen[ev.target.checked ? 'add' : 'delete'](ev.target.value);
    foot();
  });
  d.addEventListener('submit', (ev) => {
    if (!ev.target.matches('.add')) return;
    ev.preventDefault();
    const input = ev.target.querySelector('input');
    if (!input.value.trim()) return;
    const s = parseSpot(index, input.value);
    $('#spot-error').textContent = s ? '' : '그런 구절을 찾지 못했어요. "요 3:16"이나 "시편 23편"처럼 적어 보세요.';
    if (!s) return;
    if (!typed.includes(s) && !kept.includes(s)) typed.unshift(s);
    chosen.add(s);
    input.value = '';
    draw();
  });
  draw();
}

/** 다이어리에 바로 쓰는 글. 쓰는 대로 keep(글)을 부른다 */
export function writeText(text, keep) {
  let timer;
  let value = text;
  const d = openSheet(`<div class="sheet-head"><h2 id="sheet-title">글 쓰기</h2><span>쓰는 대로 저장돼요</span><form method="dialog"><button class="btn small">완료</button></form></div>
    <label><span class="sr">글</span><textarea id="memo-text" rows="7" maxlength="${MEMO_MAX}" autofocus>${esc(text)}</textarea></label>`);
  d.classList.add('memo');
  const save = () => {
    clearTimeout(timer);
    keep(value);
  };
  d.querySelector('textarea').addEventListener('input', (ev) => {
    value = ev.target.value;
    clearTimeout(timer);
    timer = setTimeout(save, 500);
  });
  const onHide = () => document.hidden && save();
  document.addEventListener('visibilitychange', onHide);
  d.flush = save;
  d.addEventListener('close', () => {
    document.removeEventListener('visibilitychange', onHide);
    save();
  });
}
