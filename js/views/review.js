// 복습: 담은 구절을 떠올려 본 뒤 펼쳐 확인한다
import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { ART } from '../art.js';
import { outfit } from '../core/items.js';
import { parseRef, refLabel } from '../core/passages.js';
import { diffDays } from '../core/day.js';
import { esc, icon } from '../ui/dom.js';
import { bird } from '../ui/scene.js';
import { originalButton } from '../ui/sheet.js';
import { trek, trekTo } from '../ui/trek.js';
import { chime } from '../ui/sound.js';

const PER_SESSION = 8;

export async function review(ctx, [mode], state) {
  if (mode === 'go' && state.due.length) return session(ctx, state);
  const n = state.due.length;
  const waiting = [...state.cards.values()].filter((c) => c.due && c.due > state.today).map((c) => c.due).sort();
  const body = n
    ? `<h1>다시 만날 구절 ${n}개</h1><p>마음에 담은 구절입니다. 첫머리를 보고 떠올린 뒤 펼쳐 보세요. 기억날수록 더 뜸하게 나옵니다.</p><a class="btn" href="#/review/go">복습 시작</a>`
    : waiting.length
      ? `<h1>오늘 복습은 없어요</h1><p>${waiting.length}개 구절이 기다리고 있고, 가장 가까운 것은 ${diffDays(state.today, waiting[0]) === 1 ? '내일' : `${diffDays(state.today, waiting[0])}일 뒤`}에 돌아옵니다.</p><a class="btn" href="#/">길로 가기</a>`
      : `<h1>아직 복습할 구절이 없어요</h1><p>본문을 읽고 마음에 남은 구절을 담으면 다음 날 여기로 옵니다.</p><a class="btn" href="#/">길로 가기</a>`;
  return { tab: 'review', title: '복습', html: `<main class="page narrow empty">${bird(n ? 'awake' : 'sleep', outfit(state, ART))}${body}</main>` };
}

async function session(ctx, state) {
  const cards = [];
  for (const ref of state.due.slice(0, PER_SESSION)) {
    const r = parseRef(ref);
    const text = (await loadBook(r.book))[r.chapter - 1]?.[r.verse - 1];
    if (text) cards.push({ ref, text, note: state.kept.get(ref)?.note ?? '' });
  }
  const worn = outfit(state, ART);
  let at = 0;
  let remembered = 0;
  const foot = (html) => `<footer class="foot"><div class="foot-in">${html}</div></footer>`;

  function step({ open = false } = {}) {
    if (at >= cards.length) {
      const left = store.state().due.length;
      chime.done();
      return ctx.paint(`<main class="page narrow empty">${bird('happy', worn, 'cheer')}<h1 tabindex="-1">복습을 마쳤어요</h1><p>${cards.length}개 가운데 ${remembered}개를 기억했어요.</p>
        ${left ? `<a class="btn" href="#/review">남은 ${left}개 보기</a><a class="btn quiet" href="#/">길로 가기</a>` : '<a class="btn" href="#/">길로 가기</a>'}</main>`);
    }
    const { ref, text, note } = cards[at];
    const root = document.getElementById('stage');
    const words = text.split(' ');
    const hint = words.slice(0, words.length > 6 ? 3 : 1).join(' ');
    root.innerHTML = `<section class="recall"><h1 tabindex="-1">${esc(refLabel(ctx.index, ref))}</h1>
      <p class="scripture${open ? ' verses' : ''}">${open ? esc(text) : `${esc(hint)}…`}</p>${note ? `<p class="my-note">${esc(note)}</p>` : ''}${open ? originalButton(ref) : ''}</section>
      ${foot(open ? '<div class="pair"><button class="btn quiet" data-act="answer" data-ok="0">가물가물해요</button><button class="btn" data-act="answer" data-ok="1">기억나요</button></div>' : '<button class="btn" data-act="open">펼쳐 보기</button>')}`;
    scrollTo(0, 0);
    root.querySelector('h1').focus({ preventScroll: true });
  }

  return {
    full: true,
    title: '복습',
    html: `<div class="lesson"><header class="lesson-head"><a class="round" href="#/review" aria-label="복습 닫기">${icon('close')}</a>${trek(cards.length, worn, '복습 진행')}</header><main id="stage"></main></div>`,
    mount: () => step(),
    act: {
      open: () => step({ open: true }),
      answer(el) {
        const ok = el.dataset.ok === '1';
        store.append('review', { ref: cards[at].ref, ok });
        if (ok) remembered++;
        trekTo(++at);
        chime.step();
        step();
      },
    },
  };
}
