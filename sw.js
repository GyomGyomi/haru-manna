importScripts('art-files.js'); // 꾸미기 그림 목록 ART_FILES

// 오프라인 지원. 본문은 설치할 때 모두 저장하고, 화면 파일은 새 버전을 먼저 찾는다.
const SHELL = 'manna-shell-8';
const BIBLE = 'manna-bible-1'; // 본문 데이터(app/data)를 다시 만들면 숫자를 올린다
const ORIG = 'manna-orig-1'; // 영어와 원문. 크기 때문에 처음 볼 때 책 단위로 저장한다
const FONTS = 'manna-fonts-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon-192.png', 'icons/icon-512.png',
  'img/bird-awake.webp', 'img/bird-happy.webp', 'img/bird-sleep.webp',
  'art-files.js', 'js/art.js', 'js/main.js', 'js/store.js', 'js/bible.js', 'js/courses.js', 'js/stickers.js',
  'js/dict-refs.js', 'js/core/day.js', 'js/core/auto.js', 'js/core/diary.js', 'js/core/dict.js', 'js/core/docx.js', 'js/core/events.js', 'js/core/items.js', 'js/core/lookup.js', 'js/core/memos.js', 'js/core/passages.js', 'js/core/progress.js',
  'js/ui/diary-docx.js', 'js/ui/dom.js', 'js/ui/memo.js', 'js/ui/pages.js', 'js/ui/pick.js', 'js/ui/scene.js', 'js/ui/sheet.js', 'js/ui/sound.js', 'js/ui/trek.js',
  'js/views/badges.js', 'js/views/bible.js', 'js/views/diary.js', 'js/views/dict.js', 'js/views/home.js', 'js/views/lesson.js', 'js/views/nest.js', 'js/views/notes.js', 'js/views/parts.js', 'js/views/record.js', 'js/views/review.js', 'js/views/start.js'];
const DATA = ['data/index.json', ...Array.from({ length: 66 }, (_, i) => `data/books/${i + 1}.json`)];

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then((c) => c.addAll([...FILES, ...self.ART_FILES])),
    caches.open(BIBLE).then((c) => c.addAll(DATA)),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  const keep = [SHELL, BIBLE, ORIG, FONTS];
  e.waitUntil(caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith('manna-') && !keep.includes(n)).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(cacheFirst(e.request, FONTS));
  else if (url.origin === location.origin) e.respondWith(url.pathname.includes('/data/') ? cacheFirst(e.request, url.pathname.includes('/orig/') ? ORIG : BIBLE) : networkFirst(e.request));
});
