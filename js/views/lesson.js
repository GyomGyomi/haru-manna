import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { authoredFor, courseOf } from '../courses.js';
import { parsePassage, passageLabel, groupVerses, minutes, wordPool, isNote } from '../core/passages.js';
import { buildQuiz, seededRandom } from '../core/quiz.js';
import { daylight } from '../core/progress.js';
import { NOTE_MAX } from '../core/events.js';
import { esc, icon, ask, eul } from '../ui/dom.js';
import { scene, setLight, quail } from '../ui/scene.js';
import { chime, speak, hush, canSpeak, onVoicesReady } from '../ui/sound.js';
import { exercise } from './exercise.js';
import { nextPassage, passageTitle, weekRow } from './parts.js';
import { earned } from './badges.js';

export async function lesson(ctx, [id], before) {
  const { index } = ctx;
  const p = parsePassage(id ?? '');
  const chapter = p && index[p.book - 1].chapters[p.chapter - 1];
  if (!chapter || p.end > chapter[0]) {
    return { full: true, html: '<main class="page narrow"><h1>없는 본문이에요</h1><p>주소가 잘못되었거나 바뀌었습니다.</p><a class="btn" href="#/">길로 돌아가기</a></main>' };
  }
  const book = await loadBook(p.book);
  const texts = book[p.chapter - 1].slice(p.start - 1, p.end);
  const verses = texts.map((text, i) => ({ ref: `${p.book}.${p.chapter}.${p.start + i}`, n: p.start + i, text }));
  const groups = groupVerses(texts, p.start);
  const guide = authoredFor(id);
  const quiz = buildQuiz({ verses, pool: wordPool(book, p.chapter), authored: guide?.q, rand: seededRandom(`${id}/${Date.now()}`) });
  const total = groups.length + quiz.length + 1;

  let stage = 'intro';
  let shown = 0;
  let listening = false;
  let solved = 0;
  let onKey = null;
  const queue = quiz.map((q) => ({ q, retry: false }));
  const missed = [];
  let root;

  const frame = (inner) => `<div class="lesson"><header class="lesson-head"><button class="round" data-act="close" aria-label="본문 닫기">${icon('close')}</button>
    <div class="bar" role="progressbar" aria-label="이번 본문 진행" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="fill"></i></div>
    <button class="round" id="listen" data-act="listen" aria-label="소리로 듣기" aria-pressed="false" hidden>${icon('sound')}</button></header><main id="stage">${inner}</main></div>`;
  const setBar = (n) => {
    const pct = Math.round((n / total) * 100);
    document.getElementById('fill').style.width = `${pct}%`;
    document.querySelector('.lesson-head .bar').setAttribute('aria-valuenow', pct);
  };
  const foot = (html) => `<footer class="foot"><div class="foot-in">${html}</div></footer>`;

  const intro = () => `<section class="intro">${quail('awake', 'big')}<h1>${esc(passageTitle(index, id))}</h1>
    ${guide ? `<p class="where">${esc(passageLabel(index, id))}</p><p>${esc(guide.intro)}</p>` : ''}
    <p class="note">본문 ${verses.length}절, 읽는 데 약 ${minutes(texts.join('').length)}분</p></section>${foot('<button class="btn" data-act="begin">읽기 시작</button>')}`;

  const groupHTML = (g) => `<div class="verses" tabindex="-1">${g.map((v) => `<p class="scripture${isNote(v.text) ? ' absent' : ''}"><sup aria-label="${v.n}절">${v.n}</sup>${esc(v.text)}</p>`).join('')}</div>`;

  function say() {
    const g = groups[shown - 1];
    speak(g.filter((v) => !isNote(v.text)).map((v) => v.text).join('. '), () => {
      if (listening && stage === 'read' && shown < groups.length) more();
    });
  }

  function showListen() {
    const b = document.getElementById('listen');
    if (b) b.hidden = !(stage === 'read' && canSpeak());
  }

  function begin() {
    stage = 'read';
    root.innerHTML = `<article class="reading"><h1 class="reading-title">${esc(passageLabel(index, id))}</h1><div id="flow"></div></article>${foot('<button class="btn" data-act="more" id="more"></button>')}`;
    showListen();
    onVoicesReady(showListen);
    more();
  }

  function more() {
    if (shown >= groups.length) return finishReading();
    const flow = document.getElementById('flow');
    flow.lastElementChild?.classList.add('past');
    flow.insertAdjacentHTML('beforeend', groupHTML(groups[shown++]));
    setBar(shown);
    document.getElementById('more').textContent = shown < groups.length ? '계속' : '다 읽었어요';
    if (shown > 1) {
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const top = flow.lastElementChild.getBoundingClientRect().top + scrollY - innerHeight * 0.3;
      scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    }
    if (listening) say();
  }

  function finishReading() {
    hush();
    listening = false;
    store.append('read', { passage: id }); // 읽은 순간 오늘 기록이 남는다. 문제는 그다음이다
    stage = 'quiz';
    showListen();
    ask1();
  }

  function ask1() {
    scrollTo(0, 0);
    if (!queue.length) {
      store.append('quiz', { passage: id, missed });
      return keep();
    }
    const { q, retry } = queue.shift();
    const ui = exercise(root, q, index, {
      retry,
      onDone(ok) {
        if (ok) solved++;
        else {
          if (!missed.includes(q.ref)) missed.push(q.ref);
          queue.push({ q, retry: true });
        }
        setBar(groups.length + solved);
        ask1();
      },
    });
    onKey = ui.key;
  }

  function keep() {
    stage = 'keep';
    onKey = null;
    root.innerHTML = `<section class="keep"><h1 tabindex="-1">마음에 남은 구절이 있나요?</h1><p>담아 두면 기록에 모이고, 며칠 뒤 복습에서 다시 만납니다.</p>
      <div class="keep-list" role="group" aria-label="오늘 읽은 구절">${verses.filter((v) => !isNote(v.text)).map((v) => `<button class="keep-item scripture" data-act="choose" data-ref="${v.ref}" aria-pressed="false"><sup aria-label="${v.n}절">${v.n}</sup>${esc(v.text)}</button>`).join('')}</div>
      </section>${foot(`<label class="note-field" id="note-field" hidden><span>한 줄 남기기 (선택)</span><textarea id="note" rows="2" maxlength="${NOTE_MAX}"></textarea></label>
      <button class="btn quiet" data-act="save" id="save">건너뛰기</button>`)}`;
    root.querySelector('h1').focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function done() {
    stage = 'done';
    setBar(total);
    const after = store.state();
    const next = nextPassage(after, index);
    const left = after.goal - after.todayCount;
    const firstToday = before.todayCount === 0;
    const badges = earned(after, index).filter((b) => !earned(before, index).some((a) => a.id === b.id));
    const title = left <= 0 ? (before.todayCount < before.goal ? '오늘 몫을 거뒀어요' : '한 걸음 더 갔어요') : '해가 오르고 있어요';
    const lines = [
      firstToday ? (after.streak === 1 ? '연속 기록이 시작됐어요.' : `${after.streak}일째 이어 읽고 있어요.`) : '',
      left > 0 ? `${left}개 더 읽으면 오늘 목표를 채웁니다.` : '',
      after.spare > before.spare ? '여분 만나를 하나 얻었어요. 하루 빠져도 연속 기록을 지켜 줍니다.' : '',
      missed.length ? `놓친 구절 ${missed.length}개는 내일 복습에서 다시 만나요.` : '',
      !next && nextPassage(before, index) ? `${eul(courseOf(after.course).title)} 끝까지 걸었어요!` : '',
    ].filter(Boolean);
    ctx.paint(`<main class="done"><div class="sky tall">${scene(daylight(before), left <= 0 ? 'happy' : 'awake')}</div>
      <div class="done-body"><h1 tabindex="-1">${title}</h1>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      ${badges.map((b) => `<p class="badge-line"><span class="wafer" aria-hidden="true">${icon('check')}</span><span><strong>${esc(b.name)}</strong> ${esc(b.desc)}</span></p>`).join('')}
      ${weekRow(after)}<a class="btn" href="#/">길로 돌아가기</a>${next ? `<a class="btn quiet" href="#/read/${next}">하나 더 읽기</a>` : ''}</div></main>`);
    scrollTo(0, 0);
    document.querySelector('.done h1').focus({ preventScroll: true });
    chime.done();
    const sky = document.querySelector('.scene');
    sky.getBoundingClientRect();
    requestAnimationFrame(() => setLight(sky, daylight(after)));
  }

  return {
    full: true,
    title: passageLabel(index, id),
    html: frame(intro()),
    mount: () => { root = document.getElementById('stage'); },
    leave: () => { listening = false; hush(); },
    key: (ev) => onKey?.(ev),
    act: {
      begin,
      more,
      listen(el) {
        listening = !listening;
        el.setAttribute('aria-pressed', String(listening));
        if (listening) say();
        else hush();
      },
      choose(el) {
        const on = el.getAttribute('aria-pressed') !== 'true';
        root.querySelectorAll('.keep-item').forEach((b) => b.setAttribute('aria-pressed', String(on && b === el)));
        const save = document.getElementById('save');
        document.getElementById('note-field').hidden = !on;
        save.textContent = on ? '담기' : '건너뛰기';
        save.classList.toggle('quiet', !on);
      },
      save() {
        const ref = root.querySelector('.keep-item[aria-pressed="true"]')?.dataset.ref;
        const note = document.getElementById('note').value.trim();
        if (ref) store.append('keep', note ? { ref, note } : { ref });
        done();
      },
      async close() {
        if (stage === 'read' && shown > 1) {
          const leave = await ask({ title: '여기서 멈출까요?', body: '끝까지 읽어야 오늘 기록이 남습니다.', yes: '나가기', no: '계속 읽기' });
          if (!leave) return;
        } else if (stage === 'quiz') {
          const leave = await ask({ title: '문제를 그만 풀까요?', body: '읽은 기록은 이미 저장됐어요.', yes: '나가기', no: '계속 풀기' });
          if (!leave) return;
          if (missed.length) store.append('quiz', { passage: id, missed });
        }
        ctx.go('');
      },
    },
  };
}
