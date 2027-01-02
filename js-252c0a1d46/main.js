/* 운전석. 그리기 순서 : 거울 → 바깥 → 차 안 → 마지막 손질
   시험용 주소 : ?shot&s=300&kmh=58 (한 장면), ?auto (혼자 달리기), ?c=circuit (서킷), ?c=pass (산길), &rain=1 (비), &time=dusk|night (해 질 녘, 밤). 주소에 없으면 지난번에 고른 길과 날씨 */
import * as T from 'three';
import { lerp, clamp, smooth } from './kit.js';
import { setAir, makeSky, skyLight } from './sky.js';
import { makeCabin, MID } from './cabin.js';
import { loadPhotos, COUNT } from './photo.js';
import { Post } from './post.js';
import { Car, Driver, wheelOf, steerFor, cornerAt, WETSEDAN, WETRACER } from './car.js';
import { input, startTilt, layout, center, bindPedals, readInput, readView, releaseAll } from './input.js';
import { Sound } from './sound.js';
import { Lap, clock as mmss, signed } from './lap.js';
import * as country from './country.js';
import * as pass from './pass.js';
import * as circuit from './circuit.js';
import { MOVE } from './land.js';
import { WX } from './wet.js';
import { setHour, lampsOn, Lights, CLOCK, TEMP } from './night.js';
import { Rain } from './rain.js';
import { Pace } from './pace.js';
import { pack, unpack, merge } from './carry.js';
import { load, add, day, TOP, KINDS, WHEN, kindOf, topOf } from './rank.js';
import { Grade, MOUNTAIN } from './grade.js';
import { Traffic } from './traffic.js';
import { fleet, shadowCar } from './vehicles.js';
const Q = new URLSearchParams(/[?&]fps\b/.test(location.search) ? 'fps' : ''), num = (k, d) => Q.has(k) ? +Q.get(k) : d, KEEP = (k, v) => { try { if (v !== undefined) localStorage[k] = v; return localStorage[k]; } catch { } }, ROADS = { country, pass, circuit }, asked = Q.get('c') ?? KEEP('unjeonCourse'), which = Object.hasOwn(ROADS, asked ?? '') ? asked : 'country', RACE = which === 'circuit', HILL = which === 'pass', RAIN = (Q.get('rain') ?? KEEP('unjeonRain')) === '1', /* 기록과 선명도는 날씨마다 따로 적는다 */ HOUR = (t => t === 'dusk' || t === 'night' ? t : 'day')(Q.get('time') ?? KEEP('unjeonTime')), DIM = HOUR !== 'day', FLAT = RAIN || DIM, /* 때마다도 따로 적는다(사용자가 정했다) */ KIND = kindOf(which, RAIN, HOUR), mod = ROADS[which], $ = i => document.getElementById(i), STILL = Q.has('shot'), AUTO = Q.has('auto'), D2R = Math.PI / 180;
const st = { s: num('s', RACE ? 300 : HILL ? 2560 : 452), off: num('off', RACE ? -2.9 : 1.75), kmh: num('kmh', RACE ? 94 : 58), rpm: num('rpm', RACE ? 6400 : 1480), steer: num('steer', RACE ? 42 : -11), pitch: num('pitch', 0), roll: num('roll', 0) };
const stage = $('stage'), renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false });
renderer.toneMapping = T.AgXToneMapping; renderer.toneMappingExposure = num('ex', 1.04); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = false;
let step = 0; const STEPS = COUNT + (RACE ? 15 : 15) + 3, tick = () => { step++; $('bar').style.width = Math.min(100, step / STEPS * 100) + '%'; }, wait = () => new Promise(r => setTimeout(r)), times = {}, clock = performance.now(); let mark = clock; const lap = n => { const t = performance.now(); times[n] = Math.round(t - mark); mark = t; };
if (RAIN) { WX.rain = WX.flat = true; mod.rainy(); } if (DIM) setHour(mod.look, HOUR, mod.hours); setAir(mod.look); if (DIM) lampsOn(); await loadPhotos(tick); lap('photo');
const W = await mod.build(renderer, tick), L = W.look; lap('land'); await wait();
const env = skyLight(renderer, L, L.ground), cab = makeCabin(env, L, RACE), rain = RAIN && new Rain(RACE); if (rain) cab.scene.add(rain.glass, rain.wiper); if (RACE || RAIN) Post.inside(cab.scene); lap('cabin'); tick(); await wait();
const world = new T.Scene(); world.fog = new T.Fog(0xffffff, 1, 2); world.environment = env; world.environmentIntensity = num('env', L.env ?? .58); const sky = makeSky(L); if (RAIN) sky.material.uniforms.uDisc.value = 0; /* 하늘은 바깥의 맨 뒤에서, 아무것도 없는 곳에만 칠한다 */ sky.material.depthTest = true; sky.renderOrder = 10; sky.material.vertexShader = sky.material.vertexShader.replace(/\}\s*$/, ' gl_Position.z=gl_Position.w; }'); world.add(sky, W.group); if (rain) world.add(rain.fall, rain.mist);
const SB = 50, SM = 2048, sun = new T.DirectionalLight(new T.Color(...L.sunCol), L.sunPow); sun.castShadow = !FLAT; sun.shadow.mapSize.set(SM, SM); Object.assign(sun.shadow.camera, { left: -SB, right: SB, top: SB, bottom: -SB, near: 1, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 1.6; world.add(sun, sun.target);
/* 내 차가 길에 드리우는 그림자 */
{ const g = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), o = new T.Group(); for (const [w, h, d, y, z] of [[1.84, .62, 4.5, .62, 0], [1.5, .5, 2.5, 1.18, .35]]) { const b = new T.Mesh(new T.BoxGeometry(w, h, d), g); b.position.set(0, y, z); b.castShadow = true; o.add(b); } world.add(o); W.body = o; }
const post = new Post(renderer, num('ms', 4)), cam = new T.PerspectiveCamera(40, 2, .5, 6000), inner = new T.PerspectiveCamera(40, 2, .05, 20), car3 = new T.Object3D(), M4 = new T.Matrix4(); cam.matrixAutoUpdate = false; if (FLAT) cam.layers.enable(5); if (rain && RACE) post.drops(rain.glass.material);
/* 가로 시야각을 먼저 정하고, 지평선을 화면 가운데보다 조금 위에 둔다(기둥이 기울어 보이지 않게 렌즈를 밀어서) */
const HFOV = num('fov', 84), SKYLINE = num('sky', .405); /* 내보내는 그림은 점 밀도 2배까지만. 장면을 그보다 성기게 그리므로 더 촘촘해도 달라지지 않는다 */ const OUT = num('out', 2); let VW = 874, VH = 402, LV = num('tilt', 0), scale = num('scale', STILL ? 1 : clamp(+(KEEP('unjeonFit-' + KIND) ?? .6) || .6, .42, .74)), DPR = 1;
function fit(lock) { [VW, VH] = layout(stage, lock === true); DPR = Math.min(devicePixelRatio, num('dpr', 3)); renderer.setPixelRatio(Math.min(DPR, OUT)); renderer.setSize(VW, VH, false); const tx = Math.tan(HFOV * Math.PI / 360), H = 2 * tx * VH / VW; for (const c of [cam, inner]) { const n = c.near; c.projectionMatrix.makePerspective(-tx * n, tx * n, H * SKYLINE * n, -H * (1 - SKYLINE) * n, n, c.far); c.userData.P = c.projectionMatrix.clone(); } level(LV); post.size(VW * DPR * scale, VH * DPR * scale); }
/* 휴대폰을 돌린 만큼 그림을 화면 한가운데를 축으로 반대로 돌린다. 보닛과 지평선이 늘 수평으로 보인다. a = 오른쪽으로 돌린 각(도) */
function level(a) { LV = a; const c = Math.cos(a * D2R), s = Math.sin(a * D2R), k = VW / VH; for (const o of [cam, inner]) { o.projectionMatrix.set(c, -s / k, 0, 0, s * k, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1).multiply(o.userData.P); o.projectionMatrixInverse.copy(o.projectionMatrix).invert(); } }
/* ---- 차와 눈의 자리 ---- */
const START = RACE ? [W.C.L - 5.3, -2.7] : HILL ? [100, 1.75] : [190, 1.75], car = new Car(W.C, ...START, RAIN ? (RACE ? WETRACER : WETSEDAN) : undefined), driver = new Driver(car), BACK = .32; let lit = 1;
/* ---- 기록 : 국도와 산길은 출발한 곳 바로 앞에 선을 둔다. 순위표는 세 길 것을 함께 들고 있는다 ---- */
const LIMIT = HILL ? mod.LIMITS(W.C) : [[0, 40], [225, 60], [1500, 40], [1900, 60], [2575, 50], [3072, 40]], lim = s => LIMIT.reduce((a, [p, v]) => s >= p ? v : a, LIMIT[0][1]), MARK = RACE ? 0 : HILL ? 112 : 200, BEST = (RACE ? 'unjeonLapGT' + (RAIN ? 'Rain' : '') /* 세단 때의 것은 unjeonLap */ : HILL ? 'unjeonLapPass' + (RAIN ? 'Rain' : '') : RAIN ? 'unjeonLapRain' : 'unjeonLapRoad') + WHEN[HOUR], PARTS = HILL ? ['오르막', '내리막'] : null, ranks = load(KEEP('unjeonRank')), keepRanks = () => KEEP('unjeonRank', JSON.stringify(ranks)), SAVES = (() => { KEEP('unjeonTry', '1'); const ok = KEEP('unjeonTry') === '1'; try { localStorage.removeItem('unjeonTry'); } catch { } return ok; })();      // 비공개 창처럼 저장이 막힌 곳도 있다
let note = null, noteT = 0, fresher = null; const say = (n, sec) => { if (n.row && noteT > 0 && !note.row) return; note = n; noteT = sec; tN = 0; };      // 가운데 화면에 잠깐 띄우는 것. 구간과 한 바퀴가 감점 알림보다 먼저다
const laps = new Lap(W.C.L, (() => { try { return JSON.parse(KEEP(BEST) ?? 'null'); } catch { } })(), b => KEEP(BEST, JSON.stringify(b)), { at: MARK, ...(HILL ? { cuts: [W.C.top - MARK, W.C.down - MARK] } : {}), out: RACE ? undefined : off => off < -.93 || off > 5.5, onCut: (k, v, d) => say({ name: PARTS?.[k] ?? `${k + 1}구간`, big: v < 100 ? v.toFixed(2) : mmss(v), side: d == null ? '' : signed(d), good: d == null ? 0 : d < 0 ? 1 : -1, sub: (d == null ? '첫 기록' : '내 최고 기록과 견준 차이') + (laps.slips ? `  이탈 ${laps.slips}번` : '') }, 3.6), onLap: lapDone, onSlip: n => say({ row: RACE ? '트랙 이탈' : '차로 이탈', val: n + '번' }, 2.6) });
/* 순위표가 생기기 전에 세단으로 세운 서킷 기록을 옮긴다 */
{ const R = ranks.circuit; if (!R.length) try { const t = JSON.parse(KEEP('unjeonLap') ?? 'null')?.t; if (add(R, { t, d: 0 })) keepRanks(); } catch { } }
const grade = RACE ? null : new Grade(lim, W.C.L, 1.75, HILL ? MOUNTAIN(W.C) : {}), traffic = RACE ? null : new Traffic(W.C, lim, { seed: Date.now() & 65535, ...(HILL ? { gap: [26, 58], clear: 160 } : {}), ...(RAIN ? { slow: .86 } : {}) }), cars = traffic && fleet(W.shade, traffic.cars), rival = shadowCar(RACE ? 'gt' : 'sedan'); world.add(rival.group); if (cars) world.add(cars.group); const lights = DIM && new Lights(W, L, traffic, { full: RACE }); if (lights) world.add(lights.group); let rivalOn = KEEP('unjeonRival') !== '0';
function lapDone(r) {
  const g = grade?.end(); let n = 0; grade?.begin(); if (r.ok) { const rec = { t: r.t, d: Date.now(), c: r.c, x: r.slips, ...(RACE ? { m: 'gt' } : {}), ...(g ? { g: g.score } : {}) }; n = add(ranks[KIND], rec); fresher = n ? ranks[KIND][n - 1] : null; const best = topOf(RAIN, HOUR); if (!HILL && g && g.score > (ranks[best]?.g ?? -1)) ranks[best] = { g: g.score, d: rec.d }; keepRanks(); }
  const lost = g ? g.items.filter(i => i.bad).sort((a, b) => a.pts - b.pts).slice(0, 2).map(i => i.name + ' ' + i.how).join(', ') : ''; say({ name: '한 바퀴', big: mmss(r.t), side: r.ok ? (r.diff == null ? '첫 기록' : signed(r.diff)) : '제외', good: r.ok ? (r.diff == null || r.diff < 0 ? 1 : -1) : -1, top: n ? n + '위' : '', sub: r.ok ? (g ? `운전 ${g.score}점` + (lost ? '  ' + lost : '') : (n ? '순위표에 올랐습니다' : '5위 안에 들지 못했습니다') + (r.slips ? `  이탈 ${r.slips}번` : '')) : '길을 가로질러 기록에서 뺐습니다' }, 7); report(r, g, n); books();
}
function put(s, off = RACE ? W.C.val(W.C.ideal, s) : 1.75, kmh = RACE ? W.C.val(W.C.speed, s) * 3.6 : 58, steer) { car.reset(s, off); car.u = kmh / 3.6; car.rpm = st.rpm; car.gear = 5; car.still = true; const k = W.C.at(s).k; car.sw = steer ?? steerFor(k, car.u, car.C) / D2R * car.C.ratio; car.ay = car.u * car.u * k; for (let i = 0; i < 90; i++) car.body(1 / 60); }
if (STILL) put(st.s, st.off, st.kmh, Q.has('steer') ? st.steer : undefined);
function pose(dt) {
  MOVE.value = Math.abs(car.u) / 60;
  const psi = car.psi, S = Math.sin(psi), K = Math.cos(psi), x = car.x - S * BACK - K * MID, z = car.z + K * BACK - S * MID, y = car.yG + car.heave + car.buzz + cab.eye, p = car.pG + car.pitch + st.pitch * D2R, r = -(car.rG + car.roll) + st.roll * D2R, hx = car.headX, hz = car.headZ; cab.wheel.rotation.z = -car.sw * D2R; W.body.position.set(car.x, car.yG, car.z); W.body.rotation.set(car.pG, -psi, -car.rG, 'YXZ');
  car3.position.set(x, y, z); car3.rotation.set(p, -psi, r, 'YXZ'); car3.updateMatrixWorld(true); cam.matrix.copy(car3.matrixWorld).multiply(M4.makeTranslation(hx, 0, hz)); cam.matrixWorldNeedsUpdate = true; inner.position.set(hx, 0, hz);
  /* 그림자가 기어다니지 않게, 빛의 방향에서 본 격자에 맞춰 옮긴다 */
  const f = new T.Vector3(x + Math.sin(psi) * 30, y - cab.eye, z - Math.cos(psi) * 30), lm = new T.Matrix4().lookAt(L.sunDir, new T.Vector3(), new T.Vector3(0, 1, 0)), li = lm.clone().invert(), tx = 2 * SB / SM; f.applyMatrix4(li); f.x = Math.round(f.x / tx) * tx; f.y = Math.round(f.y / tx) * tx; f.applyMatrix4(lm); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(L.sunDir, 200);
  const inv = new T.Quaternion().setFromRotationMatrix(car3.matrixWorld).invert(), d = L.sunDir.clone().applyQuaternion(inv); cab.sun.position.copy(d).multiplyScalar(4).add(cab.sun.target.position); cab.scene.environmentRotation.set(0, psi, 0);
  /* 나무 그늘에 들어가면 차 안도 어두워진다 */
  if (W.shade) { let s = 0; for (const o of [-.4, .6, 1.6]) s += W.shade.at(x + Math.sin(psi) * o + Math.cos(psi) * .3, z - Math.cos(psi) * o + Math.sin(psi) * .3) / 3; lit += (s - lit) * (dt ? Math.min(1, dt * 24) : 1); } cab.light(lit); W.update?.(x, z, performance.now() / 1000); cars?.show(); if (rain && traffic) rain.spray(traffic.cars);
  if (lights) { lights.step(dt, car, { x, y, z }); /* 해가 없는 차 안은 맞은편 차와 가로등이 지나가며 비춘다 */ const f = lights.flash; if (f > .004) { const d = lights.from.clone().applyQuaternion(inv); cab.sun.position.copy(d).multiplyScalar(4).add(cab.sun.target.position); cab.sun.intensity = Math.min(1.6, f); } cab.dazzle(Math.min(.05, lights.glare * .05)); }
  const q = rivalOn ? laps.ghost() : null; if (q) { const ideal = RACE && q.off == null, o = ideal ? W.C.val(W.C.ideal, W.C.wrap(q.s)) : q.off ?? 1.75, p = W.C.pos(q.s, o); q.ahead = ideal ? W.C.val(W.C.ideal, W.C.wrap(q.s + 4)) : o + q.lean * 4; rival.show(W.C, q, Math.hypot(p[0] - car.x, p[2] - car.z), o); } else rival.hide();
}
/* ---- 계기판과 가운데 화면 ---- */
let P0 = null, tDrive = 0;
/* 다음 굽이를 편하게 돌 수 있는 빠르기(옆으로 0.5g)와 굽이 들머리까지 남은 거리 */
function nextTurn() { const C = W.C, T0 = nextTurn.T ??= C.turns.map(t => { let v = 1e9, at = t.s0; for (let s = t.s0 - 20; s < t.s1 + 20; s += 2) { const q = Math.min(75, cornerAt(C.val(C.kLine, C.wrap(s)), car.C.advise, car.C)); if (q < v) { v = q; at = s; } } return { s0: t.s0, at, v, kmh: Math.round(v * 3.6 / 5) * 5, right: t.R > 0 }; }), t = T0.find(t => t.at > car.s) ?? T0[0], go = a => { const d = a - car.s; return d < -C.L / 2 ? d + C.L : d; }, far = Math.max(0, go(t.s0)), room = Math.max(4, go(t.at) - 12); return { kmh: t.kmh, right: t.right, far, hurry: (car.u * car.u - t.v * t.v) / 2 / room > car.C.hurry }; }
function gauges() { const line = RACE ? { turn: nextTurn(), abs: car.abs > 0, time: laps.run ? mmss(laps.t).slice(0, -1) : '-', gap: laps.diff == null ? '-' : signed(laps.diff), ahead: laps.diff == null ? null : laps.diff <= 0 } : { line1: (car.odo / 1000).toFixed(1) + ' km', line2: '평균 ' + (tDrive > 5 ? Math.round(car.odo / tDrive * 3.6) : 0) + ' km/h', line3: HILL ? `해발 ${Math.round(mod.SEA + car.yG)} m` : `바깥 ${TEMP[HOUR][+RAIN]}°C`, lamp: DIM ? (lights.hb > .5 ? 2 : 1) : 0 }; cab.gauges({ kmh: car.kmh, rpm: car.rpm, gear: RACE && car.dir === 'D' ? car.gear : car.dir, dial: car.C.dial, fuel: .68, esc: car.esc > 0, ...line }); }
function nav() {
  P0 ??= Array.from({ length: Math.ceil(W.C.L / 8) }, (_, i) => { const q = W.C.at(i * 8); return [q.x, q.z]; }); const now = new Date(2027, 8, 20, CLOCK[HOUR][0], CLOCK[HOUR][1] + tDrive / 60), clock = `${DIM ? '오후' : '오전'} ${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`; if (note && !note.row) return cab.nav({ note }); const rows = R => { if (note?.row) R[2] = [note.row, note.val, true]; return R; }, G = rivalOn && laps.ghost(), gp = G && W.C.pos(G.s, 0);
  /* 서킷 : 한 바퀴를 다 보여 준다. 출발하는 곧은길이 위에 오게 눕힌다. 핸들을 크게 꺾으면 앞 화면이 가리므로 단수와 속도를 여기에도 띄우고, 자세 제어가 도우면 주황색이 된다 */
  if (RACE) { const B = nav.box ??= P0.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [1e9, -1e9, 1e9, -1e9]), k = .485, f = (x, z) => [280 - (z - (B[2] + B[3]) / 2) * k, 176 + (x - (B[0] + B[1]) / 2) * k]; nav.map ??= P0.map(p => f(...p));
    const q = W.C.pos(0, -14), e = W.C.pos(0, 14); cab.nav({ name: W.name, map: nav.map, line: [f(q[0], q[2]), f(e[0], e[2])], thin: true, here: f(car.x, car.z), mate: gp && f(gp[0], gp[2]), head: car.psi + Math.PI / 2, loop: true, mapBg: '#151b22', clock, rows: rows([[car.dir === 'D' ? car.gear + '단' : car.dir, Math.round(car.kmh) + ' km/h', car.esc > 0], ['가장 빠른 랩', mmss(laps.best?.t)], ['차이', signed(laps.diff)]]) }); return; }
  const c = Math.cos(-car.psi), n = Math.sin(-car.psi), k = .62, left = (laps.run ? W.C.wrap(MARK - car.s - .01) : W.C.L) / 1000, T = ([x, z]) => { const a = x - car.x, b = z - car.z; return [250 + (a * c - b * n) * k, 250 + (a * n + b * c) * k]; }, e = [-22, 22].map(o => { const p = W.C.pos(MARK, o); return T([p[0], p[2]]); });
  cab.nav({ name: W.name, map: P0.map(T), line: e, here: [250, 250], mate: gp && T([gp[0], gp[2]]), head: 0, loop: true, mapBg: HOUR === 'night' ? '#0a1210' : '#12201c', clock, rows: rows([['제한 속도', lim(car.s) + ' km/h'], ['이번 바퀴', laps.run ? mmss(laps.t).slice(0, -1) : '-'], laps.best && laps.run ? ['차이', signed(laps.diff)] : ['남은 거리', left.toFixed(1) + ' km']]) });
}
/* ---- 한 장 그리기 ---- */
let frameNo = 0;
function mirror(i) {
  const m = cab.mirrors[i], c = m.cam, go = (n, far) => { const k = n / m.near; c.projectionMatrix.makePerspective(m.l * k, m.r * k, m.t * k, m.b * k, n, far); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); };
  renderer.setRenderTarget(m.rt); renderer.clear(); c.matrix.multiplyMatrices(car3.matrixWorld, m.base); c.matrixWorldNeedsUpdate = true; c.layers.set(0); go(i ? 1.2 : 2.9, 4000); if (lights) { world.updateMatrixWorld(); c.updateMatrixWorld(); lights.view(c, true); } renderer.render(world, c);
  renderer.clearDepth(); c.matrix.copy(m.base); c.matrixWorldNeedsUpdate = true; c.layers.set(i ? 3 : 2); go(m.near, 8); renderer.render(cab.scene, c);
}
/* 한 장을 그리는 차례 : 차 안의 막힌 것 → 바깥 → 하늘 → 차 안의 비치는 것. 차 안이 화면의 절반을 가리므로 먼저 그려 두면 그 뒤의 바깥은 칠하지 않는다.
   차 안은 깊이의 앞쪽 10분의 1만 쓴다(바깥은 .5m 앞에서 시작하므로 겹치지 않는다). 그래서 깊이를 지우고 다시 시작하지 않아도 된다.
   그림자, 가운데 거울, 옆 거울은 한 장에 하나씩 돌아가며 새로 그린다. 계기판이나 지도를 새로 적는 장에서는 이것들을 한 번 미룬다.
   초당 30장으로 고르게 갈 때(even)는 한 장에 쓸 시간이 두 배라, 그림자와 가운데 거울, 옆 거울을 두 장에 나눠 그린다(저마다 초당 15번).
   그림자는 아무것도 보지 않는 눈(blind)으로 따로 먼저 그린다. 큰 화면을 그리는 도중에 끼어들면 휴대폰은 그리던 화면을 통째로 메모리에 내렸다가 다시 올린다 */
const gl = renderer.getContext(), blind = new T.PerspectiveCamera(1, 1, .01, .02), nook = new T.WebGLRenderTarget(4, 4), LATE = 6; blind.position.set(0, 1e5, 0); blind.updateMatrixWorld(); let turn = 0, busy = false, even = false;
cab.scene.traverse(o => { if (o.isMesh && o.layers.test(inner.layers) && [o.material].flat().some(m => m.transparent)) { o.layers.disable(0); o.layers.enable(LATE); } });
world.traverse(o => { if (!o.isMesh || o.frustumCulled) return; const at = o.isInstancedMesh ? [o, 'count'] : o.geometry.isInstancedBufferGeometry ? [o.geometry, 'instanceCount'] : null; if (!at) return; let n = 0; o.onBeforeRender = (r, s, c) => { n = at[0][at[1]]; if (c === blind) at[0][at[1]] = 0; }; o.onAfterRender = () => { at[0][at[1]] = n; }; });
/* 움직이지 않는 것의 자리는 한 번만 셈한다 */
W.group.updateMatrixWorld(true); W.group.traverse(o => { o.matrixAutoUpdate = false; }); world.matrixWorldAutoUpdate = cab.scene.matrixWorldAutoUpdate = false;
function draw(both) {
  const map = renderer.shadowMap, skip = busy && !both, now = even ? [turn % 2 === 0, turn % 2] : [turn % 3 === 0, turn % 3 - 1]; busy = false; renderer.info.reset(); world.updateMatrixWorld(); cab.scene.updateMatrixWorld();
  if (rain) WX.u.uSS.value = 0; /* 비 오는 날과 해가 진 뒤에는 또렷한 그림자가 없어 그리지 않는다 */ if (!FLAT && (both || (now[0] && !skip))) { renderer.setRenderTarget(nook); blind.layers.mask = 1 | 1 << LATE; map.needsUpdate = true; renderer.render(cab.scene, blind); blind.layers.mask = 1; map.needsUpdate = true; renderer.render(world, blind); }
  for (const i of [0, 1]) if (both || (now[1] === i && !skip)) mirror(i); if (!skip) turn = (turn + 1) % 6;
  if (rain) { rain.frame(post, cam, LV); WX.u.uSS.value = 1; } if (lights) { cam.updateMatrixWorld(); lights.view(cam); lights.size(post.rt.height / 560); } renderer.setRenderTarget(post.rt); renderer.clear(); gl.depthRange(0, .1); renderer.render(cab.scene, inner); gl.depthRange(0, 1); renderer.render(world, cam);
  gl.depthRange(0, .1); inner.layers.set(LATE); renderer.render(cab.scene, inner); inner.layers.set(0); gl.depthRange(0, 1); if (RACE && !Q.has('noblur')) post.move(cam, MOVE.value, car.r / 60, cab.eye); post.end(frameNo++, scale);
}
/* 처음 선명도 : 이 기기에서 두 크기로 그려 보고, 한 장이 7ms 안에 드는 크기를 고른다. 몰아서 그리면 기기가 가장 빠르게 돈다. 아이폰에서는 몇 초 달리면 같은 일이 2.5배쯤 걸렸으므로 그만큼 남긴다.
   30장으로 고르게 갈 때의 선명도(rest)와 끝(top)도 같은 식으로 정한다. 한 번이라도 60장을 버티지 못한 기기는 어느 길에서나 처음부터 계속 고르게 간다(사용자가 「30장에 또렷한 화면으로 유지해줘」). 7ms 안에 가장 또렷하게 그려 내는 빠른 기기만 60장을 다시 노린다 */
const HALF = 'unjeonHalf-' + KIND; let since = 0;
function tune() {
  const px = new Uint8Array(4), end = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, size = k => post.size(VW * DPR * k, VH * DPR * k), time = k => { size(k); let m = 1e9; draw(false); draw(false); draw(false); end(); for (let n = 0; n < 3; n++) { const t = performance.now(); for (let i = 0; i < 6; i++) draw(false); end(); m = Math.min(m, (performance.now() - t) / 6); } return m; };
  const A = time(.6), B = time(.3), b = Math.max(.5, (A - B) / .27), a = A - b * .36, s = g => Math.sqrt(Math.max(0, g - a) / b), old = +KEEP('unjeonFit-' + KIND) || 1; scale = pace.scale = clamp(Math.min(s(7), old), pace.lo, pace.hi); pace.rest = clamp(s(10.5), Math.max(.5, scale), pace.hi); pace.top = clamp(s(12.5), Math.max(.58, pace.rest), pace.hi);
  const [at, was] = (KEEP(HALF) ?? '').split(':').map(Number); if (KINDS.some(k => KEEP('unjeonHalf-' + k)) && s(7) < pace.hi) { since = at || Date.now(); pace.even(Math.min(was || pace.rest, pace.top)); scale = pace.scale; even = true; } size(scale); draw(true);
}
/* ---- 달리기 ---- */
const snd = new Sound(RACE, RAIN); let mode = 'title', last = 0, acc = 0, tG = 0, tN = 0, held = true, ms = 16.7; const ctl = { wheel: 0, gas: 0, brake: 0 }, pace = new Pace(scale, .42, devicePixelRatio > 2 ? .74 : 1);
function sim(dt) {
  if (AUTO) Object.assign(ctl, driver.ctl(dt)); else { readInput(dt); ctl.wheel = wheelOf(input.tilt, car.kmh, [.78, 1, 1.28][input.sens], car.C); ctl.gas = input.gas; ctl.brake = input.brake; if (held) { if (input.used) held = false; else ctl.brake = .5; } }
  move(dt, ctl); if (car.kmh > 1) tDrive += dt;
}
function move(dt, c) {
  const px = car.x, pz = car.z, s0 = car.s, on = laps.run; car.step(dt, c); if (traffic?.step(dt, car)) laps.slip(); laps.step(dt, s0, car.s, car.off, Math.hypot(car.x - px, car.z - pz)); if (!on && laps.run) { grade?.begin(); say({ row: '기록', val: '시작' }, 2.2); } { const w = grade?.step(dt, car); if (w) say({ row: w, val: '감점' }, 2.4); } if (note && (noteT -= dt) <= 0) { note = null; tN = 0; }
  if (!RACE && Math.abs(car.off) > 6) for (const e of [1.35, -1.35]) { const X = car.x + Math.sin(car.psi) * e, Z = car.z - Math.cos(car.psi) * e; if (Math.sign(car.u) === Math.sign(e) && W.trunk(X, Z, .95)) { car.hit = Math.min(1, Math.abs(car.u) / 12); car.x = px; car.z = pz; car.u *= -.08; car.v = 0; car.r = 0; } }
}
/* 화면 글씨와 페달은 달라졌을 때만 고친다 */
const said = {}, tell = (k, v, f) => { if (said[k] !== v) { said[k] = v; f(v); } };
function ui() { const stop = car.kmh < .6 && !held; tell('gas', (Math.round(ctl.gas * 50) / 50).toFixed(2), v => $('gas').style.setProperty('--p', v)); tell('brake', (held ? 0 : Math.round(ctl.brake * 50) / 50).toFixed(2), v => $('brake').style.setProperty('--p', v)); tell('stop', !stop, v => { $('dir').hidden = v; }); tell('dir', car.dir, v => { $('dir').textContent = v === 'D' ? '후진 R' : '전진 D'; });
  tell('back', !(RACE ? Math.abs(car.off) > 7.6 && car.kmh < 30 && !W.C.lane(car.s, car.off) : Math.abs(car.off) > 7 || ((car.hit > 0 || traffic.crash) && car.kmh < 3)), v => { $('back').hidden = v; }); }
function adapt(d) { if (Q.has('scale') || STILL) return; if (pace.step(d)) { scale = pace.scale; if (pace.half) { if (!even) { even = true; since = Date.now(); try { localStorage.removeItem('unjeonFit-' + KIND); } catch { } } KEEP(HALF, since + ':' + scale.toFixed(2)); } else KEEP('unjeonFit-' + KIND, scale.toFixed(2)); post.size(VW * DPR * scale, VH * DPR * scale); } ms = pace.ms; }
const PROF = Q.has('prof') ? (window.PROF = {}) : null, tm = (n, f) => { if (!PROF) return f(); const a = performance.now(); f(); (PROF[n] ??= []).push(performance.now() - a); };
function loop(t) {
  requestAnimationFrame(loop); /* 달리지 않을 때와 고르게 갈 때는 두 번에 한 번만 그린다. 멈춰 있는 동안 기기를 데우지 않는다 */ if (t - last < (mode !== 'drive' || pace.half ? 27 : 0)) return; const d = Math.min(100, t - last); last = t; const dt = d / 1000; if (mode === 'pause') { readView(dt); if (Math.abs(input.view - LV) > .02) { level(input.view); draw(false); } return; } if (mode === 'drive') { sim(Math.min(dt, .05)); ui(); adapt(d); } else if (mode === 'ready') { readInput(dt); car.sw += (clamp(wheelOf(input.tilt, 40, 1, car.C), -200, 200) - car.sw) * Math.min(1, dt * 12); }
  rain && rain.step(dt, car); snd.update(car, ctl, dt, mode === 'drive', traffic?.near(car), traffic?.horn, rain && rain.cue); level(mode === 'drive' ? input.view : 0); tm('pose', () => pose(dt)); if (t - tN > (RACE ? 190 : 330)) { tN = t; tG = t - 30; busy = true; tm('nav', nav); } else if (t - tG > 82) { tG = t; busy = !even; tm('gauge', gauges); } tm('draw', () => draw(false)); if (Q.has('fps')) $('fps').textContent = `${(1000 / ms).toFixed(0)}장 ${Math.round(scale * 100)}% ${renderer.info.render.calls}번 ${(renderer.info.render.triangles / 1000) | 0}k`;
}
/* ---- 시작과 쉼 ---- */
const show = m => { mode = m; input.hold = m === 'drive' || m === 'pause'; document.body.dataset.mode = m; }; let wake = null;
async function start() { snd.start(); snd.resume(); $('go').disabled = true; await startTilt(); $('go').disabled = false; fit(); document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => { }); try { wake = await navigator.wakeLock?.request('screen'); } catch { } $('why').textContent = input.why ? input.why + '. 화면 가운데를 좌우로 밀어 핸들을 돌립니다.' : ''; show('ready'); }
function drive() { fit(); center(); fit(true); releaseAll(); last = performance.now(); pace.n = 0; show('drive'); snd.resume(); }
$('go').onclick = start; $('set').onclick = drive; const press = (i, f) => $(i).addEventListener('pointerup', e => { e.preventDefault(); f(); });      // 다른 손가락이 페달을 밟고 있어도 눌린다
press('stop', () => { releaseAll(); show('pause'); snd.pause(); }); $('resume').onclick = () => { releaseAll(); pace.n = 0; show('drive'); snd.resume(); }; $('recenter').onclick = () => { show('ready'); snd.resume(); }; const fresh = () => { car.reset(...START); car.odo = 0; laps.stop(); laps.n = 0; grade?.stop(); traffic?.clear(); note = null; noteT = 0; tDrive = 0; held = true; input.used = false; };
/* ---- 순위표와 지난 바퀴 ---- */
let bookWet = RAIN, bookWhen = HOUR;
function books() {
  for (const b of document.querySelectorAll('[data-sky]')) b.classList.toggle('on', (b.dataset.sky === '1') === bookWet); for (const b of document.querySelectorAll('[data-at]')) b.classList.toggle('on', b.dataset.at === bookWhen);
  $('rival-note').textContent = laps.best ? '' : '한 바퀴를 마치면 나타납니다'; if (!SAVES) $('rank-note').textContent = '이 창에서는 기록을 저장할 수 없어 닫으면 사라집니다. 비공개 창이 아닌 곳에서 열어 주세요.';
  for (const [k, name, info] of [['country', '한적한 국도', '세단 · 3.2km'], ['pass', '달빛재 고갯길', '세단 · 4.7km'], ['circuit', '늘봄 서킷', '경주차 · 2.9km']]) { /* 날씨와 때마다 순위표가 따로다 */ const home = k === 'country', R = ranks[kindOf(k, bookWet, bookWhen)], first = ranks[kindOf(k, RAIN, HOUR)][0], road = k !== 'circuit', top = home ? ranks[topOf(bookWet, bookWhen)] : R.reduce((a, b) => b.g > (a?.g ?? -1) ? b : a, null); $('best-' + k).textContent = first ? '1위 ' + mmss(first.t) : info;
    $('book-' + k).innerHTML = `<h3>${name}<small>${road ? (top ? `최고 ${top.g}점` : '시간 · 점수') : '시간 · 구간'}</small></h3><ol>` + Array.from({ length: TOP }, (_, i) => { const r = R[i]; return r ? `<li${r === fresher ? ' class="new"' : ''}>${i + 1}<b>${mmss(r.t)}</b><span>${road ? (r.g == null ? '' : `운전 ${r.g}점`) : r.m ? (r.c ?? []).map(v => v.toFixed(1)).join(' · ') : '세단'}<small>${r.x ? `<em>이탈 ${r.x}</em>` : ''}${day(r.d)}</small></span></li>` : `<li class="no">${i + 1}<b>-</b></li>`; }).join('') + '</ol>'; }
}
function report(r, g, n) { $('report').innerHTML = `<h3>지난 바퀴${n ? ' · ' + n + '위' : r.ok ? ' · 5위 밖' : ' · 기록 제외'}</h3><strong>${mmss(r.t)}${g ? `<small>운전 ${g.score}점</small>` : ''}</strong>` + (g ? g.items.map(i => `<div>${i.name}<i>${i.how}</i><i class="${i.bad ? 'down' : ''}">${i.pts}/20</i></div>`).join('') + (g.hit ? `<div>부딪힘<i>${g.hit}번</i><i class="down">−${g.hit * 15}</i></div>` : '') : r.c.map((v, i) => `<div>${i + 1}구간<i>${v.toFixed(2)}</i><i class="${r.d ? (r.d[i] < 0 ? 'up' : 'down') : ''}">${r.d ? signed(r.d[i]) : ''}</i></div>`).join('') + (r.slips ? `<div>트랙 이탈<i>${r.slips}번</i></div>` : '')); }
for (const b of document.querySelectorAll('[data-sky]')) b.onclick = () => { bookWet = b.dataset.sky === '1'; books(); }; for (const b of document.querySelectorAll('[data-at]')) b.onclick = () => { bookWhen = b.dataset.at; books(); }; for (const b of document.querySelectorAll('[data-book]')) b.onclick = () => { bookWet = RAIN; bookWhen = HOUR; books(); document.body.dataset.rank = '1'; }; $('shut').onclick = () => { delete document.body.dataset.rank; };
/* 기록 옮기기(carry.js). 복사한 것은 이 휴대폰의 클립보드에만 있고 인터넷으로 나가지 않는다 */
const moved = t => { $('move-say').textContent = t; }, byHand = t => { document.body.dataset.by = '1'; $('move-text').value = t; $('move-text').focus(); $('move-text').select(); }, take = text => { const o = unpack(text); if (!o) return moved(String(text ?? '').trim() ? '기록이 아닌 글이거나 잘린 글입니다. 예전 아이콘에서 다시 복사해 주세요.' : '복사한 것이 없습니다. 예전 아이콘에서 먼저 복사해 주세요.'); const { n, all, R } = merge(o, KEEP, KEEP); Object.assign(ranks, R); laps.use((() => { try { return JSON.parse(KEEP(BEST) ?? 'null'); } catch { } })()); rivalOn = KEEP('unjeonRival') !== '0'; mate(); input.sens = +(KEEP('unjeonFeel') ?? 1); sens(); books(); delete document.body.dataset.by; moved(!SAVES ? '이 창에서는 저장할 수 없습니다. 비공개 창이 아닌 곳에서 열어 주세요.' : n ? `기록 ${n}개를 옮겼습니다. 닫고 기록이 보이는지 확인해 주세요.` : all ? '모두 이미 있는 기록입니다.' : '옮길 기록이 들어 있지 않습니다.'); };
$('carry').onclick = () => { delete document.body.dataset.by; moved(''); document.body.dataset.move = '1'; }; $('move-shut').onclick = () => { $('move-text').blur(); delete document.body.dataset.move; };
$('move-copy').onclick = async () => { const { n, text } = pack(KEEP); if (!n) return moved('아직 옮길 기록이 없습니다.'); try { await navigator.clipboard.writeText(text); delete document.body.dataset.by; moved(`기록 ${n}개를 복사했습니다. 이제 새 아이콘을 열어 붙여 넣으세요.`); } catch { byHand(text); moved('위 칸의 글을 길게 눌러 모두 복사해 주세요.'); } };
$('move-paste').onclick = async () => { let t; try { moved('‘붙여넣기’가 뜨면 눌러 주세요.'); t = await navigator.clipboard.readText(); } catch { byHand(''); return moved('위 빈칸을 길게 눌러 붙여 넣고 「넣기」를 눌러 주세요.'); } take(t); }; $('move-put').onclick = () => take($('move-text').value);
 const mate = () => document.querySelectorAll('[data-rival]').forEach(b => b.classList.toggle('on', (b.dataset.rival === '1') === rivalOn)); for (const b of document.querySelectorAll('[data-rival]')) b.onclick = () => { rivalOn = b.dataset.rival === '1'; KEEP('unjeonRival', b.dataset.rival); mate(); if (!rivalOn) rival.hide(); draw(false); }; mate();
$('home').onclick = () => { fresh(); show('ready'); snd.resume(); }; /* 나가기 : 첫 화면으로 돌아가 길을 다시 고른다 */ $('leave').onclick = () => { fresh(); books(); show('title'); fit(); }; press('back', () => { const s = car.s; car.reset(s, RACE ? 0 : 1.75); traffic?.sweep(s); held = true; input.used = false; });
press('dir', () => { if (car.kmh > 2) return; car.dir = car.dir === 'D' ? 'R' : 'D'; gauges(); }); for (const b of document.querySelectorAll('[data-sens]')) b.onclick = () => { input.sens = +b.dataset.sens; try { localStorage.unjeonFeel = input.sens; } catch { } sens(); }; const sens = () => document.querySelectorAll('[data-sens]').forEach(b => b.classList.toggle('on', +b.dataset.sens === input.sens)); try { input.sens = +(localStorage.unjeonFeel ?? 1); localStorage.removeItem('unjeonSens'); /* 예전의 「민감하게」가 지금의 「보통」이다 */ } catch { } sens(); $('mute').onclick = () => { snd.mute(!snd.off); $('mute').textContent = snd.off ? '소리 켜기' : '소리 끄기'; };
/* 길 고르기 : 다른 길은 새로 지어야 하므로 고른 것을 적어 두고 다시 연다 */
for (const b of document.querySelectorAll('[data-course]')) { b.classList.toggle('on', b.dataset.course === which); b.onclick = () => { if (b.dataset.course === which) return; KEEP('unjeonCourse', b.dataset.course); reopen({ c: b.dataset.course }); }; } books();
/* 날씨 고르기 : 빛과 길바닥을 새로 지어야 하므로 이것도 다시 연다. 고른 날씨는 세 길에 함께 적용된다 */
for (const b of document.querySelectorAll('[data-rain]')) { b.classList.toggle('on', (b.dataset.rain === '1') === RAIN); b.onclick = () => { if ((b.dataset.rain === '1') === RAIN) return; KEEP('unjeonRain', b.dataset.rain); reopen({ rain: b.dataset.rain }); }; }
/* 때 고르기 : 고른 때도 세 길에 함께 적용된다 */
for (const b of document.querySelectorAll('[data-time]')) { b.classList.toggle('on', b.dataset.time === HOUR); b.onclick = () => { if (b.dataset.time === HOUR) return; KEEP('unjeonTime', b.dataset.time); reopen({ time: b.dataset.time }); }; }
function reopen(o) { show('load'); $('bar').style.width = '0'; const u = new URL(location.href); let has = false; for (const k in o) if (u.searchParams.has(k)) { has = true; u.searchParams.set(k, o[k]); } if (has) location.replace(u); else location.reload(); }
bindPedals(stage); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'drive') { releaseAll(); show('pause'); snd.pause(); } else if (!document.hidden && wake) navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => { }); }); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('resize', () => { fit(input.hold); if (STILL) { pose(0); draw(true); } });
fit(); pose(0); gauges(); nav(); tick(); await wait();
if (!STILL) { const both = [world, cab.scene].map((s, i) => renderer.compileAsync?.(s, i ? inner : cam).catch(() => { })); await Promise.all(both);
  /* 달리다 처음 나타나는 것들(타이어 벽, 나무 그림자, 관중석)을 미리 한 번 그려 둔다. 안 그러면 그때 화면이 잠깐 걸린다 */
  if (RACE) { for (const s of [70, 330, 780, 1290, 2300, 2700]) { car.reset(s, 0); pose(0); draw(true); } car.reset(...START); pose(0); }
  else { /* 국도도 마찬가지. 풀과 나무를 처음 그리는 자리에서 50ms씩 걸렸다 */ for (let s = 60; s < W.C.L; s += 130) { car.reset(s, 1.75); pose(0); draw(true); } car.reset(...START); traffic.cars.forEach((c, i) => traffic.put(c, START[0] + 14 + i * 9)); pose(0); draw(true); traffic.clear(); } rival.show(W.C, { s: START[0] + 16 }, 20, START[1]); draw(true); pose(0); } draw(true); gl.finish(); lap('first'); if (!STILL && !Q.has('scale')) tune(); if (STILL) { draw(true); draw(true); }
window.STAT = { times, build: Math.round(performance.now() - clock), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, prog: renderer.info.programs.length, tex: renderer.info.memory.textures, trees: W.trees, ms: () => ms, scale: () => scale }; document.title = STILL || AUTO ? JSON.stringify({ ...STAT }) : 'Full Loop';
if (STILL) { show('still'); window.DRAW1 = () => draw(false); window.SHOOT = (s, o, k, w, a = num('tilt', 0)) => { put(s, o ?? undefined, k ?? undefined, w ?? (a ? wheelOf(a, k ?? 58) : undefined)); level(a); if (rain) for (let i = 0; i < 170; i++) rain.step(1 / 60, car); pose(0); gauges(); nav(); draw(true); draw(true); return renderer.info.render.calls + '번 ' + (renderer.info.render.triangles / 1000 | 0) + 'k'; }; } else { show('title'); if (AUTO) { const f = num('warp', 0); if (Q.has('s')) car.reset(st.s, RACE ? W.C.val(W.C.ideal, st.s) : 1.75); for (let i = 0; i < f * 60; i++) sim(1 / 60); held = false; show('drive'); } last = performance.now(); requestAnimationFrame(loop); }
document.body.classList.add('ready');
