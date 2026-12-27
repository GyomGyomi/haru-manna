// 성경 사전. 시험판 10개이며 아직 전문가의 검토를 받지 않았다.
// gist: 한 문장 풀이, here: 그 구절에서의 뜻(큰따옴표 안은 본문 그대로, 테스트가 확인), more: 더 알기
// skip: 글자는 같지만 뜻이 다른 구절, only: 이 구절에만 붙임, basis: 근거 [이름, 주소]
import { parseRef } from './passages.js';

export const KINDS = { word: '낱말', person: '인물', place: '장소', life: '물건과 생활' };

const KDICT = (word) => [`국립국어원 표준국어대사전 "${word}"`, `https://kdict.korean.go.kr/standard/search/searchResult.do?pageSize=10&searchKeyword=${encodeURIComponent(word)}`];
const TEXT = ['개역한글 본문에서 쓰인 곳을 모두 견주어 봄', null];

export const ENTRIES = [
  {
    id: 'garasadae', word: '가라사대', kind: 'word', also: '가로되 말씀',
    gist: '"말씀하시기를"이라는 뜻의 옛말이에요.',
    here: [{ ref: '1.1.3', text: '“하나님이 가라사대 빛이 있으라”는 "하나님이 말씀하시기를, 빛이 있으라"입니다. 창세기 1장에서는 이 말과 함께 세상이 하나씩 생겨납니다.' }],
    more: ['높여서 하는 말이라 대개 하나님과 예수님의 말씀 앞에 나옵니다. 다른 사람이 말할 때는 주로 "가로되"라고 씁니다.', '마태복음 22장 21절에는 두 말이 나란히 나옵니다. 사람들은 "가로되"로, 예수님은 "가라사대"로 대답합니다.'],
    basis: [KDICT('가라사대'), TEXT],
  },
  {
    id: 'gungchang', word: '궁창', kind: 'word', also: '하늘 창공 푸른 하늘',
    gist: '우리 머리 위로 넓게 펼쳐진 하늘이에요.',
    here: [{ ref: '1.1.8', text: '바로 뒤에 뜻이 나옵니다. “하나님이 궁창을 하늘이라 칭하시니라”. 위의 물과 아래의 물 사이를 나누는 자리로 그려집니다.' }],
    more: ['히브리어 낱말은 "두드려 넓게 펴다"라는 말에서 왔습니다. 욥기 37장 18절은 “부은 거울 같은 견고한 궁창”이라고 노래합니다.', '옛사람들이 하늘을 단단한 지붕처럼 여겼다고 보는 학자도 있고, 넓게 트인 공간을 가리킨다고 보는 학자도 있습니다.'],
    quotes: { '18.37.18': '부은 거울 같은 견고한 궁창' },
    basis: [KDICT('궁창'), ['Blue Letter Bible, 히브리어 7549번', 'https://www.blueletterbible.org/lexicon/h7549/esv/wlc'], ['Wikipedia, Firmament', 'https://en.wikipedia.org/wiki/Firmament']],
  },
  {
    id: 'yukchuk', word: '육축', kind: 'life', also: '가축 집짐승 소 양',
    gist: '소나 양처럼 집에서 기르는 짐승, 곧 가축이에요.',
    here: [{ ref: '1.1.26', text: '“공중의 새와 육축과 온 땅과 땅에 기는 모든 것”은 하늘과 땅의 모든 생물을 두루 가리킵니다. 육축은 그 가운데 사람 곁에 사는 짐승입니다.' }],
    more: ['한자로는 "여섯 가지 집짐승"입니다. 우리말 사전은 소, 말, 양, 돼지, 개, 닭을 꼽습니다. 성경에서는 꼭 여섯 가지를 세는 말이 아니라 집짐승 전체를 부르는 말로 쓰입니다.'],
    basis: [KDICT('육축'), TEXT],
  },
  {
    id: 'sikmul', word: '식물', kind: 'word', also: '음식 먹을거리 양식', skip: ['18.8.16', '23.17.10'],
    gist: '풀과 나무가 아니라 "먹을거리"라는 뜻이에요.',
    here: [{ ref: '1.1.29', text: '“너희 식물이 되리라”는 "너희가 먹을 양식이 될 것이다"라는 뜻입니다. 채소와 열매를 사람의 먹을거리로 주시는 장면입니다.' }],
    more: ['지금 흔히 쓰는 식물(植物)과 소리만 같고 한자가 다릅니다. 여기서는 먹을 식(食)을 씁니다.', '이 성경에서 "식물"은 거의 언제나 먹을거리입니다. 심고 자라는 식물을 가리키는 곳은 욥기 8장 16절과 이사야 17장 10절 정도입니다.'],
    basis: [KDICT('식물'), TEXT],
  },
  {
    id: 'augustus', word: '가이사 아구스도', kind: 'person', also: '아우구스투스 카이사르 로마 황제', only: ['42.2.1'],
    gist: '예수님이 나실 때 로마를 다스리던 첫 황제, 아우구스투스예요.',
    here: [{ ref: '42.2.1', text: '“천하로 다 호적하라”고 명령합니다. 여기서 천하는 로마가 다스리던 땅입니다. 이 명령 때문에 요셉과 마리아가 베들레헴으로 가게 됩니다.' }],
    more: ['주전 27년부터 주후 14년까지 황제였습니다.', '"가이사"는 카이사르를 옮긴 말입니다. 처음에는 집안 이름이었는데 나중에는 황제를 부르는 말이 되었습니다. 그래서 다른 곳의 가이사는 다른 황제일 수 있습니다. 누가복음 3장 1절의 “디베료 가이사”는 그다음 황제입니다.'],
    quotes: { '42.3.1': '디베료 가이사' },
    see: ['hojeok', 'bethlehem'],
    basis: [['Wikipedia, Augustus', 'https://en.wikipedia.org/wiki/Augustus'], TEXT],
  },
  {
    id: 'hojeok', word: '호적', kind: 'life', also: '인구 조사 등록',
    gist: '나라가 백성의 이름과 집안을 적어 두는 일, 또는 그 장부예요.',
    here: [{ ref: '42.2.3', text: '“모든 사람이 호적하러 각각 고향으로 돌아가매”. 요셉은 다윗의 집안이라 다윗의 고향 베들레헴으로 갑니다.' }],
    more: ['로마는 세금을 매기려고 사람과 재산을 조사했습니다.', '구레뇨가 맡은 호적은 흔히 주후 6년의 일로 알려져 있습니다. 예수님이 나신 때와 어떻게 맞추어 볼지는 학자들의 의견이 갈립니다.'],
    see: ['augustus'],
    basis: [KDICT('호적'), ['Tyndale House, Was Luke wrong about the census?', 'https://tyndale.cam.ac.uk/explore/articles/was-luke-wrong-about-the-census/'], ['Wikipedia, Census of Quirinius', 'https://en.wikipedia.org/wiki/Census_of_Quirinius']],
  },
  {
    id: 'bethlehem', word: '베들레헴', kind: 'place', also: '다윗의 동네 떡집 에브라다', skip: ['6.19.15', '7.12.8', '7.12.10'],
    gist: '예루살렘에서 남쪽으로 8~10km쯤 떨어진 마을, 예수님이 나신 곳이에요.',
    here: [{ ref: '42.2.4', text: '“베들레헴이라 하는 다윗의 동네”라고 부릅니다. 다윗 왕이 이 마을 이새의 아들이었기 때문입니다.' }],
    more: ['히브리어로 "떡집", 곧 빵의 집이라는 뜻입니다.', '룻이 이삭을 줍던 곳도 여기입니다. 미가 5장 2절은 이 작은 마을에서 이스라엘을 다스릴 이가 나온다고 말합니다.', '여호수아 19장 15절의 베들레헴은 북쪽에 있던 다른 마을입니다.'],
    see: ['augustus', 'guyu'],
    basis: [['Jewish Virtual Library, Bethlehem', 'https://www.jewishvirtuallibrary.org/bethlehem'], TEXT],
  },
  {
    id: 'gangbo', word: '강보', kind: 'life', also: '포대기 배내옷 아기',
    gist: '갓난아기를 감싸는 천, 포대기예요.',
    here: [{ ref: '42.2.7', text: '마리아는 아기를 “강보로 싸서 구유에 뉘었으니”, 갓 태어난 아기에게 하는 보통의 돌봄을 한 것입니다.' }],
    more: ['옛날에는 아기의 몸을 따뜻하고 곧게 하려고 천으로 감쌌습니다.', '에스겔 16장 4절에는 갓난아기에게 하는 일이 차례로 나옵니다. 탯줄을 자르고, 물로 씻기고, 소금을 뿌리고, 강보로 쌉니다.'],
    see: ['guyu'],
    basis: [KDICT('강보'), ['Biola University, What are swaddling clothes?', 'https://biola.edu/blogs/good-book-blog/2021/what-are-swaddling-clothes'], TEXT],
  },
  {
    id: 'guyu', word: '구유', kind: 'life', also: '여물통 마구간 외양간', skip: ['40.21.33', '41.12.1'],
    gist: '짐승의 먹이나 물을 담아 주는 그릇이에요.',
    here: [{ ref: '42.2.7', text: '사람이 눕는 자리가 아니라 짐승의 밥그릇에 아기를 뉘었습니다. 천사는 이것을 목자들이 아기를 알아볼 표로 알려 줍니다.' }],
    more: ['본문에는 구유만 나오고 마구간이라는 말은 없습니다. 구유가 집 안에 있었는지, 따로 떨어진 곳에 있었는지는 적혀 있지 않습니다.', '전해 오는 말로는 베들레헴의 한 동굴에서 나셨다고 합니다. 2세기 글에 처음 보이고, 지금 그 자리라고 전하는 곳에 예수 탄생 교회가 있습니다.'],
    see: ['gangbo', 'sagwan'],
    basis: [KDICT('구유'), ['Wikipedia, Church of the Nativity', 'https://en.wikipedia.org/wiki/Church_of_the_Nativity'], TEXT],
  },
  {
    id: 'sagwan', word: '사관', kind: 'life', also: '여관 객실 손님방 숙소', only: ['42.2.7'],
    gist: '집을 떠난 사람이 묵는 곳이에요. 지금 말로는 여관이나 손님방입니다.',
    here: [{ ref: '42.2.7', text: '“사관에 있을 곳이 없음이러라”. 묵을 자리가 없어서 아기를 구유에 뉘었다는 설명입니다.' }],
    more: ['이 말을 돈 받는 여관이 아니라 어느 집의 손님방으로 보는 학자가 많습니다. 누가복음 22장 11절에서는 같은 그리스어를 “객실”로 옮겼고, 10장 34절의 “주막”은 다른 낱말입니다.', '열왕기나 역대기에 나오는 "사관"은 소리만 같습니다. 거기서는 나라의 일을 적는 관리입니다.'],
    quotes: { '42.22.11': '객실', '42.10.34': '주막' },
    see: ['guyu'],
    basis: [KDICT('舍館'), ['Tyndale House, Not in that poor lowly stable', 'https://tyndale.cam.ac.uk/explore/articles/not-in-that-poor-lowly-stable/'], TEXT],
  },
];

export const entryOf = (id) => ENTRIES.find((e) => e.id === id) ?? null;

/** 본문 전체에서 항목마다 나오는 구절을 찾는다. books[권-1][장-1][절-1] */
export function findRefs(books) {
  const out = Object.fromEntries(ENTRIES.map((e) => [e.id, []]));
  books.forEach((chapters, b) => chapters.forEach((verses, c) => verses.forEach((text, v) => {
    const ref = `${b + 1}.${c + 1}.${v + 1}`;
    for (const e of ENTRIES) if (text.includes(e.word) && !e.skip?.includes(ref) && (!e.only || e.only.includes(ref))) out[e.id].push(ref);
  })));
  return out;
}

/** 풀이가 따온 본문: [구절, 따온 말] */
export const quotesOf = (e) => [
  ...e.here.flatMap((h) => [...h.text.matchAll(/“([^”]+)”/g)].map((m) => [h.ref, m[1]])),
  ...Object.entries(e.quotes ?? {}),
].filter(([ref]) => parseRef(ref));
