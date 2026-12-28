// 메모 창. 어느 화면에서든 위에 떠서, 읽던 자리를 잃지 않는다. 쓰는 대로 저장한다
import { loadBook } from '../bible.js';
import { dayKey } from '../core/day.js';
import { newId } from '../core/events.js';
import { cleanTag, MEMO_MAX, memoText, parseSpot, SPOTS_MAX, spotIn, spotLabel, TAG_MAX, TAGS_MAX, tagCounts } from '../core/memos.js';
import { parsePassage, parseRef, passageWith } from '../core/passages.js';
import { store } from '../store.js';
import { ask, esc, icon, shareText, toast } from './dom.js';
import { openSheet } from './sheet.js';

const firstLine = (s) => s.trim().split('\n')[0];
const changed = () => document.dispatchEvent(new CustomEvent('memo-change'));

/** 이 절에 붙인 메모 */
export const memosAt = (ref) => [...store.state().memos.values()].filter((m) => m.spots.includes(ref));

/** 이 절의 메모 목록과 쓰기 단추 (절 창 안에 넣는다) */
export const memoSection = (ref) => `<div class="verse-memos">${memosAt(ref).map((m) => `<button class="memo-line" data-do="memo" data-id="${m.id}">${icon('note')}<span>${esc(firstLine(m.text))}</span></button>`).join('')}
  <button class="btn quiet small" data-do="memo">${icon('note')}메모 쓰기</button></div>`;

/** 메모가 있는 절에 표시를 붙인다 */
export function markMemos(root) {
  const list = root.querySelectorAll('.verses .scripture[data-ref]');
  if (!list.length) return;
  const has = new Set([...store.state().memos.values()].flatMap((m) => m.spots));
  for (const p of list) {
    const on = has.has(p.dataset.ref);
    p.classList.toggle('has-memo', on);
    const b = p.querySelector('sup button');
    b.setAttribute('aria-label', `${b.textContent}절, ${on ? '메모 있음, ' : ''}메모와 원문 보기`);
  }
}

/** id가 있으면 그 메모를, 없으면 새 메모를 연다 */
export function openMemo(index, { id, spot, tag } = {}) {
  let saved = (id && store.state().memos.get(id)) || null;
  const memo = saved ? structuredClone(saved) : { id: newId(), text: '', spots: spot ? [spot] : [], tags: tag ? [tag] : [], pin: false, made: dayKey() };
  const isNew = !saved;
  let touched = false;
  let gone = false;
  let timer;

  const d = openSheet(`<div class="sheet-head"><h2 id="sheet-title" tabindex="-1"${isNew ? '' : ' autofocus'}>${isNew ? '새 메모' : '메모'}</h2><span id="memo-status" role="status">${isNew ? '쓰는 대로 저장돼요' : ''}</span>
      <form method="dialog"><button class="btn small">완료</button></form></div>
    <label><span class="sr">메모 내용</span><textarea id="memo-text" rows="7" maxlength="${MEMO_MAX}" placeholder="떠오른 생각, 궁금한 것, 기도 제목"${isNew ? ' autofocus' : ''}>${esc(memo.text)}</textarea></label>
    <section><h3>구절</h3><ul class="spots" id="memo-spots"></ul>
      <form class="add" data-add="spot"><label><span class="sr">붙일 구절</span><input type="text" placeholder="예: 요 3:16" autocomplete="off" enterkeyhint="done"></label><button class="btn quiet small">붙이기</button></form><p class="note" id="spot-error" role="alert"></p></section>
    <section><h3>묶음</h3><div class="chips" id="memo-tags"></div>
      <form class="add" data-add="tag"><label><span class="sr">새 묶음 이름</span><input type="text" placeholder="새 묶음 이름" maxlength="${TAG_MAX}" autocomplete="off" enterkeyhint="done"></label><button class="btn quiet small">만들기</button></form></section>
    <div class="memo-tools"><button class="btn quiet small" data-do="pin" aria-pressed="${memo.pin}">${icon('pin')}맨 위에 고정</button><button class="btn quiet small" data-do="share">${icon('share')}나누기</button><button class="btn quiet small" data-do="remove">${icon('trash')}지우기</button></div>`, {
    pin(el) {
      memo.pin = !memo.pin;
      el.setAttribute('aria-pressed', String(memo.pin));
      save();
    },
    share: () => (memo.text.trim() ? shareText(memoText(index, memo), '메모를 복사했어요') : toast('아직 적은 글이 없어요')),
    async remove() {
      if (memo.text.trim() && !(await ask({ title: '이 메모를 지울까요?', body: [...store.state().diaries.values()].some((x) => x.pieces.some((b) => b.memo === memo.id)) ? '다이어리에 넣은 것도 함께 사라지고, 되살릴 수 없습니다.' : '지운 메모는 되살릴 수 없습니다.', yes: '지우기', no: '그대로 두기' }))) return;
      drop();
      d.close();
    },
    unspot(el) {
      memo.spots = memo.spots.filter((s) => s !== el.dataset.spot);
      drawSpots();
      save();
    },
    tag(el) {
      const t = el.dataset.tag;
      if (memo.tags.includes(t)) memo.tags = memo.tags.filter((x) => x !== t);
      else if (memo.tags.length < TAGS_MAX) memo.tags.push(t);
      else return toast(`묶음은 메모 하나에 ${TAGS_MAX}개까지 붙일 수 있어요`);
      el.setAttribute('aria-pressed', String(memo.tags.includes(t)));
      save();
    },
  });
  d.classList.add('memo');
  const $ = (sel) => d.querySelector(sel);
  const known = new Set([...tagCounts(store.state().memos.values()).map(([t]) => t), ...memo.tags]);

  async function drawSpots() {
    const list = memo.spots.filter((s) => spotIn(index, s));
    $('#memo-spots').innerHTML = list.map((s) => {
      const label = esc(spotLabel(index, s));
      // 읽는 중에는 자리를 잃지 않게 링크로 만들지 않는다
      return `<li><div>${document.body.classList.contains('full') ? `<strong>${label}</strong>` : `<a href="#/read/${parsePassage(s) ? s : passageWith(index, s)}">${label}</a>`}<p class="scripture" data-text="${s}"></p></div><button class="round" data-do="unspot" data-spot="${s}" aria-label="${label} 떼기">${icon('close')}</button></li>`;
    }).join('');
    for (const s of list) {
      const p = parseRef(s) ?? parsePassage(s);
      const text = await loadBook(p.book).then((b) => b[p.chapter - 1][(p.verse ?? p.start) - 1], () => '');
      const el = $(`[data-text="${s}"]`);
      if (el) el.textContent = p.end > p.start ? `${text} …` : text;
    }
  }
  const drawTags = () => {
    $('#memo-tags').innerHTML = [...known].map((t) => `<button class="chip" data-do="tag" data-tag="${esc(t)}" aria-pressed="${memo.tags.includes(t)}">${esc(t)}</button>`).join('');
  };

  function drop() {
    clearTimeout(timer);
    gone = true;
    if (!saved) return;
    store.append('unmemo', { memo: memo.id }, saved.ts);
    touched = true;
  }
  function save() {
    clearTimeout(timer);
    if (gone || !memo.text.trim()) return; // 빈 메모는 저장하지 않는다
    const { ts, day, ...rest } = saved ?? {};
    if (saved && JSON.stringify(rest) === JSON.stringify(memo_())) return;
    const data = memo_();
    const ok = store.append('memo', { memo: data.id, text: data.text, spots: data.spots, tags: data.tags, pin: data.pin, made: data.made }, saved?.ts);
    if (isNew && !saved) navigator.storage?.persist?.().catch?.(() => {}); // 저장 공간이 모자라도 지우지 말아 달라고 브라우저에 부탁한다
    saved = store.state().memos.get(memo.id);
    touched = true;
    $('#memo-status').textContent = ok ? '저장했어요' : '저장하지 못했어요';
  }
  const memo_ = () => ({ id: memo.id, text: memo.text, spots: [...memo.spots], tags: [...memo.tags], pin: memo.pin, made: memo.made });

  $('#memo-text').addEventListener('input', (ev) => {
    memo.text = ev.target.value;
    clearTimeout(timer);
    timer = setTimeout(save, 500);
  });
  d.addEventListener('submit', (ev) => {
    const kind = ev.target.dataset.add;
    if (!kind) return;
    ev.preventDefault();
    const input = ev.target.querySelector('input');
    const value = input.value.trim();
    if (!value) return;
    if (kind === 'spot') {
      const s = parseSpot(index, value);
      $('#spot-error').textContent = s ? (memo.spots.length >= SPOTS_MAX ? `구절은 ${SPOTS_MAX}개까지 붙일 수 있어요.` : '') : '그런 구절을 찾지 못했어요. "요 3:16"이나 "시편 23편"처럼 적어 보세요.';
      if (!s || memo.spots.length >= SPOTS_MAX) return;
      if (!memo.spots.includes(s)) memo.spots.push(s);
      drawSpots();
    } else {
      const t = cleanTag(value);
      if (!t) return;
      if (!memo.tags.includes(t) && memo.tags.length >= TAGS_MAX) return toast(`묶음은 메모 하나에 ${TAGS_MAX}개까지 붙일 수 있어요`);
      known.add(t);
      if (!memo.tags.includes(t)) memo.tags.push(t);
      drawTags();
    }
    input.value = '';
    save();
  });
  // 휴대폰은 화면이 가려진 앱을 그대로 꺼 버리기도 한다
  const onHide = () => document.hidden && save();
  document.addEventListener('visibilitychange', onHide);
  d.flush = save;
  d.addEventListener('close', () => {
    document.removeEventListener('visibilitychange', onHide);
    if (!gone && !memo.text.trim()) drop(); // 글을 다 지우고 닫으면 메모도 없앤다
    else save();
    if (touched) changed();
  });
  drawSpots();
  drawTags();
}
