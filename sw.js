// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-bee17784cd';
const FILES = ['./', 'js-99a00a15d4/cabin.js', 'js-99a00a15d4/car.js', 'js-99a00a15d4/circuit.js', 'js-99a00a15d4/cockpit.js', 'js-99a00a15d4/country.js', 'js-99a00a15d4/course.js', 'js-99a00a15d4/grade.js', 'js-99a00a15d4/ground.js', 'js-99a00a15d4/input.js', 'js-99a00a15d4/kit.js', 'js-99a00a15d4/land.js', 'js-99a00a15d4/lap.js', 'js-99a00a15d4/main.js', 'js-99a00a15d4/math.js', 'js-99a00a15d4/mountain.js', 'js-99a00a15d4/night.js', 'js-99a00a15d4/pace.js', 'js-99a00a15d4/pass.js', 'js-99a00a15d4/photo.js', 'js-99a00a15d4/plants.js', 'js-99a00a15d4/post.js', 'js-99a00a15d4/rain.js', 'js-99a00a15d4/rank.js', 'js-99a00a15d4/road.js', 'js-99a00a15d4/sky.js', 'js-99a00a15d4/sound.js', 'js-99a00a15d4/tarmac.js', 'js-99a00a15d4/track.js', 'js-99a00a15d4/traffic.js', 'js-99a00a15d4/vehicles.js', 'js-99a00a15d4/village.js', 'js-99a00a15d4/wet.js', 'js-99a00a15d4/wipe.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
