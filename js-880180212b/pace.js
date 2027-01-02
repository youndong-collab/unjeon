/* 선명도 고르기. 그림 없이 셈만 한다. 잠깐 걸린 한두 장에는 흔들리지 않고, 1초 넘게 계속 느릴 때만 낮춘다.
   평균만 보면 열 장에 한 장꼴로 빠지는 것(평균 18.3ms)을 놓친다. 눈에는 이것이 끊김으로 보이므로 늦은 장의 몫(miss)도 함께 본다.
   낮춘 뒤 넉넉하면 다시 올려 보고, 올려서 또 느려지면 다음에는 더 오래 기다린다.
   낮춰도 빨라지지 않으면(전지 절약 모드처럼 기기가 장 수를 묶은 때) 낮춘 보람이 없으므로 되돌린다 */
export class Pace {
  constructor(scale, lo = .5, hi = 1) { Object.assign(this, { scale, lo, hi, ms: 16.7, miss: 0, late: 99, n: 0, slow: 0, ok: 0, wait: 6, from: 0, was: 0, wasM: 0, lock: 0 }); }
  set(v) { this.scale = Math.max(this.lo, Math.min(this.hi, v)); this.slow = this.ok = this.miss = 0; this.n = 30; return true; }
  /* d = 이번 장에 걸린 시간(밀리초). 선명도를 바꿨으면 참 */
  step(d) {
    if (d > 90) return false; this.ms += (Math.min(d, 50) - this.ms) * .05; this.miss += ((d > 24) - this.miss) * .012; this.late = d > 24 ? 0 : this.late + 1; if (++this.n < 90) return false; const t = d / 1000; this.lock = Math.max(0, this.lock - t);
    if (this.ms > 19.5 || (this.miss > .07 && this.late < 30)) { this.slow += t; this.ok = 0; } else { this.slow = Math.max(0, this.slow - t * 2); this.ok = this.ms < 17.6 && this.miss < .025 ? this.ok + t : 0; }
    if (this.slow > 1.2 && !this.lock) {
      if (this.from && this.ms > this.was * .94 && this.miss > this.wasM * .6 && this.scale < this.from - .12) { const v = this.from; this.from = 0; this.lock = 60; return this.set(v); }
      if (this.scale > this.lo + .01) { if (!this.from) { this.from = this.scale; this.was = this.ms; this.wasM = this.miss; } this.wait = Math.min(60, this.wait * 1.6); return this.set(this.scale - .08); }
    } else if (this.ok > this.wait && this.scale < this.hi - .03) { this.from = 0; return this.set(this.scale + .05); }
    return false;
  }
}
