// 하늘 장면과 참새 캐릭터. 하늘의 밝기(0~1)는 오늘 읽은 만큼이다.
const STOPS = {
  top: ['#1b2f52', '#4a6d96', '#8fcbdc'],
  low: ['#4b5f8a', '#f0a884', '#fbe7b4'],
  far: ['#263f5c', '#6d7f86', '#9cc3ab'],
  mid: ['#1d3449', '#4a6a64', '#72aa88'],
  near: ['#142734', '#2f5149', '#4d8a69'],
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(name, t) {
  const stops = STOPS[name];
  const i = t < 0.5 ? 0 : 1;
  const k = (t - i * 0.5) * 2;
  const a = hex(stops[i]), b = hex(stops[i + 1]);
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(' ')})`;
}

const vars = (t) => ({
  ...Object.fromEntries(Object.keys(STOPS).map((n) => [`--${n}`, mix(n, t)])),
  '--sun': `${-112 * t}px`,
  '--stars': Math.max(0, 1 - t * 1.6),
});
const style = (t) => Object.entries(vars(t)).map(([k, v]) => `${k}:${v}`).join(';');

export function setLight(el, t) {
  for (const [k, v] of Object.entries(vars(t))) el.style.setProperty(k, v);
}

const STARS = [[40, 34], [92, 70], [138, 26], [188, 58], [236, 22], [292, 64], [338, 30], [386, 74], [430, 40], [462, 92], [22, 104], [262, 98], [158, 104]];
const GRAINS = [[30, 214], [66, 226], [104, 209], [150, 222], [196, 212], [300, 226], [420, 219], [454, 208], [250, 231], [388, 231]];

export function scene(light, mood) {
  return `<svg class="scene" viewBox="0 0 480 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="${style(light)}">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop class="s-top" offset="0"/><stop class="s-low" offset=".8"/></linearGradient></defs>
    <rect width="480" height="240" fill="url(#sky)"/>
    <g class="s-stars">${STARS.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 2}"/>`).join('')}</g>
    <circle class="s-sun" cx="128" cy="222" r="34"/>
    <path class="s-far" d="M0 172c60-34 112-30 170-8s120 14 176-12 98-18 134 0v88H0z"/>
    <path class="s-mid" d="M0 196c72-26 150-20 226-4s170 10 254-16v64H0z"/>
    <path class="s-near" d="M0 210c96-16 190-10 262-2s150 4 218-10v42H0z"/>
    <g class="s-grains">${GRAINS.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${4 + (i % 3)}" ry="${2.4 + (i % 2)}"/>`).join('')}</g>
    <g class="scene-bird mood-${mood}"><ellipse class="shade" cx="330" cy="229" rx="38" ry="4"/><image href="${src(mood)}" x="268" y="106" width="124" height="124"/>${mood === 'sleep' ? `<g transform="translate(378 92)">${zz}</g>` : ''}</g>
  </svg>`;
}

// 표정 그림은 모두 같은 몸에 눈과 부리만 다르다. scripts/make-character.py가 만든다.
const src = (mood) => `img/bird-${mood}.webp`;
const zz = '<g class="zz"><path d="M0 14h10L0 26h10"/><path d="M17 0h7l-7 9h7"/></g>';

export const bird = (mood) => `<span class="bird"><img src="${src(mood)}" alt="" width="640" height="640">${mood === 'sleep' ? `<svg viewBox="-3 -3 30 32" aria-hidden="true">${zz}</svg>` : ''}</span>`;
