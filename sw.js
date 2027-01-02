// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-300e08632f';
const FILES = ['./', 'js-387d3d72b0/cabin.js', 'js-387d3d72b0/car.js', 'js-387d3d72b0/circuit.js', 'js-387d3d72b0/cockpit.js', 'js-387d3d72b0/country.js', 'js-387d3d72b0/course.js', 'js-387d3d72b0/grade.js', 'js-387d3d72b0/ground.js', 'js-387d3d72b0/input.js', 'js-387d3d72b0/kit.js', 'js-387d3d72b0/land.js', 'js-387d3d72b0/lap.js', 'js-387d3d72b0/main.js', 'js-387d3d72b0/math.js', 'js-387d3d72b0/mountain.js', 'js-387d3d72b0/night.js', 'js-387d3d72b0/pace.js', 'js-387d3d72b0/pass.js', 'js-387d3d72b0/photo.js', 'js-387d3d72b0/plants.js', 'js-387d3d72b0/post.js', 'js-387d3d72b0/rain.js', 'js-387d3d72b0/rank.js', 'js-387d3d72b0/road.js', 'js-387d3d72b0/sky.js', 'js-387d3d72b0/sound.js', 'js-387d3d72b0/tarmac.js', 'js-387d3d72b0/track.js', 'js-387d3d72b0/traffic.js', 'js-387d3d72b0/vehicles.js', 'js-387d3d72b0/village.js', 'js-387d3d72b0/wet.js', 'js-387d3d72b0/wipe.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
