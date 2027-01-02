/* 차의 움직임. 그림 없이 셈만 한다. 국도는 세단(SEDAN), 서킷은 경주차(RACER)
   방향 : psi = 머리 방향(길의 th와 같은 뜻), u = 앞으로, v = 오른쪽으로, r = 오른쪽으로 도는 빠르기 */
import { clamp, lerp, smooth, fbm } from './math.js';
const G = 9.81;
/* 보통의 1.6톤 앞바퀴굴림 2.0 자동변속 세단.
   mu = [포장 밖, 포장]에서 버티는 정도, grip = 앞뒤 타이어의 몫, stiff = [앞, 그때의 무게, 뒤, 그때의 무게] 타이어가 버티기 시작하는 빠르기, K = 빠를수록 더 꺾어야 하는 정도 */
export const SEDAN = { name: 'sedan', m: 1560, Iz: 2650, a: 1.24, b: 1.56, h: .53, track: 1.60, half: .93, nose: 2.05, ratio: 12.6, lock: 415, lag: .045, rate: 900, wheel: .33, K: .0027,
  mu: [.52, 1.0], grip: [.93, 1.03], stiff: [104e3, 8500, 128e3, 6800], cla: 0, aeroF: .5, cda: .28 * 2.25, brake: [10.4, 1.25], rear: false,
  tq: [[0, 90], [700, 118], [1500, 158], [2500, 178], [3500, 190], [4500, 196], [5500, 186], [6200, 168], [6500, 90], [6700, 0]], top: 196, drag: [16, .0062], gears: [4.15, 2.37, 1.56, 1.16, .86, .68], final: 3.55, back: 3.9,
  idle: 680, stall: [1150, 2450], conv: .85, creep: 46, up: [1560, 6250, 2.5], force: 6200, down: [1060, 4100, 2.1], after: 5900, lug: 950, shift: [.26, .22], hold: [1.1, .35, .8], engage: 0, hill: [2300, 3300, 1150, 1650],
  esc: { over: .07, tail: .085, front: [.12, .19], yaw: 4600, slow: 2.4 }, body: { pitch: .030, roll: .066, hz: [1.25, 1.45, 1.55], head: .030, ax: [-10, 6], ay: 10 },
  full: [9.0, 3.6], gain: [[0, 5.4], [15, 5.25], [30, 4.7], [45, 4.15], [60, 3.6], [80, 3.1], [100, 2.7], [130, 2.3], [200, 1.9]], advise: 4.9, hurry: 3.6, dial: [220, 20, 40, 8, 6.5], run: { limit: 62, lat: 2.4, stop: 1.5, far: 110 } };
/* 비에 젖은 길 위의 같은 세단. 젖은 아스팔트에서 타이어는 마른 길의 10분의 7쯤을 버틴다. 그래서 잠김 방지가 일찍 걸리고, 서는 거리가 1.4배로 늘고, 핸들도 덜 꺾은 데서 앞이 밀리기 시작한다 */
export const WETSEDAN = { ...SEDAN, mu: [.36, .68], full: [6.15, 2.6], advise: 3.5, hurry: 2.6, run: { ...SEDAN.run, lat: 2.0 } };
/* GT 경주차. 운전자와 연료까지 1.34톤, 뒷바퀴굴림, 4.0리터 약 500마력, 9천 회전 가까이 도는 6단 경주용 변속기(0.05초), 슬릭 타이어.
   공기가 차를 누르는 힘(cla) : 시속 200에서 약 600kg. 그래서 빠를수록 더 버틴다. 구동력 제어와 ABS는 실제 경주차에도 있다. 자세 제어는 실제로는 없지만 휴대폰으로 몰기 위해 약하게 남겼다 */
export const RACER = { name: 'racer', m: 1340, Iz: 1950, a: 1.46, b: 1.20, h: .43, track: 1.66, half: .95, nose: 2.05, ratio: 11, lock: 270, lag: .028, rate: 1100, wheel: .34, K: .0009,
  mu: [.50, 1.50], grip: [.95, 1.12], stiff: [215e3, 5900, 300e3, 7200], cla: 3.2, aeroF: .39, cda: 1.02, brake: [22, 1.5], rear: true,
  tq: [[0, 120], [1000, 210], [2000, 300], [3000, 375], [4000, 425], [5000, 458], [6200, 474], [7000, 466], [7800, 450], [8400, 420], [8800, 220], [9000, 0]], top: 474, drag: [26, .0085], gears: [3.20, 2.42, 1.93, 1.58, 1.32, 1.12], final: 3.45, back: 3.4,
  idle: 1150, stall: [2200, 5200], conv: 0, creep: 20, up: [3600, 8350, 1.5], force: 8450, down: [2500, 5900, 1.5], after: 8100, lug: 2200, shift: [.05, .06], hold: [.35, .12, .25], engage: 5700,
  esc: { over: .06, tail: .065, front: [.11, .18], yaw: 6500, slow: 3.2 }, body: { pitch: .011, roll: .019, hz: [2.1, 2.3, 2.4], head: .018, ax: [-22, 11], ay: 20 },
  full: [13.6, 5.2], gain: [[0, 4.8], [20, 4.6], [45, 4.1], [70, 3.6], [100, 3.05], [130, 2.55], [170, 2.0], [220, 1.55], [300, 1.2]], advise: 7.0, hurry: 6.5, dial: [300, 20, 60, 9, 8.4], run: { limit: 285, lat: 12.4, stop: 12, far: 280 } };
/* 빗길의 경주차 : 홈이 파인 빗길용 타이어로 갈아 끼웠다. 물을 퍼내지만 마른 길의 슬릭보다는 3할쯤 덜 버틴다. 타이어가 더 작은 각에서 미끄러지기 시작하므로 자세 제어도 그만큼 일찍 돕는다 */
export const WETRACER = { ...RACER, mu: [.34, 1.05], full: [9.5, 3.8], advise: 4.9, hurry: 4.6, esc: { ...RACER.esc, over: .05, tail: .047, front: [.078, .128] }, run: { ...RACER.run, lat: 8.7, stop: 8.2 } };
const table = (T, n) => { for (let i = 1; i < T.length; i++) if (n < T[i][0]) return lerp(T[i - 1][1], T[i][1], (n - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };
/* 굽은 정도 k인 길을 빠르기 u로 돌 때 앞바퀴를 꺾을 각(라디안), 공기 힘까지 쳐서 옆 힘 a로 돌 수 있는 빠르기(m/s) */
export const steerFor = (k, u, C) => Math.atan(k * (C.a + C.b)) + C.K * k * u * u;
export const cornerAt = (k, a, C) => { const w = Math.abs(k) - .6 * C.cla * C.mu[1] / C.m * a / (C.mu[1] * G); return w > 1e-4 ? Math.sqrt(a / w) : 99; };

/* 휴대폰을 기울인 각(도) → 핸들 각(도).
   큰 핸들에서 12도는 살짝이지만 손에 든 휴대폰에서 12도는 큰 동작이다. 그래서 1도 기울이면 핸들은 gain 만큼(시속 60에서 3.6도) 돈다.
   완만한 굽이는 2~4도, 보통 굽이는 5~8도면 돈다. 빠를수록 배율이 작아 곧은길이 차분하다.
   한가운데 1도 남짓은 무르게 두어 손 떨림이 길에 나타나지 않게 하고, 끝은 앞타이어가 가장 잘 버티는 각(fullOf)에서 멈춘다. 그보다 더 꺾으면 앞이 미끄러져 오히려 덜 돈다 */
export const fullOf = (kmh, C = SEDAN) => { const v = Math.max(2, kmh / 3.6), [a, slip] = C.full; return Math.min(C.lock * 1.2, (Math.atan((C.a + C.b) * (a / (v * v) + .6 * C.cla * C.mu[1] * .9 / C.m)) * 180 / Math.PI + slip) * C.ratio); };
export function wheelOf(tilt, kmh, sens = 1, C = SEDAN) {
  const d = Math.abs(tilt), w = sens * table(C.gain, kmh) * (d - .9 * (1 - Math.exp(-d / 1.5))) * (1 + lerp(.6, .3, smooth(10, 60, kmh)) * (d / 30) ** 1.5), F = fullOf(kmh, C);
  return Math.sign(tilt) * Math.min(C.lock, w / (1 + (w / F) ** 5) ** .2);
}

const spring = (o, k, target, w, z, dt) => { const a = w * w * (target - o[k]) - 2 * z * w * o[k + 'V']; o[k + 'V'] += a * dt; o[k] += o[k + 'V'] * dt; };
/* 길바닥의 잔 굴곡(m). x = 바퀴가 지나는 자리, s = 길을 따라간 거리 */
const bump = (s, x) => .016 * fbm(s * .09 + 3, x * .22 + 5, 2) + .0052 * fbm(s * .62 + 50, x * .7 + 9, 2) + .0016 * fbm(s * 3.1 + 80, x * 2 + 40, 2);

export class Car {
  constructor(road, s = 190, off = 1.75, C = road.ideal ? RACER : SEDAN) { this.road = road; this.C = C; this.home = [s, off]; this.reset(s, off); }
  reset(s, off = this.home[1]) {
    const [x, , z] = this.road.pos(s, off), q = this.road.at(s); Object.assign(this, { x, z, psi: q.th, u: 0, v: 0, r: 0, s, off, sw: 0, thr: 0, brk: 0, gear: 1, dir: 'D', rpm: this.C.idle, shift: 0, hold: 0, ax: 0, ay: 0, odo: this.odo ?? 0, slipF: 0, slipR: 0, load: 0, abs: 0, esc: 0, escM: 0, escB: 0, hit: 0, rough: 0, kerb: 0, surf: [1, 1, 1, 1], bp: [1, 1, 1, 1], t: 0, wheelSpin: 0, lat: 0 });
    Object.assign(this, { heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, headX: 0, headXV: 0, headZ: 0, headZV: 0, buzz: 0, yG: this.road.section(s, off, x, z), pG: Math.atan(q.g), rG: 0 });
  }
  get kmh() { return Math.abs(this.u) * 3.6; }
  /* ctl : { wheel: 핸들 각(도), gas, brake: 밟은 깊이 0~1 } */
  step(dt, ctl) { this.t += dt; const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n; for (let i = 0; i < n; i++) this.sub(h, ctl); this.body(dt); }
  sub(dt, ctl) {
    const o = this, rd = o.road, C = o.C, L = C.a + C.b;
    /* 사람과 기계의 굼뜸 */
    const dw = clamp(ctl.wheel, -C.lock, C.lock) - o.sw; o.sw += clamp(dw * Math.min(1, dt / C.lag), -C.rate * dt, C.rate * dt);
    o.thr += (ctl.gas - o.thr) * Math.min(1, dt / (ctl.gas > o.thr ? .10 : .06)); o.brk += (ctl.brake - o.brk) * Math.min(1, dt / (ctl.brake > o.brk ? .07 : .05));
    const q = rd.find(o.x, o.z, o.s); o.s = q.s; o.off = q.off; const R = rd.at(o.s), dpsi = o.psi - R.th, sg = Math.sin(dpsi), cg = Math.cos(dpsi);
    /* 바퀴 밑 : 포장 밖은 미끄럽고 무겁다 */
    let out = 0, roll = 0, kb = 0; for (let i = 0; i < 4; i++) { const f = i < 2 ? C.a : -C.b, sd = i % 2 ? .5 : -.5, off = o.off + f * sg + sd * C.track * cg, g = rd.ground(o.s + f * cg, off, Math.abs(o.u)); o.surf[i] = g[0]; o.bp[i] = g[2]; roll += g[1] / 4; kb += g[3] / 4; out += (g[3] ? 0 : 1 - g[0]) / 4; } o.kerb += (kb - o.kerb) * Math.min(1, dt / .03);
    const mf = lerp(C.mu[0], C.mu[1], (o.surf[0] + o.surf[1]) / 2), mr = lerp(C.mu[0], C.mu[1], (o.surf[2] + o.surf[3]) / 2), grade = R.g * cg + (Math.abs(o.off) < 6 ? 0 : 0);
    /* 엔진과 변속기 */
    const wr = Math.abs(o.u) / C.wheel * 9.549, rev = o.dir === 'R', gr = (rev ? C.back : C.gears[o.gear - 1]) * C.final, turb = wr * gr, th = clamp(o.thr); let F = 0;
    if (!rev && o.shift <= 0) { o.hold -= dt; const hl = rd.steep && C.hill; if (hl) o.gr = (o.gr ?? 0) + (grade - (o.gr ?? 0)) * Math.min(1, dt / 1.5); const hill = hl ? smooth(.015, .035, Math.abs(o.gr)) : 0, fall = o.gr < 0;      // 산길 : 내리막에서는 낮은 단을 물고 있어 엔진이 차를 붙잡고, 오르막에서는 단을 자주 바꾸지 않는다
      if (hl) { o.thH = Math.max(th, (o.thH ?? 0) - dt * .20); o.thL = Math.min(th, (o.thL ?? 0) + dt * .12); }      // 발을 잠깐 뗐다고 올리지 않고, 내리막에서 잠깐 밟았다고 올리지 않는다
      let nUp = lerp(C.up[0], C.up[1], (hl ? o.thH : th) ** C.up[2]), low = x => lerp(C.down[0], C.down[1], clamp(x * 1.15 - .15) ** C.down[2]), n0 = low(th); if (hill) { const base = C.hill[3] + 2450 * smooth(.72, 1, th); nUp = lerp(nUp, Math.max(nUp, C.hill[1]), hill); if (fall) { nUp += hill * (C.hill[0] - 1750) * (1 - smooth(.08, .3, o.thL)); n0 = lerp(n0, Math.min(n0, base), hill) + hill * C.hill[2] * smooth(.04, .2, o.brk); } else n0 = lerp(n0, base, hill); } const nDn = C.engage ? Math.max(n0, C.engage * smooth(.1, .35, o.brk)) /* 경주차는 밟는 동안 미리 단을 내려 나갈 힘을 남긴다 */ : n0, after = o.gear > 1 ? wr * C.gears[o.gear - 2] * C.final : 0;
      if (hl && o.gear < 6) nUp = Math.max(nUp, 1.15 * Math.max(nDn, (1 - hill) * low(o.thH)) * C.gears[o.gear - 1] / C.gears[o.gear]); if (hl) nUp = Math.min(nUp, C.up[1]);      // 올린 뒤에도 곧바로 내려오지 않을 회전수라야 올린다. 그래도 엔진이 낼 수 있는 회전수는 넘기지 않는다(넘기면 끝까지 밟았을 때 1단에 갇힌다)
      if (o.gear < 6 && turb > nUp && (o.hold <= 0 || turb > C.force) && o.ax > -1.2) { o.gear++; o.shift = C.shift[0]; o.hold = C.hold[0]; o.thU = th; } else if (o.gear > 1 && turb < nDn && after < C.after && (o.hold <= 0 || th > .75 && th > (o.thU ?? 0) + .08 && !C.engage /* 더 밟았을 때만. 같은 깊이로 밟고 있는데 올리자마자 내리지 않는다 */ || turb < C.lug)) { o.gear--; o.shift = C.shift[1]; o.hold = th > .5 ? C.hold[1] : C.hold[2]; } }
    o.shift = Math.max(0, o.shift - dt);
    const stall = lerp(C.stall[0], C.stall[1], th), slip = clamp(1 - turb / stall), coup = o.gear === 1 || rev ? 1 : .35, want = Math.max(C.idle, turb + Math.max(0, stall - turb) * (th > .02 ? .9 : 0) * coup + th * 90); o.rpm += (Math.max(C.idle, want) - o.rpm) * Math.min(1, dt / (C.engage ? .045 : o.shift > 0 ? .09 : .13));
    const drag = C.drag[0] + o.rpm * C.drag[1], eng = table(C.tq, o.rpm) * (th ** .92) * (1 - .9 * o.escB) * (o.shift > 0 ? .35 : 1) - drag * (1 - th); let Tw = (eng > 0 ? eng * (1 + C.conv * slip * coup) * .90 : eng * (turb > 1000 ? 1 : 0)) * gr;
    const creep = C.creep * gr * clamp(1 - turb / (C.idle + 80)) * (1 - clamp(o.brk * 3)) * (1 - th); Tw += creep; o.load = clamp(eng / C.top);
    F = Tw / C.wheel * (rev ? -1 : 1); if (o.dir === 'N' || o.dir === 'P') F = 0;
    /* 멈추는 힘. 깊이 절반이면 부드러운 정지, 끝까지면 급제동(ABS) */
    const bp = clamp(o.brk), dec = C.brake[0] * bp ** C.brake[1], press = .6 * C.cla * o.u * o.u; let Fb = C.m * dec * clamp(Math.abs(o.u) / .18), sgn = Math.sign(o.u) || 0; const maxF = (C.m * G + press) * (mf * .58 + mr * .42); o.useB = Math.abs(o.u) > 1.5 ? Math.min(1, Fb / maxF) : 0; o.abs = dec > 0 && Fb > maxF * .97 && Math.abs(o.u) > 1.5 ? 1 : 0;
    const Fd = .5 * 1.2 * C.cda * o.u * Math.abs(o.u), Fr = C.m * G * (.0115 + roll) * clamp(Math.abs(o.u) / .25) * sgn, Fg = C.m * G * Math.sin(Math.atan(grade));
    const Nf = C.m * (G * C.b - o.ax * C.h) / L + press * C.aeroF, Nr = C.m * G + press - Nf, hold = C.rear ? Nr * mr * .95 : Nf * mf * .93; let Ff = clamp(F, -hold, hold), Fd2 = 0; o.spin = Math.abs(F) > hold ? 1 : 0;
    /* 옆 힘 */
    const d = o.sw / C.ratio * Math.PI / 180, au = Math.abs(o.u), low = 1 - smooth(1.6, 4.5, au), uu = Math.max(au, 1.2) * (o.u < 0 ? -1 : 1);
    const af = Math.atan2(o.v + C.a * o.r, Math.abs(uu)) - d * (o.u < 0 ? -1 : 1), ar = Math.atan2(o.v - C.b * o.r, Math.abs(uu));
    /* 두 차 모두 앞이 먼저 밀리게 만들었다(grip) */
    const tyre = (al, C0, N, mu, k) => { const D = N * mu * k, c = 1.38, B = C0 / (c * D); return -D * Math.sin(c * Math.atan(B * al)); };
    let Yf = tyre(af, C.stiff[0] * (Nf / C.stiff[1]) ** .8, Nf, mf, C.grip[0]), Yr = tyre(ar, C.stiff[2] * (Nr / C.stiff[3]) ** .8, Nr, mr, C.grip[1]);
    /* 제동력 나누기(EBD) : 뒤가 가벼워지면 뒤를 덜 밟는다. 잠김 방지(ABS) : 꺾고 있으면 제동을 7할까지만 써서 꺾을 힘을 남긴다 */
    const room = (Y, N, mu) => lerp(.96, .70, smooth(.25, .95, Math.abs(Y) / (N * mu))), share = clamp(.92 * Nr / (C.m * G + press), .08, .42), xf = room(Yf, Nf, mf), xr = room(Yr, Nr, mr) * .94, left = (Y, N, mu, k, low) => N * mu * .95 * Math.sqrt(Math.max(low, 1 - Math.min(1, Math.abs(Y) / (N * mu * k)) ** 2)), lim = x => Math.sqrt(1 - Math.min(.96, x) ** 2);
    /* 경주차 : 옆으로 버티고 남은 만큼만 굴리고 멈춘다(구동력 제어와 경주용 ABS). 그러지 않으면 굽이에서 브레이크를 조금만 끌어도 꼬리가 돈다 */
    let Bf, Br; if (C.rear) { const cr = left(Yr, Nr, mr, C.grip[1], .03), cf = left(Yf, Nf, mf, C.grip[0], .16); Fd2 = clamp(Ff, -cr, cr); Ff = 0; Bf = Math.min(Fb * (1 - share), cf); Br = Math.min(Fb * share, Math.max(0, cr - Math.max(0, -Fd2 * sgn))); } else { Bf = Math.min(Fb * (1 - share), Nf * mf * xf); Br = Math.min(Fb * share, Nr * mr * xr); Ff = clamp(Ff, -Nf * mf * xf, Nf * mf * xf); }
    if (o.useB && Bf + Br < Fb * .97) o.abs = 1; Yf *= lim(Math.abs(Ff - Bf * sgn) / (Nf * mf)) * (1 - .24 * o.escM); Yr *= lim(C.rear ? Math.abs(Fd2 - Br * sgn) / (Nr * mr) : Br / (Nr * mr));
    /* 자세 제어(ESC) : 요즘 세단에 꼭 들어 있는 장치. 꼬리가 돌면 바깥 앞바퀴를 잡아 바로 세우고, 앞이 밀리면 엑셀을 줄이고 살짝 제동해 돌 수 있는 빠르기로 낮춘다 */
    const on = o.u > 0 ? smooth(5, 8, o.u) : 0, mu = (mf + mr) / 2, ref = o.u * d / (L + C.K * o.u * o.u), cap = .9 * mu * (G + press / C.m) / Math.max(5, o.u), rr = clamp(ref, -cap, cap), over = Math.sign(o.r) * (o.r - rr) - C.esc.over, tail = -Math.sign(o.r) * ar - C.esc.tail;
    const k1 = on * clamp(Math.max(over / .16, tail / .07)), k2 = on * smooth(C.esc.front[0], C.esc.front[1], -af * Math.sign(d)) * smooth(.01, .03, Math.abs(d)); o.escM += (k1 - o.escM) * Math.min(1, dt / .05); o.escB += (Math.max(k1 * .6, k2) - o.escB) * Math.min(1, dt / .09);
    const Mz = -Math.sign(o.r) * o.escM * C.esc.yaw * mf, Fe = o.escM * C.esc.yaw * mf / (C.track / 2) * .8 + o.escB * C.esc.slow * C.m * mu * (1 - .8 * o.useB); o.esc = Math.max(o.esc - dt / .5, o.escM > .3 || o.escB > .35 ? 1 : 0);
    o.slipF = Math.abs(af); o.slipR = Math.abs(ar); o.useF = Math.abs(Yf) / (Nf * mf); o.useR = Math.abs(Yr) / (Nr * mr); const Fx = Ff + Fd2 - (Bf + Br) * sgn - Fe * on - Fd - Fr - Fg;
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
    const o = this, C = o.C, B = C.body, L = C.a + C.b, rd = o.road, q = rd.at(o.s), dp = o.psi - q.th, sg = Math.sin(dp), cg = Math.cos(dp), n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    /* 네 바퀴가 딛는 높이(굽은 곳은 조금씩 나눠서) */
    const W = []; for (let i = 0; i < 4; i++) { const f = i < 2 ? C.a : -C.b, sd = i % 2 ? .8 : -.8, s = o.s + f * cg - sd * sg, off = o.off + f * sg + sd * cg; W.push(rd.section(rd.wrap(s), off) + bump(s, off) * o.bp[i] * (o.still ? 0 : 1)); }
    const y = (W[0] + W[1] + W[2] + W[3]) / 4, pg = Math.atan(((W[0] + W[1]) - (W[2] + W[3])) / 2 / L), rg = Math.atan(((W[0] + W[2]) - (W[1] + W[3])) / 2 / C.track), v = Math.abs(o.u), k = Math.min(1, dt * lerp(6, 30, smooth(0, 15, v)));
    o.yG += (y - o.yG) * k; o.pG += (pg - o.pG) * k; o.rG += (rg - o.rG) * k;
    for (let i = 0; i < n; i++) {
      spring(o, 'heave', y - o.yG, 2 * Math.PI * B.hz[0], .32, h);
      spring(o, 'pitch', clamp(o.ax, B.ax[0], B.ax[1]) / G * B.pitch + (pg - o.pG) * .6, 2 * Math.PI * B.hz[1], .30, h);      // 앞이 들리면 +
      spring(o, 'roll', -clamp(o.ay, -B.ay, B.ay) / G * B.roll + (rg - o.rG) * .6, 2 * Math.PI * B.hz[2], .30, h);       // 오른쪽이 내려가면 +
      spring(o, 'headX', -clamp(o.ay, -B.ay * .9, B.ay * .9) / G * B.head, 2 * Math.PI * 1.1, .55, h); spring(o, 'headZ', clamp(o.ax, B.ax[0] * .9, B.ax[1] * 5 / 6) / G * B.head, 2 * Math.PI * 1.2, .55, h);
    }
    o.rough = v * lerp(1, 6, o.out ?? 0); const a = Math.min(1, o.rough / 30); o.buzz = a * .00085 * (fbm(o.t * 23, 3, 2) + .6 * fbm(o.t * 41, 8, 2)) + o.kerb * smooth(1, 9, v) * .0052 * (fbm(o.t * 31, 5, 2) + .7 * fbm(o.t * 47, 2, 1));
  }
}

/* 시험용 운전사 : 차로 가운데(서킷에서는 달리는 선)를 따라 알맞은 빠르기로 */
export class Driver {
  constructor(car, o = {}) { Object.assign(this, { car, off: 1.75, i: 0 }, car.C.run, o); }
  ctl(dt) { const o = this.car, C = o.C, rd = o.road, race = rd.ideal, v = Math.max(1, o.u), ld = race ? 4 + v * .42 : 5 + v * .62, [tx, , tz] = rd.pos(o.s + ld, race ? rd.val(rd.ideal, o.s + ld) : this.off), dx = tx - o.x, dz = tz - o.z, S = Math.sin(o.psi), K = Math.cos(o.psi), fx = dx * S - dz * K, rx = dx * K + dz * S, c = 2 * rx / (fx * fx + rx * rx), wheel = steerFor(c, v, C) * 180 / Math.PI * C.ratio;
    let t = this.limit / 3.6; for (let d = 0; d < this.far; d += 6) { const k = Math.abs(race ? rd.val(rd.kLine, o.s + d) : rd.at(o.s + d).k), vc = cornerAt(k, this.lat, C); t = Math.min(t, Math.sqrt(vc * vc + 2 * this.stop * d)); } const e = t - o.u; this.i = clamp(this.i + e * dt * .03, 0, .4); return race ? { wheel, gas: clamp(e * .5 + this.i), brake: clamp(-e * .5 - .1, 0, .85), want: t * 3.6 } : { wheel, gas: clamp(e * .16 + this.i), brake: clamp(-e * .22 - .06, 0, .7), want: t * 3.6 }; }
}
