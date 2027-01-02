// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-3b14b88c33';
const FILES = ['./', 'js-e7f4e88b4a/cabin.js', 'js-e7f4e88b4a/car.js', 'js-e7f4e88b4a/circuit.js', 'js-e7f4e88b4a/cockpit.js', 'js-e7f4e88b4a/country.js', 'js-e7f4e88b4a/course.js', 'js-e7f4e88b4a/grade.js', 'js-e7f4e88b4a/ground.js', 'js-e7f4e88b4a/input.js', 'js-e7f4e88b4a/kit.js', 'js-e7f4e88b4a/land.js', 'js-e7f4e88b4a/lap.js', 'js-e7f4e88b4a/main.js', 'js-e7f4e88b4a/math.js', 'js-e7f4e88b4a/mountain.js', 'js-e7f4e88b4a/pace.js', 'js-e7f4e88b4a/pass.js', 'js-e7f4e88b4a/photo.js', 'js-e7f4e88b4a/plants.js', 'js-e7f4e88b4a/post.js', 'js-e7f4e88b4a/rain.js', 'js-e7f4e88b4a/rank.js', 'js-e7f4e88b4a/road.js', 'js-e7f4e88b4a/sky.js', 'js-e7f4e88b4a/sound.js', 'js-e7f4e88b4a/tarmac.js', 'js-e7f4e88b4a/track.js', 'js-e7f4e88b4a/traffic.js', 'js-e7f4e88b4a/vehicles.js', 'js-e7f4e88b4a/village.js', 'js-e7f4e88b4a/wet.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
