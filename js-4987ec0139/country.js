/* 한적한 국도 : 초가을 아침, 논 사이를 지나 산모퉁이를 돌고 작은 고개를 넘어 돌아오는 3.2km */
import * as T from 'three';
import { rng, lerp, clamp, smooth, fbm, loft, merge, at, many, rbox, tint, paint } from './kit.js';
import { ribbon, ridge, ridgeAt } from './course.js';
import { Road, CENTER, hilly, natural } from './road.js';
import { hillMat, guard, sign, art, galva, retro } from './ground.js';
import { roadMat, landMat, Shade } from './land.js';
import { plantKit, tuftGeo, tuftMat, tuftMesh, carAt, windAt, KINDS } from './plants.js';
import { PH } from './photo.js';
import { DULL, WX } from './wet.js';
import { street } from './night.js';
import { poles, village } from './village.js';
const EL = 37.98 * Math.PI / 180, AZ = 57 * Math.PI / 180;
export const look = { photo: true, skyGain: 1.0, sunDir: new T.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)), sunCol: [1, .925, .80], sunPow: 8.4, skyAmb: [.80, .90, 1.05], amb: 2.1, haze: [.56, .635, .735], hazeSun: [1.30, 1.27, 1.16], punch: [1.24, 1.36], density: .00027, ground: [.20, .17, .09], body: 0x26323f, glare: .05 };
/* 비 오는 날의 빛으로 바꾼다. 길을 짓기 전에 부른다 */
export const rainy = () => Object.assign(look, DULL);
const pause = () => new Promise(r => setTimeout(r));
/* 차도를 벗어난 곳이 산비탈인지(0~1) */
const woody = (x, z) => smooth(1.5, 5, hilly(x, z));
export async function build(renderer, tick = () => { }) {
  const C = new Road(), S = new T.Group(), r = rng(11), L = C.L, mid = CENTER, kit = plantKit(renderer, look), H = (s, o) => { const [x, , z] = C.pos(s, o); return [x, C.section(C.wrap(s), o, x, z), z]; }; tick(); await pause();
  /* ---- 비탈을 훑어 가드레일과 물길 놓을 자리를 정한다 ---- */
  const runs = (test, min, join = 24) => { const o = []; for (const side of [-1, 1]) { let a = -1, b = -1; for (let s = 0; s < L; s += 4) { if (test(s, side)) { if (a < 0) a = s; b = s; } else if (a >= 0 && s - b > join) { if (b - a > min) o.push({ s0: a, s1: b, side }); a = -1; } } if (a >= 0 && b - a > min) o.push({ s0: a, s1: b, side }); } return o; };
  const turnAt = s => C.turns.find(t => s > t.s0 + 6 && s < t.s1 - 6), drop = (s, sd) => C.at(s).y - H(s, sd * 13)[1];
  C.guards = runs((s, sd) => { const t = turnAt(s); return drop(s, sd) > 1.75 || (t && Math.abs(t.R) < 270 && Math.sign(t.R) === -sd && drop(s, sd) > -.4); }, 36); const ditch = runs((s, sd) => drop(s, sd) < -1.0, 30);
  const inRun = (R, s, sd, m = 0) => R.some(g => g.side === sd && s > g.s0 - m && s < g.s1 + m);
  /* ---- 나무 자리 ---- */
  const trees = [], TONE = { oak: [[.80, .92, .72], [1, 1, .9], [1.15, .98, .62], [1.25, .80, .42]], pine: [[.85, .92, .88], [1, 1, .92]], ginkgo: [[.92, 1.0, .62], [1.08, 1.02, .85]], bush: [[.9, 1, .9], [1.1, 1, .75]] };
  const plant = (kind, x, y, z, s, near, l = 1) => { const t = TONE[kind], k = Math.pow(r(), kind === 'oak' ? 1.9 : 1) * (t.length - 1), i = Math.min(t.length - 2, k | 0), f = k - i; trees.push({ kind, form: r() < .5 ? 0 : 1, x, y: y - .12, z, s, near, ry: r() * 6.28, c: t[i].map((v, j) => lerp(v, t[i + 1][j], f) * l) }); };
  for (let i = 0; i < 17000; i++) { const x = mid[0] + (r() - .5) * 1480, z = mid[1] + (r() - .5) * 1480, h = hilly(x, z); if (h < 2.2 || r() > smooth(1.5, 9, h)) continue; const q = C.find(x, z), a = Math.abs(q.off); if (a < 11.5 + r() * 3) continue; const y = C.section(q.s, q.off, x, z), pine = fbm(x * .013 + 5, z * .013 + 5, 2) + (r() - .5) * .5 > .02; plant(pine ? 'pine' : r() < .94 ? 'oak' : 'ginkgo', x, y, z, .72 + r() * .62, a < 30, .80 + r() * .34); if (a < 34) for (let j = 0; j < 2; j++) { const X = x + (r() - .5) * 7, Z = z + (r() - .5) * 7, w = C.find(X, Z); if (Math.abs(w.off) > 9.5) plant('bush', X, C.section(w.s, w.off, X, Z), Z, .45 + r() * .75, true, .6 + r() * .35); } }
  tick(); await pause();
  for (let s = 0; s < L; s += 6) for (const sd of [-1, 1]) { const o = sd * (8.6 + r() * 5), [x, y, z] = H(s, o); if (woody(x, z) > .25 && r() < .62) plant('bush', x, y, z, .55 + r() * .8, true, .75 + r() * .3); }
  /* 길가의 은행나무 줄과 드문드문 선 나무 */
  for (const [a, b, sd, k, gap] of [[560, 700, -1, 'ginkgo', 11], [205, 255, 1, 'oak', 24], [2360, 2530, -1, 'ginkgo', 12.5], [2900, 3080, 1, 'ginkgo', 12], [1030, 1120, 1, 'oak', 27], [2140, 2240, -1, 'oak', 30], [350, 372, 1, 'oak', 21], [425, 560, 1, 'oak', 19], [1290, 1400, 1, 'ginkgo', 13], [2560, 2690, 1, 'oak', 20], [3120, 3240, 1, 'oak', 18]]) for (let s = a; s < b; s += gap * (.85 + r() * .3)) { const o = sd * (8.9 + r() * .9), [x, y, z] = H(s, o); plant(k, x, y, z, .80 + r() * .28, true, .95 + r() * .15); }
  for (let i = 0; i < 150; i++) { const x = mid[0] + (r() - .5) * 1400, z = mid[1] + (r() - .5) * 1400; if (woody(x, z) > 0) continue; const q = C.find(x, z); if (Math.abs(q.off) < 34) continue; for (let j = 0, n = 1 + r() * 4 | 0; j < n; j++) plant(r() < .5 ? 'oak' : 'bush', x + r() * 9, natural(x, z), z + r() * 9, .55 + r() * .6, false, .85 + r() * .25); }
  /* 둘레 산 */
  const R1 = { R: 960, H: 120, seed: 3, inner: .80 }, R2 = { R: 1600, H: 300, seed: 8, inner: .74 }, R3 = { R: 2900, H: 640, seed: 14, inner: .70 }, far0 = trees.length;
  for (let i = 0; i < 19000; i++) { const k = i < 13500 ? R1 : R2, u = r(), t = r() ** .8 * 1.0, [x, y, z] = ridgeAt(k, u, t); plant(fbm(u * 40, t * 4 + k.R, 2) + (r() - .5) * .3 > .02 ? 'pine' : 'oak', x + mid[0], y - 1.5, z + mid[1], (k === R1 ? 1.15 : 2.1) * (.8 + r() * .8), false, .74 + r() * .42); }
  /* 그늘 지도 */
  const shade = new Shade(mid, 1500, look.shadeDir ?? look.sunDir); for (let i = 0; i < far0; i++) { const t = trees[i], K = KINDS[t.kind]; shade.add(t.x, t.z, K.h * t.s, K.r * t.s * .9); } shade.done(); tick(); await pause();
  /* ---- 땅 : 길 가까이는 길을 따라가는 띠, 나머지는 바둑판 ---- */
  const lm = landMat(shade), rm = roadMat(shade), HOME = [[2452, -46, .3, 0], [2466, -62, .1, 1], [2484, -43, -.3, 2], [2496, -68, .5, 0], [2512, -47, .2, 3], [2530, -64, -.2, 1], [2479, -84, .2, 2], [2548, -45, .4, 0], [2440, -74, .2, 1]];
  const O = [5.05, 5.35, 5.45, 5.95, 6.05, 6.8, 7.6, 8.4, 9.6, 11.2, 13, 15.5, 18.5], roadC = [-5.1, -4.3, -3.5, -1.7, 0, 1.7, 3.5, 4.3, 5.1], N = Math.round(L / 90), lanes = [[268, 1], [455, -1], [1010, 1], [2085, 1], [2320, 1], [2668, -1], [2850, -1], [3060, 1]];       // 논으로 들어가는 길
  for (let i = 0; i < N; i++) { const a = i * L / N, b = (i + 1) * L / N, m = new T.Mesh(ribbon(C, a, b, 2.2, () => roadC.map(o => [o, -.02 * Math.abs(o)])), rm); m.receiveShadow = true; S.add(m);
    for (const sd of [-1, 1]) { const g = ribbon(C, a, b, 2.6, s => { const y = C.at(s).y, D = inRun(ditch, C.wrap(s), sd); return O.map((o, j) => [sd * o, (D && (j === 2 || j === 3) ? -.55 - .10 : D && (j === 1 || j === 4) ? -.10 : H(s, sd * o)[1] - y)]); }, { flip: sd < 0 }), n = g.attributes.position.count, kd = new Float32Array(n * 3), P = g.attributes.position, rd = g.attributes.rd; for (let k = 0; k < n; k++) { const o = Math.abs(rd.getX(k)), s = C.wrap(rd.getY(k)), w = woody(P.getX(k), P.getZ(k)); kd[k * 3] = o > 10.5 && w < .1 ? 1 : 0; kd[k * 3 + 1] = w * smooth(11.5, 17, o); kd[k * 3 + 2] = o < 6.1 && o > 5.2 && inRun(ditch, s, sd) ? 1 : 0; } g.setAttribute('kd', new T.BufferAttribute(kd, 3)); const q = new T.Mesh(g, lm); q.receiveShadow = true; S.add(q); } }
  tick(); await pause();
  { const G = 192, SZ = 1500, st = SZ / G, V = G + 1, pos = new Float32Array(V * V * 3), kd = new Float32Array(V * V * 3), nor = new Float32Array(V * V * 3), off = new Float32Array(V * V);
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i, x = mid[0] + (i - G / 2) * st, z = mid[1] + (j - G / 2) * st, q = C.find(x, z), a = Math.abs(q.off), w = woody(x, z); off[k] = a; let y = C.section(q.s, q.off, x, z); y -= 1.6 * (1 - smooth(10.5, 17, a)) + .04; if (a < 9) y = C.at(q.s).y - 1.9; pos.set([x, y, z], k * 3); kd.set([w < .1 ? 1 : 0, w, 0], k * 3); }
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i, h = (a, b) => pos[(clamp(b, 0, G) * V + clamp(a, 0, G)) * 3 + 1], nx = h(i - 1, j) - h(i + 1, j), nz = h(i, j - 1) - h(i, j + 1), l = Math.hypot(nx, 2 * st, nz); nor.set([nx / l, 2 * st / l, nz / l], k * 3); }
    const A = new T.BufferAttribute(pos, 3), B = new T.BufferAttribute(nor, 3), K = new T.BufferAttribute(kd, 3), T0 = 8, c = G / T0; for (let b = 0; b < T0; b++) for (let a = 0; a < T0; a++) { const ix = []; for (let j = b * c; j < (b + 1) * c; j++) for (let i = a * c; i < (a + 1) * c; i++) { const p = j * V + i; if (Math.max(off[p], off[p + 1], off[p + V], off[p + V + 1]) < 9) continue; ix.push(p, p + V, p + 1, p + 1, p + V, p + V + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', A); g.setAttribute('normal', B); g.setAttribute('kd', K); g.setIndex(ix); const cx = mid[0] + ((a + .5) * c - G / 2) * st, cz = mid[1] + ((b + .5) * c - G / 2) * st; g.boundingSphere = new T.Sphere(new T.Vector3(cx, 20, cz), c * st * .71 + 30); const m = new T.Mesh(g, lm); m.receiveShadow = true; S.add(m); } }
  { const far = new T.Mesh(new T.RingGeometry(700, 2400, 64, 1), lm), n = far.geometry.attributes.position.count, kd = new Float32Array(n * 3); for (let i = 0; i < n; i++) kd[i * 3] = 1; far.geometry.setAttribute('kd', new T.BufferAttribute(kd, 3)); far.rotation.x = -Math.PI / 2; far.position.set(mid[0], -1.1, mid[1]); S.add(far); }
  tick(); await pause();
  const HM = hillMat([.034, .052, .020], [.074, .076, .026]); for (const o of [R1, R2, R3]) { const m = new T.Mesh(ridge(o), HM); m.position.set(mid[0], 0, mid[1]); S.add(m); }
  S.add(kit.far(trees)); const moveTrees = kit.moving(trees, S); tick(); await pause();
  /* ---- 풀, 코스모스, 벼 : 40m 토막으로 나눠 가까운 것만 그린다 ---- */
  const geo = tuftGeo(), gm = tuftMat(PH.tuft, look, 78), cm = tuftMat(PH.crop, look, 92), tufts = [], M = Math.round(L / 40);
  const lane = (s, sd, w = 2.6) => lanes.some(([a, b]) => b === sd && Math.abs(s - a) < w);
  for (let i = 0; i < M; i++) { const a = i * L / M, b = (i + 1) * L / M, G = [], F = [], put = (D, s, o, w, h, cell, l) => { const [x, y, z] = H(s, o); D.push(x, y, z, w, r() * 6.28, l * (.78 + r() * .44), cell, h); };
    for (const sd of [-1, 1]) { const D = inRun(ditch, (a + b) / 2, sd);
      for (let j = 0, J = D ? 900 : 620; j < J; j++) { const s = lerp(a, b, r()), u = r(), o = D ? (u < .1 ? 5.0 + r() * .25 : 6.15 + u * 7) : 4.92 + u ** 1.25 * 6.2; if (lane(s, sd)) continue; const n = fbm(s * .045 + sd * 7, o * .12, 2), k = smooth(5, 7.2, o), cell = n > .16 ? 2 : n > -.02 ? 1 : r() < .22 * k ? 3 : 0; { const h = (.15 + .32 * k + .24 * r() * k + .12 * r()) * (D && o > 6 ? 1.3 : 1), bank = inRun(ditch, s, sd) && o > 6 ? .62 : 1; put(G, s, sd * o, h * (1.5 + r() * .7) * bank, h, cell, .95); } }
      const [mx, , mz] = C.pos((a + b) / 2, sd * 14); if (woody(mx, mz) < .1) { for (let j = 0; j < 780; j++) { const s = lerp(a, b, r()), o = 10.7 + r() ** 1.35 * 19; if (lane(s, sd, 3.2)) continue; const [x, , z] = C.pos(s, sd * o), qx = .966 * x + .259 * z, qz = -.259 * x + .966 * z, ce = Math.sin(Math.floor(qx / 31) * 12.9898 + Math.floor(qz / 88) * 78.233) * 43758.5453, h = ce - Math.floor(ce), fx = ((qx % 31) + 31) % 31, fz = ((qz % 88) + 88) % 88, bd = Math.min(fx, 31 - fx, fz, 88 - fz); if (h > .84) continue; if (bd < .9) { put(G, s, sd * o, .7, .3 + r() * .2, 0, 1); continue; } put(F, s, sd * o, 1.0 + r() * .35, .80 + r() * .16, r() < .5 ? 0 : 1, 1.05 - .25 * smooth(.3, .95, h)); }
        if (fbm(i * .37, sd * 3 + 2, 2) > .04 && !inRun(C.guards, a, sd, 30)) for (let j = 0; j < 40; j++) { const s = lerp(a, b, r()), o = 5.9 + r() * 2.1; if (lane(s, sd) || fbm(s * .07, sd * 5, 2) < -.06) continue; put(F, s, sd * o, .80 + r() * .25, .58 + r() * .34, 2 + (r() < .5 ? 0 : 1), .9); } } }
    const q = C.pos((a + b) / 2, 0); for (const [D, m] of [[G, gm], [F, cm]]) { if (!D.length) continue; const o = tuftMesh(geo, m, new Float32Array(D), q, 42); S.add(o); tufts.push({ o, x: q[0], z: q[2], n: D.length / 8, far: m === gm ? 78 : 92 }); } if (i % 12 === 11) { tick(); await pause(); } }
  /* ---- 가드레일, 시선 유도봉, 표지 ---- */
  for (const g of C.guards) { const n = Math.max(1, Math.round((g.s1 - g.s0) / 88)), w = Math.round((g.s1 - g.s0) / n / 4) * 4; for (let i = 0; i < n; i++) S.add(guard(C, g.s0 + i * w, g.s0 + (i + 1) * w, g.side * 5.45, { ends: [i === 0, i === n - 1] })); }
  { const P = [], R = []; for (let s = 12; s < L; s += 20) for (const sd of [-1, 1]) { const t = turnAt(s); if (inRun(C.guards, s, sd, 4) || lane(s, sd, 5) || (!t && (s / 20 | 0) % 2)) continue; const [x, y, z] = C.pos(s, sd * 5.2, -.1); P.push({ x, y: y + .42, z }); R.push({ x, y: y + .74, z }); } S.add(many(new T.CylinderGeometry(.042, .05, .9, 10), retro(new T.MeshStandardMaterial({ color: 0xcfd0cc, roughness: .6 }), .6), P), many(new T.CylinderGeometry(.047, .047, .12, 10), retro(new T.MeshStandardMaterial({ color: 0xc87a10, roughness: .35 }), 26), R)); }
  /* 밤에는 가드레일 위의 작은 반사체가 굽이를 먼저 알려 준다 */
  if (WX.dim) { const P = []; for (const g of C.guards) for (let s = g.s0 + 6; s < g.s1 - 5; s += 12) { const [x, y, z] = C.pos(s, g.side * 5.42, .76); P.push({ x, y, z, ry: -C.at(s).th }); } S.add(many(rbox(.07, .09, .035, .01, 1), retro(new T.MeshStandardMaterial({ color: 0xd8b060, roughness: .35 }), 22), P, { cast: false })); }
  const flip = t => t;                                         // 모든 표지는 시계 방향으로 도는 차가 본다
  for (const [s, n] of [[225, 60], [940, 60], [1500, 40], [1900, 60], [2575, 50], [3072, 40]]) S.add(sign(C, s, 6.4, art.limit(n), .78, .78, { round: true, y: 1.9 }));
  for (const t of C.turns) if (Math.abs(t.R) < 260) S.add(sign(C, C.wrap(t.s0 - (Math.abs(t.R) < 100 ? 62 : 48)), 6.4, art.curve(t.R > 0), 1.0, 1.0, { tri: true, y: 1.85 }));
  S.add(sign(C, 880, 8.0, art.way([['가람', 'Garam', '8'], ['늘봄', 'Neulbom', '15']]), 3.3, 1.65, { posts: 2, y: 2.3, r: .05 }), sign(C, 2395, 8.0, art.way([['달빛재', 'Dalbitjae', '4'], ['가람', 'Garam', '11']]), 3.3, 1.65, { posts: 2, y: 2.3, r: .05 }));
  /* 갈매기 표지 : 급한 굽이 바깥쪽에 */
  { const A = [0, 1].map(k => paint(192, 256, (g, w, h) => { g.fillStyle = '#e0aa18'; g.fillRect(0, 0, w, h); if (k) { g.translate(w, 0); g.scale(-1, 1); } g.fillStyle = '#131416'; for (const d of [0]) { g.beginPath(); g.moveTo(38 + d, 34); g.lineTo(92 + d, 34); g.lineTo(158 + d, h / 2); g.lineTo(92 + d, h - 34); g.lineTo(38 + d, h - 34); g.lineTo(104 + d, h / 2); g.fill(); } })); for (const t of C.turns) { if (Math.abs(t.R) > 135) continue; const sd = -Math.sign(t.R); for (let s = t.s0 + 16; s < t.s1 - 8; s += 15) { const o = sign(C, s, sd * 6.25, A[t.R > 0 ? 0 : 1], .45, .60, { y: 1.15, r: .028 }); o.rotation.y -= Math.sign(t.R) * .12; S.add(o); } } }
  /* 논으로 들어가는 시멘트 길 */
  { const P = [], K = []; for (const [s, sd] of lanes) { const rows = [], q = C.at(s); for (let i = 0; i <= 16; i++) { const o = 4.85 + i * i * .26, w = 1.55 + 1.5 * Math.exp(-(o - 4.85) * .7); rows.push([-w, 0, w].map(d => { const x = q.x + Math.cos(q.th) * sd * o + Math.sin(q.th) * d, z = q.z + Math.sin(q.th) * sd * o - Math.cos(q.th) * d, f = C.find(x, z), yy = Math.max(C.section(f.s, f.off, x, z) + .07, lerp(q.y - .11, natural(x, z) + .30, smooth(5, 14, o))); return [x, yy, z]; })); } const g = loft(rows, { flip: sd < 0 }); g.setAttribute('kd', new T.BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 3 }, (_, i) => i % 3 === 2 ? 1 : 0), 3)); const m = new T.Mesh(g, lm); m.receiveShadow = true; S.add(m); } }
  /* ---- 전봇대와 전선 ---- */
  poles(S, C, H, { side: s => s < 1450 ? -1 : 1, skip: s => s > 1380 && s < 2040 });
  /* ---- 마을과 비닐하우스 ---- */
  village(S, C, natural, r, HOME, [[2210, 58, 6], [620, -60, 5], [3010, -52, 4]]);
  /* 가로등 : 마을 앞 전봇대 다섯과, 논길이 갈라지는 곳의 외등 넷 */
  const posts = WX.dim ? [4, 10, 20, 50, 51, 52, 53, 54, 64].map(i => 96 + i * 46).map(s => [s, s < 1450 ? -1 : 1]) : [], lamps = WX.dim && street(S, C, H, { mid, size: 1500, posts, glow: HOME.filter((_, i) => i % 3 !== 1).map(([s, o]) => { const p = C.pos(s, o); return [p[0], p[2], 14, .11]; }) });
  tick();
  const update = (x, z, t, dens = 1) => { carAt.value.set(x, 0, z); windAt.value = t; moveTrees(x, z); for (const k of tufts) { const d = Math.hypot(k.x - x, k.z - z); k.o.visible = d < k.far + 24; if (k.o.visible) k.o.geometry.instanceCount = Math.ceil(k.n * dens * lerp(1, .55, smooth(30, 80, d))); } };
  /* 나무줄기 : 앞 범퍼가 닿으면 멈춘다 */
  const grid = new Map(), key = (x, z) => (Math.floor(x / 8) + 4096) * 8192 + Math.floor(z / 8); for (let i = 0; i < far0; i++) { const t = trees[i]; if (t.kind === 'bush') continue; const k = key(t.x, t.z); grid.has(k) ? grid.get(k).push(t) : grid.set(k, [t]); }
  const trunk = (x, z, R) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of grid.get(key(x + a * 8, z + b * 8)) ?? []) if (Math.hypot(t.x - x, t.z - z) < R + .2 * t.s) return true; return false; };
  return { C, group: S, look, shade, trunk, update, name: '한적한 국도', trees: trees.length, mid, lamps, lit: s => s > 2370 && s < 2670 };
}
