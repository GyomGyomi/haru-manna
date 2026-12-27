// 둥지의 물건. 무엇을 얻었는지는 읽은 기록에서 계산하고, 무엇을 입었는지만 저장한다.
import { isPassageDone } from './progress.js';

export const SLOTS = [['head', '머리'], ['neck', '목'], ['side', '옆자리'], ['bg', '배경']];

const story = (passage) => ({ passage });
const days = (streak) => ({ streak });

/*
 * how: 얻는 방법. passage(그 본문을 읽으면) 또는 streak(연속 며칠, 가장 길었던 기록 기준)
 * verse: 물건을 누르면 보여 줄 구절, evidence: 그 구절에 실제로 적힌 말(테스트가 확인)
 * at: 놓는 자리. 참새 그림 한 변을 1000으로 본 좌표.
 *     머리는 bottom(아랫변), 목은 top(윗변), 옆자리는 바닥에 선다. w는 너비
 */
export const ITEMS = [
  { id: 'sprout-pin', name: '새싹 핀', slot: 'head', how: days(3), verse: '41.4.28', evidence: '싹이요', at: { w: 200, bottom: 34 } },
  { id: 'flower-crown', name: '들꽃 화관', slot: 'head', how: days(7), verse: '40.6.28', evidence: '백합화', at: { w: 600, bottom: 142 } },
  { id: 'fish-hat', name: '큰 물고기 모자', slot: 'head', how: story('32.1.1-17'), verse: '32.1.17', evidence: '큰 물고기', at: { w: 620, bottom: 136 } },
  { id: 'shepherd-scarf', name: '목자 두건', slot: 'head', how: story('42.2.1-14'), verse: '42.2.8', evidence: '목자들', at: { w: 690, bottom: 330 } },
  { id: 'scarf-honey', name: '꿀빛 목도리', slot: 'neck', how: days(1), verse: '2.16.31', evidence: '꿀', at: { w: 640, top: 498 } },
  { id: 'ribbon', name: '체크 리본', slot: 'neck', how: days(14), verse: '20.3.3', evidence: '네 목에 매며', at: { w: 300, top: 512 } },
  { id: 'ark', name: '작은 방주', slot: 'side', how: story('1.6.9-22'), verse: '1.6.14', evidence: '방주', at: { w: 400 } },
  { id: 'manna-basket', name: '만나 바구니', slot: 'side', how: story('2.16.11-26'), verse: '2.16.14', evidence: '작고 둥글며', at: { w: 330 } },
  { id: 'lamb', name: '어린 양', slot: 'side', how: story('19.23.1-6'), verse: '19.23.1', evidence: '목자', at: { w: 380 } },
  { id: 'lion-cub', name: '아기 사자', slot: 'side', how: story('27.6.10-23'), verse: '27.6.22', evidence: '사자들의 입을 봉하셨으므로', at: { w: 370 } },
  { id: 'bg-ladder-night', name: '사닥다리 별밤', slot: 'bg', how: story('1.28.10-22'), verse: '1.28.12', evidence: '사닥다리' },
  { id: 'bg-red-sea', name: '갈라진 바다', slot: 'bg', how: story('2.14.15-31'), verse: '2.14.21', evidence: '물이 갈라져' },
];

export const itemOf = (id) => ITEMS.find((i) => i.id === id) ?? null;
export const isOwned = (state, item) => (item.how.streak ? state.best >= item.how.streak : isPassageDone(state, item.how.passage));
export const ownedItems = (state) => ITEMS.filter((i) => isOwned(state, i));

/** 지금 입고 있는 물건. { head: item, ... } 얻지 못했거나 그림이 없는 것은 뺀다 */
export function outfit(state, art) {
  const out = {};
  for (const [slot] of SLOTS) {
    const item = itemOf(state.worn[slot]);
    if (item && item.slot === slot && art[item.id] && isOwned(state, item)) out[slot] = item;
  }
  return out;
}

/** 참새 그림(1000x1000) 위에서 물건이 놓일 자리 */
export function placeItem(item, { w, h }) {
  const width = item.at.w;
  const height = (width * h) / w;
  if (item.slot === 'head') return { x: 500 - width / 2, y: item.at.bottom - height, w: width, h: height };
  if (item.slot === 'neck') return { x: 500 - width / 2, y: item.at.top, w: width, h: height };
  return { x: 70 - width, y: 992 - height, w: width, h: height };
}
