// 온라인이면 항상 최신 화면을 받고, 오프라인이면 저장해 둔 파일로 실행한다.
// CACHE와 FILES는 배포할 때 자동으로 채운다. 다른 게임들과 주소가 같으므로 저장 이름은 반드시 unjeon- 로 시작한다
const CACHE = 'unjeon-2238a4006c';
const FILES = ['./', 'js-bbf39e3e59/cabin.js', 'js-bbf39e3e59/car.js', 'js-bbf39e3e59/circuit.js', 'js-bbf39e3e59/cockpit.js', 'js-bbf39e3e59/country.js', 'js-bbf39e3e59/course.js', 'js-bbf39e3e59/grade.js', 'js-bbf39e3e59/ground.js', 'js-bbf39e3e59/input.js', 'js-bbf39e3e59/kit.js', 'js-bbf39e3e59/land.js', 'js-bbf39e3e59/lap.js', 'js-bbf39e3e59/main.js', 'js-bbf39e3e59/math.js', 'js-bbf39e3e59/mountain.js', 'js-bbf39e3e59/pace.js', 'js-bbf39e3e59/pass.js', 'js-bbf39e3e59/photo.js', 'js-bbf39e3e59/plants.js', 'js-bbf39e3e59/post.js', 'js-bbf39e3e59/probe.js', 'js-bbf39e3e59/rank.js', 'js-bbf39e3e59/road.js', 'js-bbf39e3e59/sky.js', 'js-bbf39e3e59/sound.js', 'js-bbf39e3e59/tarmac.js', 'js-bbf39e3e59/track.js', 'js-bbf39e3e59/traffic.js', 'js-bbf39e3e59/vehicles.js', 'js-bbf39e3e59/village.js', 'lib-87aa92f8f4/three.module.min.js', 'lib-87aa92f8f4/three.core.min.js', 'img-6f659fc771/bark.webp', 'img-6f659fc771/bush.webp', 'img-6f659fc771/crop.webp', 'img-6f659fc771/dry.webp', 'img-6f659fc771/ginkgo.webp', 'img-6f659fc771/grass.webp', 'img-6f659fc771/leaf.webp', 'img-6f659fc771/oak.webp', 'img-6f659fc771/pine.webp', 'img-6f659fc771/pinebark.webp', 'img-6f659fc771/road.webp', 'img-6f659fc771/sky.webp', 'img-6f659fc771/tuft.webp', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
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
