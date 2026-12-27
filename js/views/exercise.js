// 문제 하나를 보여 주고 채점하는 화면. 레슨과 복습이 함께 쓴다.
import { isCorrect } from '../core/quiz.js';
import { refLabel } from '../core/passages.js';
import { esc } from '../ui/dom.js';
import { chime } from '../ui/sound.js';

const PROMPTS = { choice: '', blank: '빈칸에 들어갈 말은?', order: '말씀을 순서대로 이어 보세요', next: '바로 다음에 이어지는 구절은?', recall: '이 구절을 떠올려 보세요' };

/** onDone(ok)는 "계속"을 눌렀을 때 불린다 */
export function exercise(root, q, index, { retry = false, onDone }) {
  let picked = null;
  let line = [];
  let checked = false;

  const options = () => `<div class="options" role="group" aria-label="보기">${q.options.map((o, i) => `<button class="option${q.type === 'next' ? ' scripture' : ''}" data-x="pick" data-i="${i}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`;
  const body = {
    choice: () => options(),
    blank: () => `<p class="scripture q-verse">${esc(q.before)} <span class="gap" id="gap"><span class="sr">빈칸</span></span> ${esc(q.after)}</p>${options()}`,
    next: () => `<p class="scripture q-verse">${esc(q.prompt)}</p>${options()}`,
    order: () => '<div class="order-line" id="line" aria-label="이어 붙인 말씀"></div><div class="order-bank" id="bank" aria-label="남은 토막"></div>',
    recall: () => `<p class="scripture q-verse">${esc(q.text)}</p>`,
  }[q.type]();

  root.innerHTML = `<section class="exercise" data-type="${q.type}">${retry ? '<p class="note">조금 전에 놓친 문제예요</p>' : ''}
    <h1 tabindex="-1">${esc(q.type === 'choice' ? q.prompt : PROMPTS[q.type])}</h1>${body}</section>
    <footer class="foot" id="foot"><div class="foot-in"><div id="verdict" role="status" aria-live="polite"></div><button class="btn" data-x="go" id="go" disabled>확인</button></div></footer>`;
  const $ = (id) => root.querySelector(`#${id}`);
  const go = $('go');
  root.querySelector('h1').focus({ preventScroll: true });
  if (q.type === 'recall') {
    checked = true;
    go.textContent = '떠올렸어요';
    go.disabled = false;
  }

  function drawOrder(focusAt) {
    const btn = (i, where) => `<button class="piece scripture" data-x="${where}" data-i="${i}">${esc(q.pieces[i])}</button>`;
    $('line').innerHTML = line.map((i) => btn(i, 'take')).join('') || '<span class="order-empty">아래 토막을 차례로 누르세요</span>';
    $('bank').innerHTML = q.pieces.map((_, i) => (line.includes(i) ? `<span class="piece ghost scripture" aria-hidden="true">${esc(q.pieces[i])}</span>` : btn(i, 'put'))).join('');
    go.disabled = line.length !== q.pieces.length;
    if (focusAt) (root.querySelector(`#${focusAt} button`) ?? go).focus({ preventScroll: true });
  }
  if (q.type === 'order') drawOrder();

  function pick(i) {
    if (checked || !q.options?.[i]) return;
    picked = i;
    root.querySelectorAll('.option').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    if (q.type === 'blank') $('gap').textContent = q.options[i];
    go.disabled = false;
  }

  function check() {
    checked = true;
    const response = q.type === 'order' ? line.map((i) => q.pieces[i]).join(' ') : picked;
    const ok = isCorrect(q, response);
    root.querySelectorAll('.option').forEach((b, i) => {
      b.disabled = true;
      if (i === q.answer) b.classList.add('right');
      else if (i === picked) b.classList.add('wrong');
    });
    root.querySelectorAll('.piece').forEach((b) => { b.disabled = true; });
    const right = q.type === 'order' ? q.answer : q.options[q.answer];
    $('foot').classList.add(ok ? 'ok' : 'no');
    $('verdict').innerHTML = ok ? `<strong>맞아요</strong><span>${esc(refLabel(index, q.ref))}</span>`
      : `<strong>정답은 이렇습니다</strong><span class="scripture">${esc(right)}</span><span>${esc(refLabel(index, q.ref))}</span>`;
    go.textContent = '계속';
    go.dataset.ok = ok;
    go.focus({ preventScroll: true });
    chime[ok ? 'right' : 'wrong']();
  }

  root.onclick = (ev) => {
    const el = ev.target.closest('[data-x]');
    if (!el || el.disabled) return;
    const i = Number(el.dataset.i);
    if (el.dataset.x === 'go') {
      if (!checked) check();
      else {
        root.onclick = null;
        onDone(q.type === 'recall' || go.dataset.ok === 'true');
      }
    } else if (checked) return;
    else if (el.dataset.x === 'pick') pick(i);
    else if (el.dataset.x === 'put') { line.push(i); drawOrder('bank'); }
    else if (el.dataset.x === 'take') { line = line.filter((j) => j !== i); drawOrder('line'); }
  };
  return { key: (ev) => { if (/^[1-4]$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) pick(Number(ev.key) - 1); } };
}
