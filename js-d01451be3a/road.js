/* 국도 한 바퀴의 모양과 땅의 높이. 그림 없이 셈만 한다(차의 움직임도 이것을 쓴다).
   s = 출발점에서 길을 따라 잰 거리(m), off = 길 가운데에서 오른쪽으로(m). 앞 = (sin th, -cos th), 오른쪽 = (cos th, sin th) */
import { clamp, lerp, smooth, fbm } from './math.js';

/* 꼭짓점 [x, z, 굽이 반지름, 풀리는 길이]. 꼭짓점마다 둥글게 돌아 이어지므로 길은 저절로 닫힌다 */
const PTS = [[0, 330, 120, 40], [0, -70, 420, 60], [-120, -345, 250, 60], [60, -655, 230, 50], [345, -735, 150, 40], [500, -560, 92, 34], [690, -592, 74, 30], [770, -395, 200, 50], [690, -190, 250, 50], [745, 40, 160, 45], [590, 262, 130, 40], [330, 246, 240, 50], [165, 415, 62, 28]];
export const CENTER = [320, -160];
/* 언덕 [x, z, 퍼짐, 높이] */
const HILLS = [[165, -395, 88, 52], [95, -250, 52, 22], [650, -700, 95, 58], [455, -455, 70, 40], [590, -480, 46, 22], [850, -560, 100, 56], [890, -250, 90, 34], [-250, -420, 90, 46], [-60, -800, 120, 60], [300, -880, 110, 54], [500, -800, 90, 40], [880, 120, 110, 40], [700, 420, 100, 38]];
/* 길이 없었다면 땅은 이 높이 */
export function natural(x, z) {
  let h = 0; for (const [a, b, r, H] of HILLS) { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (d < 9) h += H * Math.exp(-d * 1.1); }
  const w = smooth(.6, 6, h); return h * (1 + .34 * fbm(x * .018 + 40, z * .018 + 40, 4)) + w * 2.4 * fbm(x * .055 + 90, z * .055 + 20, 3) + .55 * fbm(x * .006 + 11, z * .006 + 7, 2);
}
export const hilly = (x, z) => { let h = 0; for (const [a, b, r, H] of HILLS) { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (d < 9) h += H * Math.exp(-d * 1.1); } return h; };

/* 논으로 들어가는 좁은 길 [자리, 쪽]. 오른쪽 것으로는 앞차가 빠져나가기도 한다 */
export const LANES = [[268, 1], [455, -1], [1010, 1], [2085, 1], [2320, 1], [2668, -1], [2850, -1], [3060, 1]];
export class Road {
  constructor(pts = PTS) {
    const n = pts.length, C = pts.map((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], h0 = Math.atan2(p[0] - a[0], -(p[1] - a[1])), h1 = Math.atan2(b[0] - p[0], -(b[1] - p[1])); let t = h1 - h0; t = Math.atan2(Math.sin(t), Math.cos(t));
      const A = Math.abs(t), R = p[2], e = Math.min(p[3], A * R * .95), S = A * R + e, N = Math.ceil(S / .25), ds = S / N, Q = [[0, 0, 0, 0]]; let x = 0, z = 0, th = 0;
      for (let j = 0; j < N; j++) { const k = smooth(0, e, Math.min((j + .5) * ds, S - (j + .5) * ds)) / R * Math.sign(t), m = th + k * ds / 2; x += Math.sin(m) * ds; z -= Math.cos(m) * ds; th += k * ds; Q.push([x, z, th, k]); }
      return { p, h0, T: -z - x / Math.tan(th), S, ds, Q };          // T : 꼭짓점까지의 거리
    });
    const P = []; let s = 0; this.turns = [];
    for (let i = 0; i < n; i++) {
      const c = C[i], q = C[(i + 1) % n], [px, pz] = c.p, d0 = [Math.sin(c.h0), -Math.cos(c.h0)], x0 = px - d0[0] * c.T, z0 = pz - d0[1] * c.T, co = Math.cos(c.h0), si = Math.sin(c.h0);
      this.turns.push({ s0: s, s1: s + c.S, R: Math.sign(c.Q[c.Q.length >> 1][3]) * c.p[2] });
      for (const [x, z, th, k] of c.Q) { P.push([s, x0 + x * co - z * si, z0 + x * si + z * co, c.h0 + th, k]); s += c.ds; } s -= c.ds;
      const E = P[P.length - 1], len = Math.hypot(q.p[0] - px, q.p[1] - pz) - c.T - q.T; if (len < 0) throw Error(`굽이 ${i}와 ${i + 1}이 겹친다 ${len}`);
      const m = Math.max(1, Math.round(len)); for (let j = 1; j < m; j++) { const t = j / m * len; P.push([s + t, E[1] + Math.sin(E[3]) * t, E[2] - Math.cos(E[3]) * t, E[3], 0]); } s += len;
    }
    /* 1m 안팎의 고른 간격으로 다시 나눈다 */
    const L = this.L = s, N = this.n = Math.round(L), ds = this.ds = L / N, F = this.p = new Float64Array((N + 1) * 6); let j = 0; P.push([L, P[0][1], P[0][2], P[0][3] + 2 * Math.PI * Math.round((P[P.length - 1][3] - P[0][3]) / (2 * Math.PI)), P[0][4]]);
    for (let i = 0; i <= N; i++) { const t = i * ds; while (j < P.length - 2 && P[j + 1][0] < t) j++; const a = P[j], b = P[j + 1], f = clamp((t - a[0]) / (b[0] - a[0] || 1)); let dt = b[3] - a[3]; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); F.set([lerp(a[1], b[1], f), 0, lerp(a[2], b[2], f), a[3] + dt * f, lerp(a[4], b[4], f), 0], i * 6); }
    for (let i = 1; i <= N; i++) { let d = F[i * 6 + 3] - F[i * 6 - 3]; F[i * 6 + 3] = F[i * 6 - 3] + Math.atan2(Math.sin(d), Math.cos(d)); }   // 방향이 끊기지 않게
    this.rise(F, N, ds); for (let i = 0; i <= N; i++) F[i * 6 + 5] = (F[((i + 1) % N) * 6 + 1] - F[((i - 1 + N) % N) * 6 + 1]) / (2 * ds);
    /* 중앙선이 점선인 곳 [자리, 길이] : 맞은편이 200m 넘게 이어서 보이는 데를 재어 골랐다 */ this.zones = [[236, 504], [1840, 240], [2180, 180], [2670, 280]]; this.exits = LANES.filter(l => l[1] > 0).map(([s]) => ({ s, len: 58, y: (o, d) => o < 4.85 ? this.section(s + d, o) : this.laneY(s, 1, o, d) }));
  }
  /* 점선이 앞으로 얼마나 남았나(m). 실선이면 0 */
  left(s) { for (const [a, l] of this.zones) { const d = this.wrap(s - a); if (d < l) return l - d; } return 0; }
  /* 논길 바닥의 높이. o = 길 가운데에서 옆으로, d = 논길 가운데에서 앞뒤로 */
  laneY(s, sd, o, d) { const q = this.at(s), x = q.x + Math.cos(q.th) * sd * o + Math.sin(q.th) * d, z = q.z + Math.sin(q.th) * sd * o - Math.cos(q.th) * d, f = this.find(x, z); return Math.max(this.section(f.s, f.off, x, z) + .07, lerp(q.y - .11, natural(x, z) + .30, smooth(5, 14, o))); }
  /* 길 높이 : 땅을 길게 고른 것보다 조금 위 */
  rise(F, N) {
    let y = Float64Array.from({ length: N }, (_, i) => natural(F[i * 6], F[i * 6 + 2])); for (const w of [70, 55, 40, 25]) { const o = new Float64Array(N); let sum = 0; for (let i = -w; i <= w; i++) sum += y[(i + N) % N]; for (let i = 0; i < N; i++) { o[i] = sum / (2 * w + 1); sum += y[(i + w + 1) % N] - y[(i - w + N) % N]; } y = o; }
    for (let i = 0; i <= N; i++) F[i * 6 + 1] = y[i % N] + 1.15;
  }
  wrap(s) { s %= this.L; return s < 0 ? s + this.L : s; }
  at(s) { s = this.wrap(s) / this.ds; const i = Math.min(this.n - 1, s | 0), f = s - i, a = i * 6, p = this.p, m = j => p[a + j] + (p[a + 6 + j] - p[a + j]) * f; return { x: m(0), y: m(1), z: m(2), th: m(3), k: m(4), g: m(5) }; }
  pos(s, off, up = 0) { const q = this.at(s); return [q.x + Math.cos(q.th) * off, q.y + up, q.z + Math.sin(q.th) * off]; }
  /* 가장 가까운 길 위의 자리. hint(지난번 s)가 있으면 그 둘레만 본다 */
  find(x, z, hint) {
    const p = this.p, N = this.n; let b = 1e18, k = 0; const t = i => { const a = ((i % N) + N) % N, d = (p[a * 6] - x) ** 2 + (p[a * 6 + 2] - z) ** 2; if (d < b) { b = d; k = a; } };
    if (hint === undefined) { for (let i = 0; i < N; i += 8) t(i); const c = k; for (let i = c - 7; i <= c + 7; i++) t(i); } else { const c = Math.round(hint / this.ds); for (let i = c - 12; i <= c + 12; i++) t(i); }
    const a = k * 6, th = p[a + 3], dx = x - p[a], dz = z - p[a + 2], al = dx * Math.sin(th) - dz * Math.cos(th), off = dx * Math.cos(th) + dz * Math.sin(th); return { s: this.wrap(k * this.ds + al / (1 - clamp(p[a + 4] * off, -.9, .9))), off };
  }
  /* 땅 높이. 길 가까이는 길의 단면, 멀어지면 깎거나 쌓아 본디 땅으로 */
  section(s, off, x, z) { const y = this.at(s).y, a = Math.abs(off); if (a < 5.1) return y - .02 * a; const e = y - lerp(.102, .24, smooth(5.1, 6.6, a)); if (a < 6.6) return e;
    if (x === undefined) [x, , z] = this.pos(s, off); const n = natural(x, z), lo = e - .52 * (a - 6.6), hi = e - .30 * smooth(6.6, 7.3, a) * (1 - smooth(7.7, 8.5, a)) + .74 * Math.max(0, a - 8.3) ** .96 * (1 + .25 * fbm(s * .05, a * .06 + (off > 0 ? 9 : 0), 2)); return clamp(n, lo, hi); }
  /* 바닥 : [붙는 힘 0~1, 구름 저항, 우툴두툴, 연석] */
  ground(s, off) { const g = 1 - smooth(4.75, 5.15, Math.abs(off)); return [g, .055 * (1 - g), 1 + 7 * (1 - g), 0]; }
  /* 곁의 방호벽들을 [자리, 방향, 벌어지는 기울기, 푹신함] 으로 */
  barriers(s, off) { const R = []; if (Math.abs(off) <= 6.4) for (const g of this.guards ?? []) if ((g.s0 <= g.s1 ? s > g.s0 && s < g.s1 : s > g.s0 || s < g.s1) && Math.sign(off) === g.side) R.push([5.32, g.side, 0, 0]); return R; }
  height(x, z, hint) { const q = this.find(x, z, hint); return this.section(q.s, q.off, x, z); }
}
