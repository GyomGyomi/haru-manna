// 성경 사전: 갈래별 목록과 찾기, 항목 하나 보기
import { ENTRIES, KINDS, entryOf } from '../core/dict.js';
import { DICT_REFS } from '../dict-refs.js';
import { parseRef, passageLabel, passageWith, refLabel } from '../core/passages.js';
import { esc, icon } from '../ui/dom.js';
import { linkRow } from '../ui/sheet.js';
import { searchLinks } from '../core/lookup.js';
import { bibleSwitch } from './parts.js';

const MORE_REFS = 6;

/** 이미 읽은 구절에서 만난 말인가 */
const met = (state, id) => DICT_REFS[id].some((ref) => {
  const r = parseRef(ref);
  return state.verses.get(`${r.book}.${r.chapter}`)?.has(r.verse);
});

const row = (state, e) => `<li><a href="#/dict/${e.id}"><span><strong>${esc(e.word)}</strong><small>${esc(e.gist)}</small></span>${met(state, e.id) ? `<span class="wafer met">${icon('check')}<span class="sr">읽으며 만남</span></span>` : ''}</a></li>`;

function list(state, query) {
  const q = query.replace(/\s/g, '');
  const hits = ENTRIES.filter((e) => !q || `${e.word}${e.gist}${e.also ?? ''}`.replace(/\s/g, '').includes(q));
  if (!hits.length) return `<p class="note">아직 사전에 없는 말이에요. 지금은 창세기 1장과 누가복음 2장의 말 10개만 있습니다. 밖에서 찾아보세요.</p>${linkRow(searchLinks('ko', query.trim()))}`;
  return Object.entries(KINDS).map(([kind, name]) => {
    const of = hits.filter((e) => e.kind === kind);
    return of.length ? `<h2>${name}</h2><ul class="words">${of.map((e) => row(state, e)).join('')}</ul>` : '';
  }).join('');
}

export function dict(ctx, [id], state) {
  const e = id && entryOf(id);
  if (e) return one(ctx.index, e);
  return {
    tab: 'bible',
    title: '성경 사전',
    html: `<main class="page dict"><h1>성경</h1>${bibleSwitch('dict')}
      <p class="trial"><strong>시험판 10개</strong> 아직 목회자나 신학을 공부한 분의 검토를 받지 않은 풀이입니다.</p>
      <label class="find"><span class="sr">사전에서 찾기</span><input type="search" id="find" placeholder="말 찾기" autocomplete="off"></label>
      <p class="note">읽으며 만난 말 ${ENTRIES.filter((x) => met(state, x.id)).length}개에 표시가 붙어 있어요.</p><div id="words" aria-live="polite">${list(state, '')}</div></main>`,
    mount: () => document.getElementById('find').addEventListener('input', (ev) => {
      document.getElementById('words').innerHTML = list(state, ev.target.value);
    }),
  };
}

function one(index, e) {
  const refs = DICT_REFS[e.id];
  const link = (ref) => `<a href="#/read/${passageWith(index, ref)}">${esc(refLabel(index, ref))}</a>`;
  return {
    tab: 'bible',
    title: e.word,
    html: `<main class="page dict"><a class="textlink back" href="#/dict">${icon('back')}사전 목록</a><h1>${esc(e.word)}</h1><p>${KINDS[e.kind]}</p>
      <p class="gist">${esc(e.gist)}</p>
      <section><h2>본문에서</h2>${e.here.map((h) => `<p>${link(h.ref)} ${esc(h.text)}</p>`).join('')}</section>
      <section><h2>더 알기</h2>${e.more.map((m) => `<p>${esc(m)}</p>`).join('')}${linkRow(searchLinks('ko', e.word))}</section>
      <section><h2>나오는 곳 ${refs.length.toLocaleString('ko')}절</h2><ul class="refs">${refs.slice(0, MORE_REFS).map((r) => `<li>${link(r)}</li>`).join('')}</ul>${refs.length > MORE_REFS ? `<p class="note">처음 ${MORE_REFS}곳만 보여 줍니다.</p>` : ''}</section>
      ${e.see ? `<section><h2>함께 보기</h2><ul class="refs">${e.see.map((s) => `<li><a href="#/dict/${s}">${esc(entryOf(s).word)}</a></li>`).join('')}</ul></section>` : ''}
      <section class="basis"><h2>근거</h2><ul>${e.basis.map(([name, url]) => `<li>${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : esc(name)}</li>`).join('')}</ul><p class="trial">검토 전인 풀이입니다.</p></section></main>`,
  };
}
