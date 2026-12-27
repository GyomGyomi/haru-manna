// 하늘 장면과 메추라기 메추. 하늘의 밝기(0~1)는 오늘 읽은 만큼이다.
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
    <g transform="translate(270 116) scale(.9)">${quailBody(mood)}</g>
  </svg>`;
}

// 해가 뜨는 왼쪽을 보고 선 메추라기. 앞으로 굽은 깃과 짙은 턱이 특징이다.
function quailBody(mood) {
  const eye = {
    sleep: '<path class="q-line" d="M34 43q6 5 12 0"/>',
    happy: '<path class="q-line" d="M34 44q6-8 12 0"/>',
    awake: '<circle cx="40" cy="42" r="5"/><circle cx="38.4" cy="40.2" r="1.6" fill="#fff"/>',
  }[mood];
  const wing = mood === 'happy'
    ? '<path class="q-wing" d="M60 76c-2-20 14-38 36-42 6 20-4 42-22 48-8 2-13 0-14-6z"/>'
    : '<path class="q-wing" d="M57 71c15-9 36-4 44 8-8 18-29 21-39 10-5-5-7-12-5-18z"/><path class="q-fleck" d="M70 77l4 4 4-4M82 80l4 4 4-4M72 87l4 4 4-4"/>';
  return `<g class="quail">
    <path class="q-foot" d="M56 110v13m-8 0h12M74 110v13m-8 0h12"/>
    <path class="q-plume" d="M47 23C46 11 38 3 26 5c-7 2-8 10-2 13 8 3 15-2 23 5z"/>
    <path class="q-body" d="M44 20c14 0 23 10 24 24 18 2 36 11 45 20 4 5 1 10-5 11 0 26-18 39-44 39-24 0-38-16-38-36 0-10-2-16-3-22-5-20 5-36 21-36z"/>
    <path class="q-belly" d="M27 74c10-7 26-1 32 13 5 11 4 22 2 27-21-1-34-16-34-36z"/>
    <path class="q-throat" d="M24 52c8-2 17 2 19 10-4 8-12 9-17 7-1-6-2-11-2-17z"/>
    <path class="q-brow" d="M31 32q12-7 23 5"/>
    ${eye}
    <path class="q-beak" d="M24 45L11 51l13 6z"/>
    ${wing}
    ${mood === 'sleep' ? '<g class="q-zz"><path d="M82 24h10l-10 12h10"/><path d="M100 8h7l-7 9h7"/></g>' : ''}
  </g>`;
}

export const quail = (mood, cls = '') => `<svg class="mechu ${cls}" viewBox="0 -4 124 132" aria-hidden="true">${quailBody(mood)}</svg>`;
