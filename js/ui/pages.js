// 다이어리를 A4 쪽으로 나눠 담는다. 쪽마다 종이 색과 여백이 온전하고, 조각이 쪽 사이에서 잘리지 않는다

/** 조각의 글을 앞에서 n글자까지와 나머지로 나눈다 */
export function cutPiece(b, n) {
  const head = [];
  const tail = [];
  for (const p of b.parts) {
    if (tail.length || n <= 0) tail.push(p);
    else if (p.text.length <= n) head.push(p);
    else {
      const space = p.text.slice(0, n + 1).search(/\s\S*$/); // 낱말 가운데에서 끊지 않는다
      const at = space > 0 ? space : n;
      head.push({ ...p, text: p.text.slice(0, at) });
      tail.push({ ...p, text: p.text.slice(at).trimStart() });
    }
    n -= p.text.length;
  }
  return [{ ...b, parts: head }, { ...b, parts: tail, stickers: [] }];
}

/**
 * box 안에 쪽들을 만든다. show(조각)은 조각의 HTML, cls와 style은 종이의 모양, last는 맨 끝에 붙일 HTML
 */
export function layPages(box, laid, { show, cls, style, last = '' }) {
  box.replaceChildren();
  let page;
  let count = 0;
  const turn = () => {
    page = document.createElement('div');
    page.className = `diary page-a4 ${cls}`;
    page.style.cssText = style;
    box.append(page);
    count = 0;
  };
  const add = (html) => {
    page.insertAdjacentHTML('beforeend', html);
    count++;
    return page.lastElementChild;
  };
  const over = (el) => el.getBoundingClientRect().bottom > page.getBoundingClientRect().bottom - parseFloat(getComputedStyle(page).paddingBottom) + 0.5;
  const drop = (el) => {
    el.remove();
    count--;
  };
  turn();
  const todo = [...laid];
  while (todo.length) {
    const b = todo.shift();
    if (b.kind === 'break') {
      if (count) turn();
      continue;
    }
    const el = add(show(b));
    if (!over(el)) continue;
    drop(el);
    if (count) {
      const prev = page.lastElementChild; // 소제목만 쪽 끝에 남지 않게 함께 넘긴다
      const move = count > 1 && prev.classList.contains('k-head');
      if (move) drop(prev);
      turn();
      if (move) {
        page.append(prev);
        count++;
      }
      const again = add(show(b));
      if (!over(again)) continue;
      drop(again);
    }
    // 빈 쪽에도 다 들어가지 않는 긴 글은 들어가는 만큼 잘라 다음 쪽으로 잇는다
    const size = b.parts.reduce((s, p) => s + p.text.length, 0);
    let low = 1;
    let high = size;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const t = add(show(cutPiece(b, mid)[0]));
      if (over(t)) high = mid - 1;
      else low = mid;
      drop(t);
    }
    const [head, tail] = cutPiece(b, low);
    add(show(head));
    turn();
    if (tail.parts.length) todo.unshift(tail);
  }
  if (last) {
    const el = add(last);
    if (over(el) && count > 1) {
      drop(el);
      turn();
      add(last);
    }
  }
  if (!count && box.children.length > 1) page.remove();
}
