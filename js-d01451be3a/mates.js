/* 국도와 산길에서 같은 쪽으로 가는 차. 앞에 한 대, 뒤에 한 대까지. 저마다 제 빠르기로 가며 앞차(내 차도)와 거리를 두고, 굽이 앞에서 줄이고, 브레이크등과 방향지시등을 켠다.
   앞차는 논길이나 고갯마루 쉼터로 빠지기도 하고, 내가 한참 뒤따르면 곧은 곳에서 갓길로 비켜 길을 내주고, 뒤차는 내가 아주 느리면 중앙선이 점선인 곳에서 맞은편이 비었을 때 앞지른다. 그림 없이 셈만 한다
   거리 두기 : 지금 빠르기로 T초 갈 거리 + 멈췄을 때의 틈. 가까울수록, 빨리 다가갈수록 세게 줄인다 */
import { clamp, lerp, rng, smooth } from './math.js';
const HALF = 2.25, WIDE = .92, A0 = 1.3, B0 = 2.1, FULL = 7.5;
export class Mates {
  /* T = Traffic, slow = 비 오는 날 늦추는 몫, lead = 앞차의 빠르기(제한의 몇 배), clear = 이보다 먼 곳에서 나타난다, hard = 세게 밟았을 때의 감속 */
  constructor(T, lim, { seed = 7, slow = 1, clear = 300, lead = [.80, .96], wet = false } = {}) {
    Object.assign(this, { T, R: T.rd, r: rng(seed * 31 + 7), far: clear, lead, wet, on: true, t: 0, hard: wet ? 5.6 : FULL }); const R = T.rd, N = R.n, ds = R.ds, V = this.V = new Float32Array(N); for (let i = 0; i < N; i++) { const s = i * ds; V[i] = slow * Math.min(lim(s) / 3.6, Math.sqrt(2.4 / Math.max(1e-4, Math.abs(R.at(s).k)))); }
    for (let i = 2 * N; i-- > 0;) V[i % N] = Math.min(V[i % N], Math.sqrt(V[(i + 1) % N] ** 2 + 2 * 1.3 * ds)); this.clear();
  }
  get list() { return this.T.cars.filter(c => c.dir > 0); }
  clear() { for (const c of this.list) c.live = false; this.wa = 6; this.wb = lerp(8, 20, this.r()); }
  /* 출발할 때 : 저 앞에 한 대가 먼저 가고 있다 */
  begin(s) { this.clear(); if (!this.on) return; const c = this.put(this.list[this.r() * 3 | 0], this.R.wrap(s + lerp(48, 72, this.r())), true); c.u = 0; c.brk = 1; }
  switch(on) { this.on = on; if (!on) this.clear(); }
  pace(c) { const i = c.s / this.R.ds, a = Math.floor(i), n = this.R.n, v = lerp(this.V[a % n], this.V[(a + 1) % n], i - a); return c.kind === 'truck' ? Math.min(v, lerp(22, 10.5, smooth(.02, .07, this.R.at(c.s).g))) : v; }
  put(c, s, front) {
    const r = this.r; Object.assign(c, { live: true, s: this.R.wrap(s), home: 1.75 + .16 * (r() - .4), k: front ? lerp(...this.lead, r()) : lerp(1.06, 1.17, r()), hit: false, vx: 0, vz: 0, spin: 0, yaw: 0, beep: 0, tone: r(), paint: r(), vo: 0, head: 0, nod: 0, T: lerp(1.3, 1.9, r()) + (this.wet ? .4 : 0), brk: 0, sig: 0, lit: 1, pass: false, bored: 0, near: 0, stay: lerp(35, 80, r()), honk: 0, exit: null, way: null, lat0: 0, park: 0, gone: false, led: 0, give: 0, wait: lerp(24, 46, r()) }); c.off = c.home; c.u = this.pace(c) * c.k;
    if (front) { const E = (this.R.exits ?? []).map(e => ({ e, d: (e.s - c.s + this.R.L) % this.R.L })).filter(q => q.d > 480 && q.d < 2600).sort((a, b) => a.d - b.d); if (E.length && r() < .85) c.exit = E[Math.min(E.length - 1, r() * 2 | 0)].e; } this.pose(c); return c;
  }
  pose(c, psi) { const q = this.R.at(c.s), K = Math.cos(q.th), S = Math.sin(q.th); c.x = q.x + K * c.off; c.z = q.z + S * c.off; c.y = this.R.section(c.s, c.off, c.x, c.z); c.psi = psi ?? q.th + c.head; c.pitch = Math.atan(q.g) * Math.cos(c.head) + c.nod; c.roll = -.02; }
  spawn(car, way) { const free = this.list.filter(c => !c.live), R = this.R; if (!free.length) return false; const s = R.wrap(car.s + (way > 0 ? 300 + 130 * this.r() : -128 - 45 * this.r())), [x, , z] = R.pos(s, 1.75); if (Math.hypot(x - car.x, z - car.z) < (way > 0 ? this.far : 108)) return false; if (this.list.some(c => c.live && Math.abs(this.T.ahead(s, c.s)) < 60)) return false; this.put(free[this.r() * free.length | 0], s, way > 0); return true; }
  /* 앞과 뒤에 한 대씩 이어 준다 */
  tick(dt, car) { this.t += dt; if (!this.on) return; const L = this.list.filter(c => c.live && !c.gone && !c.hit), d = c => this.T.ahead(car.s, c.s); if (!L.some(c => d(c) > 0) && (this.wa -= dt) <= 0) this.wa = this.spawn(car, 1) ? lerp(9, 24, this.r()) : 1; if (!L.some(c => d(c) <= 0) && (this.wb -= dt) <= 0) this.wb = this.spawn(car, -1) ? lerp(18, 45, this.r()) : 1; }
  /* 앞지르기를 해도 되나 : 점선이 남아 있고(서 있는 차를 피해 갈 때는 급한 굽이만 아니면), 맞은편과 앞이 비었나 */
  open(c, car, g) {
    const R = this.R, T = this.T, v = Math.max(5, Math.min(this.pace(c) * 1.2, car.u + 6)), t = (Math.max(0, g) + 2 * (HALF + c.l) + 9) / Math.max(2.5, v - car.u), way = v * t; if (car.u > 2 ? R.left(c.s) < way : Math.abs(R.at(c.s + 45).th - R.at(c.s - 5).th) > .5) return false;
    for (const o of T.cars) { if (o === c || !o.live || o.gone) continue; const q = T.ahead(c.s, o.s); if (o.dir < 0 ? q > -6 && q < way + o.u * t + 45 : q > 0 && q < way + 20 && o.off > -.5) return false; } return true;
  }
  /* 비켜설 만한 곧은 곳인가. 곧 빠져나갈 차는 그대로 간다 */
  calm(c) { const R = this.R, e = c.exit; if (e && R.wrap(e.s - c.s) < 420) return false; for (let x = 0; x < 100; x += 10) if (Math.abs(R.at(c.s + x).k) > 1 / 170) return false; return true; }
  drive(c, dt, car, d) {
    const R = this.R, T = this.T; if (c.way != null) return this.leave(c, dt); const free0 = this.pace(c) * c.k, e0 = c.exit && c.exit.lot && Math.abs(T.ahead(c.s, c.exit.s)) < 90; let want = free0 * (d > 300 ? .8 : 1), side = c.home, sig = 0, gap = 1e9, lv = 0, stop = 3.6;
    const g = -d - c.l - HALF, over = Math.abs(car.off - c.off) < WIDE + c.w + .12, inLane = car.off > -.2 && car.off < 3.6;
    /* 갓길에서 차로로 돌아가도 되나 : 뒤에서 오는 다른 차를 먼저 보낸다 */ const busy = () => this.list.some(o => { const q = T.ahead(c.s, o.s); return o !== c && o.live && !o.gone && !o.give && q < 10 && q > -16 - o.l - Math.max(0, o.u - c.u) * 5; });
    /* 내 차 뒤를 따를 때 : 너무 느리면 지루해지고, 서 있으면 경적을 한 번 울린다 */
    if (-d > 0) { const stuck = g < 40 && inLane && car.u < free0 * .7; c.bored = stuck ? c.bored + dt : Math.max(0, c.bored - dt * 2); if (stuck && car.u < .5 && c.u < .5 && c.bored > 5 && !c.honk) { T.horn = .32; c.honk = 1; } if (!c.pass && c.bored > (car.u < 2 ? 7 : 11) && this.open(c, car, g)) c.pass = true; c.near += g < 40 ? dt : 0; if (c.near > c.stay && !c.pass) want *= .72; /* 오래 따라온 뒤에는 천천히 뒤로 처진다 */
      if (car.off >= 2.9 && g < 45 && car.u < 6) side = Math.max(.7, Math.min(c.home, car.off - 2.35)); }
    /* 내 차 앞에서 갈 때 : 한참 뒤따르면 곧은 곳에서 오른쪽으로 붙어 천천히 가며 길을 내준다. 내가 지나가면 뒤차가 된다 */
    else { const g1 = d - c.l - HALF; if (!c.give) { c.led = Math.max(-40, c.led + (g1 < 48 && inLane ? dt : -dt * .3 * Math.sign(c.led))); if (c.led > c.wait && this.calm(c)) c.give = dt; } }
    if (c.give) { c.give += dt; side = 4.05; sig = 1; want = Math.max(3.5, Math.min(want, 9, car.u - 3)); if (d < -(c.l + HALF + 7) && !busy()) { c.give = 0; c.led = 0; c.bored = 0; } else if (c.give > 24 && d > 0) { c.give = 0; c.led = -30; } } else if (c.off > 2.6 && !e0) { sig = -1; if (busy()) side = 4.05; }
    if (c.pass) { sig = -1; side = clamp(car.off - 3.3, -2.0, -1.2); want = Math.max(5, Math.min(free0 * 1.25, car.u + 6)); if (d > c.l + HALF + 8) { c.pass = false; c.bored = 0; c.near = 0; } else if (g > 4 && !this.open(c, car, g)) c.pass = false; } if (!c.pass && c.off < .6 && d > 0) sig = 1;
    /* 앞을 막는 것 가운데 가장 가까운 것 */
    if (-d > 0 && g < 150 && !((c.pass || c.give || g < 0) && !over) && (over || (inLane && c.off < 3.1 && !c.pass))) { gap = g; lv = Math.max(0, car.u); if (car.u < .5) stop = c.pass ? 1 : 6.4; } for (const o of T.cars) { if (o === c || !o.live) continue; const q = T.ahead(c.s, o.s) - c.l - o.l; if (q > -c.l && q < gap && q < 150 && Math.abs(o.off - c.off) < o.w + c.w + .15 && (o.dir > 0 || o.hit)) { gap = q; lv = o.hit ? 0 : o.u; } }
    /* 빠져나가기 : 방향지시등을 켜고 줄인다 */
    const e = c.exit; if (e && !c.gone && this.list.some(o => o !== c && o.live && o.exit === e && (o.gone || T.ahead(c.s, o.s) > 0))) c.exit = null; /* 먼저 들어간 차가 있으면 그냥 간다 */ else if (e && !c.pass) { const q = T.ahead(c.s, e.s - (e.lot ? 0 : 7.25 - c.off)); if (q > -60 && q < 95) { if (q > 0 || e.lot) { sig = 1; want = Math.min(want, Math.sqrt(3.4 ** 2 + 2 * 1.25 * Math.max(0, q))); } if (e.lot && q <= 0) { side = lerp(lerp(c.home, 7.4, smooth(-8, -22, q)), 12.6, smooth(-25, -40, q)); want = Math.min(want, Math.sqrt(2 * .8 * Math.max(0, q + 45))); if (c.off > 4.4) c.gone = true; if (q < -46 || c.u < .05) { c.u = 0; sig = 0; if ((c.park += dt) > 1.5) c.lit = 0; } } else if (!e.lot && q <= 0) { c.way = 0; c.lat0 = c.off; } } }
    /* 빠르기 */
    const s1 = stop + Math.max(0, c.u * c.T + c.u * (c.u - lv) / (2 * Math.sqrt(A0 * B0))), q2 = gap < 150 ? (s1 / Math.max(.6, gap)) ** 2 : 0, base = c.u <= want ? A0 * (1 - (c.u / Math.max(.5, want)) ** 4) : Math.max(-2.6, (want - c.u) * (c.gone ? 4 : 1.3)); let a = clamp(base - A0 * q2, -this.hard, A0); if (gap < 1.2 && c.u > lv) a = -this.hard; const was = c.u; c.u = Math.max(0, c.u + a * dt); this.feel(c, (c.u - was) / dt, dt); c.sig = sig;
    /* 옆으로 : 서 있으면 옮기지 못한다 */
    const rate = Math.min(c.pass ? 1.5 : e?.lot && c.gone !== undefined && side > 2.5 ? 1.6 : .9, (c.pass ? .62 : .5) * c.u); c.vo += (clamp((side - c.off) * 1.1, -rate, rate) - c.vo) * Math.min(1, dt * 3.5); c.off += c.vo * dt; c.head = Math.atan2(c.vo, Math.max(1.6, c.u)); c.s = R.wrap(c.s + c.u * dt / (1 - clamp(R.at(c.s).k * c.off, -.5, .5))); this.pose(c);
  }
  /* 브레이크등은 0.6m/s² 넘게 줄일 때와 서 있을 때. 앞이 조금 숙는다 */
  feel(c, a, dt) { c.brk = c.lit && (a < (c.brk ? -.3 : -.65) || c.u < .15) ? 1 : 0; c.nod += (clamp(a * .0042, -.03, .012) - c.nod) * Math.min(1, dt * 5); }
  /* 길 오른쪽의 좁은 길로 꺾어 들어가 끝에 선다 */
  leave(c, dt) {
    const e = c.exit, R0 = 7.25 - c.lat0, q = this.R.at(e.s), S = Math.sin(q.th), K = Math.cos(q.th), f = Math.min(Math.PI / 2, c.way / R0), lat = c.lat0 + R0 * (1 - Math.cos(f)) + Math.max(0, c.way - R0 * Math.PI / 2), along = -R0 + R0 * Math.sin(f), want = lat < 15 ? 3.3 : Math.min(6, Math.sqrt(2 * 1.2 * Math.max(0, e.len - lat))), was = c.u; c.u = Math.max(0, c.u + clamp(want - c.u, -2.5 * dt, 1.1 * dt)); c.way += c.u * dt; this.feel(c, (c.u - was) / dt, dt); c.sig = lat < 9 ? 1 : 0; if (lat > 4.6) c.gone = true; if (lat > e.len - .3) { c.u = 0; if ((c.park += dt) > 1.5) { c.lit = 0; c.brk = 0; } }
    c.x = q.x + S * along + K * lat; c.z = q.z - K * along + S * lat; c.s = this.R.wrap(e.s + along); c.off = lat; c.psi = q.th + f; const fx = Math.sin(c.psi), fz = -Math.cos(c.psi), h = k => { const al = along + k * Math.cos(f), la = lat + k * Math.sin(f); return e.y(la, al); }, a = h(1.35), b = h(-1.35); c.y = (a + b) / 2; c.pitch = Math.atan2(a - b, 2.7) + c.nod; c.roll = 0; void fx; void fz;
  }
  /* 점선인 곳에서 다른 차 곁을 지나는 중인가. 이때는 중앙선을 넘어도 된다. 점선이 끝난 뒤 30m까지는 봐준다 */
  passing(car) { const R = this.R; return (R.left(car.s) > 0 || R.left(R.wrap(car.s - 30)) > 0) && this.list.some(c => c.live && !c.gone && Math.abs(this.T.ahead(car.s, c.s)) < 70); }
  /* 저절로 모는 차(시험)가 앞차와 거리를 두게 한다. 비켜 준 차 곁은 조금 왼쪽으로 지난다 */
  hold(car, driver, dt) { driver.off = this.list.some(c => c.live && c.give && Math.abs(this.T.ahead(car.s, c.s)) < 40) ? 1.35 : 1.75; const q = driver.ctl(dt), a = this.ahead(car); if (a) { const x = (5 + car.u * 1.8 + car.u * (car.u - a.u) / 4.5) / Math.max(1, a.g); if (x > .9) q.gas = 0; if (x > 1.08) q.brake = Math.min(.8, Math.max(q.brake ?? 0, (x - 1) * .35)); } return q; }
  /* 바로 앞차 : 범퍼 사이의 거리와 그 차 */
  ahead(car) { let b = null; for (const c of this.T.cars) { if (!c.live || c.dir < 0 || c.hit || Math.abs(c.off - car.off) > 1.7) continue; const g = this.T.ahead(car.s, c.s) - c.l - HALF; if (g > -2 && g < (b?.g ?? 120)) b = { g, u: c.u, c }; } return b; }
}
