/* 차 안에서 들리는 소리. 엔진(4기통), 노면, 바람, 타이어. 실내라서 모두 먹먹하고 작다 */
const near = (p, v, t, c) => p.setTargetAtTime(v, c.currentTime, t);
export class Sound {
  constructor() { this.off = false; }
  start() {
    if (this.c) { this.c.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); c.resume?.();
    this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; this.out.connect(lim); lim.connect(c.destination);
    /* 폭발 횟수(분당 회전수/60 x 2)를 기준으로 한 배음. 반 배음이 섞여야 기계 소리답다 */
    const H = [0, .10, .22, .16, 1, .10, .30, .07, .52, .05, .14, .04, .26, .03, .08, .02, .12], n = H.length, re = new Float32Array(n), im = new Float32Array(n); H.forEach((v, i) => { const a = i * i * 1.7; re[i] = v * Math.cos(a); im[i] = v * Math.sin(a); }); const w = c.createPeriodicWave(re, im);
    this.en = [0, 1].map(i => { const o = c.createOscillator(); o.setPeriodicWave(w); o.detune.value = i * 7; o.start(); return o; }); this.enF = c.createBiquadFilter(); this.enF.type = 'lowpass'; this.enF.Q.value = .5; this.enG = c.createGain(); this.enG.gain.value = 0; for (const o of this.en) o.connect(this.enF); this.enF.connect(this.enG); this.enG.connect(this.out);
    const N = c.sampleRate * 3 | 0, b = c.createBuffer(1, N, c.sampleRate), d = b.getChannelData(0); let p = 0, s = 7; for (let i = 0; i < N; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; const x = s / 2147483648; p = .96 * p + .04 * x; d[i] = x * .35 + p * 2.2; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[N - 4000 + i] * (1 - k); }
    const noise = (type, f, q, rate = 1) => { const o = c.createBufferSource(); o.buffer = b; o.loop = true; o.loopEnd = (N - 4000) / c.sampleRate; o.playbackRate.value = rate; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = c.createGain(); g.gain.value = 0; o.connect(F); F.connect(g); g.connect(this.out); o.start(); return { F, g, o }; };
    this.road = noise('lowpass', 260, .4, .8); this.hiss = noise('bandpass', 900, .5, 1.1); this.wind = noise('bandpass', 420, .35, .93); this.tyre = noise('bandpass', 820, 7, 1);
  }
  resume() { if (!this.c) return; this.c.resume?.(); this.live = true; } pause() { if (!this.c) return; this.live = false; near(this.out.gain, 0, .05, this.c); } mute(v) { this.off = v; }
  update(car, ctl, dt, on) {
    const c = this.c; if (!c || !car) return; if (c.state !== 'running') { this.t0 = (this.t0 ?? 0) + dt; if (this.t0 > 1 && this.live) { this.t0 = 0; c.resume?.().catch?.(() => { }); } return; }
    near(this.out.gain, this.off || this.live === false ? 0 : .9, .12, c); const v = Math.abs(car.u), rpm = Math.max(600, car.rpm), f = rpm / 60 * .5, load = ctl.gas, k = (rpm - 600) / 5400;
    for (const o of this.en) near(o.frequency, f, .03, c); near(this.enF.frequency, 150 + 420 * k + 520 * load * (.3 + k), .06, c); near(this.enG.gain, .05 + .05 * k + .15 * load * (.35 + k), .07, c);
    near(this.road.g.gain, Math.min(.5, v * .0115) * (1 + (car.rough ?? 0) * 1.4 + (car.kerb ?? 0) * 1.6), (car.kerb ?? 0) > .1 ? .03 : .1, c); near(this.road.F.frequency, 130 + v * 9, .1, c); near(this.hiss.g.gain, Math.min(.09, v * v * .00009), .1, c); near(this.wind.g.gain, Math.min(.5, v * v * .00017), .15, c); near(this.wind.F.frequency, 300 + v * 8, .2, c);
    const use = Math.max((car.useF ?? 0) / .93, (car.useR ?? 0) / 1.03), q = v > 2 ? Math.max(0, Math.min(1, (use - .86) / .18), Math.min(1, ((car.slipF ?? 0) - .11) / .08)) : 0; /* 세게 밟을수록 타이어가 낮게 울고, 잠김 방지가 걸리면 그 소리가 끊기며 떨린다 */ const qb = Math.max(0, Math.min(1, ((car.useB ?? 0) - .62) / .34)) * (v > 3 ? 1 : 0), cut = car.abs ? .45 + .55 * (Math.sin(c.currentTime * 75) > 0) : 1; near(this.tyre.g.gain, Math.max(q * .32, qb * qb * .20 * cut), car.abs ? .012 : .05, c); near(this.tyre.F.frequency, 760 + v * 6, .1, c);
  }
}
