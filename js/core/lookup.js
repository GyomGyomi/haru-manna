// 모르는 말 찾아보기: 누른 낱말 다듬기와 바깥 사전·검색 주소
const LONG = ['으로부터', '에서부터', '에게서', '이라도', '이니라', '이러라', '에게로', '께서', '에서', '에게', '으로', '까지', '부터', '이라', '이요', '이니', '이며', '하고', '에는', '와는', '과는'];
const SHORT = ['은', '는', '이', '가', '을', '를', '에', '의', '과', '와'];
const WHOLE = new Set(['여호와', '십자가', '어린이', '브리스가', '아브라함의']); // 끝 글자가 조사가 아닌 말

const bare = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** 조사를 떼어 사전에서 찾기 좋게 다듬는다. 틀릴 수 있어서 화면에서 고칠 수 있게 한다 */
export function stem(raw) {
  const w = bare(raw);
  if (WHOLE.has(w)) return w;
  const end = LONG.find((x) => w.endsWith(x) && w.length - x.length >= 2) ?? SHORT.find((x) => w.endsWith(x) && w.length - x.length >= 2);
  return end ? w.slice(0, -end.length) : w;
}
export const cleanEnglish = (raw) => bare(raw).replace(/[’']s$/, '');

const q = encodeURIComponent;
const google = (text) => `https://www.google.com/search?q=${q(text)}`;
export const translate = (text) => `https://translate.google.com/?sl=en&tl=ko&op=translate&text=${q(text)}`;

/** 바깥에서 찾기: [이름, 주소] */
export function searchLinks(lang, word, { strong } = {}) {
  if (lang === 'ko') return [['구글', google(`성경 ${word} 뜻`)], ['구글 이미지', `https://www.google.com/search?udm=2&q=${q(`성경 ${word}`)}`], ['네이버 국어사전', `https://ko.dict.naver.com/#/search?query=${q(word)}`], ['표준국어대사전', `https://kdict.korean.go.kr/standard/search/searchResult.do?pageSize=10&searchKeyword=${q(word)}`]];
  if (lang === 'en') return [['구글', google(`${word} 뜻`)], ['네이버 영어사전', `https://en.dict.naver.com/#/search?query=${q(word)}`]];
  const name = lang === 'he' ? '히브리어' : '그리스어';
  const links = [['구글', google(`${name} ${word} 뜻 성경`)]];
  if (strong) links.push(['원어 사전 (영어)', `https://www.blueletterbible.org/lexicon/${lang === 'he' ? 'h' : 'g'}${strong}`]);
  return links;
}

/** "낱말|번호 낱말|번호" → [{ word, strong }] */
export const parseWords = (s) => (s ? s.split(' ').map((x) => {
  const [word, strong] = x.split('|');
  return { word, strong };
}) : []);
export const originalLang = (book) => (book < 40 ? 'he' : 'el');

/** 글줄에서 at 자리에 있는 낱말의 번호(띄어쓰기로 셈) */
export function wordIndexAt(text, at) {
  if (!text.trim()) return -1;
  const before = text.slice(0, at).split(/\s+/);
  return Math.min(before.length - 1, text.trim().split(/\s+/).length - 1);
}
