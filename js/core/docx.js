// 워드 파일(.docx) 만들기. docx는 xml 몇 개를 묶은 zip이라 라이브러리 없이 만든다
const enc = new TextEncoder();
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
const crc32 = (bytes) => {
  let c = ~0;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return ~c >>> 0;
};

/** [[이름, 글 또는 바이트], …] → 압축하지 않은 zip */
export function zip(files) {
  const parts = [];
  const list = [];
  let at = 0;
  for (const [name, body] of files) {
    const n = enc.encode(name);
    const data = typeof body === 'string' ? enc.encode(body) : body;
    // 버전 20, 이름은 UTF-8(0x800), 압축 없음, 날짜는 1980-01-01
    const info = [20, 0x800, 0, 0, 0x21];
    const h = new DataView(new ArrayBuffer(30));
    const c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    for (const [v, base] of [[h, 4], [c, 6]]) {
      info.forEach((x, i) => v.setUint16(base + i * 2, x, true));
      v.setUint32(base + 10, crc32(data), true);
      v.setUint32(base + 14, data.length, true);
      v.setUint32(base + 18, data.length, true);
      v.setUint16(base + 22, n.length, true);
    }
    c.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), n, data);
    list.push(new Uint8Array(c.buffer), n);
    at += 30 + n.length + data.length;
  }
  const size = list.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let p = 0;
  for (const part of [...parts, ...list, new Uint8Array(end.buffer)]) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

const xml = (s) => String(s).replace(/[^\t\n\r\u0020-\ud7ff\ud800-\udfff\ue000-\ufffd]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const EMU = 9525 * 96 / 72; // 1포인트
export const COLUMN = 451; // 글이 놓이는 너비(포인트). A4에서 여백 2.54cm씩 뺀 것

function drawing(p, n) {
  const w = Math.round(p.w * EMU);
  const h = Math.round(p.h * EMU);
  return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${n}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>
<wp:positionH relativeFrom="column"><wp:posOffset>${Math.round(p.x * EMU)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${Math.round(p.y * EMU)}</wp:posOffset></wp:positionV>
<wp:extent cx="${w}" cy="${h}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${n}" name="${xml(p.name)}" descr="${xml(p.name)}"/><wp:cNvGraphicFramePr/>
<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${xml(p.name)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${p.rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm rot="${Math.round(((p.r % 360) + 360) % 360 * 60000)}"><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
}

/**
 * paras: [{ text, font, size(포인트), color, bold, align, fill, box, bar, before, after, keep, style, breakBefore, pictures }]
 *   fill, box, bar는 칠·테두리·옆줄의 색("#rrggbb"). 이어진 문단의 것이 같으면 워드가 한 덩어리로 그린다
 *   pictures: [{ name, key, x, y, w, h, r }] 단위는 포인트, 자리는 문단 왼쪽 위에서부터
 * images: Map key → PNG 바이트
 */
export function docx({ title, paper, paras, images = new Map() }) {
  const hex = (c) => c.replace('#', '').toUpperCase();
  const rels = new Map([...images.keys()].map((k, i) => [k, { rel: `rIdImg${i + 1}`, file: `media/image${i + 1}.png` }]));
  let n = 0;
  const para = (p) => {
    const edge = (side, color, size, space) => `<w:${side} w:val="single" w:sz="${size}" w:space="${space}" w:color="${hex(color)}"/>`;
    const line = p.box ?? p.fill;
    const borders = p.bar ? edge('left', p.bar, 24, 10) : line ? edge('top', line, 12, 8) + edge('left', line, 12, 8) + edge('bottom', line, 12, 8) + edge('right', line, 12, 8) : '';
    const inset = borders ? ` w:left="200" w:right="${p.bar ? 0 : 200}"` : '';
    const font = xml(p.font);
    const run = `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/>${p.bold ? '<w:b/>' : ''}<w:color w:val="${hex(p.color)}"/><w:sz w:val="${Math.round(p.size * 2)}"/><w:szCs w:val="${Math.round(p.size * 2)}"/></w:rPr>`;
    return `<w:p><w:pPr>${p.style ? `<w:pStyle w:val="${p.style}"/>` : ''}${p.keep ? '<w:keepNext/>' : ''}<w:keepLines/>${p.breakBefore ? '<w:pageBreakBefore/>' : ''}${borders ? `<w:pBdr>${borders}</w:pBdr>` : ''}${p.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${hex(p.fill)}"/>` : ''}<w:spacing w:before="${Math.round((p.before ?? 0) * 20)}" w:after="${Math.round((p.after ?? 0) * 20)}" w:line="${p.line ?? 360}" w:lineRule="auto"/>${inset ? `<w:ind${inset}/>` : ''}<w:jc w:val="${p.align ?? 'left'}"/></w:pPr>${(p.pictures ?? []).map((x) => drawing({ ...x, rel: rels.get(x.key).rel }, ++n)).join('')}${p.text.split(/\r?\n/).map((t, i) => `<w:r>${run}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(t)}</w:t></w:r>`).join('')}</w:p>`;
  };
  const body = paras.map(para).join('\n');
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/settings" Target="settings.xml"/>${[...rels.values()].map((r) => `<Relationship Id="${r.rel}" Type="${REL}/image" Target="${r.file}"/>`).join('')}</Relationships>`],
    ['word/settings.xml', `${HEAD}<w:settings ${NS}><w:displayBackgroundShape/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/styles.xml', `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`],
    ['word/document.xml', `${HEAD}<w:document ${NS}><w:background w:color="${hex(paper)}"/><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ...[...images].map(([k, png]) => [`word/${rels.get(k).file}`, png]),
  ]);
}
