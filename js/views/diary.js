// 다이어리: 모은 메모를 내 모양으로 꾸미고 파일로 내보낸다. 꾸미는 화면이 곧 완성된 모습이다
import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { dateLabel, dayKey } from '../core/day.js';
import { ALIGNS, diaryText, fileName, FONTS, FRAMES, gather, GRIDS, hasScripture, lay, LOOK, PAPERS, piece, PIECES_MAX, SETS, SIZES, SOURCE, spotsNeeded, STICKERS_MAX, TINTS, TITLE_MAX, titleOf } from '../core/diary.js';
import { newId } from '../core/events.js';
import { isNote, parsePassage, parseRef } from '../core/passages.js';
import { lockedCount, stickerOf, stickersFor } from '../stickers.js';
import { ask, askText, download, esc, icon, toast } from '../ui/dom.js';
import { openMemo } from '../ui/memo.js';
import { layPages } from '../ui/pages.js';
import { pickMemos, pickVerses, writeText } from '../ui/pick.js';
import { diaryDocx } from '../ui/diary-docx.js';
import { notesTabs } from './parts.js';

/** 손글씨 글꼴은 다이어리를 열 때만 받는다. 한 번 받으면 서비스 워커가 저장한다 */
function loadFonts() {
  if (document.getElementById('diary-fonts')) return;
  document.head.append(Object.assign(document.createElement('link'), { id: 'diary-fonts', rel: 'stylesheet', crossOrigin: 'anonymous', href: 'https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&family=Nanum+Pen+Script&display=swap' }));
}

const paperStyle = (look) => {
  const [, ground, ink, rule, soft] = PAPERS[look.paper];
  return `--sheet:${ground};--sheet-ink:${ink};--rule:${rule};--sheet-soft:${soft};${tintStyle(look.tint, look.paper)}`;
};
const tintStyle = (tint, paper) => {
  const [, deep, pale] = TINTS[tint];
  return `--deep:${deep};--pale:${pale};--mark:${paper === 'night' ? pale : deep}`;
};
const stickerImg = (s, attrs = '') => {
  const def = stickerOf(s.s);
  return def ? `<img src="${esc(def.src)}" alt="${esc(def.name)}" draggable="false" style="left:${s.x}%;top:${s.y}%;width:${s.w}%;rotate:${s.r}deg"${attrs}>` : '';
};

export const saveDiary = ({ id, look, pieces, made, ts = 0 }) => store.append('diary', structuredClone({ diary: id, look, pieces, made }), ts); // 꾸미는 중인 것과 저장한 것을 떼어 놓는다
/** 새 다이어리를 만들고 그 id를 돌려준다 */
export function makeDiary(title, pieces = []) {
  const id = newId();
  saveDiary({ id, look: { ...LOOK }, pieces: [piece(newId(), 'title', { text: title.trim().slice(0, TITLE_MAX) || '나의 말씀 다이어리' }), ...pieces.slice(0, PIECES_MAX - 1)], made: dayKey() });
  return id;
}

export const diary = (ctx, id, state) => {
  loadFonts();
  const found = id && state.diaries.get(id);
  return found ? editor(ctx, found, state) : shelf(ctx, state);
};

function shelf(ctx, state) {
  const all = [...state.diaries.values()].sort((a, b) => b.ts - a.ts);
  const cover = (d) => {
    const n = d.pieces.filter((b) => b.kind === 'memo' && state.memos.has(b.memo)).length;
    return `<li><a class="cover" href="#/notes/diary/${d.id}" style="${paperStyle(d.look)}"><span class="cover-label f-${d.look.font}">${esc(titleOf(d))}<span class="stickers">${d.pieces[0].stickers.map((s) => stickerImg(s)).join('')}</span></span></a>
      <small>메모 ${n}개, ${dateLabel(d.day, state.today)}</small></li>`;
  };
  return {
    tab: 'notes',
    title: '다이어리',
    html: `<main class="page notes"><h1>노트</h1>${notesTabs(state, 'notes/diary')}
      ${all.length ? `<ul class="shelf">${all.map(cover).join('')}</ul>` : '<p class="note">모아 둔 메모를 골라 한 권으로 엮고, 종이와 글씨와 스티커로 꾸미는 곳이에요. 다 꾸미면 PDF나 워드 파일로 내보낼 수 있어요.</p>'}
      <button class="btn" data-act="create">${all.length ? '새 다이어리 만들기' : '첫 다이어리 만들기'}</button></main>`,
    act: {
      async create() {
        const title = await askText({ title: '새 다이어리', label: '제목', value: '', max: TITLE_MAX, yes: '만들기', no: '그만두기' });
        if (title !== null) ctx.go(`notes/diary/${makeDiary(title)}`);
      },
    },
  };
}

const TOOL = { head: '<path d="M6 5v14M18 5v14M6 12h12"/>', doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>', split: '<path d="M6 3v5h12V3M6 21v-5h12v5M3 12h2M9 12h2M13 12h2M19 12h2"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>', add: '<path d="M12 5v14M5 12h14"/>', look: '<path d="M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h2a4 4 0 0 0 4-4c0-5-4-8-9-8z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="7.500" r="1"/><circle cx="16" cy="10" r="1"/>', file: '<path d="M12 4v11M8 11l4 4 4-4M5 19h14"/>', frame: '<path d="M4 6h16v10l-4 4H4z"/><path d="M20 16h-4v4"/>', stick: '<path d="M12 3a9 9 0 1 0 9 9c-5 0-9-4-9-9z"/><path d="M12 3c5 1 8 4 9 9"/>', small: '<path d="M5 12h14"/>', left: '<path d="M5 12a7 7 0 1 1 2 5"/><path d="M4 7v5h5"/>', right: '<path d="M19 12a7 7 0 1 0-2 5"/><path d="M20 7v5h-5"/>', undo: '<path d="M4 9h10a5 5 0 0 1 0 10H8"/><path d="M8 5L4 9l4 4"/>' };
const glyph = (name) => (TOOL[name] ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${TOOL[name]}</svg>` : icon(name));
const AS = { title: 'h1', head: 'h2' };

async function editor(ctx, first, state) {
  const { index } = ctx;
  let book = structuredClone(first);
  let memos = state.memos;
  let sel = null; // 고른 조각 id
  let stk = -1; // 고른 스티커 번호
  let panel = null;
  const past = []; // 되돌리기. 화면을 떠나면 사라진다
  const verses = new Map();

  const at = () => book.pieces.findIndex((b) => b.id === sel);
  const cur = () => book.pieces[at()];
  async function loadVerses() {
    await Promise.all(spotsNeeded(book, memos).filter((s) => !verses.has(s)).map(async (s) => {
      const p = parsePassage(s) ?? parseRef(s);
      const chapter = (await loadBook(p.book))[p.chapter - 1] ?? [];
      verses.set(s, chapter.slice((p.start ?? p.verse) - 1, p.end ?? p.verse).map((t) => (isNote(t) ? '' : t)));
    }));
  }
  await loadVerses();
  const laid = () => lay(index, book, memos, (s) => verses.get(s) ?? ['']);

  /* 종이 */
  const show = (b) => {
    const on = b.id === sel;
    const name = b.kind === 'break' ? '쪽 나누기' : b.parts.at(-1).text.slice(0, 20);
    return `<section class="piece k-${b.kind} f-${b.frame} al-${b.align}${on ? ' on' : ''}" data-act="select" data-id="${b.id}" style="${tintStyle(b.tint, book.look.paper)}">
      <button class="piece-key" data-act="select" data-id="${b.id}" aria-pressed="${on}">${esc(name)} 고르기</button>
      <div class="slip">${b.kind === 'break' ? '<p class="p-break">여기서 쪽을 나눠요</p>' : b.parts.map((p) => `<${AS[p.as] ?? 'p'} class="p-${p.as}">${esc(p.text)}</${AS[p.as] ?? 'p'}>`).join('')}</div>
      <div class="stickers">${b.stickers.map((s, i) => stickerImg(s, ` role="button" tabindex="0" data-act="sticker" data-id="${b.id}" data-i="${i}"${on && i === stk ? ' class="on"' : ''}`)).join('')}</div></section>`;
  };
  const sheet = () => {
    const all = laid();
    return `<article class="diary f-${book.look.font} s-${book.look.size} g-${book.look.grid}" style="${paperStyle(book.look)}">${all.map(show).join('')}
      ${all.length === 1 ? `<div class="invite"><p>${memos.size ? '이제 넣을 메모를 골라 보세요.' : '아직 쓴 메모가 없어요. 구절이나 글부터 넣어 보세요.'}</p>${memos.size ? '<button class="btn" data-act="memos">메모 고르기</button>' : '<button class="btn" data-act="verses">구절 넣기</button>'}</div>` : ''}
      ${hasScripture(all) ? `<p class="diary-source">${SOURCE}</p>` : ''}</article>`;
  };

  /* 아래 도구 */
  const tool = (act, ic, label, more = '') => `<button data-act="${act}"${more}>${glyph(ic)}<span>${label}</span></button>`;
  const opener = (name, ic, label) => tool('panel', ic, label, ` data-panel="${name}" aria-expanded="${panel === name}"`);
  const choice = (act, key, names, now, label, style = () => '') => `<fieldset><legend>${label}</legend><div class="chips">${Object.entries(names).map(([k, n]) => `<button class="chip${key === 'font' ? ` f-${k}` : ''}" data-act="${act}" data-key="${key}" data-value="${k}" aria-pressed="${k === now}"${style(k)}>${Array.isArray(n) ? n[0] : n}</button>`).join('')}</div></fieldset>`;
  const dots = (act, key, set, now, label, color) => `<fieldset><legend>${label}</legend><div class="swatches">${Object.entries(set).map(([k, n]) => `<button data-act="${act}" data-key="${key}" data-value="${k}" aria-pressed="${k === now}"><i style="background:${n[color]}"></i><span>${n[0]}</span></button>`).join('')}</div></fieldset>`;
  const PANELS = {
    add: () => `<div class="panel-list">${tool('memos', 'note', '메모 고르기')}${tool('verses', 'bible', '구절')}${tool('text', 'add', '글 쓰기')}${tool('heading', 'head', '소제목')}${tool('split', 'split', '쪽 나누기')}</div>`,
    look: () => {
      const l = book.look;
      return `<fieldset><legend>한 번에 바꾸기</legend><div class="sets">${Object.entries(SETS).map(([k, [name, s]]) => `<button data-act="set" data-value="${k}" aria-pressed="${Object.entries(s).every(([a, b]) => l[a] === b)}"><span class="mini g-${s.grid} f-${s.font}" style="${paperStyle(s)}"><b>가나</b></span><span>${name}</span></button>`).join('')}</div></fieldset>
        ${dots('look', 'paper', PAPERS, l.paper, '종이 색', 1)}${dots('look', 'tint', TINTS, l.tint, '꾸밈 색', 2)}
        ${choice('look', 'font', FONTS, l.font, '글씨체')}${choice('look', 'size', SIZES, l.size, '글씨 크기')}${choice('look', 'grid', GRIDS, l.grid, '종이 무늬')}${choice('look', 'frame', FRAMES, l.frame, '메모 모양')}
        <fieldset><legend>메모에 함께 보일 것</legend><div class="chips">${[['date', '쓴 날짜'], ['spot', '붙인 구절'], ['verse', '구절 본문']].map(([k, n]) => `<button class="chip" data-act="toggle" data-key="${k}" aria-pressed="${l[k]}">${n}</button>`).join('')}</div></fieldset>`;
    },
    frame: () => {
      const b = laid().find((x) => x.id === sel);
      return `${choice('dress', 'frame', FRAMES, b.frame, '이 조각의 모양')}${dots('dress', 'tint', TINTS, b.tint, '색', 2)}${choice('dress', 'align', ALIGNS, b.align, '글 자리')}`;
    },
    stick: () => {
      const locked = lockedCount(state);
      return `<div class="tray">${stickersFor(state).map((s) => `<button data-act="stickon" data-value="${s.id}" aria-label="${esc(s.name)} 붙이기"><img src="${esc(s.src)}" alt=""></button>`).join('')}</div>
        <p class="note">${locked ? `성경을 읽어 둥지의 물건을 얻으면 스티커도 늘어나요. 아직 ${locked}개가 남았어요.` : '둥지의 물건을 모두 스티커로 쓸 수 있어요.'}</p>`;
    },
    file: () => `<div class="panel-list wide">${tool('pdf', 'file', '<b>PDF로 저장하거나 인쇄</b><small>꾸민 모습 그대로. 인쇄 창에서 "PDF로 저장"을 고르세요</small>')}${tool('word', 'note', '<b>워드 파일</b><small>워드나 한글에서 더 고칠 때. 글씨체는 비슷한 것으로 바뀌어요</small>')}${tool('plain', 'doc', '<b>글만</b><small>꾸밈 없는 글 파일(.txt)</small>')}</div>`,
  };
  const dock = () => {
    const b = cur();
    let tools;
    if (b && stk >= 0) tools = tool('grow', 'small', '작게', ' data-by="-1"') + tool('grow', 'add', '크게', ' data-by="1"') + tool('turn', 'left', '왼쪽', ' data-by="-15" aria-label="왼쪽으로 돌리기"') + tool('turn', 'right', '오른쪽', ' data-by="15" aria-label="오른쪽으로 돌리기"') + tool('peel', 'trash', '떼기') + tool('none', 'check', '다 했어요');
    else if (b) {
      const i = at();
      const fixed = b.kind === 'title';
      tools = opener('add', 'add', '넣기')
        + (fixed ? '' : tool('move', 'up', '위로', ` data-by="-1"${i <= 1 ? ' disabled' : ''}`) + tool('move', 'down', '아래로', ` data-by="1"${i === book.pieces.length - 1 ? ' disabled' : ''}`))
        + (['title', 'memo', 'text', 'head'].includes(b.kind) ? tool('fix', 'note', '고치기') : '')
        + (b.kind === 'break' ? '' : opener('frame', 'frame', '모양') + opener('stick', 'stick', '스티커'))
        + (fixed ? '' : tool('drop', 'trash', '빼기'));
    } else tools = opener('add', 'add', '넣기') + opener('look', 'look', '꾸미기') + opener('file', 'share', '내보내기');
    const hint = b && stk >= 0 ? '스티커를 끌어서 옮기세요' : !b && !panel && book.pieces.length > 1 ? '조각을 누르면 옮기고 꾸밀 수 있어요' : '';
    return `${panel ? `<div class="panel">${PANELS[panel]()}</div>` : ''}${hint ? `<p class="dock-hint">${hint}</p>` : ''}<div class="tools">${tools}</div>`;
  };

  /* 그리기. 다시 그려도 키보드 자리와 도구 상자의 스크롤을 지킨다 */
  const $ = (id) => document.getElementById(id);
  function draw() {
    if (!$('diary-sheet')) return;
    const f = document.activeElement?.closest?.('.desk [data-act]');
    const key = f && Object.entries(f.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    const y = document.querySelector('.panel')?.scrollTop ?? 0;
    if (sel && !laid().some((b) => b.id === sel)) sel = null;
    if (!cur()?.stickers[stk]) stk = -1;
    if (panel && !(sel ? ['add', 'frame', 'stick'] : ['add', 'look', 'file']).includes(panel)) panel = null;
    $('diary-sheet').innerHTML = sheet();
    $('dock').innerHTML = dock();
    const p = document.querySelector('.panel');
    if (p) p.scrollTop = y;
    document.querySelector('[data-act="undo"]').disabled = !past.length;
    if (key) document.querySelector(`.desk ${key}`)?.focus({ preventScroll: true });
  }
  /** 고른 조각이 도구 상자에 가리지 않게 한다 */
  function reveal() {
    const el = document.querySelector('.piece.on');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const low = $('dock').getBoundingClientRect().top - 16;
    if (r.bottom > low || r.top < 70) scrollBy({ top: r.height > low - 80 ? (r.top < 70 || r.top > low - 80 ? r.top - 80 : 0) : r.bottom > low ? r.bottom - low : r.top - 80, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const snap = () => JSON.stringify([book.look, book.pieces]);
  function save() {
    book.pieces = book.pieces.filter((b) => b.kind !== 'memo' || memos.has(b.memo)); // 지운 메모의 자리를 치운다
    saveDiary(book);
    book.ts = store.state().diaries.get(book.id)?.ts ?? book.ts;
  }
  async function commit(change) {
    const before = snap();
    change();
    if (snap() === before) return draw();
    past.push(before);
    if (past.length > 60) past.shift();
    save();
    try {
      await loadVerses();
    } catch {
      toast('구절 본문을 불러오지 못했어요. 인터넷 연결을 확인하세요');
    }
    draw();
  }
  /** 고른 조각 바로 뒤에, 없으면 맨 끝에 넣는다 */
  async function insert(list) {
    if (!list.length) return;
    const room = PIECES_MAX - book.pieces.length;
    if (list.length > room) toast(`한 권에는 ${PIECES_MAX}조각까지 넣을 수 있어요`);
    if (room <= 0) return;
    const i = at();
    panel = null;
    await commit(() => {
      book.pieces.splice(i < 0 ? book.pieces.length : i + 1, 0, ...list.slice(0, room));
      sel = list.length === 1 ? list[0].id : null;
      stk = -1;
    });
    reveal();
    if (list.length > 1) toast(`${Math.min(list.length, room)}조각을 넣었어요. 위의 화살표로 되돌릴 수 있어요`);
  }
  /** 조각의 글을 창에서 쓴다. 다 지우고 닫으면 조각도 빠진다 */
  function write(id) {
    writeText(book.pieces.find((b) => b.id === id)?.text ?? '', (text) => {
      const i = book.pieces.findIndex((b) => b.id === id);
      if (text.trim()) {
        if (i >= 0) commit(() => { book.pieces[i].text = text; });
        else insert([piece(id, 'text', { text })]);
      } else if (i >= 0) commit(() => book.pieces.splice(i, 1));
    });
  }
  const line = async (title, value) => (await askText({ title, label: '글', value, max: TITLE_MAX, yes: '넣기', no: '그만두기' }))?.trim();
  function sync() {
    const s = store.state();
    const now = s.diaries.get(book.id);
    memos = s.memos;
    if (!now) return ctx.go('notes/diary');
    if (now.ts !== book.ts) book = structuredClone(now);
    loadVerses().then(draw, draw);
  }
  const clampStep = (n, a, b) => Math.round(Math.min(b, Math.max(a, n)) * 10) / 10;

  /* 스티커 끌기 */
  function drag(ev) {
    const img = ev.target.closest('.stickers img.on');
    if (!img || ev.button) return;
    ev.preventDefault();
    const s = cur().stickers[stk];
    const box = img.parentElement.getBoundingClientRect();
    const from = { x: ev.clientX, y: ev.clientY, sx: s.x, sy: s.y };
    let x = s.x;
    let y = s.y;
    img.setPointerCapture(ev.pointerId);
    const move = (e) => {
      x = clampStep(from.sx + ((e.clientX - from.x) / box.width) * 100, 0, 100);
      y = clampStep(from.sy + ((e.clientY - from.y) / box.height) * 100, -50, 150);
      img.style.left = `${x}%`;
      img.style.top = `${y}%`;
    };
    const end = () => {
      img.removeEventListener('pointermove', move);
      commit(() => Object.assign(s, { x, y }));
    };
    img.addEventListener('pointermove', move);
    img.addEventListener('pointerup', end, { once: true });
    img.addEventListener('pointercancel', end, { once: true });
  }

  /* A4 쪽. 인쇄 창이 열릴 때만 있고 화면에는 보이지 않는다 */
  function pages() {
    let box = $('pages');
    if (!box) {
      box = Object.assign(document.createElement('div'), { id: 'pages', ariaHidden: 'true', inert: true });
      document.body.append(box);
    }
    const all = laid();
    [sel, stk] = [null, -1];
    layPages(box, all, { show, cls: `f-${book.look.font} s-${book.look.size} g-${book.look.grid}`, style: paperStyle(book.look), last: hasScripture(all) ? `<p class="diary-source">${SOURCE}</p>` : '' });
    return box;
  }
  const clearPages = () => $('pages')?.remove();

  const none = () => {
    sel = null;
    stk = -1;
    panel = null;
    draw();
  };
  return {
    tab: 'notes',
    title: titleOf(book),
    full: true,
    html: `<main class="desk" data-act="none"><header class="desk-top"><a class="round" href="#/notes/diary" aria-label="다이어리 목록으로">${icon('back')}</a><span></span>
      <button class="round" data-act="undo" aria-label="되돌리기" disabled>${glyph('undo')}</button><button class="round" data-act="burn" aria-label="다이어리 지우기">${icon('trash')}</button></header>
      <div id="diary-sheet">${sheet()}</div><div class="dock" id="dock" data-act="stay">${dock()}</div></main>`,
    mount() {
      $('diary-sheet').addEventListener('pointerdown', drag);
      addEventListener('beforeprint', pages); // 단추 대신 Ctrl+P를 눌러도 같은 결과가 나온다
      addEventListener('afterprint', clearPages);
    },
    leave() {
      removeEventListener('beforeprint', pages);
      removeEventListener('afterprint', clearPages);
      clearPages();
    },
    memoChanged: sync,
    sync,
    key(ev) {
      if (document.querySelector('dialog[open]')) return;
      if (ev.key === 'Escape' && (sel || panel)) return none();
      const el = document.activeElement;
      if (!el?.matches?.('.stickers img')) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        return el.click();
      }
      const by = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[ev.key];
      if (!by || !el.classList.contains('on')) return;
      ev.preventDefault();
      commit(() => {
        const s = cur().stickers[stk];
        s.x = clampStep(s.x + by[0], 0, 100);
        s.y = clampStep(s.y + by[1], -50, 150);
      });
    },
    act: {
      none,
      stay() {},
      undo() {
        if (!past.length) return;
        [book.look, book.pieces] = JSON.parse(past.pop());
        save();
        loadVerses().then(draw, draw);
      },
      async burn() {
        if (!(await ask({ title: `"${titleOf(book)}" 다이어리를 지울까요?`, body: '꾸민 것과 여기에 바로 쓴 글이 사라지고 되살릴 수 없습니다. 메모는 노트에 그대로 남습니다.', yes: '지우기', no: '그대로 두기' }))) return;
        store.append('undiary', { diary: book.id }, book.ts);
        ctx.go('notes/diary');
      },
      select(el) {
        if (!getSelection().isCollapsed) return;
        const same = sel === el.dataset.id && stk < 0;
        sel = same ? null : el.dataset.id;
        stk = -1;
        panel = null;
        draw();
        reveal();
      },
      sticker(el) {
        sel = el.dataset.id;
        stk = Number(el.dataset.i);
        panel = null;
        draw();
      },
      panel(el) {
        panel = panel === el.dataset.panel ? null : el.dataset.panel;
        draw();
        reveal();
      },
      /* 넣기 */
      memos: () => pickMemos(index, { memos, today: state.today }, new Set(book.pieces.filter((b) => b.kind === 'memo').map((b) => b.memo)), (list, how) => insert(gather(index, list, { ...how, newId }))),
      verses: () => pickVerses(index, state, (spots) => insert(spots.map((spot) => piece(newId(), 'verse', { spot })))),
      text: () => write(newId()),
      async heading() {
        const text = await line('소제목 넣기', '');
        if (text) insert([piece(newId(), 'head', { text })]);
      },
      split: () => insert([piece(newId(), 'break')]),
      /* 조각 */
      move(el) {
        const i = at();
        const to = i + Number(el.dataset.by);
        if (to < 1 || to >= book.pieces.length) return;
        commit(() => book.pieces.splice(to, 0, ...book.pieces.splice(i, 1))).then(reveal);
      },
      async fix() {
        const b = cur();
        if (b.kind === 'memo') return openMemo(index, { id: b.memo });
        if (b.kind === 'text') return write(b.id);
        const text = await line(b.kind === 'title' ? '제목 고치기' : '소제목 고치기', b.text);
        const now = book.pieces.find((x) => x.id === b.id);
        if (text && now) commit(() => { now.text = text; });
      },
      drop: () => commit(() => book.pieces.splice(at(), 1)).then(() => toast('조각을 뺐어요. 위의 화살표로 되돌릴 수 있어요')),
      dress: (el) => commit(() => { cur()[el.dataset.key] = el.dataset.value; }),
      /* 다이어리 전체 */
      look: (el) => commit(() => { book.look[el.dataset.key] = el.dataset.value; }),
      toggle: (el) => commit(() => { book.look[el.dataset.key] = !book.look[el.dataset.key]; }),
      set: (el) => commit(() => Object.assign(book.look, SETS[el.dataset.value][1])),
      /* 스티커 */
      stickon(el) {
        const b = cur();
        if (b.stickers.length >= STICKERS_MAX) return toast(`스티커는 조각 하나에 ${STICKERS_MAX}개까지 붙일 수 있어요`);
        const n = b.stickers.length;
        commit(() => {
          b.stickers.push({ s: el.dataset.value, x: [88, 12, 50][n % 3], y: 10, w: stickerOf(el.dataset.value).w, r: [8, -8, 0][n % 3] });
          stk = n;
          panel = null;
        }).then(reveal);
      },
      grow: (el) => commit(() => { const s = cur().stickers[stk]; s.w = clampStep(s.w * (Number(el.dataset.by) > 0 ? 1.2 : 1 / 1.2), 5, 90); }),
      turn: (el) => commit(() => { const s = cur().stickers[stk]; s.r = ((s.r + Number(el.dataset.by) + 540) % 360) - 180; }),
      peel: () => commit(() => cur().stickers.splice(stk, 1)),
      /* 내보내기 */
      async pdf() {
        none();
        await Promise.all([...pages().querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
        await document.fonts.ready; // 글꼴이 와야 줄 수가 맞는다
        const title = document.title;
        document.title = fileName(titleOf(book)); // 저장할 파일 이름이 된다
        print();
        document.title = title;
      },
      async word() {
        try {
          const boxes = new Map([...pages().querySelectorAll('.piece')].reverse().map((el) => [el.dataset.id, el.clientHeight / el.clientWidth]));
          clearPages();
          draw();
          download(`${fileName(titleOf(book))}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', await diaryDocx(titleOf(book), book.look, laid(), boxes));
          toast('워드 파일로 내보냈어요');
        } catch (err) {
          console.error(err);
          toast('워드 파일을 만들지 못했어요. 인터넷 연결을 확인하고 다시 해 보세요');
        }
      },
      plain() {
        download(`${fileName(titleOf(book))}.txt`, 'text/plain;charset=utf-8', `\ufeff${diaryText(laid())}`);
        toast('글 파일로 내보냈어요');
      },
    },
  };
}
