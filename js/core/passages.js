// 본문 ID: "권.장.시작-끝" (예: 41.4.1-20). 한 본문은 한 장을 넘지 않는다.

const TARGET = 900; // 본문 하나의 목표 글자 수 (약 2분)
const SENTENCE_END = /(라|다|까|냐|뇨|서|멘|요|랴)[)\]]?$/;
const CHARS_PER_MIN = 450;

/** 본문이 아닌 자리 표시. "(없음)", "(9절에 포함되어 있음)" */
export const isNote = (text) => /^\((없음|\d+절에 포함되어 있음)\)$/.test(text);

/** 장을 문장이 끝나는 곳에서 비슷한 길이로 나눈다. → [[시작, 끝, 글자 수], ...] */
export function splitChapter(verses) {
  const lens = verses.map((v) => v.length);
  const total = lens.reduce((a, b) => a + b, 0);
  const k = Math.max(1, Math.min(Math.round(total / TARGET), Math.floor(verses.length / 3)));
  const cuts = [];
  for (let j = 1; j < k; j++) {
    const ideal = (total * j) / k;
    let best = null;
    let pos = 0;
    for (let i = 0; i < verses.length - 1; i++) {
      pos += lens[i];
      if (i + 1 <= (cuts.at(-1) ?? 0) + 1) continue;
      const cost = Math.abs(pos - ideal) + (SENTENCE_END.test(verses[i]) ? 0 : 150) + (isNote(verses[i + 1]) ? 1000 : 0);
      if (!best || cost < best.cost) best = { cost, cut: i + 1 };
    }
    if (best && best.cut < verses.length) cuts.push(best.cut);
  }
  const edges = [0, ...cuts, verses.length];
  return edges.slice(1).map((end, i) => [edges[i] + 1, end, lens.slice(edges[i], end).reduce((a, b) => a + b, 0)]);
}

export const passageId = (book, chapter, start, end) => `${book}.${chapter}.${start}-${end}`;

export function parsePassage(id) {
  const m = /^(\d{1,2})\.(\d{1,3})\.(\d{1,3})-(\d{1,3})$/.exec(id);
  if (!m) return null;
  const [book, chapter, start, end] = m.slice(1).map(Number);
  if (book < 1 || book > 66 || chapter < 1 || start < 1 || end < start) return null;
  return { id, book, chapter, start, end };
}

export function parseRef(ref) {
  const m = /^(\d{1,2})\.(\d{1,3})\.(\d{1,3})$/.exec(ref);
  if (!m) return null;
  const [book, chapter, verse] = m.slice(1).map(Number);
  return book >= 1 && book <= 66 && chapter >= 1 && verse >= 1 ? { book, chapter, verse } : null;
}

const unit = (book) => (book === 19 ? '편' : '장');

export function passageLabel(index, id, { short = false } = {}) {
  const p = parsePassage(id);
  const b = index[p.book - 1];
  const whole = p.start === 1 && p.end === b.chapters[p.chapter - 1][0];
  const ch = `${p.chapter}${unit(p.book)}`;
  return `${short ? '' : `${b.name} `}${ch}${whole ? '' : ` ${p.start}–${p.end}절`}`;
}

export function refLabel(index, ref) {
  const r = parseRef(ref);
  return `${index[r.book - 1].name} ${r.chapter}${unit(r.book)} ${r.verse}절`;
}

/** 그 절이 들어 있는 본문의 ID */
export function passageWith(index, ref) {
  const r = parseRef(ref);
  const [s, e] = index[r.book - 1].chapters[r.chapter - 1][1].find(([a, b]) => a <= r.verse && r.verse <= b);
  return passageId(r.book, r.chapter, s, e);
}

export const minutes = (chars) => Math.max(1, Math.round(chars / CHARS_PER_MIN));

/** 읽기 화면에서 한 번에 여는 묶음. 3절 안팎, 너무 길지 않게. */
export function groupVerses(verses, start) {
  const groups = [];
  let cur = [];
  let len = 0;
  verses.forEach((text, i) => {
    if (cur.length && (len + text.length > 230 || cur.length >= 4)) {
      groups.push(cur);
      cur = [];
      len = 0;
    }
    cur.push({ n: start + i, text });
    len += text.length;
  });
  if (cur.length === 1 && cur[0].text.length < 60 && groups.length) groups.at(-1).push(cur[0]);
  else if (cur.length) groups.push(cur);
  return groups;
}
