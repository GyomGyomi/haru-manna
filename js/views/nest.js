// 둥지: 읽으며 얻은 물건을 참새에게 입히는 화면
import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { ART } from '../art.js';
import { ITEMS, SLOTS, isOwned, itemOf, outfit, ownedItems } from '../core/items.js';
import { daylight } from '../core/progress.js';
import { parseRef, passageId, passageLabel, refLabel } from '../core/passages.js';
import { esc, icon } from '../ui/dom.js';
import { scene } from '../ui/scene.js';
import { chime } from '../ui/sound.js';

const shown = ITEMS.filter((i) => ART[i.id]);

/** 물건의 구절이 들어 있는 본문 */
function passageOf(index, item) {
  if (item.how.passage) return item.how.passage;
  const r = parseRef(item.verse);
  const [s, e] = index[r.book - 1].chapters[r.chapter - 1][1].find(([a, b]) => a <= r.verse && r.verse <= b);
  return passageId(r.book, r.chapter, s, e);
}

export function howText(index, item, state) {
  const { streak, passage } = item.how;
  if (isOwned(state, item)) return streak ? (streak === 1 ? '첫 본문을 읽고 얻었어요' : `${streak}일 연속으로 읽고 얻었어요`) : `${passageLabel(index, passage)}에서 얻었어요`;
  if (streak === 1) return '첫 본문을 읽으면 얻어요';
  return streak ? `${streak}일 연속으로 읽으면 얻어요. 가장 길었던 연속은 ${state.best}일이에요` : `${passageLabel(index, passage)}을 읽으면 얻어요`;
}

export async function nest(ctx, [id], first) {
  const { index } = ctx;
  let state = first;
  let picked = shown.find((i) => i.id === id) ?? null;
  let slot = picked?.slot ?? 'head';
  let ticket = 0;

  const sky = () => scene(daylight(state), state.todayCount ? 'happy' : 'awake', outfit(state, ART));
  const tile = (item) => {
    const has = isOwned(state, item);
    const on = state.worn[item.slot] === item.id && has;
    return `<li><button class="item${has ? '' : ' locked'}${picked === item ? ' picked' : ''}" data-act="pick" data-id="${item.id}" aria-pressed="${on}">
      <span class="item-art"><img src="${ART[item.id].src}" alt="">${on ? `<span class="wafer worn">${icon('check')}</span>` : ''}</span><span>${item.name}</span>${has ? '' : '<span class="sr">아직 없음</span>'}</button></li>`;
  };
  const shelf = () => `<div class="slots" role="group" aria-label="꾸미는 자리">${SLOTS.map(([key, name]) => {
    const all = shown.filter((i) => i.slot === key);
    return `<button data-act="slot" data-slot="${key}" aria-pressed="${key === slot}">${name}<small>${all.filter((i) => isOwned(state, i)).length}/${all.length}</small></button>`;
  }).join('')}</div><ul class="items">${shown.filter((i) => i.slot === slot).map(tile).join('')}</ul>`;

  const detail = async () => {
    if (!picked) return `<p class="note">${ownedItems(state).length ? '물건을 누르면 바로 입고, 다시 누르면 벗어요.' : '본문을 읽으면 그 이야기의 물건을 얻어요.'}</p>`;
    const r = parseRef(picked.verse);
    const text = (await loadBook(r.book))[r.chapter - 1][r.verse - 1];
    return `<h2>${picked.name}</h2><p class="note">${esc(howText(index, picked, state))}</p>
      <blockquote><p class="scripture">${esc(text)}</p><footer>${esc(refLabel(index, picked.verse))}</footer></blockquote>
      <a class="btn quiet" href="#/read/${passageOf(index, picked)}">${isOwned(state, picked) && picked.how.passage ? '이 본문 다시 읽기' : '이 본문 읽기'}</a>`;
  };

  async function draw({ focus } = {}) {
    const mine = ++ticket;
    document.getElementById('nest-shelf').innerHTML = shelf();
    if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
    let html;
    try {
      html = await detail();
    } catch {
      html = '<p class="note">구절을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 누르세요.</p>';
    }
    const box = document.getElementById('nest-detail');
    if (mine === ticket && box) box.innerHTML = html;
  }

  return {
    tab: '',
    title: '둥지',
    html: `<main class="nest"><header class="sky ${daylight(state) > 0.6 ? 'is-day' : ''}"><div id="nest-sky">${sky()}</div>
        <a class="round sky-back" href="#/" aria-label="길로 돌아가기">${icon('back')}</a></header>
      <div class="page"><div class="nest-head"><h1>둥지</h1><p>물건 ${shown.length}개 가운데 ${ownedItems(state).filter((i) => shown.includes(i)).length}개를 얻었어요</p></div>
        <section id="nest-shelf">${shelf()}</section><section id="nest-detail" aria-live="polite">${await detail()}</section></div></main>`,
    act: {
      slot(el) {
        slot = el.dataset.slot;
        picked = null;
        draw({ focus: `[data-slot="${slot}"]` });
      },
      pick(el) {
        const item = itemOf(el.dataset.id);
        picked = item;
        if (isOwned(state, item)) {
          const off = state.worn[item.slot] === item.id;
          store.append('wear', { slot: item.slot, item: off ? null : item.id });
          state = store.state();
          document.getElementById('nest-sky').innerHTML = sky();
          if (!off) {
            chime.step();
            document.querySelector('.nest .body').classList.add('pop');
          }
        }
        draw({ focus: `[data-id="${item.id}"]` });
      },
    },
  };
}
