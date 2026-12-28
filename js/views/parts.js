// 여러 화면이 함께 쓰는 조각
import { COURSES, unitsOf, courseOf, authoredFor } from '../courses.js';
import { GOALS } from '../core/events.js';
import { isPassageDone } from '../core/progress.js';
import { addDays, weekday } from '../core/day.js';
import { passageLabel } from '../core/passages.js';
import { esc, eul } from '../ui/dom.js';

export const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const GOAL_TEXT = { 1: ['하루 하나', '약 2분'], 2: ['하루 둘', '약 4분'], 3: ['하루 셋', '약 6분'], 5: ['하루 다섯', '약 10분'] };

/** 여정에서 다음에 읽을 본문. 다 읽었으면 null */
export function nextPassage(state, index) {
  for (const u of unitsOf(state.course ?? 'highlights', index)) for (const id of u.passages) if (!isPassageDone(state, id)) return id;
  return null;
}

export const passageTitle = (index, id) => authoredFor(id)?.title ?? passageLabel(index, id);

/** 하루의 상태: read(읽음) covered(여분 만나로 메움) today(오늘, 아직) missed future */
export function dayKind(state, d) {
  if (state.readDays.has(d)) return 'read';
  if (d === state.today) return 'today';
  if (d > state.today) return 'future';
  return state.covered.has(d) ? 'covered' : 'missed';
}
export const KIND_TEXT = { read: '읽음', covered: '여분 만나로 메움', today: '오늘, 아직 읽지 않음', missed: '읽지 않음', future: '' };

/** 탭 안에서 화면을 오가는 단추 */
export const switchNav = (label, items, on) => `<nav class="switch" aria-label="${label}">${items.map(([path, name]) => `<a href="#/${path}"${path === on ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav>`;
export const notesTabs = (state, on) => switchNav('노트 안에서', [['notes', '메모', state.memos], ['notes/kept', '담은 구절', state.kept], ['notes/diary', '다이어리', state.diaries]].map(([path, name, map]) => [path, `${name}${map.size ? ` <small>${map.size}</small>` : ''}`]), on);
export const bibleSwitch = (on) => switchNav('성경 안에서', [['bible', '본문'], ['dict', '사전']], on);

export function weekRow(state) {
  const sunday = addDays(state.today, -weekday(state.today));
  return `<ol class="week" aria-label="이번 주">${DAY_NAMES.map((name, i) => {
    const d = addDays(sunday, i);
    const k = dayKind(state, d);
    return `<li class="day-${k}${d === state.today ? ' is-today' : ''}"><span class="wafer" role="img" aria-label="${name}요일 ${KIND_TEXT[k]}"></span><span aria-hidden="true">${name}</span></li>`;
  }).join('')}</ol>`;
}

export function coursePicker(selected, index) {
  return `<fieldset class="choices"><legend class="sr">여정</legend>${COURSES.map((c) => {
    const n = unitsOf(c.id, index).reduce((s, u) => s + u.passages.length, 0);
    return `<label class="choice"><input type="radio" name="course" value="${c.id}" data-change="course"${c.id === selected ? ' checked' : ''}>
      <span><strong>${esc(c.title)}</strong><small>${esc(c.desc)}${c.hint ? `. ${esc(c.hint)}` : ''}</small></span><span class="choice-side">본문 ${n}개</span></label>`;
  }).join('')}</fieldset>`;
}

export function goalPicker(selected) {
  return `<fieldset class="choices goals"><legend class="sr">하루 목표</legend>${GOALS.map((g) => `<label class="choice"><input type="radio" name="goal" value="${g}" data-change="goal"${g === selected ? ' checked' : ''}>
    <span><strong>${GOAL_TEXT[g][0]}</strong></span><span class="choice-side">${GOAL_TEXT[g][1]}</span></label>`).join('')}</fieldset>`;
}

export function estimate(state, courseId, goal, index) {
  const left = unitsOf(courseId, index).reduce((s, u) => s + u.passages.filter((id) => !isPassageDone(state, id)).length, 0);
  if (!left) return `${eul(courseOf(courseId).title)} 끝까지 읽었어요.`;
  const days = Math.ceil(left / goal);
  const span = days < 60 ? `${days}일` : days < 365 ? `약 ${Math.round(days / 30)}달` : `약 ${(days / 365).toFixed(1).replace('.0', '')}년`;
  return `매일 이만큼 읽으면 ${eul(courseOf(courseId).title)} ${span} 만에 마칩니다.`;
}
