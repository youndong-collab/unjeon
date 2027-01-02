/* 선명도와 초당 장 수 고르기. 그림 없이 셈만 한다. 잠깐 걸린 한두 장에는 흔들리지 않고, 1초 넘게 계속 느릴 때만 낮춘다.
   평균만 보면 열 장에 한 장꼴로 빠지는 것(평균 18.3ms)을 놓친다. 눈에는 이것이 끊김으로 보이므로 늦은 장의 몫(miss)도 함께 본다.
   낮춘 뒤 넉넉하면 다시 올려 보고, 올려서 또 느려지면 다음에는 더 오래 기다린다.
   60장을 버티지 못하면 30장으로 고르게 간다(half). 몇 초 달리면 칩이 느려지는 휴대폰에서는 선명도를 바닥까지 낮춰도 60장이 되지 않고, 60과 30이 섞이면 가장 끊겨 보인다.
   30장이면 한 장에 쓸 시간이 두 배이므로 선명도는 rest 로 올린다. 고르게 가는 동안에도 늦으면 낮추고 넉넉하면 top 까지 올린다 */
export class Pace {
  constructor(scale, lo = .5, hi = 1, rest = scale, top = hi) { Object.assign(this, { scale, lo, hi, rest, top, half: false, ms: 16.7, miss: 0, late: 99, n: 0, slow: 0, tied: 0, ok: 0, wait: 6, from: 0, was: 0, wasM: 0, lock: 0 }); }
  set(v) { this.scale = Math.max(this.lo, Math.min(this.half ? this.top : this.hi, v)); this.slow = this.ok = this.miss = this.tied = 0; this.n = 30; return true; }
  /* 한 장에 바라는 시간과, 늦었다고 볼 시간 */
  get goal() { return this.half ? 33.3 : 16.7; }
  get over() { return this.goal + 7.3; }
  even(v = this.rest) { this.half = true; this.ms = 33.3; this.from = this.lock = 0; this.wait = 12; return this.set(v); }
  /* d = 이번 장에 걸린 시간(밀리초). 선명도나 장 수를 바꿨으면 참 */
  step(d) {
    if (d > 90) return false; const G = this.goal, k = G / 16.7, t = d / 1000, L = d > this.over; this.ms += (Math.min(d, G * 3) - this.ms) * .05 * k; this.miss += (L - this.miss) * .012 * k; this.late = L ? 0 : this.late + k; if ((this.n += d / 16.7) < 90) return false; this.lock = Math.max(0, this.lock - t);
    if (this.ms > G * 1.168 || (this.miss > .07 && this.late < 30)) { this.slow += t; this.ok = 0; } else { this.slow = Math.max(0, this.slow - t * 2); this.ok = this.ms < G * 1.054 && this.miss < .025 ? this.ok + t : 0; }
    /* 거의 모든 장이 늦으면(30장에 묶임) 한 번에 바닥까지 낮춰 보고, 그래도 묶여 있으면 고르게 간다 */
    this.tied = L ? this.tied + t : Math.max(0, this.tied - t * 3); if (!this.half && this.tied > 1.1) { if (this.scale <= this.lo + .01) return this.even(); this.from = 0; this.set(this.lo); this.n = 50; return true; }
    if (this.slow > 1.2 && !this.lock) {
      if (this.from && this.ms > this.was * .94 && this.miss > this.wasM * .6 && this.scale < this.from - .12) { if (!this.half) return this.even(); const v = this.from; this.from = 0; this.lock = 60; return this.set(v); }
      if (this.scale > this.lo + .01) { if (!this.from) { this.from = this.scale; this.was = this.ms; this.wasM = this.miss; } this.wait = Math.min(60, this.wait * 1.6); return this.set(this.scale - .08); }
      if (!this.half) return this.even();
    } else if (this.ok > this.wait && this.scale < (this.half ? this.top : this.hi) - .03) { this.from = 0; return this.set(this.scale + .05); }
    return false;
  }
}
