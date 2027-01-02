// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-6895ac3a0d';
const FILES = ['./', 'js-d01451be3a/cabin.js', 'js-d01451be3a/car.js', 'js-d01451be3a/carry.js', 'js-d01451be3a/circuit.js', 'js-d01451be3a/cockpit.js', 'js-d01451be3a/country.js', 'js-d01451be3a/course.js', 'js-d01451be3a/grade.js', 'js-d01451be3a/ground.js', 'js-d01451be3a/input.js', 'js-d01451be3a/kit.js', 'js-d01451be3a/land.js', 'js-d01451be3a/lap.js', 'js-d01451be3a/main.js', 'js-d01451be3a/mates.js', 'js-d01451be3a/math.js', 'js-d01451be3a/mountain.js', 'js-d01451be3a/night.js', 'js-d01451be3a/pace.js', 'js-d01451be3a/pass.js', 'js-d01451be3a/photo.js', 'js-d01451be3a/plants.js', 'js-d01451be3a/post.js', 'js-d01451be3a/rain.js', 'js-d01451be3a/rank.js', 'js-d01451be3a/road.js', 'js-d01451be3a/sky.js', 'js-d01451be3a/sound.js', 'js-d01451be3a/tarmac.js', 'js-d01451be3a/track.js', 'js-d01451be3a/traffic.js', 'js-d01451be3a/vehicles.js', 'js-d01451be3a/village.js', 'js-d01451be3a/wet.js', 'js-d01451be3a/wipe.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
