/* 서킷 한 바퀴의 모양, 바닥의 성질, 방호벽의 자리. 그림 없이 셈만 한다(차의 움직임도 이것을 쓴다).
   s = 출발선에서 길을 따라 잰 거리(m), off = 길 가운데에서 오른쪽으로(m). 시계 방향 */
import { clamp, lerp, smooth, fbm } from './math.js';
import { Road } from './road.js';
import { RACER, cornerAt } from './car.js';
export const HALF = 6, EDGE = 7.35;                // 포장의 반너비, 연석의 바깥 끝
/* 꼭짓점 [x, z, 굽이 반지름, 풀리는 길이, 길 높이] */
const PTS = [[0, -330, 58, 34, 2.5], [215, -262, 78, 34, 5], [318, -420, 46, 26, 9], [585, -372, 150, 50, 8], [640, -62, 40, 26, -2], [350, -150, 66, 34, 1], [262, 78, 72, 36, 5], [505, 168, 52, 30, 1.5], [486, 372, 74, 36, -2.5], [158, 436, 120, 44, -1], [0, 330, 84, 40, 0]];
export const CENTER = [310, 10];
/* 둘레의 낮은 언덕 [x, z, 퍼짐, 높이] */
const HILLS = [[-210, -180, 90, 26], [-190, 190, 100, 22], [120, -600, 110, 34], [480, -610, 120, 40], [860, -300, 110, 36], [860, 120, 120, 30], [760, 480, 130, 34], [330, 660, 120, 30], [-120, 560, 110, 26]];
const FROM = 150;                                   // 출발선은 마지막 굽이를 나와 이만큼 지난 곳

export class Track extends Road {
  constructor(pts = PTS) {
    super(pts); this.half = HALF; const N = this.n, F = this.p, ds = this.ds, V = i => ((i % N) + N) % N;
    /* 출발선이 s = 0 이 되게 돌려 놓는다 */
    { const last = this.turns[this.turns.length - 1], cut = Math.round((last.s1 + FROM) / ds) % N, o = new Float64Array(F.length), full = F[N * 6 + 3] - F[3]; for (let i = 0; i <= N; i++) { const j = V(i + cut), w = Math.floor((i + cut) / N); for (let k = 0; k < 6; k++) o[i * 6 + k] = F[j * 6 + k]; o[i * 6 + 3] += w * full; } const t0 = Math.round(o[3] / (2 * Math.PI)) * 2 * Math.PI; for (let i = 0; i <= N; i++) o[i * 6 + 3] -= t0; F.set(o); for (const t of this.turns) { t.s0 = this.wrap(t.s0 - cut * ds); t.s1 = this.wrap(t.s1 - cut * ds); if (t.s1 < t.s0) t.s1 += this.L; } this.turns.sort((a, b) => a.s0 - b.s0); }
    /* 길 높이 : 꼭짓점의 높이를 부드럽게 잇는다 */
    { const at = pts.map(p => [this.find(p[0], p[1]).s, p[4]]).sort((a, b) => a[0] - b[0]), m = at.length; let y = new Float64Array(N); for (let i = 0; i < N; i++) { const s = i * ds; let j = at.findIndex(q => q[0] > s); if (j < 0) j = 0; const b = at[j], a = at[(j + m - 1) % m], g = ((b[0] - a[0]) + this.L) % this.L, f = (((s - a[0]) + this.L) % this.L) / g; y[i] = lerp(a[1], b[1], smooth(0, 1, f)); }
      for (const w of [45, 30, 20]) { const o = new Float64Array(N); let sum = 0; for (let i = -w; i <= w; i++) sum += y[V(i)]; for (let i = 0; i < N; i++) { o[i] = sum / (2 * w + 1); sum += y[V(i + w + 1)] - y[V(i - w)]; } y = o; } for (let i = 0; i <= N; i++) F[i * 6 + 1] = y[i % N]; for (let i = 0; i <= N; i++) F[i * 6 + 5] = (F[V(i + 1) * 6 + 1] - F[V(i - 1) * 6 + 1]) / (2 * ds); }
    this.extra(); this.speed = this.race();
  }
  blur(a, w, times = 2) { const N = this.n, V = i => ((i % N) + N) % N; for (let t = 0; t < times; t++) { const o = new Float32Array(N); let sum = 0; for (let i = -w; i <= w; i++) sum += a[V(i)]; for (let i = 0; i < N; i++) { o[i] = sum / (2 * w + 1); sum += a[V(i + w + 1)] - a[V(i - w)]; } a = o; } return a; }
  extra() {
    const N = this.n, ds = this.ds, F = this.p, V = i => ((i % N) + N) % N, K = i => F[V(i) * 6 + 4];
    /* 굽은 안쪽으로 낮게 눕힌다(최대 3.5%) */
    this.bank = this.blur(Float32Array.from({ length: N }, (_, i) => .035 * clamp(K(i) * 75, -1, 1)), 14);
    /* 달리는 길 : 굽은 정도가 가장 작아지게 펴 나간다. 고무가 묻는 자리이자 시험 운전사가 따르는 선 */
    { const M = Math.round(this.L / 4), h = N / M, P = Array.from({ length: M }, (_, i) => { const a = Math.round(i * h) % N * 6; return [F[a], F[a + 2], Math.cos(F[a + 3]), Math.sin(F[a + 3])]; }), o = new Float64Array(M), lim = HALF - 1.25;
      for (let it = 0; it < 3600; it++) { const q = it < 1500 ? 12 : it < 2400 ? 6 : it < 3200 ? 3 : 1; for (let i = 0; i < M; i++) { const C = P[i]; let mx = 0, mz = 0; for (const [d, w] of [[-2 * q, -1 / 6], [-q, 4 / 6], [q, 4 / 6], [2 * q, -1 / 6]]) { const a = (i + d + M) % M, A = P[a]; mx += w * (A[0] + A[2] * o[a]); mz += w * (A[1] + A[3] * o[a]); } const t = (mx - C[0]) * C[2] + (mz - C[1]) * C[3]; o[i] = clamp(o[i] + (t - o[i]) * .8, -lim, lim); } }
      const l = Float32Array.from({ length: N }, (_, i) => { const t = i / h, a = Math.floor(t) % M; return lerp(o[a], o[(a + 1) % M], t - Math.floor(t)); }); this.ideal = this.blur(l, 5, 2);
      this.kLine = this.blur(Float32Array.from({ length: N }, (_, i) => { const p = j => { const a = V(j) * 6, q = this.ideal[V(j)]; return [F[a] + Math.cos(F[a + 3]) * q, F[a + 2] + Math.sin(F[a + 3]) * q]; }, [ax, az] = p(i - 6), [bx, bz] = p(i), [cx, cz] = p(i + 6), h0 = Math.atan2(bx - ax, -(bz - az)), h1 = Math.atan2(cx - bx, -(cz - bz)), d = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)); return d / ((Math.hypot(bx - ax, bz - az) + Math.hypot(cx - bx, cz - bz)) / 2); }), 3); }
    /* 그 선을 보통 세단으로 달릴 때의 빠르기(m/s). 바깥쪽 넓이를 정하는 데만 쓴다. 벽과 풍경의 자리가 여기 걸려 있으므로 차를 바꿔도 그대로 둔다 */
    { const v = Float32Array.from({ length: N }, (_, i) => Math.min(47, Math.sqrt(7.2 / Math.max(1e-4, Math.abs(this.kLine[i]))))); for (let r = 0; r < 2; r++) { for (let i = 0; i < N; i++) { const a = V(i - 1), acc = Math.max(.35, 3.6 * (1 - v[a] / 54)); v[i] = Math.min(v[i], Math.sqrt(v[a] ** 2 + 2 * acc * ds)); } for (let i = 2 * N - 1; i >= 0; i--) { const a = V(i), b = V(i + 1); v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * 7.5 * ds)); } } this.speed = v; }
    /* 방호벽 : 곧은 곳은 14m 안팎, 굽은 바깥은 들어오는 빠르기만큼 멀리. 옆을 지나는 다른 길과 부딪히지 않게 당긴다 */
    this.wall = [-1, 1].map(sd => { let w = new Float32Array(N).fill(13.5); for (const t of this.turns) { const out = -Math.sign(t.R) === sd, i0 = Math.round(t.s0 / ds), len = Math.round((t.s1 - t.s0) / ds), R = Math.abs(t.R); let fast = 0; for (let i = -140; i < 10; i++) fast = Math.max(fast, this.speed[V(i0 + i)]); let low = 99; for (let i = 0; i < len; i++) low = Math.min(low, this.speed[V(i0 + i)]);
        if (out) { const far = clamp(15 + (fast - low) * 1.15 + low * .28, 20, 42); for (let i = -20; i < len + 46; i++) w[V(i0 + i)] = Math.max(w[V(i0 + i)], far * smooth(-20, 14, i) * (1 - smooth(len + 6, len + 46, i)) + 13.5 * (1 - smooth(-20, 14, i) * (1 - smooth(len + 6, len + 46, i)))); } else for (let i = -10; i < len + 10; i++) w[V(i0 + i)] = Math.min(w[V(i0 + i)], Math.max(11.5, R * .42)); }
      /* 다른 길까지의 거리 */
      for (let i = 0; i < N; i++) for (let a = w[i]; a > 11; a -= 1) { const c = Math.cos(F[i * 6 + 3]), s = Math.sin(F[i * 6 + 3]), x = F[i * 6] + c * sd * a, z = F[i * 6 + 2] + s * sd * a; let d = 1e9; for (let j = 0; j < N; j += 6) { const g = Math.min(Math.abs(j - i), N - Math.abs(j - i)); if (g < 70) continue; d = Math.min(d, (F[j * 6] - x) ** 2 + (F[j * 6 + 2] - z) ** 2); } if (Math.sqrt(d) > 19) { w[i] = a; break; } w[i] = a - 1; }
      return this.blur(w, 9, 2); });
    /* 피트 : 곧은길 안쪽(오른쪽). 벽 너머가 피트 길 */
    const L = this.L; this.pit = { s0: this.wrap(-118), s1: 196, off: 10.6, a: this.wrap(-205), b: 300, lane: [11.2, 19.5], front: 26 };
    { const w = this.wall[1], p = this.pit; for (let i = 0; i < N; i++) { const s = i * ds, t = s > L / 2 ? s - L : s, k = smooth(-225, -165, t) * (1 - smooth(238, 300, t)); w[i] = lerp(w[i], p.front, k); } this.wall[1] = this.blur(w, 6, 2); }
    /* 연석과 자갈밭 : [안쪽 정점, 나가는 바깥쪽, 들어가는 바깥쪽] */
    this.kerb = [new Float32Array(N), new Float32Array(N)]; this.trap = [new Float32Array(N), new Float32Array(N)];
    const put = (side, a, b, arr, soft) => { for (let i = Math.round(a / ds); i <= Math.round(b / ds); i++) arr[side][V(i)] = Math.max(arr[side][V(i)], Math.min(1, smooth(0, soft, (i * ds - a)), smooth(0, soft, (b - i * ds)))); };
    for (const t of this.turns) { const inn = t.R > 0 ? 1 : 0, out = 1 - inn, len = t.s1 - t.s0; put(inn, t.s0 + len * .18, t.s1 - len * .10, this.kerb, 5); put(out, t.s1 - len * .22 - 4, t.s1 + 34, this.kerb, 6); if (Math.abs(t.R) < 90) put(out, t.s0 - 34, t.s0 + 6, this.kerb, 6); }
    for (const sd of [0, 1]) for (let i = 0; i < N; i++) this.trap[sd][i] = smooth(21, 24, this.wall[sd][i]) * (sd === 1 && this.inPit(i * ds, 20) ? 0 : 1); this.trap = this.trap.map(a => this.blur(a, 5, 1));
  }
  /* 경주차가 그 선을 달리는 빠르기(m/s). 제동 자국의 자리를 정하는 데 쓴다 */
  race() { const N = this.n, ds = this.ds, V = i => ((i % N) + N) % N, v = Float32Array.from({ length: N }, (_, i) => Math.min(66, cornerAt(this.kLine[i], RACER.run.lat, RACER))); for (let r = 0; r < 2; r++) { for (let i = 0; i < N; i++) { const a = V(i - 1), acc = Math.max(.5, Math.min(9, 250 / v[a]) - .00046 * v[a] ** 2); v[i] = Math.min(v[i], Math.sqrt(v[a] ** 2 + 2 * acc * ds)); } for (let i = 2 * N - 1; i >= 0; i--) { const a = V(i), b = V(i + 1); v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * 12 * ds)); } } return v; }
  inPit(s, m = 0) { const t = s > this.L / 2 ? s - this.L : s; return t > this.pit.a - this.L - m && t < this.pit.b + m; }
  val(arr, s) { const t = this.wrap(s) / this.ds, i = Math.min(this.n - 1, t | 0), j = (i + 1) % this.n; return arr[i] + (arr[j] - arr[i]) * (t - i); }
  /* 피트 길이 포장된 너비 안인가 */
  lane(s, off) { return off >= EDGE && off < this.laneEdge(s) ? 1 : 0; }
  laneEdge(s) { const p = this.pit; if (!this.inPit(s)) return 0; const t = s > this.L / 2 ? s - this.L : s, a = p.a - this.L; return lerp(EDGE, p.front - .6, smooth(a, a + 70, t) * (1 - smooth(p.b - 70, p.b, t))); }
  section(s, off) {
    const q = this.at(s), a = Math.abs(off), sd = off > 0 ? 1 : 0, y = q.y - this.val(this.bank, s) * clamp(off, -12, 12) - .008 * Math.min(a, 6); if (a <= HALF) return y;
    if (sd && this.lane(s, off)) return y - .03 * smooth(6, 8, a);
    const kb = this.val(this.kerb[sd], s), curb = kb * (.052 * smooth(6, 6.7, a) * (1 - smooth(7.2, 7.4, a))), w = this.val(this.wall[sd], s), tr = this.val(this.trap[sd], s);
    return y + curb - .05 * smooth(6.0, 6.5, a) * (1 - kb) - .07 * smooth(7.2, 7.9, a) - tr * .22 * smooth(11, 13, a) * (1 - smooth(w - 3, w - 1, a)) + .9 * Math.max(0, a - w - 1.5) ** .8 * .34;
  }
  /* 바닥 : [붙는 힘 0~1, 구름 저항, 우툴두툴, 연석] */
  ground(s, off, v = 0) {
    const a = Math.abs(off); if (a <= HALF) return PAVED; const sd = off > 0 ? 1 : 0; if (sd && this.lane(s, off)) return PAVED; const kb = this.val(this.kerb[sd], s); if (a < EDGE && kb > .5) return KERB;
    if (this.val(this.trap[sd], s) > .5 && a > 11.6 && a < this.val(this.wall[sd], s) - 1.5) return [.16, .11 + .17 * smooth(3, 16, v), 2.2, 0]; return a < HALF + .25 ? PAVED : GRASS;
  }
  /* 방호벽. 가까운 벽들을 [자리, 방향, 벽이 벌어지는 기울기, 푹신함] 으로 */
  barriers(s, off) {
    const sd = off > 0 ? 1 : 0, w = this.val(this.wall[sd], s), g = (this.val(this.wall[sd], s + 2) - this.val(this.wall[sd], s - 2)) / 4, R = [[w, sd ? 1 : -1, g, this.val(this.trap[sd], s) > .5 ? 1 : 0]]; if (sd) { const p = this.pit; if (s > p.s0 || s < p.s1) R.push(off < p.off + .15 ? [p.off, 1, 0, 0] : [-(p.off + .32), -1, 0, 0]); } return R;
  }
  /* 땅 높이(그림용) : 벽 너머는 둘레의 땅으로 */
  natural(x, z) { let h = 0, W = 0; const F = this.p; for (let i = 0; i < this.n; i += 16) { const d = (F[i * 6] - x) ** 2 + (F[i * 6 + 2] - z) ** 2 + 900, w = 1 / (d * d); h += F[i * 6 + 1] * w; W += w; } h /= W; return h - .4 + hill(x, z) * (1 + .3 * fbm(x * .02 + 9, z * .02 + 9, 3)) + .7 * fbm(x * .012 + 3, z * .012 + 3, 3); }
}
const PAVED = [1, 0, .45, 0], KERB = [.90, .004, .6, 1], GRASS = [.02, .045, 3.2, 0];
export const hill = (x, z) => { let h = 0; for (const [a, b, r, H] of HILLS) { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (d < 9) h += H * Math.exp(-d * 1.1); } return h; };
