// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-f62702f430';
const FILES = ['./', 'js-880180212b/cabin.js', 'js-880180212b/car.js', 'js-880180212b/circuit.js', 'js-880180212b/cockpit.js', 'js-880180212b/country.js', 'js-880180212b/course.js', 'js-880180212b/grade.js', 'js-880180212b/ground.js', 'js-880180212b/input.js', 'js-880180212b/kit.js', 'js-880180212b/land.js', 'js-880180212b/lap.js', 'js-880180212b/main.js', 'js-880180212b/math.js', 'js-880180212b/mountain.js', 'js-880180212b/pace.js', 'js-880180212b/pass.js', 'js-880180212b/photo.js', 'js-880180212b/plants.js', 'js-880180212b/post.js', 'js-880180212b/rank.js', 'js-880180212b/road.js', 'js-880180212b/sky.js', 'js-880180212b/sound.js', 'js-880180212b/tarmac.js', 'js-880180212b/track.js', 'js-880180212b/traffic.js', 'js-880180212b/vehicles.js', 'js-880180212b/village.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
