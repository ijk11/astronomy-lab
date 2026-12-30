/* 천문연구 — 앱 껍데기 캐시.
   VERSION 은 손으로 고치지 않는다. node tools/stamp.mjs 가 파일 내용의 지문으로 새로 찍는다. */
const VERSION = 'astronomy-lab-2253a6bc29b3';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './assets/three.bundle.js', './assets/coast.js', './assets/astro.js', './assets/content.js',
  './assets/kit.js', './assets/scenes-sky.js', './assets/scenes-orbit.js', './assets/scenes-axis.js', './assets/scenes-calendar.js', './assets/app.js',
  './assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png',
];

/* 브라우저의 HTTP 캐시에 남은 옛 파일이 새 판에 섞이지 않게 reload 로 받는다 */
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('astronomy-lab-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* 껍데기는 판(VERSION) 단위로만 바뀐다. 파일을 하나씩 갱신하면 새 것과 옛 것이 섞여 깨질 수 있다. */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
