/* 운전석. 그리기 순서 : 거울 → 바깥 → 차 안 → 마지막 손질
   시험용 주소 : ?shot&s=300&kmh=58 (한 장면), ?auto (혼자 달리기), ?c=circuit (서킷. 주소에 없으면 지난번에 고른 길) */
import * as T from 'three';
import { lerp, clamp, smooth } from './kit.js';
import { setAir, makeSky, skyLight } from './sky.js';
import { makeCabin, EYE, MID } from './cabin.js';
import { loadPhotos, COUNT } from './photo.js';
import { Post } from './post.js';
import { Car, Driver, CAR, wheelOf } from './car.js';
import { input, startTilt, layout, center, bindPedals, readInput, readView, releaseAll } from './input.js';
import { Sound } from './sound.js';
import { Lap, clock as mmss, signed } from './lap.js';
import * as country from './country.js';
import * as circuit from './circuit.js';
import { MOVE } from './land.js';
import { Pace } from './pace.js';
const Q = new URLSearchParams(/[?&]fps\b/.test(location.search) ? 'fps' : ''), num = (k, d) => Q.has(k) ? +Q.get(k) : d, KEEP = (k, v) => { try { if (v !== undefined) localStorage[k] = v; return localStorage[k]; } catch { } }, which = (Q.get('c') ?? KEEP('unjeonCourse')) === 'circuit' ? 'circuit' : 'country', RACE = which === 'circuit', mod = { country, circuit }[which], $ = i => document.getElementById(i), STILL = Q.has('shot'), AUTO = Q.has('auto'), D2R = Math.PI / 180;
const st = { s: num('s', RACE ? 300 : 452), off: num('off', RACE ? -2.9 : 1.75), kmh: num('kmh', RACE ? 94 : 58), rpm: num('rpm', RACE ? 3850 : 1480), steer: num('steer', RACE ? 42 : -11), pitch: num('pitch', 0), roll: num('roll', 0) };
const stage = $('stage'), renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false });
renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = num('ex', 1.04); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = false;
let step = 0; const STEPS = COUNT + (RACE ? 15 : 15) + 3, tick = () => { step++; $('bar').style.width = Math.min(100, step / STEPS * 100) + '%'; }, wait = () => new Promise(r => setTimeout(r)), times = {}, clock = performance.now(); let mark = clock; const lap = n => { const t = performance.now(); times[n] = Math.round(t - mark); mark = t; };
setAir(mod.look); await loadPhotos(tick); lap('photo');
const W = await mod.build(renderer, tick), L = W.look; lap('land'); await wait();
const env = skyLight(renderer, L, L.ground), cab = makeCabin(env, L); if (RACE) Post.inside(cab.scene); lap('cabin'); tick(); await wait();
const world = new T.Scene(); world.fog = new T.Fog(0xffffff, 1, 2); world.environment = env; world.environmentIntensity = num('env', .58); world.add(makeSky(L), W.group);
const SB = 50, SM = 2048, sun = new T.DirectionalLight(new T.Color(...L.sunCol), L.sunPow); sun.castShadow = true; sun.shadow.mapSize.set(SM, SM); Object.assign(sun.shadow.camera, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 1.6; world.add(sun, sun.target);
/* 내 차가 길에 드리우는 그림자 */
{ const g = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), o = new T.Group(); for (const [w, h, d, y, z] of [[1.84, .62, 4.5, .62, 0], [1.5, .5, 2.5, 1.18, .35]]) { const b = new T.Mesh(new T.BoxGeometry(w, h, d), g); b.position.set(0, y, z); b.castShadow = true; o.add(b); } world.add(o); W.body = o; }
const post = new Post(renderer, num('ms', 4)), cam = new T.PerspectiveCamera(40, 2, .5, 6000), inner = new T.PerspectiveCamera(40, 2, .05, 20), car3 = new T.Object3D(), M4 = new T.Matrix4(); cam.matrixAutoUpdate = false;
/* 가로 시야각을 먼저 정하고, 지평선을 화면 가운데보다 조금 위에 둔다(기둥이 기울어 보이지 않게 렌즈를 밀어서) */
const HFOV = num('fov', 84), SKYLINE = num('sky', .405); let VW = 874, VH = 402, LV = num('tilt', 0), scale = num('scale', STILL ? 1 : .74), DPR = 1;
function fit(lock) { [VW, VH] = layout(stage, lock === true); DPR = Math.min(devicePixelRatio, num('dpr', 3)); renderer.setPixelRatio(DPR); renderer.setSize(VW, VH, false); const tx = Math.tan(HFOV * Math.PI / 360), H = 2 * tx * VH / VW; for (const c of [cam, inner]) { const n = c.near; c.projectionMatrix.makePerspective(-tx * n, tx * n, H * SKYLINE * n, -H * (1 - SKYLINE) * n, n, c.far); c.userData.P = c.projectionMatrix.clone(); } level(LV); post.size(VW * DPR * scale, VH * DPR * scale); }
/* 휴대폰을 돌린 만큼 그림을 화면 한가운데를 축으로 반대로 돌린다. 보닛과 지평선이 늘 수평으로 보인다. a = 오른쪽으로 돌린 각(도) */
function level(a) { LV = a; const c = Math.cos(a * D2R), s = Math.sin(a * D2R), k = VW / VH; for (const o of [cam, inner]) { o.projectionMatrix.set(c, -s / k, 0, 0, s * k, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1).multiply(o.userData.P); o.projectionMatrixInverse.copy(o.projectionMatrix).invert(); } }
/* ---- 차와 눈의 자리 ---- */
const START = RACE ? [W.C.L - 5.3, -2.7] : [190, 1.75], car = new Car(W.C, ...START), driver = new Driver(car), BACK = .32; let lit = 1;
const laps = RACE ? new Lap(W.C.L, (() => { try { return JSON.parse(KEEP('unjeonLap') ?? 'null'); } catch { } })(), b => KEEP('unjeonLap', JSON.stringify(b))) : null;
function put(s, off = RACE ? W.C.val(W.C.ideal, s) : 1.75, kmh = RACE ? W.C.val(W.C.speed, s) * 3.6 : 58, steer) { car.reset(s, off); car.u = kmh / 3.6; car.rpm = st.rpm; car.gear = 5; car.still = true; const k = W.C.at(s).k; car.sw = steer ?? (Math.atan(k * 2.8) + .0027 * k * car.u ** 2) / D2R * CAR.ratio; car.ay = car.u * car.u * k; for (let i = 0; i < 90; i++) car.body(1 / 60); }
if (STILL) put(st.s, st.off, st.kmh, Q.has('steer') ? st.steer : undefined);
function pose(dt) {
  MOVE.value = Math.abs(car.u) / 60;
  const psi = car.psi, S = Math.sin(psi), K = Math.cos(psi), x = car.x - S * BACK - K * MID, z = car.z + K * BACK - S * MID, y = car.yG + car.heave + car.buzz + EYE, p = car.pG + car.pitch + st.pitch * D2R, r = -(car.rG + car.roll) + st.roll * D2R, hx = car.headX, hz = car.headZ; cab.wheel.rotation.z = -car.sw * D2R; W.body.position.set(car.x, car.yG, car.z); W.body.rotation.set(car.pG, -psi, -car.rG, 'YXZ');
  car3.position.set(x, y, z); car3.rotation.set(p, -psi, r, 'YXZ'); car3.updateMatrixWorld(true); cam.matrix.copy(car3.matrixWorld).multiply(M4.makeTranslation(hx, 0, hz)); cam.matrixWorldNeedsUpdate = true; inner.position.set(hx, 0, hz);
  /* 그림자가 기어다니지 않게, 빛의 방향에서 본 격자에 맞춰 옮긴다 */
  const f = new T.Vector3(x + Math.sin(psi) * 30, y - EYE, z - Math.cos(psi) * 30), lm = new T.Matrix4().lookAt(L.sunDir, new T.Vector3(), new T.Vector3(0, 1, 0)), li = lm.clone().invert(), tx = 2 * SB / SM; f.applyMatrix4(li); f.x = Math.round(f.x / tx) * tx; f.y = Math.round(f.y / tx) * tx; f.applyMatrix4(lm); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(L.sunDir, 200);
  const inv = new T.Quaternion().setFromRotationMatrix(car3.matrixWorld).invert(), d = L.sunDir.clone().applyQuaternion(inv); cab.sun.position.copy(d).multiplyScalar(4).add(cab.sun.target.position); cab.scene.environmentRotation.set(0, psi, 0);
  /* 나무 그늘에 들어가면 차 안도 어두워진다 */
  if (W.shade) { let s = 0; for (const o of [-.4, .6, 1.6]) s += W.shade.at(x + Math.sin(psi) * o + Math.cos(psi) * .3, z - Math.cos(psi) * o + Math.sin(psi) * .3) / 3; lit += (s - lit) * (dt ? Math.min(1, dt * 24) : 1); } cab.light(lit); W.update?.(x, z, performance.now() / 1000);
}
/* ---- 계기판과 가운데 화면 ---- */
const LIMIT = [[0, 40], [225, 60], [1500, 40], [1900, 60], [2575, 50], [3072, 40]], lim = s => LIMIT.reduce((a, [p, v]) => s >= p ? v : a, 40); let P0 = null, trip = 0, tDrive = 0;
/* 다음 굽이를 편하게 돌 수 있는 빠르기(옆으로 0.5g)와 굽이 들머리까지 남은 거리 */
function nextTurn() { const C = W.C, T0 = nextTurn.T ??= C.turns.map(t => { let v = 1e9, at = t.s0; for (let s = t.s0 - 20; s < t.s1 + 20; s += 2) { const q = Math.sqrt(4.9 / Math.max(1e-4, Math.abs(C.val(C.kLine, C.wrap(s))))); if (q < v) { v = q; at = s; } } return { s0: t.s0, at, v, kmh: Math.round(v * 3.6 / 5) * 5, right: t.R > 0 }; }), t = T0.find(t => t.at > car.s) ?? T0[0], go = a => { const d = a - car.s; return d < -C.L / 2 ? d + C.L : d; }, far = Math.max(0, go(t.s0)), room = Math.max(4, go(t.at) - 12); return { kmh: t.kmh, right: t.right, far, hurry: (car.u * car.u - t.v * t.v) / 2 / room > 3.6 }; }
function gauges() { const line = RACE ? { turn: nextTurn(), line3: laps.n ? laps.n + '랩째' : '출발 전' } : { line1: (car.odo / 1000).toFixed(1) + ' km', line2: '평균 ' + (tDrive > 5 ? Math.round(car.odo / tDrive * 3.6) : 0) + ' km/h', line3: '바깥 17°C' }; cab.gauges({ kmh: car.kmh, rpm: car.rpm, gear: car.dir, fuel: .68, esc: car.esc > 0, ...line }); }
function nav() {
  P0 ??= Array.from({ length: Math.ceil(W.C.L / 8) }, (_, i) => { const q = W.C.at(i * 8); return [q.x, q.z]; }); const now = new Date(2027, 8, 20, 10, 20 + tDrive / 60), clock = `오전 ${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
  /* 서킷 : 한 바퀴를 다 보여 준다. 출발하는 곧은길이 위에 오게 눕힌다 */
  if (RACE) { const B = nav.box ??= P0.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [1e9, -1e9, 1e9, -1e9]), k = .485, f = (x, z) => [280 - (z - (B[2] + B[3]) / 2) * k, 176 + (x - (B[0] + B[1]) / 2) * k], fin = laps.run ? laps : null; nav.map ??= P0.map(p => f(...p));
    const q = W.C.pos(0, -14), e = W.C.pos(0, 14); cab.nav({ name: W.name, map: nav.map, line: [f(q[0], q[2]), f(e[0], e[2])], thin: true, here: f(car.x, car.z), head: car.psi + Math.PI / 2, loop: true, mapBg: '#151b22', clock, rows: [['이번 랩', fin ? mmss(laps.t).slice(0, -1) : '-'], ['가장 빠른 랩', mmss(laps.best?.t)], laps.run && !laps.clean ? ['트랙 이탈', '기록 제외'] : ['차이', signed(laps.diff)]] }); return; }
  const c = Math.cos(-car.psi), n = Math.sin(-car.psi), k = .62, left = W.C.wrap(190 - car.s - .01) / 1000;
  cab.nav({ name: W.name, map: P0.map(([x, z]) => { const a = x - car.x, b = z - car.z; return [250 + (a * c - b * n) * k, 250 + (a * n + b * c) * k]; }), here: [250, 250], head: 0, loop: true, mapBg: '#12201c', clock, rows: [['제한 속도', lim(car.s) + ' km/h'], ['남은 거리', left.toFixed(1) + ' km'], ['주행 시간', `${tDrive / 60 | 0}:${String((tDrive | 0) % 60).padStart(2, '0')}`]] });
}
/* ---- 한 장 그리기 ---- */
let frameNo = 0;
function mirror(i) {
  const m = cab.mirrors[i], c = m.cam, go = (n, far) => { const k = n / m.near; c.projectionMatrix.makePerspective(m.l * k, m.r * k, m.t * k, m.b * k, n, far); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); };
  renderer.setRenderTarget(m.rt); renderer.clear(); c.matrix.multiplyMatrices(car3.matrixWorld, m.base); c.matrixWorldNeedsUpdate = true; c.layers.set(0); go(i ? 1.2 : 2.9, 4000); renderer.render(world, c);
  renderer.clearDepth(); c.matrix.copy(m.base); c.matrixWorldNeedsUpdate = true; c.layers.set(i ? 3 : 2); go(m.near, 8); renderer.render(cab.scene, c);
}
function draw(both) {
  renderer.info.reset(); renderer.shadowMap.needsUpdate = true; if (both) { mirror(0); mirror(1); } else mirror(frameNo & 1);
  renderer.setRenderTarget(post.rt); renderer.clear(); renderer.render(world, cam); renderer.clearDepth(); renderer.shadowMap.needsUpdate = true; renderer.render(cab.scene, inner); if (RACE && !Q.has('noblur')) post.move(cam, MOVE.value, car.r / 60, EYE); post.end(frameNo++, scale);
}
/* ---- 달리기 ---- */
const snd = new Sound(); let mode = 'title', last = 0, acc = 0, tG = 0, tN = 0, held = true, ms = 16.7; const ctl = { wheel: 0, gas: 0, brake: 0 }, pace = new Pace(scale);
function sim(dt) {
  if (AUTO) Object.assign(ctl, driver.ctl(dt)); else { readInput(dt); ctl.wheel = wheelOf(input.tilt, car.kmh, [.78, 1, 1.28][input.sens]); ctl.gas = input.gas; ctl.brake = input.brake; if (held) { if (input.used) held = false; else ctl.brake = .5; } }
  move(dt, ctl); if (car.kmh > 1) tDrive += dt;
}
function move(dt, c) {
  const px = car.x, pz = car.z, s0 = car.s; car.step(dt, c); laps?.step(dt, s0, car.s, car.off);
  if (!RACE && Math.abs(car.off) > 6) for (const e of [1.35, -1.35]) { const X = car.x + Math.sin(car.psi) * e, Z = car.z - Math.cos(car.psi) * e; if (Math.sign(car.u) === Math.sign(e) && W.trunk(X, Z, .95)) { car.hit = Math.min(1, Math.abs(car.u) / 12); car.x = px; car.z = pz; car.u *= -.08; car.v = 0; car.r = 0; } }
}
function ui() { $('gas').style.setProperty('--p', ctl.gas.toFixed(3)); $('brake').style.setProperty('--p', held ? 0 : ctl.brake.toFixed(3)); const stop = car.kmh < .6 && !held; $('dir').hidden = !stop; $('dir').textContent = car.dir === 'D' ? '후진 R' : '전진 D'; $('back').hidden = !(RACE ? Math.abs(car.off) > 7.6 && car.kmh < 30 && !W.C.lane(car.s, car.off) : Math.abs(car.off) > 7 || (car.hit > 0 && car.kmh < 3)); }
function adapt(d) { if (Q.has('scale') || STILL) return; if (pace.step(d)) { scale = pace.scale; post.size(VW * DPR * scale, VH * DPR * scale); } ms = pace.ms; }
const PROF = Q.has('prof') ? (window.PROF = {}) : null, tm = (n, f) => { if (!PROF) return f(); const a = performance.now(); f(); (PROF[n] ??= []).push(performance.now() - a); };
function loop(t) {
  requestAnimationFrame(loop); const d = Math.min(100, t - last); last = t; const dt = d / 1000; if (mode === 'pause') { readView(dt); if (Math.abs(input.view - LV) > .02) { level(input.view); draw(false); } return; } if (mode === 'drive') { sim(Math.min(dt, .05)); ui(); adapt(d); } else if (mode === 'ready') { readInput(dt); car.sw += (clamp(wheelOf(input.tilt, 40), -200, 200) - car.sw) * Math.min(1, dt * 12); }
  snd.update(car, ctl, dt, mode === 'drive'); level(mode === 'drive' ? input.view : 0); tm('pose', () => pose(dt)); if (t - tN > (RACE ? 190 : 330)) { tN = t; tG = t - 30; tm('nav', nav); } else if (t - tG > 82) { tG = t; tm('gauge', gauges); } tm('draw', () => draw(false)); if (Q.has('fps')) $('fps').textContent = `${(1000 / ms).toFixed(0)}장 ${Math.round(scale * 100)}% ${renderer.info.render.calls}번 ${(renderer.info.render.triangles / 1000) | 0}k`;
}
/* ---- 시작과 쉼 ---- */
const show = m => { mode = m; input.hold = m === 'drive' || m === 'pause'; document.body.dataset.mode = m; }; let wake = null;
async function start() { snd.start(); snd.resume(); $('go').disabled = true; await startTilt(); $('go').disabled = false; fit(); document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => { }); try { wake = await navigator.wakeLock?.request('screen'); } catch { } $('why').textContent = input.why ? input.why + '. 화면 가운데를 좌우로 밀어 핸들을 돌립니다.' : ''; show('ready'); }
function drive() { fit(); center(); fit(true); releaseAll(); last = performance.now(); pace.n = 0; show('drive'); snd.resume(); }
$('go').onclick = start; $('set').onclick = drive; const press = (i, f) => $(i).addEventListener('pointerup', e => { e.preventDefault(); f(); });      // 다른 손가락이 페달을 밟고 있어도 눌린다
press('stop', () => { releaseAll(); show('pause'); snd.pause(); }); $('resume').onclick = () => { releaseAll(); pace.n = 0; show('drive'); snd.resume(); }; $('recenter').onclick = () => { show('ready'); snd.resume(); }; const fresh = () => { car.reset(...START); car.odo = 0; laps?.stop(); if (laps) laps.n = 0; tDrive = 0; held = true; input.used = false; }, best = () => { if (laps?.best) $('best').textContent = '가장 빠른 랩 ' + mmss(laps.best.t); };
$('home').onclick = () => { fresh(); show('ready'); snd.resume(); }; /* 나가기 : 첫 화면으로 돌아가 길을 다시 고른다 */ $('leave').onclick = () => { fresh(); best(); show('title'); fit(); }; press('back', () => { const s = car.s; car.reset(s, RACE ? 0 : 1.75); if (laps) laps.clean = false; held = true; input.used = false; });
press('dir', () => { if (car.kmh > 2) return; car.dir = car.dir === 'D' ? 'R' : 'D'; gauges(); }); for (const b of document.querySelectorAll('[data-sens]')) b.onclick = () => { input.sens = +b.dataset.sens; try { localStorage.unjeonFeel = input.sens; } catch { } sens(); }; const sens = () => document.querySelectorAll('[data-sens]').forEach(b => b.classList.toggle('on', +b.dataset.sens === input.sens)); try { input.sens = +(localStorage.unjeonFeel ?? 1); localStorage.removeItem('unjeonSens'); /* 예전의 「민감하게」가 지금의 「보통」이다 */ } catch { } sens(); $('mute').onclick = () => { snd.mute(!snd.off); $('mute').textContent = snd.off ? '소리 켜기' : '소리 끄기'; };
/* 길 고르기 : 다른 길은 새로 지어야 하므로 고른 것을 적어 두고 다시 연다 */
for (const b of document.querySelectorAll('[data-course]')) { b.classList.toggle('on', b.dataset.course === which); b.onclick = () => { if (b.dataset.course === which) return; KEEP('unjeonCourse', b.dataset.course); show('load'); $('bar').style.width = '0'; const u = new URL(location.href); if (u.searchParams.has('c')) { u.searchParams.set('c', b.dataset.course); location.replace(u); } else location.reload(); }; } best();
bindPedals(stage); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'drive') { releaseAll(); show('pause'); snd.pause(); } else if (!document.hidden && wake) navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => { }); }); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('resize', () => { fit(input.hold); if (STILL) { pose(0); draw(true); } });
fit(); pose(0); gauges(); nav(); tick(); await wait();
if (!STILL) { const both = [world, cab.scene].map((s, i) => renderer.compileAsync?.(s, i ? inner : cam).catch(() => { })); await Promise.all(both);
  /* 달리다 처음 나타나는 것들(타이어 벽, 나무 그림자, 관중석)을 미리 한 번 그려 둔다. 안 그러면 그때 화면이 잠깐 걸린다 */
  if (RACE) { for (const s of [70, 330, 780, 1290, 2300, 2700]) { car.reset(s, 0); pose(0); draw(true); } car.reset(...START); pose(0); } } draw(true); renderer.getContext().finish(); lap('first'); if (STILL) { draw(true); draw(true); }
window.STAT = { times, build: Math.round(performance.now() - clock), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, prog: renderer.info.programs.length, tex: renderer.info.memory.textures, trees: W.trees, ms: () => ms, scale: () => scale }; document.title = STILL || AUTO ? JSON.stringify({ ...STAT }) : '운전석';
if (STILL) { show('still'); window.DRAW1 = () => draw(false); window.SHOOT = (s, o, k, w, a = num('tilt', 0)) => { put(s, o ?? undefined, k ?? undefined, w ?? (a ? wheelOf(a, k ?? 58) : undefined)); level(a); pose(0); gauges(); nav(); draw(true); draw(true); return renderer.info.render.calls + '번 ' + (renderer.info.render.triangles / 1000 | 0) + 'k'; }; } else { show('title'); if (AUTO) { const f = num('warp', 0); if (Q.has('s')) car.reset(st.s, RACE ? W.C.val(W.C.ideal, st.s) : 1.75); for (let i = 0; i < f * 60; i++) sim(1 / 60); held = false; show('drive'); } last = performance.now(); requestAnimationFrame(loop); }
document.body.classList.add('ready');
