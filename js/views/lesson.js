import { store } from '../store.js';
import { loadBook } from '../bible.js';
import { authoredFor, courseOf } from '../courses.js';
import { parsePassage, passageLabel, groupVerses, minutes, isNote } from '../core/passages.js';
import { ART } from '../art.js';
import { itemOf, outfit, ownedItems } from '../core/items.js';
import { daylight } from '../core/progress.js';
import { NOTE_MAX } from '../core/events.js';
import { esc, icon, ask, eul } from '../ui/dom.js';
import { scene, setLight, bird } from '../ui/scene.js';
import { chime, speak, hush, canSpeak, onVoicesReady } from '../ui/sound.js';
import { wordsIn, markWords, openWord } from '../ui/sheet.js';
import { markMemos } from '../ui/memo.js';
import { trek, trekTo } from '../ui/trek.js';
import { nextPassage, passageTitle, weekRow } from './parts.js';
import { earned } from './badges.js';

/** 완료 화면에 한 번 내리는 만나 */
const mannaFall = () => `<div class="manna" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 5) % 100}%;--d:${((i * 7) % 16) * 0.09}s"></i>`).join('')}</div>`;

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
  const words = wordsIn(verses);
  const refOf = (n) => `${p.book}.${p.chapter}.${n}`;
  const worn = outfit(before, ART);

  let stage = 'intro';
  let shown = 0;
  let listening = false;
  let root;

  const frame = (inner) => `<div class="lesson"><header class="lesson-head"><button class="round" data-act="close" aria-label="본문 닫기">${icon('close')}</button>
    ${trek(groups.length, worn, '이번 본문 진행')}
    <button class="round" id="listen" data-act="listen" aria-label="소리로 듣기" aria-pressed="false" hidden>${icon('sound')}</button></header><main id="stage">${inner}</main></div>`;
  const foot = (html) => `<footer class="foot"><div class="foot-in">${html}</div></footer>`;

  const intro = () => `<section class="intro">${bird('awake', worn)}<h1>${esc(passageTitle(index, id))}</h1>
    ${guide ? `<p class="where">${esc(passageLabel(index, id))}</p><p>${esc(guide.intro)}</p>` : ''}
    <p class="note">본문 ${verses.length}절, 읽는 데 약 ${minutes(texts.join('').length)}분</p></section>${foot('<button class="btn" data-act="begin">읽기 시작</button>')}`;

  const groupHTML = (g) => `<div class="verses" tabindex="-1">${g.map((v) => `<p class="scripture${isNote(v.text) ? ' absent' : ''}" data-act="verse" data-ref="${refOf(v.n)}"><sup><button data-act="verse" aria-label="${v.n}절, 메모와 원문 보기">${v.n}</button></sup>${markWords(v.text, words.get(refOf(v.n)))}</p>`).join('')}</div>`;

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
    root.innerHTML = `<article class="reading"><h1 class="reading-title">${esc(passageLabel(index, id))}</h1>${store.prefs.hint ? '<p class="note tip">낱말을 누르면 뜻과 원문을 보고 메모를 쓸 수 있어요.</p>' : ''}<div id="flow"></div></article>${foot('<button class="btn" data-act="more" id="more"></button>')}`;
    showListen();
    onVoicesReady(showListen);
    more();
  }

  function more() {
    if (shown >= groups.length) return finishReading();
    const flow = document.getElementById('flow');
    flow.lastElementChild?.classList.add('past');
    flow.insertAdjacentHTML('beforeend', groupHTML(groups[shown++]));
    markMemos(flow);
    if (shown > 1) {
      trekTo(shown - 1);
      chime.step();
    }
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
    store.append('read', { passage: id }); // 읽은 순간 오늘 기록이 남는다
    trekTo(groups.length);
    chime.step();
    keep();
    showListen();
  }

  function keep() {
    stage = 'keep';
    root.innerHTML = `<section class="keep"><h1 tabindex="-1">마음에 남은 구절이 있나요?</h1><p>담아 두면 노트에 모이고, 며칠 뒤 복습에서 다시 만납니다.</p>
      <div class="keep-list" role="group" aria-label="오늘 읽은 구절">${verses.filter((v) => !isNote(v.text)).map((v) => `<button class="keep-item scripture" data-act="choose" data-ref="${v.ref}" aria-pressed="false"><sup aria-label="${v.n}절">${v.n}</sup>${esc(v.text)}</button>`).join('')}</div>
      </section>${foot(`<label class="note-field" id="note-field" hidden><span>한 줄 남기기 (선택)</span><textarea id="note" rows="2" maxlength="${NOTE_MAX}"></textarea></label>
      <button class="btn quiet" data-act="save" id="save">건너뛰기</button>`)}`;
    root.querySelector('h1').focus({ preventScroll: true });
    // 부드럽게 내려가던 중이면 한 번으로는 멈추지 않아서 다음 장면에서 다시 올린다
    const top = () => scrollTo({ top: 0, behavior: 'instant' });
    top();
    requestAnimationFrame(() => requestAnimationFrame(top));
  }

  function done() {
    stage = 'done';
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
      !next && nextPassage(before, index) ? `${eul(courseOf(after.course).title)} 끝까지 걸었어요!` : '',
    ].filter(Boolean);
    const had = ownedItems(before);
    const gifts = ownedItems(after).filter((i) => ART[i.id] && !had.includes(i));
    const mood = left <= 0 ? 'happy' : 'awake';
    ctx.paint(`<main class="done"><div class="sky tall"><div id="done-sky">${scene(daylight(before), mood, worn)}</div>${mannaFall()}</div>
      <div class="done-body"><h1 tabindex="-1">${title}</h1>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
      ${gifts.map((g, i) => `<div class="gift" style="--i:${i}"><img src="${ART[g.id].src}" alt=""><p><strong>${g.name}</strong><span>둥지에 들어왔어요</span></p><button class="btn small" data-act="wear" data-id="${g.id}">입히기</button></div>`).join('')}
      ${badges.map((b) => `<p class="badge-line"><span class="wafer" aria-hidden="true">${icon('check')}</span><span><strong>${esc(b.name)}</strong> ${esc(b.desc)}</span></p>`).join('')}
      ${weekRow(after)}<a class="btn" href="#/">길로 돌아가기</a><button class="btn quiet" data-act="memo" data-spot="${id}">읽은 본문에 메모 쓰기</button>${next ? `<a class="btn quiet" href="#/read/${next}">하나 더 읽기</a>` : ''}</div></main>`);
    scrollTo(0, 0);
    document.querySelector('.done h1').focus({ preventScroll: true });
    chime.done();
    if (gifts.length) setTimeout(chime.gift, 1300);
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
    act: {
      begin,
      more,
      word: (el) => openWord(index, el.dataset.id, id, el.closest('[data-ref]').dataset.ref),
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
      wear(el) {
        const item = itemOf(el.dataset.id);
        store.append('wear', { slot: item.slot, item: item.id });
        const now = store.state();
        document.getElementById('done-sky').innerHTML = scene(daylight(now), now.todayCount >= now.goal ? 'happy' : 'awake', outfit(now, ART));
        document.querySelector('#done-sky .body').classList.add('pop');
        chime.step();
        el.textContent = '입혔어요';
        el.disabled = true;
      },
      async close() {
        if (stage === 'read' && shown > 1) {
          const leave = await ask({ title: '여기서 멈출까요?', body: '끝까지 읽어야 오늘 기록이 남습니다.', yes: '나가기', no: '계속 읽기' });
          if (!leave) return;
        }
        ctx.go('');
      },
    },
  };
}
