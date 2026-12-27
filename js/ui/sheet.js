// 읽는 중에 낱말을 누르면 아래에서 올라오는 풀이 쪽지
import { ENTRIES, entryOf, KINDS } from '../core/dict.js';
import { DICT_REFS } from '../dict-refs.js';
import { parsePassage, refLabel } from '../core/passages.js';
import { esc, icon } from './dom.js';

/** 본문에 나오는 사전 낱말. 한 본문에서 처음 나올 때 한 번만 표시한다. → 구절 → [낱말 항목] */
export function wordsIn(verses) {
  const used = new Set();
  const out = new Map();
  for (const v of verses) {
    const hit = ENTRIES.filter((e) => !used.has(e.id) && DICT_REFS[e.id].includes(v.ref));
    hit.forEach((e) => used.add(e.id));
    if (hit.length) out.set(v.ref, hit);
  }
  return out;
}

/** 절 본문에 점선 단추를 끼운다. 조사가 떨어져 다음 줄로 가지 않게 어절째 묶는다 */
export function markWords(text, entries = []) {
  const spots = entries.map((e) => ({ e, at: text.indexOf(e.word), len: e.word.length })).filter((s) => s.at >= 0).sort((a, b) => a.at - b.at);
  let html = '';
  let from = 0;
  for (const { e, at, len } of spots) {
    if (at < from) continue;
    const start = Math.max(from, text.lastIndexOf(' ', at) + 1);
    const space = text.indexOf(' ', at + len);
    const end = space < 0 ? text.length : space;
    html += `${esc(text.slice(from, start))}<span class="nb">${esc(text.slice(start, at))}<button class="word" data-act="word" data-id="${e.id}" aria-haspopup="dialog">${esc(e.word)}</button>${esc(text.slice(at + len, end))}</span>`;
    from = end;
  }
  return html + esc(text.slice(from));
}

export function closeSheet() {
  document.querySelector('.sheet')?.close();
}

export function openWord(index, id, passage) {
  const e = entryOf(id);
  const p = parsePassage(passage);
  const here = e.here.find((h) => h.ref.startsWith(`${p.book}.${p.chapter}.`));
  const d = document.createElement('dialog');
  d.className = 'sheet';
  d.setAttribute('aria-labelledby', 'sheet-title');
  d.innerHTML = `<div class="sheet-in"><div class="sheet-head"><h2 id="sheet-title" tabindex="-1" autofocus>${esc(e.word)}</h2><span>${KINDS[e.kind]}, 검토 전</span>
      <form method="dialog"><button class="round" aria-label="풀이 닫기">${icon('close')}</button></form></div>
    <p class="gist">${esc(e.gist)}</p>${here ? `<p><strong>${esc(refLabel(index, here.ref))}</strong> ${esc(here.text)}</p>` : ''}
    <details><summary>더 알기</summary>${e.more.map((m) => `<p>${esc(m)}</p>`).join('')}</details></div>`;
  d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
