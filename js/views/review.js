import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { parseRef, wordPool } from '../core/passages.js';
import { buildReview, seededRandom } from '../core/quiz.js';
import { diffDays } from '../core/day.js';
import { icon } from '../ui/dom.js';
import { quail } from '../ui/scene.js';
import { exercise } from './exercise.js';

const PER_SESSION = 8;

export async function review(ctx, [mode], state) {
  if (mode === 'go' && state.due.length) return session(ctx, state);
  const n = state.due.length;
  const waiting = [...state.cards.values()].filter((c) => c.due && c.due > state.today).map((c) => c.due).sort();
  const body = n
    ? `<h1>다시 만날 구절 ${n}개</h1><p>놓쳤던 구절과 마음에 담은 구절입니다. 맞힐수록 더 뜸하게 나옵니다.</p><a class="btn" href="#/review/go">복습 시작</a>`
    : waiting.length
      ? `<h1>오늘 복습은 없어요</h1><p>${waiting.length}개 구절이 기다리고 있고, 가장 가까운 것은 ${diffDays(state.today, waiting[0]) === 1 ? '내일' : `${diffDays(state.today, waiting[0])}일 뒤`}에 돌아옵니다.</p><a class="btn" href="#/">길로 가기</a>`
      : `<h1>아직 복습할 구절이 없어요</h1><p>본문을 읽고 구절을 담거나 문제를 놓치면 다음 날 여기로 옵니다.</p><a class="btn" href="#/">길로 가기</a>`;
  return { tab: 'review', title: '복습', html: `<main class="page narrow empty">${quail(n ? 'awake' : 'sleep', 'big')}${body}</main>` };
}

async function session(ctx, state) {
  const refs = state.due.slice(0, PER_SESSION);
  const items = [];
  for (const ref of refs) {
    const r = parseRef(ref);
    const book = await loadBook(r.book);
    const text = book[r.chapter - 1]?.[r.verse - 1];
    if (!text) continue;
    items.push({ q: buildReview({ ref, text, pool: wordPool(book, r.chapter), box: state.cards.get(ref).box, rand: seededRandom(`${ref}/${Date.now()}`) }), retry: false });
  }
  const total = items.length;
  const queue = [...items];
  let solved = 0;
  let firstTry = 0;
  let onKey = null;
  let root;

  function step() {
    scrollTo(0, 0);
    if (!queue.length) {
      onKey = null;
      const left = store.state().due.length;
      return ctx.paint(`<main class="page narrow empty">${quail('happy', 'big')}<h1 tabindex="-1">복습을 마쳤어요</h1><p>${total}개 가운데 ${firstTry}개를 한 번에 떠올렸어요.</p>
        ${left ? `<a class="btn" href="#/review">남은 ${left}개 보기</a><a class="btn quiet" href="#/">길로 가기</a>` : '<a class="btn" href="#/">길로 가기</a>'}</main>`);
    }
    const { q, retry } = queue.shift();
    const ui = exercise(root, q, ctx.index, {
      retry,
      onDone(ok) {
        if (!retry) store.append('review', { ref: q.ref, ok });
        if (ok) {
          solved++;
          if (!retry) firstTry++;
        } else queue.push({ q, retry: true });
        document.getElementById('fill').style.width = `${(solved / total) * 100}%`;
        step();
      },
    });
    onKey = ui.key;
  }

  return {
    full: true,
    title: '복습',
    html: `<div class="lesson"><header class="lesson-head"><a class="round" href="#/review" aria-label="복습 닫기">${icon('close')}</a><div class="bar" aria-hidden="true"><i id="fill"></i></div></header><main id="stage"></main></div>`,
    mount: () => {
      root = document.getElementById('stage');
      step();
    },
    key: (ev) => onKey?.(ev),
  };
}
