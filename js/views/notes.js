// 노트: 메모와 담은 구절을 모아 보고 정리한다. 다이어리는 diary.js
import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { dateLabel } from '../core/day.js';
import { gather } from '../core/diary.js';
import { newId } from '../core/events.js';
import { cleanTag, findMemos, memosText, spotIn, spotLabel, TAG_MAX, tagCounts } from '../core/memos.js';
import { parseRef, refLabel } from '../core/passages.js';
import { ask, askText, download, esc, icon, shareText, toast } from '../ui/dom.js';
import { originalButton } from '../ui/sheet.js';
import { diary, makeDiary } from './diary.js';
import { notesTabs as tabs } from './parts.js';

const look = { q: '', tag: '', sort: 'new' }; // 메모를 열었다 닫아도 보던 목록이 그대로 있게 한다
const NONE = ' '; // '묶음 없음' 단추. 빈칸은 묶음 이름이 될 수 없다

export function notes(ctx, [section, id], state) {
  if (section === 'diary') return diary(ctx, id, state);
  return section === 'kept' ? keptView(ctx, state) : memoView(ctx, state);
}

function memoView(ctx, state) {
  const { index } = ctx;
  const all = [...state.memos.values()];
  const tags = tagCounts(all);
  const loose = all.filter((m) => !m.tags.length).length;
  if ((look.tag === null && !loose) || (look.tag && !tags.some(([t]) => t === look.tag))) look.tag = '';

  const card = (m) => {
    const spots = m.spots.filter((s) => spotIn(index, s)).map((s) => spotLabel(index, s));
    return `<li><button class="memo-card" data-act="memo" data-id="${m.id}">${m.pin ? `<span class="pinned">${icon('pin')}<span class="sr">고정함</span></span>` : ''}
      ${spots.length ? `<strong>${esc(spots[0])}${spots.length > 1 ? ` 외 ${spots.length - 1}곳` : ''}</strong>` : ''}<span class="memo-text">${esc(m.text.trim())}</span>
      <small><span>${dateLabel(m.day, state.today)}</span>${m.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</small></button></li>`;
  };
  const list = () => {
    const hits = findMemos(index, all, look);
    return hits.length ? `<ul class="memos">${hits.map(card).join('')}</ul>` : `<p class="note">${look.q.trim() ? `"${esc(look.q.trim())}" 말이 들어 있는 메모가 없어요.` : '이 묶음에는 메모가 없어요.'}</p>`;
  };
  const chip = (value, name, n) => `<button class="chip" data-act="filter" data-tag="${esc(value ?? NONE)}" aria-pressed="${look.tag === value}">${esc(name)} <small>${n}</small></button>`;
  const redraw = () => { document.getElementById('memos').innerHTML = list(); };
  const retag = (tag, change) => store.appendAll(all.filter((m) => m.tags.includes(tag)).map(({ id, text, spots, tags: t, pin, made, ts }) => ['memo', { memo: id, text, spots, tags: change(t), pin, made }, ts]));

  const full = `<button class="btn" data-act="memo" data-tag="${esc(look.tag ?? '')}">${look.tag ? `"${esc(look.tag)}"에 새 메모` : '새 메모'}</button>
      <label class="find"><span class="sr">메모에서 찾기</span><input type="search" id="find" placeholder="글, 구절, 묶음으로 찾기" autocomplete="off" value="${esc(look.q)}"></label>
      ${tags.length ? `<div class="chips" role="group" aria-label="묶음">${chip('', '전체', all.length)}${tags.map(([t, n]) => chip(t, t, n)).join('')}${loose ? chip(null, '묶음 없음', loose) : ''}</div>` : ''}
      <div class="memo-bar"><label>순서 <select data-change="sort">${[['new', '최근에 쓴 것부터'], ['bible', '성경 순서']].map(([v, t]) => `<option value="${v}"${look.sort === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        ${look.tag ? '<button class="textlink" data-act="rename">묶음 이름 바꾸기</button><button class="textlink" data-act="untag">묶음 없애기</button>' : ''}</div>
      <div id="memos" aria-live="polite">${list()}</div>
      <div class="memo-out"><button class="btn quiet" data-act="bind">보이는 메모로 다이어리 만들기</button><button class="textlink" data-act="export">꾸밈 없이 글 파일로 내보내기</button></div>`;
  const empty = `<p class="note">읽다가 떠오른 생각을 적어 두는 곳이에요. 본문에서 낱말이나 절 번호를 누르면 그 구절에 메모를 붙일 수 있고, 묶음을 만들어 정리할 수 있어요.</p>
      <button class="btn" data-act="memo">첫 메모 쓰기</button>`;

  return {
    tab: 'notes',
    title: '노트',
    html: `<main class="page notes"><h1>노트</h1>${tabs(state, 'notes')}${all.length ? full : empty}</main>`,
    mount: () => document.getElementById('find')?.addEventListener('input', (ev) => {
      look.q = ev.target.value;
      redraw();
    }),
    act: {
      filter(el) {
        look.tag = el.dataset.tag === NONE ? null : el.dataset.tag;
        ctx.refresh();
      },
      sort(el) {
        look.sort = el.value;
        redraw();
      },
      async rename() {
        const tag = look.tag; // 묻는 사이에 다른 묶음을 눌러도 처음 고른 것을 고친다
        const name = cleanTag((await askText({ title: '묶음 이름 바꾸기', label: '새 이름', value: tag, max: TAG_MAX, yes: '바꾸기', no: '그만두기' })) ?? '');
        if (!name || name === tag) return;
        retag(tag, (t) => [...new Set(t.map((x) => (x === tag ? name : x)))]);
        if (look.tag === tag) look.tag = name;
        ctx.refresh();
      },
      async untag() {
        const tag = look.tag;
        if (!(await ask({ title: `"${tag}" 묶음을 없앨까요?`, body: '묶음 이름만 사라지고 메모는 그대로 남습니다.', yes: '묶음 없애기', no: '그대로 두기' }))) return;
        retag(tag, (t) => t.filter((x) => x !== tag));
        if (look.tag === tag) look.tag = '';
        ctx.refresh();
      },
      async bind() {
        const hits = findMemos(index, all, look);
        if (!hits.length) return toast('다이어리에 넣을 메모가 없어요');
        const title = await askText({ title: `메모 ${hits.length}개로 다이어리 만들기`, label: '제목', value: look.tag || '', max: 60, yes: '만들기', no: '그만두기' });
        if (title !== null) ctx.go(`notes/diary/${makeDiary(title, gather(index, hits, { by: look.sort === 'bible' ? 'bible' : 'date', heads: true, newId }))}`);
      },
      export() {
        const hits = findMemos(index, all, look);
        if (!hits.length) return toast('내보낼 메모가 없어요');
        download(`하루만나-노트-${state.today}.txt`, 'text/plain;charset=utf-8', `\ufeff${memosText(index, hits)}`);
        toast(`메모 ${hits.length}개를 파일로 내보냈어요`);
      },
    },
  };
}

async function keptView(ctx, state) {
  const { index } = ctx;
  const kept = [...state.kept].reverse();
  const texts = new Map();
  await Promise.all(kept.map(async ([ref]) => {
    const r = parseRef(ref);
    texts.set(ref, (await loadBook(r.book))[r.chapter - 1]?.[r.verse - 1] ?? '');
  }));
  const item = ([ref, k]) => {
    const label = esc(refLabel(index, ref));
    return `<li><p class="scripture" data-act="verse" data-ref="${ref}">${esc(texts.get(ref))}</p>${k.note ? `<p class="my-note">${esc(k.note)}</p>` : ''}
      <p class="kept-links"><button class="textlink" data-act="memo" data-spot="${ref}">메모 쓰기</button>${originalButton(ref)}</p><div class="kept-foot"><span>${label}</span><button class="round" data-act="share" data-ref="${ref}" aria-label="${label} 나누기">${icon('share')}</button><button class="round" data-act="unkeep" data-ref="${ref}" aria-label="${label} 빼기">${icon('trash')}</button></div></li>`;
  };
  return {
    tab: 'notes',
    title: '담은 구절',
    html: `<main class="page notes"><h1>노트</h1>${tabs(state, 'notes/kept')}${kept.length ? `<ul class="kept">${kept.map(item).join('')}</ul>` : '<p class="note">본문을 읽은 뒤 마음에 남은 구절을 고르면 여기에 모입니다.</p>'}</main>`,
    act: {
      share: (el) => shareText(`${texts.get(el.dataset.ref)}\n${refLabel(index, el.dataset.ref)} (개역한글)`),
      async unkeep(el) {
        if (!(await ask({ title: '이 구절을 뺄까요?', body: '함께 적은 한 줄도 보이지 않게 됩니다. 따로 쓴 메모는 남습니다.', yes: '빼기', no: '그대로 두기' }))) return;
        store.append('unkeep', { ref: el.dataset.ref });
        ctx.refresh();
      },
    },
  };
}
