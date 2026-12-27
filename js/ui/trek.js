// 읽는 동안의 진행 표시. 참새가 만나를 하나씩 주우며 해를 향해 걷는다.
import { bird } from './scene.js';

export function trek(total, worn, label) {
  const marks = Array.from({ length: total }, (_, i) => `<i class="${i === total - 1 ? 'trek-sun' : 'trek-grain'}" style="left:${((i + 1) / total) * 100}%"></i>`).join('');
  return `<div class="trek" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0"><div class="trek-road">${marks}<span class="trek-bird" style="left:0%">${bird('awake', worn)}</span></div></div>`;
}

export function trekTo(n) {
  const el = document.querySelector('.trek');
  if (!el || Number(el.getAttribute('aria-valuenow')) === n) return;
  const total = Number(el.getAttribute('aria-valuemax'));
  el.setAttribute('aria-valuenow', n);
  const walker = el.querySelector('.trek-bird');
  walker.style.left = `${(n / total) * 100}%`;
  walker.classList.remove('hopping');
  walker.getBoundingClientRect(); // 같은 움직임을 처음부터 다시 시작하게 한다
  walker.classList.add('hopping');
  el.querySelectorAll('.trek-road > i').forEach((m, i) => m.classList.toggle('got', i < n));
}
