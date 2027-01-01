/* 공통 도구 : 난수, 잡음, 그림판 재질, 모양 만들기 */
import * as T from 'three';
import { clamp, lerp, smooth, rng, perlin, fbm } from './math.js';
export { clamp, lerp, smooth, rng, perlin, fbm };

/* 네 겹 잡음 그림. R 큰 얼룩, G 중간, B 잔무늬, A 알갱이 */
let noiseTex;
export function noiseMap() {
  if (noiseTex) return noiseTex;
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, u = x / N, v = y / N;
    d[i] = 127 + 150 * fbm(u * 4, v * 4, 5, 4); d[i + 1] = 127 + 150 * fbm(u * 8 + 64, v * 8 + 64, 5, 8); d[i + 2] = 127 + 150 * fbm(u * 32, v * 32, 3, 32); d[i + 3] = r() * 255;
  }
  noiseTex = new T.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping; noiseTex.magFilter = T.LinearFilter; noiseTex.minFilter = T.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true;
  return noiseTex;
}
export function paint(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t;
}
/* 높이 함수(0~1, 이어 붙임)를 올록볼록 그림으로 */
export function bumpMap(N, k, fn) {
  const h = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = fn(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], b = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const nx = -a * k, ny = -b * k, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4; d[i] = 127.5 + 127.5 * nx / l; d[i + 1] = 127.5 + 127.5 * ny / l; d[i + 2] = 127.5 + 127.5 / l; d[i + 3] = 255;
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/* 가죽 결 : 가까운 점까지의 거리로 만든 잔주름 */
export function leather(N = 256, cells = 22, seed = 5) {
  const r = rng(seed), P = Array.from({ length: cells * cells }, () => [r(), r()]);
  return bumpMap(N, 2.2, (u, v) => {
    const gx = Math.floor(u * cells), gy = Math.floor(v * cells); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = (gx + i + cells) % cells, cy = (gy + j + cells) % cells, p = P[cy * cells + cx]; const d = Math.hypot(gx + i + p[0] - u * cells, gy + j + p[1] - v * cells); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return smooth(0, .35, b - a) * .9 + .1 * perlin(u * 64, v * 64, 64);
  });
}

/* ---- 모양 ---- */
/* 점들의 줄(rows[i][j] = [x,y,z])을 이어 면을 만든다. 무늬 좌표는 미터 */
export function loft(rows, { closed = false, flip = false } = {}) {
  const R = rows.length, C = rows[0].length, pos = [], uv = [], idx = [];
  let vAcc = 0; const mid = C >> 1;
  for (let i = 0; i < R; i++) { if (i) vAcc += Math.hypot(...rows[i][mid].map((v, k) => v - rows[i - 1][mid][k])); let u = 0; for (let j = 0; j < C; j++) { if (j) u += Math.hypot(...rows[i][j].map((v, k) => v - rows[i][j - 1][k])); pos.push(...rows[i][j]); uv.push(u, vAcc); } }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j, b = a + 1, c = a + C, d = c + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(); for (let i = 0; i < R; i++) { v.fromBufferAttribute(n, i * C); w.fromBufferAttribute(n, i * C + C - 1); v.add(w).normalize(); n.setXYZ(i * C, v.x, v.y, v.z); n.setXYZ(i * C + C - 1, v.x, v.y, v.z); } }
  return g;
}
/* 모서리가 둥근 상자 */
export function rbox(w, h, d, r = .01, seg = 3) {
  const n = 2 * seg + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, m = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)], o = [], c = [];
    q.forEach((v, k) => { const t = Math.round((v + .5) * n); if (t <= seg) { c[k] = -(H[k] - r); o[k] = -Math.tan((seg - t) / seg * Math.PI / 4); } else { c[k] = H[k] - r; o[k] = Math.tan((t - seg - 1) / seg * Math.PI / 4); } });
    const l = Math.hypot(...o) || 1; p.setXYZ(i, ...c.map((v, k) => v + o[k] / l * r)); m.setXYZ(i, ...o.map(v => v / l));
  }
  return g;
}
export function rrect(w, h, r, S = T.Shape) { const s = new S(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
/* 여러 모양을 하나로. 색(color)이 있으면 함께 묶는다 */
export function merge(list) {
  const P = [], N = [], U = [], C = []; let col = false;
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; P.push(g.attributes.position.array); N.push(g.attributes.normal.array); U.push(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2)); if (g.attributes.color) { col = true; C.push(g.attributes.color.array); } else C.push(new Float32Array(g.attributes.position.count * 3).fill(1)); }
  const cat = a => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(cat(P), 3)); g.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); g.setAttribute('uv', new T.BufferAttribute(cat(U), 2)); if (col) g.setAttribute('color', new T.BufferAttribute(cat(C), 3)); return g;
}
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s)));
export const tint = (g, r, gg, b) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
export function many(geo, mat, list, { cast = true, receive = true } = {}) {
  const m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();
  list.forEach((o, i) => { m.setMatrixAt(i, M.compose(new T.Vector3(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new T.Vector3(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1))); if (o.c) m.setColorAt(i, c.setRGB(...o.c)); });
  m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return m;
}
