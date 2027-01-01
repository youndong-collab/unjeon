/* 차의 움직임. 그림 없이 셈만 한다. 보통의 1.6톤 앞바퀴굴림 2.0 자동변속 세단
   방향 : psi = 머리 방향(길의 th와 같은 뜻), u = 앞으로, v = 오른쪽으로, r = 오른쪽으로 도는 빠르기 */
import { clamp, lerp, smooth, fbm } from './math.js';
export const CAR = { m: 1560, Iz: 2650, a: 1.24, b: 1.56, h: .53, track: 1.60, half: .93, nose: 2.05, ratio: 12.6, lock: 415, wheel: .33 };
const G = 9.81, L = CAR.a + CAR.b, GEAR = [4.15, 2.37, 1.56, 1.16, .86, .68], FINAL = 3.55, IDLE = 680;
const TQ = [[0, 90], [700, 118], [1500, 158], [2500, 178], [3500, 190], [4500, 196], [5500, 186], [6200, 168], [6500, 90], [6700, 0]];
const torque = n => { for (let i = 1; i < TQ.length; i++) if (n < TQ[i][0]) return lerp(TQ[i - 1][1], TQ[i][1], (n - TQ[i - 1][0]) / (TQ[i][0] - TQ[i - 1][0])); return 0; };

/* 휴대폰을 기울인 각(도) → 핸들 각(도).
   큰 핸들에서 12도는 살짝이지만 손에 든 휴대폰에서 12도는 큰 동작이다. 그래서 1도 기울이면 핸들은 GAIN 만큼(시속 60에서 2.8도) 돈다.
   완만한 굽이는 3~5도, 보통 굽이는 7~10도면 돈다. 빠를수록 배율이 작아 곧은길이 차분하다.
   한가운데 1도 남짓은 무르게 두어 손 떨림이 길에 나타나지 않게 하고, 끝은 앞타이어가 가장 잘 버티는 각(fullOf)에서 멈춘다. 그보다 더 꺾으면 앞이 미끄러져 오히려 덜 돈다 */
const GAIN = [[0, 4.2], [15, 4.1], [30, 3.7], [45, 3.25], [60, 2.8], [80, 2.4], [100, 2.1], [130, 1.8], [200, 1.5]];
const gainOf = v => { for (let i = 1; i < GAIN.length; i++) if (v < GAIN[i][0]) { const [a, p] = GAIN[i - 1], [b, q] = GAIN[i]; return lerp(p, q, (v - a) / (b - a)); } return 1.5; };
export const fullOf = kmh => { const v = Math.max(2, kmh / 3.6); return Math.min(CAR.lock * 1.2, (Math.atan(L * 9.0 / (v * v)) * 180 / Math.PI + 3.6) * CAR.ratio); };
export function wheelOf(tilt, kmh, sens = 1) {
  const d = Math.abs(tilt), w = sens * gainOf(kmh) * (d - .9 * (1 - Math.exp(-d / 1.5))) * (1 + lerp(.6, .3, smooth(10, 60, kmh)) * (d / 30) ** 1.5), F = fullOf(kmh);
  return Math.sign(tilt) * Math.min(CAR.lock, w / (1 + (w / F) ** 5) ** .2);
}

const spring = (o, k, target, w, z, dt) => { const a = w * w * (target - o[k]) - 2 * z * w * o[k + 'V']; o[k + 'V'] += a * dt; o[k] += o[k + 'V'] * dt; };
/* 길바닥의 잔 굴곡(m). x = 바퀴가 지나는 자리, s = 길을 따라간 거리 */
const bump = (s, x) => .016 * fbm(s * .09 + 3, x * .22 + 5, 2) + .0052 * fbm(s * .62 + 50, x * .7 + 9, 2) + .0016 * fbm(s * 3.1 + 80, x * 2 + 40, 2);

export class Car {
  constructor(road, s = 190, off = 1.75) { this.road = road; this.home = [s, off]; this.reset(s, off); }
  reset(s, off = this.home[1]) {
    const [x, , z] = this.road.pos(s, off), q = this.road.at(s); Object.assign(this, { x, z, psi: q.th, u: 0, v: 0, r: 0, s, off, sw: 0, thr: 0, brk: 0, gear: 1, dir: 'D', rpm: IDLE, shift: 0, hold: 0, ax: 0, ay: 0, odo: this.odo ?? 0, slipF: 0, slipR: 0, load: 0, abs: 0, esc: 0, escM: 0, escB: 0, hit: 0, rough: 0, kerb: 0, surf: [1, 1, 1, 1], bp: [1, 1, 1, 1], t: 0, wheelSpin: 0, lat: 0 });
    Object.assign(this, { heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, headX: 0, headXV: 0, headZ: 0, headZV: 0, buzz: 0, yG: this.road.section(s, off, x, z), pG: Math.atan(q.g), rG: 0 });
  }
  get kmh() { return Math.abs(this.u) * 3.6; }
  /* ctl : { wheel: 핸들 각(도), gas, brake: 밟은 깊이 0~1 } */
  step(dt, ctl) { this.t += dt; const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n; for (let i = 0; i < n; i++) this.sub(h, ctl); this.body(dt); }
  sub(dt, ctl) {
    const o = this, rd = o.road, C = CAR;
    /* 사람과 기계의 굼뜸 */
    const dw = clamp(ctl.wheel, -C.lock, C.lock) - o.sw; o.sw += clamp(dw * Math.min(1, dt / .045), -900 * dt, 900 * dt);
    o.thr += (ctl.gas - o.thr) * Math.min(1, dt / (ctl.gas > o.thr ? .10 : .06)); o.brk += (ctl.brake - o.brk) * Math.min(1, dt / (ctl.brake > o.brk ? .07 : .05));
    const q = rd.find(o.x, o.z, o.s); o.s = q.s; o.off = q.off; const R = rd.at(o.s), dpsi = o.psi - R.th, sg = Math.sin(dpsi), cg = Math.cos(dpsi);
    /* 바퀴 밑 : 포장 밖은 미끄럽고 무겁다 */
    let out = 0, roll = 0, kb = 0; for (let i = 0; i < 4; i++) { const f = i < 2 ? C.a : -C.b, sd = i % 2 ? .5 : -.5, off = o.off + f * sg + sd * C.track * cg, g = rd.ground(o.s + f * cg, off, Math.abs(o.u)); o.surf[i] = g[0]; o.bp[i] = g[2]; roll += g[1] / 4; kb += g[3] / 4; out += (g[3] ? 0 : 1 - g[0]) / 4; } o.kerb += (kb - o.kerb) * Math.min(1, dt / .03);
    const mf = lerp(.52, 1.0, (o.surf[0] + o.surf[1]) / 2), mr = lerp(.52, 1.0, (o.surf[2] + o.surf[3]) / 2), grade = R.g * cg + (Math.abs(o.off) < 6 ? 0 : 0);
    /* 엔진과 변속기 */
    const wr = Math.abs(o.u) / C.wheel * 9.549, rev = o.dir === 'R', gr = (rev ? 3.9 : GEAR[o.gear - 1]) * FINAL, turb = wr * gr, th = clamp(o.thr); let F = 0;
    if (!rev && o.shift <= 0) { o.hold -= dt; const nUp = lerp(1560, 6250, th ** 2.5), nDn = lerp(1060, 4100, clamp(th * 1.15 - .15) ** 2.1), after = o.gear > 1 ? wr * GEAR[o.gear - 2] * FINAL : 0;
      if (o.gear < 6 && turb > nUp && (o.hold <= 0 || turb > 6200) && o.ax > -1.2) { o.gear++; o.shift = .26; o.hold = 1.1; } else if (o.gear > 1 && turb < nDn && after < 5900 && (o.hold <= 0 || th > .75 || turb < 950)) { o.gear--; o.shift = .22; o.hold = th > .5 ? .35 : .8; } }
    o.shift = Math.max(0, o.shift - dt);
    const stall = lerp(1150, 2450, th), slip = clamp(1 - turb / stall), coup = o.gear === 1 || rev ? 1 : .35, want = Math.max(IDLE, turb + Math.max(0, stall - turb) * (th > .02 ? .9 : 0) * coup + th * 90); o.rpm += (Math.max(IDLE, want) - o.rpm) * Math.min(1, dt / (o.shift > 0 ? .09 : .13));
    const drag = 16 + o.rpm * .0062, eng = torque(o.rpm) * (th ** .92) * (1 - .9 * o.escB) * (o.shift > 0 ? .35 : 1) - drag * (1 - th); let Tw = (eng > 0 ? eng * (1 + .85 * slip * coup) * .90 : eng * (turb > 1000 ? 1 : 0)) * gr;
    const creep = 46 * gr * clamp(1 - turb / 760) * (1 - clamp(o.brk * 3)) * (1 - th); Tw += creep; o.load = clamp(eng / 196);
    F = Tw / C.wheel * (rev ? -1 : 1); if (o.dir === 'N' || o.dir === 'P') F = 0;
    /* 멈추는 힘. 깊이 절반이면 부드러운 정지, 끝까지면 급제동(ABS) */
    const bp = clamp(o.brk), dec = 10.4 * bp ** 1.25; let Fb = C.m * dec * clamp(Math.abs(o.u) / .18), sgn = Math.sign(o.u) || 0; const maxF = C.m * G * (mf * .58 + mr * .42); o.useB = Math.abs(o.u) > 1.5 ? Math.min(1, Fb / maxF) : 0; o.abs = dec > 0 && Fb > maxF * .97 && Math.abs(o.u) > 1.5 ? 1 : 0;
    const Fd = .5 * 1.2 * .28 * 2.25 * o.u * Math.abs(o.u), Fr = C.m * G * (.0115 + roll) * clamp(Math.abs(o.u) / .25) * sgn, Fg = C.m * G * Math.sin(Math.atan(grade));
    const Nf = C.m * (G * C.b - o.ax * C.h) / L, Nr = C.m * G - Nf; let Ff = clamp(F, -Nf * mf * .93, Nf * mf * .93); o.spin = Math.abs(F) > Nf * mf * .93 ? 1 : 0;
    /* 옆 힘 */
    const d = o.sw / C.ratio * Math.PI / 180, au = Math.abs(o.u), low = 1 - smooth(1.6, 4.5, au), uu = Math.max(au, 1.2) * (o.u < 0 ? -1 : 1);
    const af = Math.atan2(o.v + C.a * o.r, Math.abs(uu)) - d * (o.u < 0 ? -1 : 1), ar = Math.atan2(o.v - C.b * o.r, Math.abs(uu));
    /* 앞이 먼저 밀리게(앞 .93, 뒤 1.03) 만든 보통의 앞바퀴굴림 세단 */
    const tyre = (al, C0, N, mu, k) => { const D = N * mu * k, c = 1.38, B = C0 / (c * D); return -D * Math.sin(c * Math.atan(B * al)); };
    let Yf = tyre(af, 104e3 * (Nf / 8500) ** .8, Nf, mf, .93), Yr = tyre(ar, 128e3 * (Nr / 6800) ** .8, Nr, mr, 1.03);
    /* 제동력 나누기(EBD) : 뒤가 가벼워지면 뒤를 덜 밟는다. 잠김 방지(ABS) : 꺾고 있으면 제동을 7할까지만 써서 꺾을 힘을 남긴다 */
    const room = (Y, N, mu) => lerp(.96, .70, smooth(.25, .95, Math.abs(Y) / (N * mu))), share = clamp(.92 * Nr / (C.m * G), .08, .42), xf = room(Yf, Nf, mf), xr = room(Yr, Nr, mr) * .94, Bf = Math.min(Fb * (1 - share), Nf * mf * xf), Br = Math.min(Fb * share, Nr * mr * xr), lim = x => Math.sqrt(1 - Math.min(.96, x) ** 2);
    if (o.useB && Bf + Br < Fb * .97) o.abs = 1; Ff = clamp(Ff, -Nf * mf * xf, Nf * mf * xf); Yf *= lim(Math.abs(Ff - Bf * sgn) / (Nf * mf)) * (1 - .24 * o.escM); Yr *= lim(Br / (Nr * mr));
    /* 자세 제어(ESC) : 요즘 세단에 꼭 들어 있는 장치. 꼬리가 돌면 바깥 앞바퀴를 잡아 바로 세우고, 앞이 밀리면 엑셀을 줄이고 살짝 제동해 돌 수 있는 빠르기로 낮춘다 */
    const on = o.u > 0 ? smooth(5, 8, o.u) : 0, mu = (mf + mr) / 2, ref = o.u * d / (L + .0027 * o.u * o.u), cap = .9 * mu * G / Math.max(5, o.u), rr = clamp(ref, -cap, cap), over = Math.sign(o.r) * (o.r - rr) - .07, tail = -Math.sign(o.r) * ar - .085;
    const k1 = on * clamp(Math.max(over / .16, tail / .07)), k2 = on * smooth(.12, .19, -af * Math.sign(d)) * smooth(.01, .03, Math.abs(d)); o.escM += (k1 - o.escM) * Math.min(1, dt / .05); o.escB += (Math.max(k1 * .6, k2) - o.escB) * Math.min(1, dt / .09);
    const Mz = -Math.sign(o.r) * o.escM * 4600 * mf, Fe = o.escM * 4600 * mf / (C.track / 2) * .8 + o.escB * 2.4 * C.m * mu * (1 - .8 * o.useB); o.esc = Math.max(o.esc - dt / .5, o.escM > .3 || o.escB > .35 ? 1 : 0);
    o.slipF = Math.abs(af); o.slipR = Math.abs(ar); o.useF = Math.abs(Yf) / (Nf * mf); o.useR = Math.abs(Yr) / (Nr * mr); const Fx = Ff - (Bf + Br) * sgn - Fe * on - Fd - Fr - Fg;
    const cs = Math.cos(d), sn = Math.sin(d); let du = (Fx - Yf * sn) / C.m + o.v * o.r, dv = (Yf * cs + Yr) / C.m - o.u * o.r + (rd.bank ? G * rd.val(rd.bank, o.s) * (1 - low) : 0), dr = (C.a * Yf * cs - C.b * Yr + Mz) / C.Iz;
    const u0 = o.u; o.u += du * dt; o.v += dv * dt; o.r += dr * dt;
    /* 아주 느릴 때는 바퀴가 구르는 대로만 간다 */
    const rk = o.u * Math.tan(d) / L; o.r = lerp(o.r, rk, low); o.v = lerp(o.v, rk * C.b, low);
    /* 완전히 서기 */
    if (bp > .04 && (Math.abs(o.u) < .06 || u0 * o.u < 0) && Math.abs(F) + Math.abs(Fg) < C.m * dec + 400) { o.u = o.v = o.r = 0; du = 0; } else if (u0 * o.u < 0 && Math.abs(F) < 60 && Math.abs(Fg) < 180) { o.u = 0; du = 0; }
    o.ax += ((du - o.v * o.r) - o.ax) * Math.min(1, dt / .03); o.ay += ((dv + o.u * o.r) * (1 - low) + o.u * o.r * low - o.ay) * Math.min(1, dt / .03);
    o.psi += o.r * dt; const S = Math.sin(o.psi), K = Math.cos(o.psi); o.x += (o.u * S + o.v * K) * dt; o.z += (-o.u * K + o.v * S) * dt; o.odo += Math.abs(o.u) * dt; o.wheelSpin += o.u * dt;
    /* 가드레일 : 옆구리가 닿으면 긁히며 밀려난다 */
    o.hit = Math.max(0, o.hit - dt * 3);
    for (const [w, side, slope, soft] of rd.barriers(o.s, o.off)) {
      const reach = C.half * Math.abs(cg) + C.nose * Math.abs(sg), pen = side * o.off + reach - w; if (pen <= 0) continue;
      const m = Math.hypot(1, slope), a = side / m, b = -slope / m, rs = Math.sin(R.th), rc = Math.cos(R.th), nx = rc * a + rs * b, nz = rs * a - rc * b, vx = o.u * S + o.v * K, vz = -o.u * K + o.v * S, vn = vx * nx + vz * nz; o.x -= rc * side * pen; o.z -= rs * side * pen;
      if (vn > 0) { const k = (soft ? 1.06 : 1.18) * vn; let ax = vx - nx * k, az = vz - nz * k; const f = clamp(1 - (soft ? .9 : .55) * vn / (Math.hypot(vx, vz) + .1)); ax *= f; az *= f; o.u = ax * S - az * K; o.v = ax * K + az * S; o.r += (-side * .25 * vn - o.r) * .5 * (sg * side > 0 ? 1 : .3); o.hit = Math.max(o.hit, clamp(vn / (soft ? 6 : 3), .15, 1)); } }
    o.lat = o.u * o.r; o.out = out;
  }
  /* 차체의 기울음과 출렁임, 머리의 흔들림 */
  body(dt) {
    const o = this, C = CAR, rd = o.road, q = rd.at(o.s), dp = o.psi - q.th, sg = Math.sin(dp), cg = Math.cos(dp), n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    /* 네 바퀴가 딛는 높이(굽은 곳은 조금씩 나눠서) */
    const W = []; for (let i = 0; i < 4; i++) { const f = i < 2 ? C.a : -C.b, sd = i % 2 ? .8 : -.8, s = o.s + f * cg - sd * sg, off = o.off + f * sg + sd * cg; W.push(rd.section(rd.wrap(s), off) + bump(s, off) * o.bp[i] * (o.still ? 0 : 1)); }
    const y = (W[0] + W[1] + W[2] + W[3]) / 4, pg = Math.atan(((W[0] + W[1]) - (W[2] + W[3])) / 2 / L), rg = Math.atan(((W[0] + W[2]) - (W[1] + W[3])) / 2 / C.track), v = Math.abs(o.u), k = Math.min(1, dt * lerp(6, 30, smooth(0, 15, v)));
    o.yG += (y - o.yG) * k; o.pG += (pg - o.pG) * k; o.rG += (rg - o.rG) * k;
    for (let i = 0; i < n; i++) {
      spring(o, 'heave', y - o.yG, 2 * Math.PI * 1.25, .32, h);
      spring(o, 'pitch', clamp(o.ax, -10, 6) / G * .030 + (pg - o.pG) * .6, 2 * Math.PI * 1.45, .30, h);      // 앞이 들리면 +
      spring(o, 'roll', -clamp(o.ay, -10, 10) / G * .066 + (rg - o.rG) * .6, 2 * Math.PI * 1.55, .30, h);       // 오른쪽이 내려가면 +
      spring(o, 'headX', -clamp(o.ay, -9, 9) / G * .030, 2 * Math.PI * 1.1, .55, h); spring(o, 'headZ', clamp(o.ax, -9, 5) / G * .030, 2 * Math.PI * 1.2, .55, h);
    }
    o.rough = v * lerp(1, 6, o.out ?? 0); const a = Math.min(1, o.rough / 30); o.buzz = a * .00085 * (fbm(o.t * 23, 3, 2) + .6 * fbm(o.t * 41, 8, 2)) + o.kerb * smooth(1, 9, v) * .0052 * (fbm(o.t * 31, 5, 2) + .7 * fbm(o.t * 47, 2, 1));
  }
}

/* 시험용 운전사 : 차로 가운데(서킷에서는 달리는 선)를 따라 알맞은 빠르기로 */
export class Driver {
  constructor(car, o = {}) { Object.assign(this, { car, limit: 62, lat: 2.4, stop: 1.5, off: 1.75, far: 110, i: 0 }, car.road.ideal ? { limit: 175, lat: 5.7, stop: 4.8, far: 190 } : {}, o); }
  ctl(dt) { const o = this.car, rd = o.road, race = rd.ideal, v = Math.max(1, o.u), ld = race ? 4 + v * .42 : 5 + v * .62, [tx, , tz] = rd.pos(o.s + ld, race ? rd.val(rd.ideal, o.s + ld) : this.off), dx = tx - o.x, dz = tz - o.z, S = Math.sin(o.psi), K = Math.cos(o.psi), fx = dx * S - dz * K, rx = dx * K + dz * S, c = 2 * rx / (fx * fx + rx * rx), wheel = (Math.atan(c * L) + .0027 * c * v * v) * 180 / Math.PI * CAR.ratio;
    let t = this.limit / 3.6; for (let d = 0; d < this.far; d += 6) { const k = Math.abs(race ? rd.val(rd.kLine, o.s + d) : rd.at(o.s + d).k), vc = k > 1e-4 ? Math.sqrt(this.lat / k) : 99; t = Math.min(t, Math.sqrt(vc * vc + 2 * this.stop * d)); } const e = t - o.u; this.i = clamp(this.i + e * dt * .03, 0, .4); return race ? { wheel, gas: clamp(e * .5 + this.i), brake: clamp(-e * .5 - .1, 0, .85), want: t * 3.6 } : { wheel, gas: clamp(e * .16 + this.i), brake: clamp(-e * .22 - .06, 0, .7), want: t * 3.6 }; }
}
