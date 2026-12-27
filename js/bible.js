const cache = new Map();

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}
export const loadIndex = () => getJSON('data/index.json');

const once = (url) => {
  if (!cache.has(url)) {
    const p = getJSON(url);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url);
};
/** 영어와 원문: [장][절] = [영어, "낱말|번호 …", 참고] */
export const loadOriginal = (id) => once(`data/orig/${id}.json`);
/** 원어 낱말 뜻: 번호 → [기본형, 소리, 뜻, 영어 성경에서 옮긴 말] */
export const loadLexicon = (lang) => once(`data/orig/lex-${lang === 'he' ? 'h' : 'g'}.json`);

/** 권 본문: [장][절] 문자열 */
export function loadBook(id) {
  return once(`data/books/${id}.json`);
}
