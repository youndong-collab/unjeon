/* 달빛재 : 골짜기에서 산을 올라 고개를 넘고 반대쪽으로 내려와 산자락을 돌아오는 길. 그림 없이 셈만 한다(차의 움직임도 이것을 쓴다).
   국도와 달리 길의 높이를 먼저 정하고(오르막 몇 %), 산을 그 길에 맞춘다. 그래야 겹겹이 꺾이는 길의 아래위가 서로 어긋나지 않는다 */
import { clamp, lerp, smooth, fbm } from './math.js';
import { Road } from './road.js';
/* 꼭짓점 [x, z, 굽이 반지름, 풀리는 길이]. 반지름 20 아래가 되돌아 꺾이는 굽이(여섯) */
const PTS = [[170, 462, 260, 40], [-90, 428, 240, 40], [-330, 470, 74, 34], [-398, 272, 120, 40], [-345, 112, 70, 30], [-386, -20, 74, 30], [-352, -285, 18, 13], [-262, -60, 58, 24], [-304, 62, 70, 28], [-280, 262, 19, 13], [-183, 62, 56, 24], [-222, -70, 58, 24], [-194, -272, 18, 13], [-118, -76, 64, 26], [-142, 20, 48, 20], [-80, 92, 36, 20], [70, 25, 44, 24], [118, -105, 80, 28], [110, -302, 18, 13], [192, -95, 66, 26], [164, 35, 62, 26], [206, 252, 19, 13], [290, 70, 56, 24], [255, -50, 58, 24], [286, -252, 18, 13], [374, -30, 62, 26], [334, 100, 56, 24], [388, 236, 90, 34], [406, 456, 58, 28]];
export const CENTER = [0, 40], SIZE = 1400, TOP = 112, BOTTOM = 7, SEA = 300;      // 해발은 SEA를 더한 값
/* 골짜기의 저수지 [x, z, 반지름, 반지름, 물 높이] */
export const LAKE = [-572, 110, 74, 128, 1.6];
/* 산줄기 마루의 높이와 자리. 북쪽은 큰 산, 남쪽은 길이 감싸고 도는 봉우리 */
const crest = z => z < 30 ? lerp(TOP + 5, 232 + 20 * Math.sin(z * .019), smooth(20, -300, z)) * (1 - smooth(-390, -650, z)) : lerp(TOP + 5, 150, smooth(40, 165, z)) * (1 - smooth(175, 410, z)), spine = z => 14 * Math.sin(z * .012) - 70 * smooth(-120, -420, z);
/* 골짜기 건너의 작은 산들 [x, z, 퍼짐, 높이] */
const HILLS = [[-640, 420, 95, 62], [-560, 610, 120, 78], [-250, 690, 120, 56], [80, 660, 90, 44], [330, 640, 110, 66], [600, 560, 120, 84], [620, 250, 80, 46], [660, -60, 90, 64], [610, -330, 120, 90], [-650, -330, 120, 96], [-640, -120, 70, 40]];
/* 길을 생각하지 않은 산의 모양. 산등성이와 골이 갈라지게 자리를 흔들고, 접힌 주름을 얹는다 */
const mass = (x0, z0) => {
  const x = x0 + 62 * fbm(x0 * .0046 + 2, z0 * .0046 + 6, 3), z = z0 + 62 * fbm(x0 * .0046 + 30, z0 * .0046 + 41, 3), w = lerp(395, 500, smooth(0, -300, z)), d = (x - spine(z)) / w, u = Math.sqrt(d * d + .004) - .063, e = Math.max(Math.abs(x0 - CENTER[0]), Math.abs(z0 - CENTER[1])); let h = u < 1 ? crest(z) * (1 - .62 * u - .38 * u * u * (3 - 2 * u)) : 0;
  for (const [a, b, r, H] of HILLS) { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (q < 9) h = Math.max(h, H * Math.exp(-q * 1.1)) ; } const fold = 1 - 2 * Math.abs(fbm(x0 * .0062 + 60, z0 * .0062 + 17, 4, 256)); return Math.max(0, h + smooth(8, 70, h) * 26 * (fold - .62)) * (1 - smooth(600, 695, e) * (z0 < -400 ? 1 : .6));
};
const folds = (x, z, h) => smooth(4, 40, h) * (7 * fbm(x * .013 + 3, z * .013 + 8, 3) + 2.6 * fbm(x * .04 + 20, z * .04 + 50, 3)) + .5 * fbm(x * .006 + 11, z * .006 + 7, 2);
export class Pass extends Road {
  constructor() {
    super(PTS); this.steep = true; this.lot = { s0: this.top - 66, s1: this.top + 4, side: 1, w: 11.5 }; /* 산속은 모두 추월 금지. 골짜기의 마을 앞 곧은 길만 점선이다 */ this.zones = [[4580, this.L - 4580 + 330]]; this.exits = [{ s: this.lot.s0 + 4, lot: true }]; const n = Math.ceil(this.L / 4), cut = [-1, 1].map(sd => Float32Array.from({ length: n }, (_, i) => { const s = i * 4, [x, y, z] = this.pos(s, sd * 11); return this.natural(x, z) - y; }));
    /* 옹벽 : 깎은 높이가 큰 곳에 이어서 세운다. 벽 높이 표 W[쪽][4m마다] */
    this.W = cut.map((c, k) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0; for (let j = -5; j <= 5; j++) a += c[(i + j + n) % n] / 11; const s = i * 4; o[i] = smooth(2.7, 3.5, a) * (fbm(s * .0042 + k * 7, 5.5, 2) > -.06 ? 1 : 0) * clamp(a * .72, 2.2, 3.6); } const q = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 1e9; for (let j = -3; j <= 3; j++) m = Math.min(m, o[(i + j + n) % n]); q[i] = m; } const t = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0; for (let j = -2; j <= 2; j++) a += q[(i + j + n) % n] / 5; t[i] = a < .5 ? 0 : a; } return t; });
    /* 산 쪽으로는 깎은 비탈이나 벽에, 골짜기 쪽으로는 가드레일에 닿는다 */
    this.banks = cut.map(c => c.map(v => v > 1.2 ? 1 : 0));
  }
  wall(s, sd) { const W = this.W?.[sd < 0 ? 0 : 1]; if (!W || this.room(s, sd) > .01) return 0; const t = this.wrap(s) / 4, i = t | 0, n = W.length; return lerp(W[i % n], W[(i + 1) % n], t - i); }
  /* 높이 : 오르막은 평균 7% 남짓, 되돌아 꺾이는 곳에서는 눕힌다 */
  rise(F, N, ds) {
    const hp = this.hairpins = this.turns.filter(t => Math.abs(t.R) < 25), up = this.up = hp[0].s0 - 360, cross = this.turns.find(t => Math.abs(t.R) === 44), top = this.top = cross.s0 - 22, dn = this.down = hp[5].s1 + 360, easy = s => { let k = 1; for (const t of hp) k = Math.min(k, 1 - .48 * smooth(34, 6, Math.max(t.s0 - s, s - t.s1, 0))); return k * (1 + .28 * fbm(s * .006 + 4, 2.5, 2)); };
    const y = new Float64Array(N), g = new Float64Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) { const s = i * ds; g[i] = s > up && s < top ? easy(s) * smooth(up, up + 70, s) * smooth(top, top - 60, s) : s >= top && s < dn ? -easy(s) * smooth(top, top + 60, s) * smooth(dn, dn - 90, s) : 0; g[i] > 0 ? a += g[i] * ds : b -= g[i] * ds; }
    const H = TOP - BOTTOM; let h = BOTTOM; for (let i = 0; i < N; i++) { h += (g[i] > 0 ? g[i] / a : g[i] / b) * H * ds; const s = i * ds, flat = 1 - smooth(up - 60, up + 40, s) * (1 - smooth(dn - 40, dn + 60, s)); y[i] = h + flat * 1.3 * Math.sin(s * .011) * smooth(0, 60, s) * smooth(N * ds, N * ds - 60, s); }
    let o = y; for (const w of [14, 9, 6]) { const q = new Float64Array(N); let sum = 0; for (let i = -w; i <= w; i++) sum += o[(i + N) % N]; for (let i = 0; i < N; i++) { q[i] = sum / (2 * w + 1); sum += o[(i + w + 1) % N] - o[(i - w + N) % N]; } o = q; } for (let i = 0; i <= N; i++) F[i * 6 + 1] = o[i % N];
    /* 산을 길에 맞춘다 : 길과 산의 높이 차이를 둘레로 부드럽게 퍼뜨린 표 */
    const M = this.M = 200, st = this.st = SIZE / M, T = this.T = new Float32Array((M + 1) ** 2), B = this.B = new Float32Array((M + 1) ** 2), P = []; for (let i = 0; i < N; i += 10) { const x = F[i * 6], z = F[i * 6 + 2], m = mass(x, z); P.push([x, z, F[i * 6 + 1] - .5 - m - folds(x, z, m)]); }
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const x = CENTER[0] + (i - M / 2) * st, z = CENTER[1] + (j - M / 2) * st; let w = 0, v = 0, near = 1e9; for (const p of P) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2, k = 1 / (d + 260) ** 2; w += k; v += k * p[2]; if (d < near) near = d; } const m = mass(x, z); let h = m + folds(x, z, m) + v / w * (1 - smooth(60, 330, Math.sqrt(near))); const q = Math.hypot((x - LAKE[0]) / LAKE[2], (z - LAKE[1]) / LAKE[3]) * (1 + .22 * fbm(x * .012, z * .012 + 70, 2)); if (q < 1.5) h = lerp(LAKE[4] + (q - 1) * 7, h, smooth(1.02, 1.5, q)); T[j * (M + 1) + i] = h; B[j * (M + 1) + i] = m; }
  }
  tab(T, x, z) { const M = this.M, u = clamp((x - CENTER[0]) / this.st + M / 2, 0, M - .001), v = clamp((z - CENTER[1]) / this.st + M / 2, 0, M - .001), i = u | 0, j = v | 0, f = u - i, g = v - j, a = j * (M + 1) + i, b = a + M + 1; return lerp(lerp(T[a], T[a + 1], f), lerp(T[b], T[b + 1], f), g); }
  /* 길이 없었다면 땅은 이 높이 */
  natural(x, z) { return this.tab(this.T, x, z) + .5 * fbm(x * .11 + 3, z * .11 + 9, 2); }
  /* 산이 들판보다 얼마나 솟은 곳인지. 숲과 논을 가르는 데 쓴다 */
  high(x, z) { return this.tab(this.B, x, z); }
  /* 고갯마루 쉼터 : 길 오른쪽을 이만큼 넓힌다 */
  room(s, sd) { const l = this.lot; if (!l || sd !== l.side) return 0; s = this.wrap(s); return s < l.s0 || s > l.s1 ? 0 : l.w * smooth(l.s0, l.s0 + 12, s) * smooth(l.s1, l.s1 - 12, s); }
  /* 땅 높이 : 갓길 → 물길 → (벽) → 바위를 깎은 가파른 면 → 본디 산. 골짜기 쪽은 쌓은 비탈 */
  section(s, off, x, z) {
    const y = this.at(s).y; let a = Math.abs(off); if (a < 5.1) return y - .02 * a; if (x === undefined) [x, , z] = this.pos(s, off);
    const sd = off < 0 ? -1 : 1, more = this.room(s, sd); if (more) { if (a < 5.1 + more) return y - .102 - .012 * (a - 5.1); a -= more; } const e = y - lerp(.102, .24, smooth(5.1, 6.6, a)) - .012 * more; if (a < 6.6) return e; const w = this.wall(s, sd), n = this.natural(x, z), t = a - 7.6, rough = 1 + .35 * fbm(s * .07, a * .09 + (sd > 0 ? 9 : 0), 3), lo = e - .66 * (a - 6.6), hi = e + w * smooth(7.34, 7.5, a) + 1.45 * Math.max(0, t) ** .93 * rough; return clamp(n, lo, hi);
  }
  ground(s, off) { const w = this.room(s, off < 0 ? -1 : 1), a = Math.abs(off); return super.ground(s, w && a > 4 ? Math.max(4, a - Math.max(0, w - .5)) : off); }
  barriers(s, off) { const R = super.barriers(s, off), sd = off < 0 ? -1 : 1, w = this.room(s, sd); if (Math.abs(off) > 3.5 && Math.abs(off) < 8 + w && this.banks[sd < 0 ? 0 : 1][(this.wrap(s) / 4 | 0) % this.banks[0].length]) R.push([7.05 + w, sd, 0, 0]); return R; }
}
