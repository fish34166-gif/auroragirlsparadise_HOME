/* 걸즈파라 포털 서비스워커 — 앱 설치(PWA) + 이미지·폰트 캐시
   HTML 화면은 항상 인터넷에서 먼저 받아서(업데이트가 바로 반영돼요), 연결이 안 될 때만 저장본을 보여줘요.
   코드를 크게 바꿔서 올릴 때는 아래 VERSION 숫자만 올리면 이전 저장본이 정리돼요. */
const VERSION = 'v1';
const CACHE = 'gp-' + VERSION;
const SHELL = ['./', './manifest.webmanifest', './app-icon-192.png', './favicon-64.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gp-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;            // Firebase·구글 폰트 등 외부 요청은 건드리지 않아요
  if (/\.(mp3|ogg|wav|m4a|mp4)$/i.test(url.pathname)) return;  // 음원은 용량이 커서 브라우저에 맡겨요
  if (req.headers.has('range')) return;

  // 화면(HTML): 인터넷 먼저, 느리거나 끊기면 저장본
  if (req.mode === 'navigate') {
    e.respondWith(
      Promise.race([fetch(req), timeout(4000)])
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || caches.match('./') || Response.error()))
    );
    return;
  }

  // 이미지(해시가 이름에 붙어 있어요)·폰트·아이콘: 저장본 먼저, 없으면 받아서 저장
  if (/\/assets\//.test(url.pathname) || /\.(webp|png|jpg|jpeg|svg|ttf|woff2?|webmanifest)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;      // 저장본이 있으면 바로 보여주고, 뒤에서 조용히 새로 받아 둬요
      })
    );
  }
});
