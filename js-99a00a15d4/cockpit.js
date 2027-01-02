/* 경주차의 차 안. 원점과 방향은 cabin.js와 같다(눈 = 원점, 앞 = -z, 차 가운데 x = MID). 거울, 앞유리, 햇빛은 cabin.js의 것을 함께 쓴다 */
import * as T from 'three';
import { lerp, clamp, smooth, loft, rbox, rrect, merge, at, paint, bumpMap, tint } from './kit.js';
import { WX } from './wet.js';
import { GT } from './wipe.js';
export const SEAT = 1.06;      // 눈높이(땅에서). 세단보다 11cm 낮게 앉는다
const F = '"Pretendard","Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif', RED = [.60, .025, .018], AMBER = [.80, .36, .015], GREEN = [.03, .36, .09], BLUE = [.02, .13, .52], WHITE = [.62, .63, .64], BLACK = [.018, .018, .02], GREY = [.16, .165, .17];

/* 무늬 좌표를 미터로 : 면이 향한 쪽에서 본 자리 */
const flat = g => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); z >= x && z >= y ? u.setXY(i, p.getX(i), p.getY(i)) : y >= x ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, p.getZ(i), p.getY(i)); } return g; };
const tube = (pts, r, n = 40, k = 12) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'centripetal'), n, r, k);
const plate = (shape, depth, bevel = .0012) => flat(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 }));
/* 모서리를 둥글린 다각형 */
const poly = (P, r) => { const s = new T.Shape(), n = P.length, to = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(r, l * .45) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; P.forEach((p, i) => { const a = to(p, P[(i + n - 1) % n]), b = to(p, P[(i + 1) % n]); i ? s.lineTo(...a) : s.moveTo(...a); s.quadraticCurveTo(...p, ...b); }); s.closePath(); return s; };
const both = P => [...P, ...P.filter(p => p[0] > 1e-6).reverse().map(([x, y]) => [-x, y])];

function materials(M, std, look) {
  /* 탄소섬유 : 2mm 다발을 둘씩 엇갈려 짠 천. 다발마다 결이 달라 비스듬히 보면 바둑판으로 반짝인다 */
  const N = 8, over = (u, v) => (Math.floor(u * N) + Math.floor(v * N)) % 4 < 2, map = paint(128, 128, (g, w) => { const c = w / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = over((i + .5) / N, (j + .5) / N), q = o ? g.createLinearGradient(i * c, 0, (i + 1) * c, 0) : g.createLinearGradient(0, j * c, 0, (j + 1) * c); const [a, b] = o ? ['#1d1e21', '#3a3c41'] : ['#101113', '#222428']; q.addColorStop(0, a); q.addColorStop(.5, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(i * c, j * c, c + 1, c + 1); } }, { repeat: true });
  const nrm = bumpMap(128, 2.4, (u, v) => { const o = over(u, v), q = (o ? u : v) * N % 1; return .5 + .5 * Math.sin(q * Math.PI) + (o ? .12 : 0); }); map.repeat.set(62.5, 62.5); nrm.repeat.set(62.5, 62.5);
  M.carbon = std(0xffffff, .42, { map, normalMap: nrm, normalScale: new T.Vector2(.35, .35), envMapIntensity: .8, side: 2 }); M.carbon.userData.join = true;
  M.flock = M.dark.clone(); M.flock.color.set(0x17181a); M.flock.roughness = 1; M.flock.envMapIntensity = .3; M.flock.side = 2;
  M.shell = std(0x9fa3a8, .5, { envMapIntensity: .7, side: 2 }); M.cage = std(0xc3c6ca, .36, { envMapIntensity: .9 });
  M.suede = std(0x1a1b1d, .96, { envMapIntensity: .35 }); M.seam = std(0xe2a21c, .7);
  M.knob = std(0xffffff, .42, { vertexColors: true, envMapIntensity: .8 }); M.trim = std(0xd8782a, .42, { envMapIntensity: .8, side: 2 }); M.matte = std(0x1b1d20, .88, { envMapIntensity: .4, side: 2 });
  M.alu = std(0xb9bcc0, .30, { metalness: 1, envMapIntensity: .9 });
}
const bolt = (x, y, z, r = .0032) => at(new T.CylinderGeometry(r, r, .0024, 6), x, y, z, Math.PI / 2);
/* 눌러 쓰는 단추와 돌려 쓰는 단추. 앞이 +z */
const button = (x, y, z, c, r = .0066, cap = BLACK) => [tint(at(new T.CylinderGeometry(r * 1.34, r * 1.42, .0036, 26), x, y, z + .0018, Math.PI / 2), ...c), tint(at(new T.CylinderGeometry(r * .92, r, .0056, 24), x, y, z + .0052, Math.PI / 2), ...cap)];
const rotary = (x, y, z, c, a = 0, r = .0108) => [tint(at(new T.CylinderGeometry(r * 1.16, r * 1.22, .003, 30), x, y, z + .0015, Math.PI / 2), ...BLACK), tint(at(new T.CylinderGeometry(r * .88, r, .0125, 18), x, y, z + .0085, Math.PI / 2), ...c), tint(at(rbox(.0022, r * .95, .0012, .0005), x - Math.sin(a) * r * .42, y + Math.cos(a) * r * .42, z + .0152, 0, 0, a), ...WHITE)];

export function cockpit({ S, M, add, std, cv, curve, sweep, pillar, col, wheel, rv, look, MID }) {
  materials(M, std, look); const X = (s, x) => MID + s * (MID - x), bolts = [];
  const bow = x => .025 * ((x - MID) / .84) ** 2, glow = (t, w, h, v0, v1, k) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setY(i, 1 - (u.getY(i) > .5 ? v0 : v1)); return new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, toneMapped: false, color: new T.Color(k, k, k).multiplyScalar(look.panel ?? 1) })); };
  const print = (w, h, px, py, draw) => { const t = paint(px, py, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); }), m = new T.Mesh(new T.PlaneGeometry(w, h), std(0xffffff, .7, { map: t, transparent: true, depthWrite: false })); m.receiveShadow = true; return m; };

  /* ---- 대시보드 : 빛을 먹는 검은 천을 입힌 낮은 덮개와 탄소섬유 앞판 ---- */
  add(loft(sweep([[-1.25, -.236], [-1.10, -.223], [-.95, -.214], [-.86, -.212], [-.80, -.218], [-.776, -.231], [-.768, -.249]]), { flip: true }), M.flock);
  add(loft(sweep([[-.768, -.249], [-.762, -.253], [-.760, -.258], [-.763, -.262]]), { flip: true }), M.rubber);
  add(loft(sweep([[-.763, -.262], [-.760, -.30], [-.764, -.345], [-.780, -.385]]), { flip: true }), M.carbon);
  add(loft(sweep([[-.780, -.385], [-.83, -.396], [-1.0, -.41], [-1.2, -.46]]), { flip: true }), M.dark);
  for (let i = 0; i < 12; i++) { const x = -.44 + i * .145; if (x < .15 || x > .60) bolts.push(bolt(x, -.272 + .006 * (1 - ((x - MID) / .84) ** 2), -.7585 + bow(x))); }

  /* ---- 화면 둘 : 운전자 앞(변속등, 회전수, 단수)과 가운데(지도와 랩) ---- */
  const dial = cv(1024, 480), info = cv(1024, 352);
  const pod = (x, y, z, rx, ry, w, h, top) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0, 'YXZ'); S.add(g); const H = h + .024 + top, W = w + .026; add(at(plate(rrect(W, H, .010), .006, .0016), 0, top / 2, -.0086), M.carbon, { to: g }); add(at(plate(rrect(w + .005, h + .005, .004), .0018, .0008), 0, 0, -.0014), M.gloss, { to: g }); add(at(rbox(W - .014, H - .014, .10, .012), 0, top / 2, -.058), M.flock, { to: g }); const B = []; for (const a of [-1, 1]) for (const b of [-1, 1]) B.push(bolt(a * (W / 2 - .0062), top / 2 + b * (H / 2 - .0062), 0, .0027)); add(merge(B), M.alu, { to: g, cast: false }); return g; };
  const W0 = .236, H0 = .100, A = pod(0, -.207, -.700, -.25, 0, W0, H0, .016), B = pod(.302, -.205, -.716, -.22, -.33, .232, .0798, 0);
  { const m = glow(dial.t, W0, H0, 46 / 480, 1, 1.15); m.position.z = .0018; A.add(m); add(at(plate(rrect(W0 + .002, .0135, .003), .001, .0006), 0, H0 / 2 + .0112, -.0006), M.gloss, { to: A }); const l = glow(dial.t, W0, W0 * 40 / 1024, 0, 40 / 480, 1.9); l.position.set(0, H0 / 2 + .0112, .0014); A.add(l); const n = glow(info.t, .232, .0798, 0, 1, 1.12); n.position.z = .0018; B.add(n); }

  /* ---- 스위치 판 : 가운데 화면 아래 ---- */
  { const g = new T.Group(), K = [], G = [], w = .40, h = .088; g.position.set(.368, -.328, -.752); g.rotation.set(-.16, -.05, 0, 'YXZ'); S.add(g); add(at(plate(rrect(w, h, .008), .004), 0, 0, -.004), M.carbon, { to: g });
    const T1 = ['IGN', 'FUEL', 'PUMP', 'LIGHT', 'RAIN', 'FAN'], T2 = ['START', 'RADIO', 'PIT', 'DRINK', 'WIPER', 'AUX'], C2 = [GREEN, BLUE, AMBER, WHITE, BLUE, GREY], px = i => -.165 + i * .066;
    T1.forEach((_, i) => { const x = px(i), up = i < 4 ? -.5 : .5; K.push(tint(at(new T.CylinderGeometry(.0062, .0068, .004, 6), x, .016, .0025, Math.PI / 2), ...GREY), tint(at(new T.CylinderGeometry(.0031, .0020, .017, 12), x, .016 - Math.sin(up) * .0065, .0115, Math.PI / 2 + up), ...(i === 0 ? RED : WHITE))); for (const s of [-1, 1]) G.push(at(rbox(.0022, .020, .017, .001), x + s * .0125, .016, .0085)); }); add(merge(G), M.alu, { to: g });
    T2.forEach((_, i) => K.push(...button(px(i), -.022, .0012, C2[i], .0072, i === 0 ? RED : BLACK))); add(merge(K), M.knob, { to: g });
    const l = print(w, h, 1200, 264, c => { c.fillStyle = '#d7dbe0'; c.font = `700 25px ${F}`; T1.forEach((t, i) => c.fillText(t, 600 + px(i) * 3000, 36)); T2.forEach((t, i) => c.fillText(t, 600 + px(i) * 3000, 166)); c.strokeStyle = '#5d646d'; c.lineWidth = 2; c.strokeRect(14, 14, 1172, 236); }); l.position.z = .0016; g.add(l); for (const a of [-1, 1]) for (const b of [-1, 1]) bolts.push(at(new T.CylinderGeometry(.003, .003, .0024, 6), .368 + a * .193, -.328 + b * .037, -.7475 - b * .006, Math.PI / 2 - .16)); }

  /* ---- 왼쪽 : 바람구멍, 불 끄는 손잡이, 전원 끊개 ---- */
  { const K = [], x = -.325, y = -.300, D = bow(x) + .004, E = bow(-.225) + .002; add(at(new T.CylinderGeometry(.034, .037, .030, 36, 1, true), x, y, -.752 + D, Math.PI / 2 - .1), M.alu); add(at(new T.TorusGeometry(.0345, .0028, 10, 44), x, y + .0015, -.737 + D, -.1), M.alu); const fins = []; for (let i = -3; i <= 3; i++) fins.push(at(rbox(2 * Math.sqrt(.032 ** 2 - (i * .0088) ** 2), .0016, .016, .0006), x, y + i * .0088, -.745 + D, .25)); fins.push(at(new T.CylinderGeometry(.033, .033, .002, 30), x, y, -.757 + D, Math.PI / 2)); add(merge(fins), M.plastic);
    const q = -.225; K.push(tint(at(new T.TorusGeometry(.0115, .0026, 8, 26), q, -.297, -.742 + E, -.2), ...RED), tint(at(new T.CylinderGeometry(.0042, .0042, .018, 12), q, -.285, -.752 + E, Math.PI / 2), ...RED), tint(at(new T.CylinderGeometry(.0125, .0135, .007, 24), q, -.336, -.757 + E, Math.PI / 2 - .1), ...BLACK), tint(at(rbox(.0062, .026, .011, .002), q, -.336, -.749 + E, 0, 0, .7), ...RED)); add(merge(K), M.knob);
    const l = print(.066, .088, 240, 320, c => { c.fillStyle = '#0c0d0f'; c.fillRect(0, 0, 240, 320); c.fillStyle = '#d8281c'; c.fillRect(26, 14, 188, 34); c.fillStyle = '#fff'; c.font = `800 27px ${F}`; c.fillText('FIRE', 120, 32); c.fillStyle = '#1e5fd0'; c.beginPath(); c.moveTo(206, 168); c.lineTo(236, 222); c.lineTo(176, 222); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.font = `800 20px ${F}`; c.fillText('E', 206, 207); c.fillStyle = '#c9ced5'; c.font = `700 21px ${F}`; c.fillText('OFF', 42, 196); c.fillText('ON', 120, 306); }); l.position.set(q, -.315, -.7575 + E); l.rotation.x = -.02; S.add(l); }

  /* ---- 대시보드 아래 : 그림이 돌아가면 보인다. 맨바닥, 가로지르는 관, 기둥, 페달 ---- */
  add(loft([-.52, MID, 1.24].map(x => [[-1.24, -.44], [-1.22, -.70], [-1.13, -.84], [-.98, -.88], [-.6, -.89], [.6, -.89]].map(([z, y]) => [x, y, z]))), M.shell);
  add(at(plate(rrect(.19, .30, .03), .9), MID, -.76, -1.0), M.carbon); add(tube([[-.46, -.43, -.80], [.1, -.44, -.79], [.62, -.44, -.79], [1.18, -.43, -.80]], .019), M.cage);
  for (const [x, w] of [[.145, .052], [.02, .062], [-.10, .052]]) { add(at(rbox(w, .085, .010, .004), x, -.70, -1.03, -.45), M.alu); add(at(rbox(.014, .22, .012, .004), x, -.77, -1.075, -.25), M.alu); }

  /* ---- 핸들 : 위가 트인 경주용. 양쪽 손잡이와 아래만 이어지고 가운데는 탄소섬유 판 ---- */
  { const half = [[.126, .086], [.146, .064], [.1555, .028], [.157, -.008], [.149, -.048], [.129, -.082], [.097, -.103], [.054, -.111], [0, -.112]], pts = [...half.map(([x, y]) => [-x, y]), ...half.slice(0, -1).reverse()], C = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, 0))), len = C.getLength(), n = 120, k = 18, rows = [], path = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPointAt(t), q = C.getTangentAt(t), e = Math.min(t, 1 - t) * len, cap = Math.sqrt(1 - (1 - Math.min(1, e / .013)) ** 2), g = smooth(-.085, -.045, p.y), rx = lerp(.0122, .0158, g) * cap, rz = lerp(.0145, .0192, g) * cap * (1 + .05 * Math.cos((p.y - .01) * 190) * g), row = []; path.push([p, q, rx, rz]); for (let j = 0; j <= k; j++) { const b = j / k * Math.PI * 2; row.push([p.x - q.y * Math.cos(b) * rx, p.y + q.x * Math.cos(b) * rx, Math.sin(b) * rz + .003]); } rows.push(row); }
    add(loft(rows, { closed: true, flip: true }), M.suede, { to: wheel });
    const L = []; for (let i = 4; i < n - 3; i++) for (const o of [0, .5]) { const [p, q, rx, rz] = path[i], [P] = path[Math.min(n, i + 1)], x = lerp(p.x, P.x, o), y = lerp(p.y, P.y, o), s = (-q.y * -x + q.x * -y) > 0 ? 1 : -1; L.push(at(new T.CapsuleGeometry(.00062, .0030, 2, 4), x - q.y * s * rx * .80, y + q.x * s * rx * .80, .003 + rz * .62, 0, 0, Math.atan2(q.y, q.x) + Math.PI / 2 + .5)); } add(merge(L), M.seam, { to: wheel, cast: false });
    add(at(plate(poly(both([[0, .045], [.058, .045], [.080, .056], [.112, .056], [.140, .040], [.149, .006], [.143, -.032], [.112, -.054], [.082, -.086], [0, -.092]]), .010), .005), 0, 0, -.001), M.carbon, { to: wheel });
    const Z = .0053, K = []; for (const s of [-1, 1]) { K.push(...button(s * .092, .041, Z, s < 0 ? RED : GREEN), ...button(s * .116, .034, Z, s < 0 ? BLUE : AMBER), ...button(s * .125, .010, Z, WHITE), ...button(s * .088, .013, Z, s < 0 ? AMBER : BLUE), ...rotary(s * .046, .016, Z, s < 0 ? AMBER : BLUE, s * .6), ...rotary(s * .104, -.026, Z, GREY, -s * .4, .0095)); } K.push(...rotary(0, -.040, Z, RED, .3), ...button(-.045, -.052, Z, GREY), ...button(.045, -.052, Z, GREY)); add(merge(K), M.knob, { to: wheel });
    const l = print(.30, .15, 1024, 512, c => { const P = (x, y) => [512 + x * 3413, 256 - y * 3413], t = (s, x, y, z = 22) => { c.font = `700 ${z}px ${F}`; c.fillText(s, ...P(x, y)); }; c.fillStyle = '#e3e6ea'; t('PIT', -.092, .0265); t('N', .092, .0265); t('RADIO', -.118, .0205, 18); t('LIGHT', .118, .0205, 18); t('TC', -.046, .0345, 24); t('ABS', .046, .0345, 24); t('MAP', 0, -.0215); c.strokeStyle = '#aab0b8'; c.lineWidth = 3; for (const [x, y] of [[-.046, .016], [.046, .016], [0, -.040]]) for (let i = 0; i < 11; i++) { const a = -2.3 + i * .46, [u, v] = P(x, y); c.beginPath(); c.moveTo(u + Math.sin(a) * 47, v - Math.cos(a) * 47); c.lineTo(u + Math.sin(a) * 56, v - Math.cos(a) * 56); c.stroke(); } c.fillStyle = '#e2a21c'; for (const s of [-1, 0, 1]) c.fillRect(512 + s * 15 - 4, 112, 8, 34); }); l.position.z = Z + .0003; wheel.add(l);
    const B = []; for (const s of [-1, 1]) for (const [x, y] of [[.068, .030], [.070, -.030], [.136, -.012]]) B.push(bolt(s * x, y, Z + .001, .0026)); B.push(at(new T.CylinderGeometry(.030, .034, .020, 30), 0, 0, -.013, Math.PI / 2)); for (const s of [-1, 1]) B.push(at(rbox(.052, .010, .004, .002), s * .062, .016, -.026)); add(merge(B), M.alu, { to: wheel });
    for (const s of [-1, 1]) { const P = [[.062, .004], [.078, .052], [.106, .073], [.128, .070], [.136, .046], [.130, .002], [.100, -.014]]; add(at(plate(poly(s > 0 ? P : P.map(([x, y]) => [-x, y]).reverse(), .010), .0026, .0008), 0, 0, -.034), M.carbon, { to: wheel }); } }
  add(at(new T.CylinderGeometry(.024, .024, .16, 24), 0, 0, -.11, Math.PI / 2), M.alu, { to: col }); add(at(new T.CylinderGeometry(.037, .037, .012, 30), 0, 0, -.034, Math.PI / 2), M.trim, { to: col }); add(at(new T.CylinderGeometry(.045, .05, .07, 24), 0, 0, -.16, Math.PI / 2), M.dark, { to: col });

  /* ---- 기둥과 롤케이지, 천장, 문 ---- */
  const ring = (P, w, d, m) => add(loft(P.map(([x, y, z]) => Array.from({ length: 17 }, (_, j) => { const b = j / 16 * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); return [x + Math.sign(c) * Math.abs(c) ** .7 * w / 2, y, z + Math.sign(s) * Math.abs(s) ** .7 * d / 2]; })), { closed: true }), m);
  for (const s of [1, -1]) { const P = pillar(s); ring(P, .060, .052, M.shell); ring(P.map(([x, y, z]) => [x - s * .033, y + .002, z - .024]), .012, .022, M.rubber);
    /* 앞 기둥을 따라 내려가는 관. 눈에서 보아 기둥과 겹치게 두어 시야를 더 가리지 않는다 */
    const Q = P.filter((_, i) => i % 4 === 0).map(([x, y, z]) => [x * .93 + s * .006, y * .93, z * .93]); add(tube([[X(s, -.475), -.86, -1.10], [X(s, -.480), -.50, -1.14], ...Q, [X(s, -.335), .262, -.10]], .0175, 70), M.cage);
    add(tube([[X(s, -.452), -.285, -1.02], [X(s, -.462), -.40, -.45], [X(s, -.462), -.50, .35]], .0185), M.cage); add(tube([[X(s, -.452), -.62, -1.06], [X(s, -.462), -.50, -.45], [X(s, -.462), -.36, .35]], .0185), M.cage);
    add(loft(Array.from({ length: 16 }, (_, i) => { const z = lerp(-1.02, .5, i / 15), y = lerp(-.222, -.236, smooth(-1.02, -.7, z)); return [[X(s, -.56), y - .012, z], [X(s, -.545), y, z], [X(s, -.518), y - .002, z], [X(s, -.508), y - .014, z], [X(s, -.506), y - .04, z]]; }), { flip: s < 0 }), M.shell, { cast: false });
    add(loft(Array.from({ length: 16 }, (_, i) => { const z = lerp(-1.02, .5, i / 15), y = lerp(-.222, -.236, smooth(-1.02, -.7, z)); return [[X(s, -.5065), y - .038, z], [X(s, -.506), y - .05, z], [X(s, -.506), y - .2, z], [X(s, -.504), y - .68, z]]; }), { flip: s < 0 }), M.carbon, { cast: false }); }
  add(tube([[X(-1, -.385), .172, -.455], [-.1, .166, -.462], [MID, .164, -.462], [.82, .166, -.462], [X(1, -.385), .172, -.455]], .0190, 40), M.cage);
  add(loft([[-.44, .160, -.51], [-.1, .160, -.490], [MID, .159, -.482], [.82, .160, -.490], [1.16, .160, -.51]].map(([x, y, z]) => [[x, y + .010, z - .012], [x, y, z - .004], [x, y + .006, z + .012], [x, y + .05, z + .05], [x, y + .09, z + .7]])), M.shell);

  /* ---- 거울 틀 ---- */
  add(at(plate(rrect(.246, .070, .018), .008, .003), 0, 0, -.0125), M.carbon, { to: rv.g }); add(at(rbox(.20, .050, .022, .010, 4), 0, 0, -.022), M.flock, { to: rv.g }); for (const d of [-.045, .045]) { const a = rv.g.localToWorld(new T.Vector3(d, .020, -.030)); add(tube([[a.x, a.y, a.z], [lerp(a.x, MID + d, .5), .125, -.590], [MID + d * 1.1, .185, -.575]], .0042, 12, 8), M.alu); }

  /* ---- 보닛 : 바퀴 자리가 솟고, 가운데는 눈부심을 막는 검은 칠, 양쪽에 바람 빠지는 틈 ---- */
  { const Y = (c, t) => { const a = Math.abs(c); return -.245 - .035 * t - .115 * t ** 3.2 - .05 * a ** 3 - .010 * smooth(.25, .5, a) * smooth(.95, .6, a) + .062 * smooth(.60, .84, a) * smooth(1.06, .93, a) * Math.exp(-(((t - .52) / .30) ** 2)); }, at3 = (c, t, h = 0) => [MID + c * lerp(.83, .76, t * t), Y(c, t) + h, lerp(-1.24, -2.42, t) + .12 * c * c * t];
    const part = (c0, c1, n, m) => add(loft(Array.from({ length: 41 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => at3(lerp(c0, c1, j / n), i / 40)))), m); part(-1, -.29, 26, M.body); part(-.29, -.25, 1, M.trim); part(-.25, .25, 12, M.matte); part(.25, .29, 1, M.trim); part(.29, 1, 26, M.body);
    const gap = [], lip = [], slit = (c0, c1, t, w, hi) => { const row = (d, h) => Array.from({ length: 9 }, (_, j) => at3(lerp(c0, c1, j / 8), t + d, h)); gap.push(loft([row(-w * .5, .0016), row(w * .62, .0016)])); lip.push(loft([row(w * .15, hi), row(w * .40, hi * .95), row(w, .0010)])); }; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) slit(s * .36, s * .57, .36 + i * .062, .040, .0065); for (let i = 0; i < 4; i++) slit(s * .795, s * .905, .40 + i * .058, .034, .0035); } add(merge(gap), M.dark, { cast: false }); add(merge(lip), M.body, { cast: false });
    const pin = []; for (const s of [-1, 1]) { const p = at3(s * .30, .80, .004); pin.push(at(new T.CylinderGeometry(.016, .017, .004, 20), p[0] + s * .04, p[1], p[2], -.12), at(new T.CylinderGeometry(.0035, .0035, .014, 10), p[0] + s * .04, p[1] + .005, p[2])); } add(merge(pin), M.alu, { cast: false }); }
  add(loft([0, 1].map(k => Array.from({ length: 31 }, (_, j) => { const c = j / 15 - 1; return [MID + c * .84, -.248 - .02 * c * c + k * .008, lerp(-1.27, -1.15, k) + .11 * c * c]; }))), M.rubber);
  /* 와이퍼 하나가 보조석 쪽에 누워 있다. 비가 오면 움직이는 것(rain.js)이 대신한다 */
  if (!WX.rain) { const [w, , a, b, r] = GT[0], mid = (a + b) / 2, g = new T.Group(); g.position.set(MID + w + mid, -.222, -1.222); g.rotation.set(-.55, 0, r); S.add(g); add(rbox(b - a, .010, .012, .003), M.rubber, { to: g, cast: false }); add(at(rbox(.10, .012, .018, .003), 0, .012, .003), M.rubber, { to: g, cast: false }); add(at(rbox(mid, .010, .016, .003), -mid / 2, .010, .008), M.rubber, { to: g, cast: false }); }
  add(merge(bolts), M.alu, { cast: false });

  /* ---- 그리기 : 운전자 앞 화면. 한눈에 읽히도록 큰 것만. 위쪽 40점은 변속등 ---- */
  function gauges(v) {
    const g = dial.g, [, , , max, red] = v.dial, rev = v.rpm / 1000, now = performance.now(), cut = rev > red - .2; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 480); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = g.lineCap = 'round';
    const lit = clamp((rev - 5.4) / (red - .25 - 5.4)) * 15; for (let i = 0; i < 15; i++) { g.fillStyle = cut ? (now % 170 < 100 ? '#3f8bff' : '#10141a') : i < lit ? (i < 5 ? '#22d45a' : i < 10 ? '#ffb21e' : '#ff2f1c') : '#14181d'; g.beginPath(); g.roundRect(21 + i * 67, 7, 44, 26, 9); g.fill(); }
    g.save(); g.translate(0, 46);
    const n = Math.round(max * 5), sw = 1000 / n; for (let i = 0; i < n; i++) { const k = (i + 1) / 5, on = rev >= k - .1; g.fillStyle = on ? (k > red - .4 ? '#ff4b33' : k > red - 1.6 ? '#f2b92e' : '#e8ebef') : k > red ? '#4a1a14' : '#222830'; g.fillRect(12 + i * sw, 12, sw - 5, 44); }
    g.fillStyle = cut ? '#8fc0ff' : '#fff'; g.font = `700 250px ${F}`; g.fillText(v.gear, 512, 202);
    g.fillStyle = '#fff'; g.font = `600 148px ${F}`; g.fillText(Math.round(v.kmh), 190, 170); g.fillStyle = '#8b95a1'; g.font = `500 46px ${F}`; g.fillText('km/h', 190, 268);
    if (v.turn) { const t = v.turn, c = t.hurry ? '#ffa93d' : '#e6eaef', x = t.right ? 1 : -1, X = 838 + x * 104, D = x * 1.75; g.fillStyle = g.strokeStyle = c; g.font = `600 124px ${F}`; g.fillText(t.kmh, 838 - x * 44, 172); g.lineWidth = 13; g.beginPath(); g.moveTo(X - 12 * D, 212); g.lineTo(X - 12 * D, 158); g.quadraticCurveTo(X - 12 * D, 136, X + 2 * D, 136); g.lineTo(X + 20 * D, 136); g.moveTo(X + 8 * D, 112); g.lineTo(X + 21 * D, 136); g.lineTo(X + 8 * D, 160); g.stroke(); g.fillStyle = t.hurry ? '#ffa93d' : '#8b95a1'; g.font = `500 50px ${F}`; g.fillText(t.far > 5 ? Math.round(t.far / 10) * 10 + ' m' : '굽이 안', 838, 268); }
    g.fillStyle = '#2a3038'; g.fillRect(12, 320, 1000, 3);
    const tile = (x, w, s, on, c) => { g.fillStyle = on ? c : '#171b20'; g.beginPath(); g.roundRect(x, 340, w, 78, 10); g.fill(); g.fillStyle = on ? '#000' : '#59636f'; g.font = `700 50px ${F}`; g.fillText(s, x + w / 2, 381); }; tile(14, 112, 'TC', v.esc && now % 260 < 170, '#ffb03a'); tile(138, 140, 'ABS', v.abs && now % 260 < 170, '#ffb03a');
    g.fillStyle = '#eef1f5'; g.font = `600 78px ${F}`; g.fillText(v.time, 512, 381); g.textAlign = 'right'; g.fillStyle = v.ahead == null ? '#59636f' : v.ahead ? '#4fe08a' : '#ffa93d'; g.font = `600 84px ${F}`; g.fillText(v.gap, 1006, 381); g.restore(); dial.t.needsUpdate = true;
  }
  return { info, gauges };
}

/* ---- 뒤쪽 : 거울에만 비친다. 케이지, 운전석 등받이, 뒷날개 ---- */
export function tail({ M, R, MID }) {
  const hoop = [[-.60, -.95, .42], [-.57, -.35, .40], [-.50, .055, .38], [-.43, .118, .38], [.43, .118, .38], [.50, .055, .38], [.57, -.35, .40], [.60, -.95, .42]].map(([x, y, z]) => [MID + x, y, z]); R(tube(hoop, .021, 80), M.cage);
  for (const s of [-1, 1]) { R(tube([[MID + s * .44, .10, .40], [MID + s * .50, -.30, 1.72]], .018, 4), M.cage); R(tube([[MID + s * .44, .09, .385], [MID - s * .55, -.66, .41]], .018, 4), M.cage); }
  R(at(rbox(.46, .62, .05, .024, 4), 0, -.36, .26, -.16), M.carbon); R(at(rbox(.34, .20, .06, .03, 5), 0, -.045, .235, -.10), M.suede); for (const s of [-1, 1]) R(at(rbox(.040, .15, .20, .020, 5), s * .165, -.055, .145), M.suede);
  R(at(flat(rbox(1.64, .014, .27, .006)), MID, .080, 2.48, .10), M.carbon); R(at(rbox(1.64, .010, .022, .004), MID, .096, 2.62, .5), M.trim); for (const s of [-1, 1]) { R(at(rbox(.010, .21, .36, .004), MID + s * .825, .035, 2.48), M.body); R(at(rbox(.014, .36, .07, .005), MID + s * .34, -.075, 2.40, .15), M.alu); }
}
