/* 국도와 산길의 다른 차들. 마주 오는 차(dir -1)는 맞은편 차로(off -1.75)를 s가 줄어드는 쪽으로 달리고, 같은 쪽으로 가는 차(dir 1)는 mates.js 가 몬다. 그림 없이 셈만 한다 */
import { clamp, lerp, rng } from './math.js';
import { Mates } from './mates.js';
export const SIZE = { sedan: { w: .915, l: 2.38, m: 1480 }, suv: { w: .93, l: 2.32, m: 1680 }, truck: { w: .87, l: 2.56, m: 1950 } };
export class Traffic {
  constructor(road, lim, { seed = 5, kinds = ['sedan', 'truck', 'suv'], gap = [13, 32], clear = 300, slow = 1, mates = null } = {}) {
    this.rd = road; this.far = clear; this.r = rng(seed); this.gap = gap; const N = road.n, ds = road.ds, V = this.V = new Float32Array(N); for (let i = 0; i < N; i++) { const s = i * ds; V[i] = slow * Math.min(lim(s) / 3.6 * .97, Math.sqrt(2.3 / Math.max(1e-4, Math.abs(road.at(s).k)))); }
    for (let i = 0; i < 2 * N; i++) V[(i + 1) % N] = Math.min(V[(i + 1) % N], Math.sqrt(V[i % N] ** 2 + 2 * 1.3 * ds));     // 굽이 앞에서 미리 줄인다(s가 줄어드는 쪽으로)
    this.cars = kinds.map(kind => ({ kind, dir: -1, ...SIZE[kind], live: false })); if (mates) { this.cars.push(...['suv', 'sedan', 'truck'].map(kind => ({ kind, dir: 1, ...SIZE[kind], live: false }))); this.mates = new Mates(this, lim, { seed, slow, clear, ...mates }); } this.clear();
  }
  clear() { for (const c of this.cars) c.live = false; this.wait = 7; this.crash = false; this.horn = 0; this.mates?.clear(); }
  /* 부딪힌 뒤 길로 돌아갈 때 : 곁의 차를 치운다 */
  sweep(s) { for (const c of this.cars) if (c.live && (c.hit || Math.abs(this.ahead(s, c.s)) < 90)) c.live = false; this.crash = false; }
  ahead(s, t) { const L = this.rd.L, d = (t - s + 2 * L) % L; return d > L / 2 ? d - L : d; }
  put(c, s) { Object.assign(c, { live: true, s: this.rd.wrap(s), off: -1.75, home: -1.75 - .18 * this.r(), k: lerp(.90, 1.06, this.r()), hit: false, vx: 0, vz: 0, spin: 0, yaw: 0, beep: 0, tone: this.r(), paint: this.r() }); c.u = this.pace(c.s) * c.k; this.pose(c); return c; }
  pace(s) { const i = s / this.rd.ds, a = Math.floor(i), n = this.rd.n; return lerp(this.V[a % n], this.V[(a + 1) % n], i - a); }
  pose(c) { const q = this.rd.at(c.s), y = this.rd.section(c.s, c.off); c.x = q.x + Math.cos(q.th) * c.off; c.z = q.z + Math.sin(q.th) * c.off; c.y = y; c.psi = q.th + Math.PI; c.pitch = -Math.atan(q.g); c.roll = -.02; }
  spawn(car) { const free = this.cars.filter(c => !c.live && c.dir < 0); if (!free.length) return false; const s = this.rd.wrap(car.s + 620 + 120 * this.r()), [x, , z] = this.rd.pos(s, -1.75); if (Math.hypot(x - car.x, z - car.z) < this.far) return false; if (this.cars.some(c => c.live && c.dir < 0 && Math.abs(this.ahead(s, c.s)) < 120)) return false; this.put(free[this.r() * free.length | 0], s); return true; }
  /* car = 내 차. 이번에 세게 부딪혔으면 true */
  step(dt, car) {
    this.horn = Math.max(0, this.horn - dt); if ((this.wait -= dt) <= 0) this.wait = this.spawn(car) ? lerp(this.gap[0], this.gap[1], this.r()) : 1; let bang = false; this.mates?.tick(dt, car);
    for (const c of this.cars) { if (!c.live) continue; const d = this.ahead(car.s, c.s); if ((d < -260 && Math.hypot(c.x - car.x, c.z - car.z) > 170) || (c.dir > 0 && (c.gone ? Math.abs(d) > 75 && Math.hypot(c.x - car.x, c.z - car.z) > 130 : d > 620))) { c.live = false; continue; }
      if (c.hit) { const v = Math.hypot(c.vx, c.vz), k = v > 0 ? Math.max(0, v - 7.5 * dt) / v : 0; c.vx *= k; c.vz *= k; c.spin *= Math.exp(-dt * 3); c.yaw += c.spin * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.psi += c.spin * dt; c.u = v; const q = this.rd.find(c.x, c.z, c.s); c.s = q.s; c.off = q.off; c.y = this.rd.section(c.s, c.off, c.x, c.z); if (d < -140 || d > 200) c.live = false; }
      else if (c.dir > 0) this.mates.drive(c, dt, car, d);
      else {
        /* 앞(s가 작은 쪽)에 내 차가 이 차로로 넘어와 있으면 경적을 울리고 바깥으로 비키며 줄인다 */
        let want = this.pace(c.s) * c.k, side = c.home; const into = Math.abs(car.off) < 9 && car.off - .93 < -.25, close = c.u + Math.max(0, car.u), room = d - 5.2;
        if (d > 0 && d < 170 && into) { side = -2.55; const t = room / Math.max(1, close); if (t < 3.2) want = Math.min(want, Math.sqrt(Math.max(0, 2 * 6.5 * (room - 4)))); if (room < 5) want = 0; if (t < 2.6 && c.beep <= 0 && car.off > -6) { this.horn = .55; c.beep = 1.6; } } c.beep -= dt;
        /* 앞지르느라 이 차로에 나와 있는 다른 차도 본다 */ for (const o of this.cars) if (o.live && o.dir > 0 && o.off < .2) { const g = this.ahead(o.s, c.s) - 5; if (g > 0 && g < 120) { side = -2.5; if (g / Math.max(1, c.u + o.u) < 3) want = Math.min(want, Math.sqrt(Math.max(0, 2 * 5 * (g - 6)))); } }
        for (const o of this.cars) if (o !== c && o.live && o.dir < 0) { const g = this.ahead(o.s, c.s); if (g > 0 && g < 60) want = Math.min(want, Math.sqrt(Math.max(0, 2 * 3 * (g - 9)))); }
        c.brk = want < c.u - (c.brk ? .05 : .25) || c.u < .1 ? 1 : 0; c.u += clamp(want - c.u, -7.5 * dt, 1.1 * dt); c.off += clamp(side - c.off, -1.1 * dt, .6 * dt) * Math.min(1, c.u / 5); c.s = this.rd.wrap(c.s - c.u * dt); this.pose(c);
      }
      if (Math.abs(d) < 9 && this.bump(c, car)) bang = true;
    } if (bang) this.crash = true; return bang;
  }
  /* 네모 둘이 겹쳤는지 보고, 겹쳤으면 무게에 따라 튕긴다 */
  bump(c, car) {
    const A = [[Math.cos(car.psi), Math.sin(car.psi)], [Math.sin(car.psi), -Math.cos(car.psi)]], B = [[Math.cos(c.psi), Math.sin(c.psi)], [Math.sin(c.psi), -Math.cos(c.psi)]], ea = [.92, 2.25], eb = [c.w, c.l], D = [c.x - car.x, c.z - car.z], dot = (p, q) => p[0] * q[0] + p[1] * q[1]; let min = 1e9, n = null;
    for (const a of [...A, ...B]) { const p = dot(D, a), r = ea[0] * Math.abs(dot(A[0], a)) + ea[1] * Math.abs(dot(A[1], a)) + eb[0] * Math.abs(dot(B[0], a)) + eb[1] * Math.abs(dot(B[1], a)) - Math.abs(p); if (r <= 0) return false; if (r < min) { min = r; n = p < 0 ? [-a[0], -a[1]] : a; } }
    const S = Math.sin(car.psi), K = Math.cos(car.psi), V = [car.u * S + car.v * K, -car.u * K + car.v * S], W = c.hit ? [c.vx, c.vz] : [Math.sin(c.psi) * c.u, -Math.cos(c.psi) * c.u], m1 = 1560, m2 = c.m, vn = (V[0] - W[0]) * n[0] + (V[1] - W[1]) * n[1], t = m2 / (m1 + m2); car.x -= n[0] * min * t; car.z -= n[1] * min * t; c.x += n[0] * min * (1 - t); c.z += n[1] * min * (1 - t);
    if (vn <= 0) return false; const J = 1.12 * vn / (1 / m1 + 1 / m2), tx = -n[1], tz = n[0], vt = (V[0] - W[0]) * tx + (V[1] - W[1]) * tz, F = clamp(vt / (1 / m1 + 1 / m2), -.35 * J, .35 * J);
    const ix = J * n[0] + F * tx, iz = J * n[1] + F * tz; V[0] -= ix / m1; V[1] -= iz / m1; W[0] += ix / m2; W[1] += iz / m2; car.u = V[0] * S - V[1] * K; car.v = V[0] * K + V[1] * S; const side = clamp(dot(D, A[0]) / 1.6, -1, 1), kick = clamp(J / m1 / 14, 0, 1); car.r += -side * kick * 1.3; c.hit = true; [c.vx, c.vz] = W; c.spin += side * kick * 1.1; car.hit = Math.max(car.hit, clamp(vn / 4, .2, 1)); return vn > 1;
  }
  /* 가장 가까운 차까지의 거리와 그 차 : 지나치는 소리에 쓴다 */
  near(car) { let b = null, m = 1e9; for (const c of this.cars) if (c.live) { const d = Math.hypot(c.x - car.x, c.z - car.z); if (d < m) { m = d; b = c; } } return b ? { d: m, c: b, v: b.dir > 0 && !b.hit ? Math.abs(car.u - b.u) : Math.abs(car.u) + Math.abs(b.u) } : null; }
}
