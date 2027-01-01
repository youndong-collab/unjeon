/* 셈 도구. 화면 없이(노드에서)도 쓴다 */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* 이어 붙여도 티가 안 나는 잡음(-1~1). w = 되풀이되는 칸 수 */
const PERM = new Uint8Array(512); { const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const grad = (h, x, y) => { const a = h * .0245436926; return Math.cos(a) * x + Math.sin(a) * y; };
export function perlin(x, y, w = 256) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, m = v => ((v % w) + w) % w & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1), h = (a, b) => PERM[PERM[a] + b];
  return 1.5 * lerp(lerp(grad(h(x0, y0), fx, fy), grad(h(x1, y0), fx - 1, fy), u), lerp(grad(h(x0, y1), fx, fy - 1), grad(h(x1, y1), fx - 1, fy - 1), u), v);
}
export function fbm(x, y, o = 5, w = 256) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * perlin(x * f + i * 17, y * f + i * 31, Math.min(256, w * f)); a *= .5; f *= 2; } return s; }
