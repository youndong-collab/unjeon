/* 길의 중심선. 굽은 정도를 이어 붙여 만든다. s = 출발점에서 잰 거리(m), off = 길 가운데에서 오른쪽으로(m) */
import * as T from 'three';
import { lerp, clamp, smooth, loft, fbm } from './kit.js';
export class Course {
  /* parts : [길이, 반지름(+오른쪽 -왼쪽, 0 곧은길)] ... 굽이는 앞뒤가 서서히 풀린다 */
  constructor(parts, { ease = 40, rise = () => 0, th0 = 0 } = {}) {
    this.L = parts.reduce((a, p) => a + p[0], 0); const n = this.L | 0, k = new Float32Array(n + 1); let s = 0;
    for (const [l, R] of parts) { if (R) for (let i = Math.ceil(s); i <= Math.min(n, s + l); i++) k[i] = 1 / R * smooth(0, ease, Math.min(i - s, s + l - i)); s += l; }
    this.k = k; this.n = n; this.p = new Float32Array((n + 1) * 4); let x = 0, z = 0, th = th0;
    for (let i = 0; i <= n; i++) { this.p.set([x, rise(i), z, th], i * 4); th += k[i]; x += Math.sin(th); z -= Math.cos(th); }
  }
  at(s) { const i = clamp(Math.floor(s), 0, this.n - 1), f = s - i, a = i * 4, p = this.p, m = j => lerp(p[a + j], p[a + 4 + j], f); return { x: m(0), y: m(1), z: m(2), th: m(3), k: this.k[i] }; }
  pos(s, off, up = 0) { const q = this.at(s); return [q.x + Math.cos(q.th) * off, q.y + up, q.z + Math.sin(q.th) * off]; }
}
/* 길을 따라가는 띠. cols(s) = [[off, up], ...] */
export function ribbon(C, s0, s1, step, cols, { flip = false } = {}) {
  const rows = [], rd = []; const n = Math.round((s1 - s0) / step);
  for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), c = cols(s); rows.push(c.map(([o, u]) => C.pos(s, o, u))); c.forEach(([o]) => rd.push(o, s)); }
  const g = loft(rows, { flip: !flip }); g.setAttribute('rd', new T.Float32BufferAttribute(rd, 2)); return g;
}
/* 먼 산줄기. ridgeAt 은 그 위에 나무를 심을 때도 쓴다 */
export function ridgeAt(o, u, t) {
  const { R, H, seed, inner = .78, rough = 1, floor = -3 } = o, a = u * Math.PI * 2, r = lerp(R * inner, R * 1.15, t), w = u - Math.floor(u);
  const e = clamp(.5 + .9 * fbm(w * 9 + 9, seed * 3.1, 2, 9), 0, 1.2), fold = 1 - Math.abs(fbm(w * 26, t * 2.2 + seed, 4, 26)) * 1.5, up = Math.sin(clamp(t * 1.12) * Math.PI * .5) ** 1.15;
  return [Math.cos(a) * r, floor + H * up * (.35 + .65 * e) * lerp(1, fold, .5 * rough), Math.sin(a) * r];
}
export const ridge = (o, seg = 260, rows = 14) => loft(Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: seg + 1 }, (_, i) => ridgeAt(o, i / seg, j / rows))), { closed: true, flip: true });
