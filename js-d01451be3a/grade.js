/* 국도 운전 평가. 한 바퀴를 얼마나 부드럽고 바르게 몰았는지 다섯 가지를 20점씩 본다. 그림 없이 셈만 한다
   급가속·급제동 : 1초에 시속 10km 넘게 빨라지거나 14km 넘게 느려질 때, 쏠림 : 옆으로 0.35g, 과속 : 제한 속도보다 5km/h 넘게, 차로 : 바퀴가 선을 밟을 때
   앞차와의 거리가 0.9초에 못 미치는 채로 1.5초가 지나면 4점을 더 깎는다. 점선에서 앞지르는 동안은 중앙선을 넘어도 된다
   산길(MOUNTAIN)은 굽이가 두 배로 많고 헤어핀이 있어 쏠림 기준과 굽이마다 깎는 점수를 그만큼 낮추고, 헤어핀 안에서는 차로를 조금 더 넓게 본다 */
import { clamp } from './math.js';
const RULE = { gas: [2.78, '급가속'], brake: [3.9, '급제동'], side: [3.43, '쏠림'] };
export const MOUNTAIN = C => ({ side: 4.0, sideP: 1.5, laneP: 1, wide: s => Math.abs(C.at(s).k) > 1 / 30 ? .7 : .3 });
export class Grade {
  constructor(lim, L, mid = 1.75, o = {}) { this.o = { side: RULE.side[0], sideP: 3, laneP: 2, wide: () => 0, ...o }; this.lim = lim; this.L = L; this.mid = mid; this.stop(); }
  stop() { this.run = false; this.f = { ax: 0, ay: 0 }; this.zero(); }
  zero() { this.n = { gas: 0, brake: 0, side: 0, lane: 0, hit: 0, near: 0 }; this.nearT = 0; this.over = this.fast = this.laneT = 0; this.on = {}; this.rest = {}; }
  begin() { this.run = true; this.zero(); }
  /* 방금 생긴 일의 이름을 돌려준다 */
  step(dt, car, mates) {
    const f = this.f, k = Math.min(1, dt / .22); f.ax += (car.ax - f.ax) * k; f.ay += (car.ay - f.ay) * k; if (!this.run) return null; let what = null;
    const ev = (id, v, hi, lo, name) => { if (v > hi) { if (!this.on[id]) { this.n[id]++; what = name; } this.on[id] = true; this.rest[id] = .6; } else if (v < lo && this.on[id] && (this.rest[id] -= dt) <= 0) this.on[id] = false; };
    const mv = car.u > 1.5; ev('gas', mv ? f.ax : 0, RULE.gas[0], 1.9, '급가속'); ev('brake', mv ? -f.ax : 0, RULE.brake[0], 2.6, '급제동'); ev('side', mv ? Math.abs(f.ay) : 0, this.o.side, this.o.side - .93, '쏠림');
    /* 제한 속도가 낮아지는 표지를 지나고 60m까지는 봐준다 */
    const max = Math.max(this.lim(car.s), this.lim((car.s - 60 + this.L) % this.L)), v = car.kmh - max; if (v > 5) { this.over += dt; if (v > 20) this.fast += dt; } ev('speed', v, 5, 3, '과속'); this.n.speed = 0;
    const e = car.off < this.mid && mates?.passing(car) ? 0 : Math.abs(car.off - this.mid) - this.o.wide(car.s); if (e > .82 && mv) this.laneT += dt; ev('lane', mv ? e : 0, .82, .62, car.off < this.mid ? '중앙선을 밟음' : '바깥 선을 밟음'); const A = car.u > 5.6 && mates?.ahead(car); if (A && A.g < car.u * .9) { if ((this.nearT += dt) > 1.5) { this.n.near++; this.nearT = -3.5; what = '앞차와 너무 가까움'; } } else this.nearT = Math.max(0, this.nearT - dt * 2); ev('hit', car.hit, .1, .01, '부딪힘'); return what;
  }
  end() {
    const n = this.n, p = v => Math.round(clamp(v, 0, 20)), I = [['급가속', n.gas + '번', p(20 - 4 * n.gas), n.gas], ['급제동', n.brake + '번', p(20 - 5 * n.brake), n.brake], ['쏠림', n.side + '번', p(20 - this.o.sideP * n.side), n.side], ['과속', Math.round(this.over) + '초', p(20 - this.over / 4 - this.fast / 2), this.over >= .5], ['차로 벗어남', n.lane + '번', p(20 - this.o.laneP * n.lane - Math.max(0, this.laneT - n.lane) * 1.0), n.lane]];
    const sum = I.reduce((a, b) => a + b[2], 0) - n.hit * 15 - Math.min(20, n.near * 4); return { score: clamp(sum, 0, 100), items: I.map(([name, how, pts, bad]) => ({ name, how, pts, bad: !!bad })), hit: n.hit, near: n.near };
  }
}
