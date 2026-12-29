// 꾸민 다이어리를 워드 문단으로 옮긴다
import { hasScripture, PAPERS, roomOf, SOURCE, STICKER_PX, TINTS } from '../core/diary.js';
import { COLUMN, docx } from '../core/docx.js';
import { stickerOf } from '../stickers.js';

// 받는 사람의 컴퓨터에 있을 글꼴로 바꾼다
const FONT = { batang: '바탕', gothic: '맑은 고딕', round: '맑은 고딕', hand: '휴먼편지체', brush: '휴먼편지체' };
const POINT = { small: 10, normal: 11, large: 13 };

async function toPng(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const w = 400;
  const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ratio: h / w };
}

const wide = (w) => Math.min((COLUMN * w) / 100, w * STICKER_PX * 0.75); // 화면과 같은 상한. 1px은 0.75포인트

/** boxes: 조각 id → A4 쪽에서의 높이/너비. 워드에서는 줄바꿈이 달라 스티커의 위아래 자리는 어림이다 */
export async function diaryDocx(title, look, laid, boxes) {
  const [, paper, ink, , soft] = PAPERS[look.paper];
  const base = POINT[look.size];
  const font = FONT[look.font];
  const pics = new Map();
  await Promise.all([...new Set(laid.flatMap((b) => b.stickers.map((s) => s.s)))].map(async (id) => {
    const def = stickerOf(id);
    if (def) pics.set(id, await toPng(def.src));
  }));
  const paras = [];
  let pageBreak = false;
  for (const b of laid) {
    if (b.kind === 'break') {
      pageBreak = true;
      continue;
    }
    const [, deep, pale] = TINTS[b.tint];
    const mark = look.paper === 'night' ? pale : deep;
    const slip = b.frame === 'slip' || b.frame === 'tape';
    const frame = slip ? { fill: pale } : b.frame === 'box' ? { box: mark } : b.frame === 'bar' ? { bar: mark } : {};
    const tall = COLUMN * (boxes.get(b.id) ?? 0.2);
    const kinds = {
      title: { size: base * 2, bold: true, color: mark, style: 'Title', line: 300 },
      head: { size: base * 1.35, bold: true, color: mark, style: 'Heading1', line: 300 },
      when: { size: base * 0.85, color: deep },
      verse: { size: base, font: '바탕' },
      from: { size: base * 0.85, color: soft },
      body: { size: base },
    };
    // 윗변에 걸친 스티커는 글을 가리지 않게 위로 올리고 그만큼 띄운다
    const room = roomOf(b);
    const lift = room ? Math.max(0, ...b.stickers.filter((s) => s.y === 0 && pics.has(s.s)).map((s) => wide(s.w) * pics.get(s.s).ratio)) : 0;
    if (lift || (paras.length && !pageBreak)) paras.push({ text: '', font, size: 4, color: ink, line: 240, before: lift, keep: !!lift, breakBefore: !!lift && pageBreak }); // 같은 색 쪽지끼리 붙지 않게 띄운다
    if (lift) pageBreak = false;
    b.parts.forEach((p, i) => {
      const k = kinds[p.as];
      const color = slip ? (['title', 'head', 'when'].includes(p.as) ? deep : '#24333a') : p.as === 'when' ? mark : k.color ?? ink;
      paras.push({
        text: p.text, font, ...k, ...frame, color, align: b.align,
        before: !i && b.kind === 'head' ? 14 : 0, after: i === b.parts.length - 1 ? 8 : 4, keep: i < b.parts.length - 1 || b.kind === 'head', breakBefore: !i && pageBreak,
        pictures: i ? [] : b.stickers.filter((s) => pics.has(s.s)).map((s) => {
          const w = wide(s.w);
          const x = room?.at === 'crown' && s.y === 0 ? COLUMN / 2 + Math.sign(s.x - 50) * wide(Math.abs(s.x - 50)) : (COLUMN * s.x) / 100;
          const h = w * pics.get(s.s).ratio;
          return { key: s.s, name: stickerOf(s.s).name, w, h, r: s.r, x: x - w / 2, y: lift && s.y === 0 ? -h - 6 : (tall * s.y) / 100 - h / 2 };
        }),
      });
    });
    pageBreak = false;
  }
  if (hasScripture(laid)) paras.push({ text: SOURCE, font, size: base * 0.8, color: soft, before: 20 });
  return docx({ title, paper, paras, images: new Map([...pics].map(([k, v]) => [k, v.bytes])) });
}
