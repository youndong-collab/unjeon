/* 랩 타임. 출발선을 지나는 순간을 프레임 사이까지 나눠 잰다. 그림 없이 셈만 한다 */
export const clock = t => { if (t == null) return '-'; const c = Math.round(t * 100); return `${c / 6000 | 0}:${(c % 6000 / 100).toFixed(2).padStart(5, '0')}`; }, signed = d => d == null ? '-' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2);
export class Lap {
  /* saved = { t: 가장 빠른 랩, p: 10m마다의 시각 } */
  constructor(L, saved, keep = () => { }) { this.L = L; this.best = saved?.t > 20 && Array.isArray(saved.p) ? saved : null; this.keep = keep; this.n = 0; this.last = this.lastDiff = null; this.stop(); }
  stop() { this.run = false; this.t = 0; this.far = 0; this.p = []; this.clean = true; }
  begin(s, after) { this.run = true; this.t = after; this.far = s; this.p = [0]; this.clean = true; }
  /* s0 → s : 이번 프레임에 옮겨 간 자리, off : 길 가운데에서 옆으로 */
  step(dt, s0, s, off) {
    let d = s - s0; if (d < -this.L / 2) d += this.L; else if (d > this.L / 2) d -= this.L;
    if (d > 0 && s0 > this.L - 60 && s < 60) { const after = dt * Math.min(1, s / d); if (this.run && this.far + d - s > this.L * .97) { const t = this.t + dt - after; this.last = t; this.ok = this.clean; this.lastDiff = this.best ? t - this.best.t : null; if (this.clean && (!this.best || t < this.best.t)) { this.best = { t, p: this.p.map(v => +v.toFixed(3)) }; this.keep(this.best); } this.n++; } else if (!this.run) this.n++; this.begin(s, after); return; }
    if (!this.run) return; this.t += dt; this.far += d; if (Math.abs(off) > 6.7) this.clean = false;      // 네 바퀴가 모두 흰 줄을 벗어나면 기록에서 뺀다
    for (const i = Math.floor(this.far / 10); this.p.length <= i && this.p.length < 2000;) this.p.push(this.t);
  }
  /* 가장 빠른 랩의 같은 자리와 견준 차이 */
  get diff() { if (!this.run || !this.best || this.far < 10) return null; const p = this.best.p, i = Math.min(p.length - 2, this.far / 10 | 0); if (i < 0) return null; return this.t - (p[i] + (p[i + 1] - p[i]) * Math.min(1, this.far / 10 - i)); }
}
