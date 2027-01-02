// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-15e5fc150f';
const FILES = ['./', 'js-e0a205ff60/cabin.js', 'js-e0a205ff60/car.js', 'js-e0a205ff60/circuit.js', 'js-e0a205ff60/cockpit.js', 'js-e0a205ff60/country.js', 'js-e0a205ff60/course.js', 'js-e0a205ff60/grade.js', 'js-e0a205ff60/ground.js', 'js-e0a205ff60/input.js', 'js-e0a205ff60/kit.js', 'js-e0a205ff60/land.js', 'js-e0a205ff60/lap.js', 'js-e0a205ff60/main.js', 'js-e0a205ff60/math.js', 'js-e0a205ff60/mountain.js', 'js-e0a205ff60/pace.js', 'js-e0a205ff60/pass.js', 'js-e0a205ff60/photo.js', 'js-e0a205ff60/plants.js', 'js-e0a205ff60/post.js', 'js-e0a205ff60/probe.js', 'js-e0a205ff60/rank.js', 'js-e0a205ff60/road.js', 'js-e0a205ff60/sky.js', 'js-e0a205ff60/sound.js', 'js-e0a205ff60/tarmac.js', 'js-e0a205ff60/track.js', 'js-e0a205ff60/traffic.js', 'js-e0a205ff60/vehicles.js', 'js-e0a205ff60/village.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const fresh = r => fetch(r, { cache: 'no-cache' });
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fresh(f).then(r => { if (!r.ok) throw Error(f); return c.put(f, r); })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('unjeon-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), page = e.request.mode === 'navigate';
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = page ? './' : e.request, saved = () => caches.open(CACHE).then(c => c.match(key));
  const load = () => fresh(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
    return r;
  });
  // 폴더 이름에 내용 표시(js-…, lib-…, img-…)가 붙은 파일은 바뀌지 않으므로 저장해 둔 것을 먼저 쓴다
  if (/\/(js|lib|img)-[0-9a-f]{10}\//.test(u.pathname)) e.respondWith(saved().then(m => m || load()));
  else e.respondWith(load().catch(() => saved().then(m => m || Response.error())));
});
