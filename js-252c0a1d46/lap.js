/* 랩 타임. 출발선을 지나는 순간을 프레임 사이까지 나눠 잰다. 그림 없이 셈만 한다 */
export const clock = t => { if (t == null) return '-'; const c = Math.round(t * 100); return `${c / 6000 | 0}:${(c % 6000 / 100).toFixed(2).padStart(5, '0')}`; }, signed = d => d == null ? '-' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2);
/* 달린 거리가 길 길이의 이만큼도 안 되면 가로질러 간 것이다. 그때만 기록에서 뺀다 */
export const SHORT = .975;
export class Lap {
  /* saved = { t: 가장 빠른 랩, p: 10m마다의 시각, o: 10m마다의 옆 자리(옛 기록에는 없다) }
     at = 선의 자리, out = 이 자리면 '이탈'로 센다(기록은 남긴다), cuts = 구간이 나뉘는 곳(선에서부터 m), onCut(몇째, 걸린 시간, 차이), onLap(한 바퀴) */
  constructor(L, saved, keep = () => { }, { at = 0, out = off => Math.abs(off) > 6.7, cuts = [L / 3, L * 2 / 3], onCut = () => { }, onLap = () => { }, onSlip = () => { } } = {}) { Object.assign(this, { L, at, out, cuts, onCut, onLap, onSlip, keep }); this.use(saved); this.n = 0; this.last = this.lastDiff = null; this.stop(); }
  /* 저장된 가장 빠른 바퀴를 쓴다 */
  use(saved) { const nums = a => Array.isArray(a) && a.every(Number.isFinite); this.best = saved?.t > 20 && nums(saved.p) ? { ...saved, o: nums(saved.o) && saved.o.length === saved.p.length ? saved.o : null } : null; this.trace(); }
  stop() { this.run = false; this.t = 0; this.far = 0; this.p = []; this.o = []; this.c = []; this.slips = this.way = this.away = 0; }
  begin(s, after, off) { this.run = true; this.t = after; this.far = s; this.p = [0]; this.o = [off]; this.c = []; this.slips = this.way = this.away = 0; }
  get clean() { return !this.slips; }
  slip() { if (this.run && !this.away) { this.slips++; this.onSlip(this.slips); } this.away = 1; }
  /* s0 → s : 이번 프레임에 옮겨 간 자리, off : 길 가운데에서 옆으로, way : 이번 프레임에 실제로 움직인 거리(m) */
  step(dt, s0, s, off, way = null) {
    const L = this.L; s0 = (s0 - this.at + L) % L; s = (s - this.at + L) % L; let d = s - s0; if (d < -L / 2) d += L; else if (d > L / 2) d -= L;
    if (d > 0 && s0 > L - 60 && s < 60) { const after = dt * Math.min(1, s / d); if (this.run && this.far + d - s > L * .97) this.finish(this.t + dt - after); else if (!this.run) this.n++; this.begin(s, after, off); return; }
    if (!this.run) return; this.t += dt; this.far += d; this.way += way ?? Math.abs(d); if (this.out(off)) this.slip(); else this.away = Math.max(0, this.away - dt);      // 차가 통째로 벗어나면 이탈 한 번. 1초 넘게 돌아와 있어야 다음 것을 센다
    const when = x => this.t - (d > 0 ? Math.min(1, (this.far - x) / d) : 0) * dt; for (const i = Math.floor(this.far / 10); this.p.length <= i && this.p.length < 2000;) { this.p.push(when(this.p.length * 10)); this.o.push(off); }
    while (this.c.length < this.cuts.length && this.far >= this.cuts[this.c.length]) { const k = this.c.length, v = when(this.cuts[k]) - this.sum(); this.c.push(v); this.onCut(k, v, this.ref ? v - this.ref[k] : null); }
  }
  sum() { return this.c.reduce((a, b) => a + b, 0); }
  finish(t) {
    this.last = t; this.ok = this.way > this.L * SHORT; this.lastDiff = this.best ? t - this.best.t : null; this.c.push(t - this.sum()); const r = { t, ok: this.ok, slips: this.slips, diff: this.lastDiff, c: this.c, d: this.ref ? this.c.map((v, i) => v - this.ref[i]) : null };
    if (this.ok && (!this.best || t < this.best.t)) { const f = (a, n) => a.map(v => +v.toFixed(n)); this.best = { t, p: f(this.p, 3), o: f(this.o, 2) }; this.trace(); this.keep(this.best); } this.n++; this.onLap(r);
  }
  /* 가장 빠른 랩의 구간 기록(ref)과, 함께 달릴 차가 따라갈 시각표(gp). 옛 기록은 시각이 한 장씩 늦게 적혀 있어 고르게 편다 */
  trace() { const b = this.best; if (!b) { this.ref = this.gp = null; return; } let p = b.p; if (!b.o) for (let k = 0; k < 2; k++) p = p.map((v, i) => i && i < p.length - 1 ? (p[i - 1] + 2 * v + p[i + 1]) / 4 : v); this.gp = p; const q = [0, ...this.cuts.map(x => this.timeAt(x)), b.t]; this.ref = q.slice(1).map((v, i) => v - q[i]); }
  timeAt(x) { const p = this.best.p, i = Math.max(0, Math.min(p.length - 2, x / 10 | 0)); return p.length < 2 ? 0 : p[i] + (p[i + 1] - p[i]) * Math.min(1, x / 10 - i); }
  /* 지금 이 시각에 가장 빠른 랩이 있던 자리 */
  ghost() { const p = this.gp, t = this.t; if (!this.run || !p || p.length < 20 || t > this.best.t) return null; let a = 0, b = p.length - 1; while (b - a > 1) { const m = a + b >> 1; p[m] <= t ? a = m : b = m; } const end = a === p.length - 2 && t > p[b], f = end ? (t - p[b]) / Math.max(.05, this.best.t - p[b]) : (t - p[a]) / Math.max(1e-3, p[b] - p[a]), far = end ? b * 10 + (this.L - b * 10) * Math.min(1, f) : (a + Math.max(0, f)) * 10, o = this.best.o; return { s: (far + this.at) % this.L, off: o ? o[a] + (o[b] - o[a]) * (end ? 1 : Math.max(0, f)) : null, lean: o ? (o[b] - o[a]) / 10 : 0, far }; }
  /* 가장 빠른 랩의 같은 자리와 견준 차이 */
  get diff() { if (!this.run || !this.best || this.best.p.length < 2 || this.far < 10) return null; return this.t - this.timeAt(this.far); }
}
