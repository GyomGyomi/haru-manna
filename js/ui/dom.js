const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => MAP[c]);

/** 받침에 맞춰 을/를을 붙인다 */
export const eul = (word) => `"${word}"${(word.charCodeAt(word.length - 1) - 0xac00) % 28 ? '을' : '를'}`;

const PATHS = {
  path: '<path d="M8 21c0-4 9-4 9-9s-9-4-9-9"/><circle cx="8" cy="21" r="1.4"/><circle cx="8" cy="3" r="1.4"/>',
  review: '<path d="M4 12a8 8 0 1 1 2.6 5.9"/><path d="M4 20v-5h5"/>',
  bible: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v16H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A1.5 1.5 0 0 0 6.5 22H19v-4M12 6v7M9.5 8.5h5"/>',
  record: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2.5V7M16 2.5V7"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  back: '<path d="M15 4l-8 8 8 8"/>',
  next: '<path d="M9 4l8 8-8 8"/>',
  check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>',
  sound: '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>',
  nest: '<path d="M3 12h18c0 5-4 8-9 8s-9-3-9-8z"/><path d="M6 16l12-2M7 12c0-5 2-8 5-8s5 3 5 8"/>',
  note: '<path d="M19 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7"/><path d="M10 14l1-4 8-8 3 3-8 8z"/>',
  pin: '<path d="M8 3h8l-1 7 3 4H6l3-4z"/><path d="M12 14v7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;

let timer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('show'), 3200);
}

/** 확인 창. 확인을 누르면 true. */
export function ask({ title, body, yes, no }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(body)}</p>
      <div class="dialog-actions"><button class="btn" value="no" autofocus>${esc(no)}</button><button class="btn quiet" value="yes">${esc(yes)}</button></div></form>`;
    d.addEventListener('close', () => {
      d.remove();
      resolve(d.returnValue === 'yes');
    });
    document.body.append(d);
    d.showModal();
  });
}

/** 한 줄 묻는 창. 그만두면 null */
export function askText({ title, label, value, max, yes, no }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><label><span>${esc(label)}</span><input type="text" value="${esc(value)}" maxlength="${max}" autocomplete="off" autofocus></label>
      <div class="dialog-actions"><button class="btn" value="yes">${esc(yes)}</button><button class="btn quiet" value="no">${esc(no)}</button></div></form>`;
    d.addEventListener('close', () => {
      d.remove();
      resolve(d.returnValue === 'yes' ? d.querySelector('input').value : null);
    });
    document.body.append(d);
    d.showModal();
  });
}

export function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareText(text, copied = '구절을 복사했어요') {
  if (navigator.share) {
    try {
      await navigator.share({ text });
    } catch { /* 공유 창을 닫은 경우 */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast(copied);
  } catch {
    toast('복사하지 못했어요. 글을 길게 눌러 직접 복사하세요');
  }
}
