import { unitsOf, courseOf } from '../courses.js';
import { daylight, isPassageDone } from '../core/progress.js';
import { passageLabel, parsePassage, minutes } from '../core/passages.js';
import { esc, icon, eul } from '../ui/dom.js';
import { scene } from '../ui/scene.js';
import { ART } from '../art.js';
import { ITEMS, outfit, ownedItems } from '../core/items.js';
import { nextPassage, passageTitle, weekRow } from './parts.js';
import { authoredFor } from '../courses.js';

const OFFSETS = [0, 46, 70, 46, 0, -46, -70, -46];
const FUTURE_UNITS = 3;

function status(state) {
  const left = state.goal - state.todayCount;
  if (left <= 0) return ['happy', '오늘 몫을 거뒀어요', '더 읽어도 좋고, 내일 다시 와도 좋아요.'];
  if (state.todayCount) return ['awake', '해가 오르고 있어요', `${left}개 더 읽으면 오늘 목표를 채웁니다.`];
  if (state.streak) return ['sleep', '아직 새벽이에요', `하나만 읽으면 ${state.streak + 1}일째 이어집니다.`];
  if (state.lessons) return ['sleep', '다시 와서 반가워요', '밀린 숙제는 없습니다. 오늘 것 하나면 됩니다.'];
  return ['sleep', '첫 아침을 열어 볼까요', '하나 읽으면 해가 뜹니다.'];
}

function chars(index, id) {
  const p = parsePassage(id);
  return index[p.book - 1].chapters[p.chapter - 1][1].filter(([s, e]) => s <= p.end && e >= p.start)
    .reduce((n, [s, e, c]) => n + (c * (Math.min(e, p.end) - Math.max(s, p.start) + 1)) / (e - s + 1), 0);
}

function path(unit, state, index, next) {
  return `<ol class="path">${unit.passages.map((id, i) => {
    const x = OFFSETS[i % OFFSETS.length];
    const nx = OFFSETS[(i + 1) % OFFSETS.length];
    const done = isPassageDone(state, id);
    const cls = id === next ? 'now' : done ? 'done' : 'later';
    const title = authoredFor(id)?.title;
    const label = passageLabel(index, id, { short: !title && !!unit.book });
    const line = i < unit.passages.length - 1 ? `<svg class="trail" viewBox="0 0 200 40" aria-hidden="true"><path d="M${100 + x} 0C${100 + x} 22 ${100 + nx} 18 ${100 + nx} 40"/></svg>` : '';
    return `<li class="stop ${cls} ${x > 0 ? 'label-left' : 'label-right'}" style="--x:${x}px;--ax:${Math.abs(x)}px"><a href="#/read/${id}"${id === next ? ' aria-current="step"' : ''}>
      <span class="wafer">${done ? icon('check') : ''}</span><span class="stop-label">${title ? `<strong>${esc(title)}</strong>` : ''}<span>${esc(label).replace(/ (\S+절)$/, ' <span class="nb">$1</span>')}</span>${done ? '<span class="sr">읽음</span>' : ''}</span></a>${line}</li>`;
  }).join('')}</ol>`;
}

export function home(ctx, _params, state) {
  const { index } = ctx;
  const units = unitsOf(state.course, index);
  const next = nextPassage(state, index);
  const at = next ? units.findIndex((u) => u.passages.includes(next)) : units.length;
  const [mood, title, sub] = status(state);
  const all = units.reduce((n, u) => n + u.passages.length, 0);
  const done = units.reduce((n, u) => n + u.passages.filter((id) => isPassageDone(state, id)).length, 0);
  const light = daylight(state);
  const doneIn = (u) => u.passages.filter((id) => isPassageDone(state, id)).length;

  const unitBlock = (u, open) => `<details class="unit"${open ? ' open' : ''}><summary><span><strong>${esc(u.title)}</strong>${u.about ? `<small>${esc(u.about)}</small>` : ''}</span>
    <span class="unit-count">${doneIn(u)}/${u.passages.length}</span></summary>${path(u, state, index, next)}</details>`;

  const rest = units.length - at - 1 - FUTURE_UNITS;
  const yesterdayCovered = state.covered.size && [...state.covered].at(-1);
  const coveredNote = yesterdayCovered && !state.todayCount && [...state.readDays.keys()].every((d) => d < yesterdayCovered);

  return {
    tab: '',
    html: `<main class="home">
      <header class="sky ${light > 0.6 ? 'is-day' : ''}">${scene(light, mood, outfit(state, ART))}
        <div class="sky-text"><p class="streak"><strong>${state.streak}</strong>일 연속</p>
        <p class="spare" title="6일 읽을 때마다 하나, 최대 2개. 빠진 날을 자동으로 메웁니다">여분 만나 ${state.spare}개</p></div>
        <div class="sky-foot"><a class="nest-link" href="#/nest">${icon('nest')}둥지 <span>${ownedItems(state).length}/${ITEMS.length}</span></a></div></header>
      <div class="page">
        <section class="today"><h1>${title}</h1><p>${sub}</p>${coveredNote ? '<p class="note">빠진 날은 여분 만나로 메웠어요. 연속 기록은 그대로입니다.</p>' : ''}
        ${next ? `<a class="btn start-btn" href="#/read/${next}"><span>${esc(passageTitle(index, next))}</span><small>${authoredFor(next) ? `${esc(passageLabel(index, next))}, ` : ''}읽는 데 약 ${minutes(chars(index, next))}분</small></a>`
          : `<p class="note">${esc(eul(courseOf(state.course).title))} 끝까지 걸었어요. 기록 탭에서 다음 여정을 골라 보세요.</p><a class="btn" href="#/record/settings">다음 여정 고르기</a>`}
        ${weekRow(state)}</section>
        <section class="course"><div class="course-head"><h2>${esc(courseOf(state.course).title)}</h2><a class="textlink" href="#/record/settings">여정 바꾸기</a></div>
          <div class="bar" role="progressbar" aria-label="여정 진도" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${done}"><i style="width:${(done / all) * 100}%"></i></div><p class="bar-text">본문 ${all}개 가운데 ${done}개를 읽었어요</p>
          ${at > 0 ? `<details class="past"><summary>지나온 구간 ${at}개</summary>${units.slice(0, at).map((u) => unitBlock(u, false)).join('')}</details>` : ''}
          ${units.slice(at, at + 1).map((u) => unitBlock(u, true)).join('')}
          ${units.slice(at + 1, at + 1 + FUTURE_UNITS).map((u) => unitBlock(u, false)).join('')}
          ${rest > 0 ? `<p class="note">이어서 구간 ${rest}개가 더 있어요. 다른 곳은 <a href="#/bible">성경</a>에서 바로 읽을 수 있습니다.</p>` : ''}
        </section></div></main>`,
    act: { nest: () => ctx.go('nest') },
  };
}
