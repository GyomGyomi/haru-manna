import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { addDays, weekday } from '../core/day.js';
import { bookProgress } from '../core/progress.js';
import { parseRef, refLabel } from '../core/passages.js';
import { esc, icon, toast, download, shareText, ask } from '../ui/dom.js';
import { originalButton } from '../ui/sheet.js';
import { coursePicker, goalPicker, estimate, dayKind, DAY_NAMES, KIND_TEXT } from './parts.js';
import { allBadges } from './badges.js';

const monthOf = (d) => d.slice(0, 7);
const pad = (n) => String(n).padStart(2, '0');

function calendar(state, month) {
  const first = `${month}-01`;
  const cells = Array(weekday(first)).fill('<td></td>');
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) {
    const k = dayKind(state, d);
    cells.push(`<td class="day-${k}${d === state.today ? ' is-today' : ''}"><span class="wafer"><span>${Number(d.slice(8))}</span></span>${KIND_TEXT[k] ? `<span class="sr">${KIND_TEXT[k]}</span>` : ''}</td>`);
  }
  while (cells.length % 7) cells.push('<td></td>');
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => `<tr>${cells.slice(i * 7, i * 7 + 7).join('')}</tr>`).join('');
  const isNow = month >= monthOf(state.today);
  return `<div class="cal-head"><button class="round" data-act="month" data-by="-1" aria-label="이전 달">${icon('back')}</button><h2 aria-live="polite">${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월</h2>
    <button class="round" data-act="month" data-by="1" aria-label="다음 달"${isNow ? ' disabled' : ''}>${icon('next')}</button></div>
    <table class="cal"><thead><tr>${DAY_NAMES.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
}

/** 매일 되풀이되는 달력 일정 파일. 앱이 닫혀 있어도 휴대폰 달력이 알려 준다. */
export function reminderICS(time, now = new Date()) {
  const [h, m] = time.split(':');
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//haru-manna//KO', 'BEGIN:VEVENT', 'UID:daily-reading@haru-manna', `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${day}T${h}${m}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'SUMMARY:오늘 몫의 말씀 읽기', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:오늘 몫의 말씀 읽기', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

export async function record(ctx, [section], state) {
  const { index } = ctx;
  let month = monthOf(state.today);
  const kept = [...state.kept].reverse();
  const texts = new Map();
  await Promise.all(kept.map(async ([ref]) => {
    const r = parseRef(ref);
    texts.set(ref, (await loadBook(r.book))[r.chapter - 1]?.[r.verse - 1] ?? '');
  }));
  const books = index.filter((b) => bookProgress(state, b).ratio === 1).length;
  const { prefs } = store;
  const seg = (key, label, opts) => `<fieldset class="seg"><legend>${label}</legend>${opts.map(([v, t]) => `<label><input type="radio" name="${key}" value="${v}" data-change="pref"${String(prefs[key]) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;

  const html = `<main class="page"><h1>기록</h1>
    <dl class="stats"><div><dt>지금 연속</dt><dd>${state.streak}일</dd></div><div><dt>가장 길었던 연속</dt><dd>${state.best}일</dd></div>
      <div><dt>읽은 절</dt><dd>${state.verseCount.toLocaleString('ko')}절</dd></div><div><dt>다 읽은 책</dt><dd>${books}권</dd></div></dl>
    <section id="calendar">${calendar(state, month)}</section>
    <section><h2>담은 구절</h2>${kept.length ? `<ul class="kept">${kept.map(([ref, k]) => `<li><p class="scripture" data-act="verse" data-ref="${ref}">${esc(texts.get(ref))}</p>${k.note ? `<p class="my-note">${esc(k.note)}</p>` : ''}
      ${originalButton(ref)}<div class="kept-foot"><span>${esc(refLabel(index, ref))}</span><button class="round" data-act="share" data-ref="${ref}" aria-label="${esc(refLabel(index, ref))} 나누기">${icon('share')}</button><button class="round" data-act="unkeep" data-ref="${ref}" aria-label="${esc(refLabel(index, ref))} 빼기">${icon('trash')}</button></div></li>`).join('')}</ul>`
      : '<p class="note">본문을 읽은 뒤 마음에 남은 구절을 고르면 여기에 모입니다.</p>'}</section>
    <section><h2>이정표</h2><ul class="badges">${allBadges(state, index).map((b) => `<li class="${b.on ? 'on' : ''}"><span class="wafer" aria-hidden="true">${b.on ? icon('check') : ''}</span><span><strong>${b.name}</strong><small>${b.desc}</small></span><span class="sr">${b.on ? '이룸' : '아직'}</span></li>`).join('')}</ul></section>
    <section id="settings" class="settings"><h2 tabindex="-1">설정</h2>
      <h3>여정</h3>${coursePicker(state.course, index)}
      <h3>하루 목표</h3>${goalPicker(state.goal)}<p class="estimate">${estimate(state, state.course, state.goal, index)}</p>
      <h3>화면과 소리</h3>${seg('text', '본문 글자', [['small', '작게'], ['normal', '보통'], ['large', '크게']])}${seg('theme', '밝기', [['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']])}${seg('sound', '효과음', [[true, '켜기'], [false, '끄기']])}
      <h3>매일 알림</h3><p>고른 시각에 매일 울리는 일정을 휴대폰 달력에 넣습니다.</p><div class="inline"><label>시각 <input type="time" id="remind" value="07:00" required></label><button class="btn small" data-act="remind">달력에 넣기</button></div>
      <h3>백업</h3><p>기록은 이 기기에만 저장됩니다. 파일로 내보내 두면 기기를 바꿔도 이어서 읽을 수 있어요.</p>
      <div class="inline"><button class="btn small" data-act="export">기록 내보내기</button><label class="btn small quiet">기록 불러오기<input class="sr" type="file" accept="application/json,.json" data-change="restore"></label></div>
      <p class="source">본문: 성경전서 개역한글판 (대한성서공회, 1961). 본문 데이터: crizin/bible-db.<br>영어: Berean Standard Bible. 히브리어: Westminster Leningrad Codex, Open Scriptures Hebrew Bible (CC BY 4.0). 그리스어: Robinson-Pierpont 2018. 원어 낱말 뜻: Strong's Dictionaries, openscriptures (CC BY-SA). <a href="data/orig/LICENSE.txt" target="_blank" rel="noopener">자세한 출처</a></p></section></main>`;

  return {
    tab: 'record',
    title: '기록',
    html,
    mount: () => {
      if (section !== 'settings') return;
      const h = document.querySelector('#settings h2');
      h.scrollIntoView();
      h.focus({ preventScroll: true });
    },
    act: {
      month(el) {
        const [y, m] = month.split('-').map(Number);
        const d = new Date(Date.UTC(y, m - 1 + Number(el.dataset.by), 1));
        month = d.toISOString().slice(0, 7);
        document.getElementById('calendar').innerHTML = calendar(state, month);
        document.querySelector(`[data-act="month"][data-by="${el.dataset.by}"]:not(:disabled)`)?.focus();
      },
      share: (el) => shareText(`${texts.get(el.dataset.ref)}\n${refLabel(index, el.dataset.ref)} (개역한글)`),
      async unkeep(el) {
        if (!(await ask({ title: '이 구절을 뺄까요?', body: '함께 적은 한 줄도 기록에서 보이지 않게 됩니다.', yes: '빼기', no: '그대로 두기' }))) return;
        store.append('unkeep', { ref: el.dataset.ref });
        ctx.refresh();
      },
      course(el) {
        store.append('setup', { course: el.value, goal: store.state().goal });
        toast('여정을 바꿨어요');
        ctx.refresh();
      },
      goal(el) {
        store.append('setup', { course: store.state().course, goal: Number(el.value) });
        toast('하루 목표를 바꿨어요');
        ctx.refresh();
      },
      pref: (el) => store.setPref(el.name, el.name === 'sound' ? el.value === 'true' : el.value),
      remind() {
        const input = document.getElementById('remind');
        if (!input.reportValidity()) return;
        download('하루만나-알림.ics', 'text/calendar', reminderICS(input.value));
        toast('내려받은 파일을 열면 달력에 추가됩니다');
      },
      export: () => {
        download(`하루만나-기록-${state.today}.json`, 'application/json', store.export());
        toast('기록을 파일로 내보냈어요');
      },
      async restore(el) {
        try {
          const { added, skipped } = store.mergeIn(await el.files[0].text());
          toast(`새 기록 ${added}개를 더했어요${skipped ? `. 읽을 수 없는 ${skipped}개는 건너뛰었어요` : ''}`);
          ctx.refresh();
        } catch {
          toast('하루만나 백업 파일이 아니에요. "기록 내보내기"로 만든 파일을 고르세요');
        }
        el.value = '';
      },
    },
  };
}
