// 읽는 중에 아래에서 올라오는 쪽지: 낱말 풀이, 절의 영어와 원문, 바깥 검색
import { loadBook, loadOriginal, loadLexicon } from '../bible.js';
import { ENTRIES, entryOf, KINDS } from '../core/dict.js';
import { DICT_REFS } from '../dict-refs.js';
import { cleanEnglish, originalLang, parseWords, searchLinks, stem, translate, wordIndexAt } from '../core/lookup.js';
import { isNote, parsePassage, parseRef, refLabel } from '../core/passages.js';
import { store } from '../store.js';
import { esc, icon } from './dom.js';
import { memoSection, openMemo } from './memo.js';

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

/** 밖으로 나가는 검색 단추들 */
export const linkRow = (links) => `<div class="links">${links.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join('')}</div>`;

export function closeSheet() {
  document.querySelectorAll('.sheet[open]').forEach((d) => {
    d.flush?.(); // 메모 창은 닫히기 전에 쓰던 글을 저장한다
    d.close();
  });
}

export function openSheet(html, act = {}) {
  closeSheet();
  const d = document.createElement('dialog');
  d.className = 'sheet';
  d.setAttribute('aria-labelledby', 'sheet-title');
  d.innerHTML = `<div class="sheet-in">${html}</div>`;
  d.addEventListener('click', (ev) => {
    if (ev.target === d) return d.close();
    const el = ev.target.closest('[data-do]');
    if (el) act[el.dataset.do]?.(el);
  });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
const head = (title, sub = '') => `<div class="sheet-head"><h2 id="sheet-title" tabindex="-1" autofocus>${esc(title)}</h2><span>${sub}</span>
  <form method="dialog"><button class="round" aria-label="닫기">${icon('close')}</button></form></div>`;

/** 사전 낱말 풀이. ref는 지금 읽는 절 */
export function openWord(index, id, passage, ref) {
  const e = entryOf(id);
  const p = parsePassage(passage);
  const here = e.here.find((h) => h.ref.startsWith(`${p.book}.${p.chapter}.`));
  openSheet(`${head(e.word, `${KINDS[e.kind]}, 검토 전`)}
    <p class="gist">${esc(e.gist)}</p>${here ? `<p><strong>${esc(refLabel(index, here.ref))}</strong> ${esc(here.text)}</p>` : ''}
    <details><summary>더 알기</summary>${e.more.map((m) => `<p>${esc(m)}</p>`).join('')}</details>
    ${linkRow(searchLinks('ko', e.word))}${ref ? '<button class="btn quiet small" data-do="verse">이 절의 영어와 원문, 메모</button>' : ''}`, { verse: () => openVerse(index, ref) });
}

const LANG = { he: '히브리어 원문', el: '그리스어 원문' };
const tokens = (words, kind) => words.map((w, i) => `<button class="w" data-do="pick" data-kind="${kind}" data-i="${i}" aria-pressed="false">${esc(w)}</button>${w.endsWith('—') ? '<wbr>' : ' '}`).join('');

/** 한 절의 우리말·영어·원문. 낱말을 누르면 바로 아래에 찾아보기가 열린다. pick: 처음 고를 우리말 낱말 번호 */
export async function openVerse(index, ref, pick = -1) {
  const r = parseRef(ref);
  const text = (await loadBook(r.book))[r.chapter - 1][r.verse - 1];
  const lang = originalLang(r.book);
  const words = { ko: text.split(/\s+/), en: [], org: [] };
  if (store.prefs.hint) store.setPref('hint', false);

  const d = openSheet(`${head(refLabel(index, ref))}
    <section data-part="ko"><p class="scripture${isNote(text) ? ' absent' : ''}">${isNote(text) ? esc(text) : tokens(words.ko, 'ko')}</p></section>${memoSection(ref)}
    <div id="sheet-more"><p class="note">영어와 원문을 불러오는 중이에요.</p></div>`, { memo: (el) => openMemo(index, { id: el.dataset.id, spot: ref }), pick: (el) => choose(el.dataset.kind, Number(el.dataset.i)) });
  const panel = document.createElement('div');
  panel.className = 'lookup';
  panel.setAttribute('aria-live', 'polite');

  let asked = 0;
  async function choose(kind, i) {
    const mine = ++asked;
    const btn = d.querySelector(`.w[data-kind="${kind}"][data-i="${i}"]`);
    if (!btn) return;
    const again = btn.getAttribute('aria-pressed') === 'true';
    d.querySelectorAll('.w[aria-pressed="true"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    if (again) return panel.remove();
    btn.setAttribute('aria-pressed', 'true');
    if (kind === 'org') {
      const { word, strong } = words.org[i];
      let entry;
      try {
        entry = strong && (await loadLexicon(lang))[strong];
      } catch { /* 뜻풀이를 못 받아도 검색은 된다 */ }
      if (mine !== asked) return;
      const [lemma, sound, def, kjv] = entry ?? [word, '', '', ''];
      panel.innerHTML = `<p class="lemma"><span lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">${esc(lemma)}</span> ${sound ? `<span lang="en">${esc(sound)}</span>` : ''}</p>
        ${def ? `<p lang="en">${esc(def)}</p>` : '<p class="note">뜻풀이가 없는 낱말이에요. 검색으로 찾아보세요.</p>'}${kjv ? `<p class="note">영어 성경(KJV)에서 옮긴 말: <span lang="en">${esc(kjv)}</span></p>` : ''}
        ${linkRow([...(def ? [['뜻을 한국어로', translate(def)]] : []), ...searchLinks(lang, lemma, { strong })])}`;
    } else {
      const clean = kind === 'ko' ? stem(words.ko[i]) : cleanEnglish(words.en[i]);
      const known = kind === 'ko' && ENTRIES.find((e) => DICT_REFS[e.id].includes(ref) && words.ko[i].includes(e.word.split(' ')[0]));
      panel.innerHTML = `${known ? `<p><strong>${esc(known.word)}</strong> ${esc(known.gist)}</p>` : ''}
        <label><span class="sr">찾을 말</span><input type="text" value="${esc(clean)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="out">${linkRow(searchLinks(kind, clean))}</div>`;
      panel.querySelector('input').addEventListener('input', (ev) => {
        const v = ev.target.value.trim();
        panel.querySelector('.out').innerHTML = v ? linkRow(searchLinks(kind, v)) : '';
      });
    }
    d.querySelector(`[data-part="${kind}"]`).append(panel);
    panel.scrollIntoView({ block: 'nearest' });
  }
  if (pick >= 0) choose('ko', pick);

  let html;
  try {
    const [en, org, note] = (await loadOriginal(r.book))[r.chapter - 1][r.verse - 1];
    words.en = en ? en.split(/\s+|(?<=—)(?=\S)/) : [];
    words.org = parseWords(org);
    html = `<section data-part="en"><h3>영어 <small>Berean Standard Bible</small></h3>${en ? `<p class="english" lang="en">${tokens(words.en, 'en')}</p>${linkRow([['절 전체를 구글 번역으로', translate(en)]])}` : '<p class="note">이 영어 성경에는 없는 절이에요.</p>'}</section>
      <section data-part="org"><h3>${LANG[lang]}</h3>${org ? `<p class="original" lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}">${tokens(words.org.map((w) => w.word), 'org')}</p>` : '<p class="note">이 원문 사본에는 없는 절이에요.</p>'}
      ${note === 'join' ? '<p class="note">우리 성경이 한 절을 둘로 나눈 곳이라, 앞 절과 함께 실린 글을 보여 줍니다.</p>' : ''}${note === 'title' ? '<p class="note">첫머리는 시편의 제목이에요.</p>' : ''}</section>`;
  } catch {
    html = '<p class="note">영어와 원문은 책마다 처음 볼 때 인터넷이 필요해요. 한 번 본 책은 인터넷 없이도 볼 수 있어요.</p>';
  }
  const more = d.querySelector('#sheet-more');
  if (more) more.outerHTML = html;
}

/** 본문의 절을 눌렀을 때. 손가락이 닿은 낱말을 골라 준다 */
export function tapVerse(index, el, ev) {
  if (!getSelection().isCollapsed) return; // 글을 긁어 고르는 중
  let pick = -1;
  const line = el.closest('[data-ref]');
  if (el.tagName !== 'BUTTON' && ev.detail > 0) {
    const pos = document.caretPositionFromPoint?.(ev.clientX, ev.clientY);
    const range = pos ? null : document.caretRangeFromPoint?.(ev.clientX, ev.clientY);
    const node = pos?.offsetNode ?? range?.startContainer;
    const offset = pos?.offset ?? range?.startOffset;
    if (node && line.contains(node)) {
      const from = document.createRange();
      from.selectNodeContents(line);
      const lead = line.querySelector('sup')?.textContent.length ?? 0; // 절 번호는 낱말이 아니다
      const all = line.textContent.slice(lead);
      from.setEnd(node, offset);
      const at = Math.max(0, from.toString().length - lead);
      // 낱말 끝을 누르면 자리가 빈칸 바로 앞이거나 뒤일 수 있다
      pick = wordIndexAt(all, at > 0 && /\s/.test(all[at - 1]) && !/\S/.test(all[at] ?? '') ? at - 1 : at);
    }
  }
  openVerse(index, line.dataset.ref, pick);
}
export const originalButton = (ref) => `<button class="textlink" data-act="verse" data-ref="${ref}">영어와 원문 보기</button>`;
