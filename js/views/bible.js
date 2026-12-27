import { bookProgress, isPassageDone } from '../core/progress.js';
import { passageId, passageLabel } from '../core/passages.js';
import { BOOK_ABOUT } from '../courses.js';
import { esc, icon } from '../ui/dom.js';
import { bibleSwitch } from './parts.js';

const PARTS = [['구약', 0, 39], ['신약', 39, 66]];

export function bible(ctx, [id], state) {
  const { index } = ctx;
  const book = /^\d+$/.test(id ?? '') ? index[Number(id) - 1] : null;
  if (book) return bookView(index, book, state);
  return {
    tab: 'bible',
    title: '성경',
    html: `<main class="page"><h1>성경</h1>${bibleSwitch('bible')}<p>어디든 바로 펴서 읽을 수 있어요. 읽은 만큼 채워집니다.</p>
      ${PARTS.map(([name, from, to]) => `<h2>${name}</h2><ul class="books">${index.slice(from, to).map((b) => {
        const { read, total, ratio } = bookProgress(state, b);
        return `<li><a href="#/bible/${b.id}" class="${ratio === 1 ? 'full-read' : ''}" style="--r:${ratio * 100}%"><span>${esc(b.name)}</span><small>${ratio === 1 ? '다 읽음' : read ? `${Math.max(1, Math.floor(ratio * 100))}%` : `${b.chapters.length}${b.id === 19 ? '편' : '장'}`}</small><span class="sr">${total}절 중 ${read}절 읽음</span></a></li>`;
      }).join('')}</ul>`).join('')}
      <p class="source">본문: 성경전서 개역한글판 (대한성서공회, 1961). 저작재산권 보호 기간이 끝난 번역이며 본문을 고치지 않고 실었습니다.</p></main>`,
  };
}

function bookView(index, book, state) {
  const { read, total } = bookProgress(state, book);
  return {
    tab: 'bible',
    title: book.name,
    html: `<main class="page"><a class="textlink back" href="#/bible">${icon('back')}성경 목록</a><h1>${esc(book.name)}</h1><p>${esc(BOOK_ABOUT[book.id - 1])}</p>
      <div class="bar" role="progressbar" aria-label="${esc(book.name)} 읽은 정도" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${read}"><i style="width:${(read / total) * 100}%"></i></div><p class="bar-text">${total}절 가운데 ${read}절을 읽었어요</p>
      <ol class="chapters">${book.chapters.map(([, parts], i) => `<li>${parts.map(([s, e]) => {
        const id = passageId(book.id, i + 1, s, e);
        const done = isPassageDone(state, id);
        return `<a class="chapter${done ? ' done' : ''}" href="#/read/${id}">${done ? icon('check') : ''}${esc(passageLabel(index, id, { short: true }))}${done ? '<span class="sr"> 읽음</span>' : ''}</a>`;
      }).join('')}</li>`).join('')}</ol></main>`,
  };
}
