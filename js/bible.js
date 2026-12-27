const cache = new Map();

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
export const loadIndex = () => getJSON('data/index.json');

/** 권 본문: [장][절] 문자열 */
export function loadBook(id) {
  if (!cache.has(id)) {
    const p = getJSON(`data/books/${id}.json`);
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return cache.get(id);
}
