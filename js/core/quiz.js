// 본문에서 문제를 만든다. 정답은 항상 본문에 적힌 그대로다.
import { isNote } from './passages.js';

export function seededRandom(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const tokens = (text) => text.split(/\s+/).filter(Boolean);
const PARTICLE = /(을|를|이|가|은|는|에|에서|으로|로|와|과|의|께|도)$/;
const COMMON = new Set(('그가 내가 네가 저가 이는 그는 나는 너는 우리가 너희가 저희가 이에 그의 나의 너의 우리의 너희의 저희의 이를 그를 나를 너를 ' +
  '있는 없는 하는 되는 이르는 가는 오는 그와 나와 너와 또는 혹은 모든 다시 이것은 이것이 그것을 이것을 것이 것을 것은 것과 것도 자는 자가 자를 자의 자도 ' +
  '때에 후에 중에 위에 안에 앞에 곳에 가운데 이같이 이와 함께 내게로 네게로 그에게로 우리를 너희를 저희를 우리는 너희는 저희는 나도 너도 같이 저희로 뒤로 진실로 참으로 서로 홀로 스스로 영원히 이와 그러므로 때에는 자들이 자들은 자들을 것이라도').split(' '));

const isWord = (w) => /^[가-힣]{2,7}$/.test(w);

function blankWords(text) {
  const all = tokens(text);
  return all.filter((w) => isWord(w) && w.length >= 3 && PARTICLE.test(w) && !COMMON.has(w) && all.filter((x) => x === w).length === 1);
}

/** 빈칸 채우기. 보기는 가까운 본문에서 끝 글자가 같은 말로 고른다. */
export function makeBlank(ref, text, pool, rand) {
  const words = blankWords(text);
  if (!words.length) return null;
  const inVerse = new Set(tokens(text));
  const candidates = [...new Set(pool.flatMap((t) => (isNote(t) ? [] : tokens(t))))].filter((w) => isWord(w) && !inVerse.has(w) && !COMMON.has(w));
  for (const answer of shuffle(words, rand)) {
    const sameEnd = candidates.filter((w) => w.at(-1) === answer.at(-1) && Math.abs(w.length - answer.length) <= 1);
    if (sameEnd.length < 3) continue;
    const options = shuffle([answer, ...shuffle(sameEnd, rand).slice(0, 3)], rand);
    const all = tokens(text);
    const at = all.indexOf(answer);
    return { type: 'blank', ref, before: all.slice(0, at).join(' '), after: all.slice(at + 1).join(' '), options, answer: options.indexOf(answer) };
  }
  return null;
}

/** 순서 맞추기. 한 절을 네댓 토막으로 나눈다. */
export function makeOrder(ref, text, rand) {
  const w = tokens(text);
  if (w.length < 6 || w.length > 15) return null;
  const n = w.length < 9 ? 4 : 5;
  const pieces = Array.from({ length: n }, (_, i) => w.slice(Math.round((i * w.length) / n), Math.round(((i + 1) * w.length) / n)).join(' '));
  if (new Set(pieces).size !== n) return null;
  let mixed = shuffle(pieces, rand);
  if (mixed.join() === pieces.join()) mixed = [...mixed.slice(1), mixed[0]];
  return { type: 'order', ref, pieces: mixed, answer: pieces.join(' ') };
}

const clip = (t) => {
  if (t.length <= 46) return t;
  const cut = t.slice(0, 46);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
};

/** 다음에 이어지는 구절 고르기. */
export function makeNext(verses, i, rand) {
  const cur = verses[i];
  const next = verses[i + 1];
  if (!cur || !next || isNote(cur.text) || isNote(next.text)) return null;
  const right = clip(next.text);
  const others = [...new Set(verses.filter((v, j) => Math.abs(j - i) > 1 && !isNote(v.text)).map((v) => clip(v.text)))].filter((t) => t !== right);
  if (others.length < 2) return null;
  const options = shuffle([right, ...shuffle(others, rand).slice(0, 2)], rand);
  return { type: 'next', ref: next.ref, prompt: cur.text, options, answer: options.indexOf(right) };
}

/**
 * 본문 하나의 문제 3~4개.
 * verses: [{ ref, text }], pool: 보기를 뽑을 가까운 구절들, authored: 직접 쓴 이해 문제(없을 수 있음)
 */
export function buildQuiz({ verses, pool, authored, rand }) {
  const out = [];
  const used = new Set();
  const add = (q) => {
    if (!q) return false;
    used.add(q.ref);
    out.push(q);
    return true;
  };
  if (authored) {
    const options = shuffle(authored.options, rand);
    add({ type: 'choice', ref: authored.ref, prompt: authored.text, options, answer: options.indexOf(authored.options[0]) });
  }
  const usable = verses.filter((v) => !isNote(v.text));
  const tryEach = (make) => shuffle(usable, rand).some((v) => !used.has(v.ref) && add(make(v)));
  tryEach((v) => makeBlank(v.ref, v.text, pool, rand));
  tryEach((v) => makeOrder(v.ref, v.text, rand));
  shuffle(verses.map((_, i) => i).slice(0, -1), rand).some((i) => !used.has(verses[i + 1].ref) && add(makeNext(verses, i, rand)));
  if (out.length < 3) tryEach((v) => makeBlank(v.ref, v.text, pool, rand));
  return out;
}

/** 복습 문제 하나. 단계에 따라 빈칸과 순서 맞추기를 번갈아 낸다. */
export function buildReview({ ref, text, pool, box, rand }) {
  const blank = () => makeBlank(ref, text, pool, rand);
  const order = () => makeOrder(ref, text, rand);
  return (box % 2 ? order() ?? blank() : blank() ?? order()) ?? { type: 'recall', ref, text };
}

export function isCorrect(q, response) {
  return response === q.answer; // 고르기는 보기 번호, 순서 맞추기는 이어 붙인 문장
}
