/* 조작 : 휴대폰을 핸들처럼 돌리기(자이로), 페달 두 개, 시험용 자판.
   tilt = 처음 잡은 자세에서 오른쪽으로 돌린 각(도), view = 그림을 반대로 돌려 수평을 지킬 각(작은 움직임은 흘려보내고 크게 꺾으면 따른다), gas·brake = 밟은 깊이 0~1 */
import { clamp, smooth } from './math.js';
globalThis.matchMedia ??= () => ({ matches: false }); globalThis.addEventListener ??= () => {};
export const input = { mode: 'key', tilt: 0, view: 0, gas: 0, brake: 0, sens: 1, zero: 0, hold: false, live: false, why: '', turn: 0, used: false, flat: false, touch: matchMedia('(pointer:coarse)').matches || (globalThis.navigator?.maxTouchPoints ?? 0) > 0 };
let raw = 0, up = [0, 1, 0], T = null; const keys = new Set();

/* 기기에서 본 '하늘 쪽'. x 오른쪽, y 긴 변 위쪽, z 화면 앞 */
export const upOf = (beta, gamma) => { const b = beta * Math.PI / 180, g = gamma * Math.PI / 180; return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)]; };
/* 화면이 놓인 방향 T(도, 그림의 위쪽이 기기의 어느 쪽인가)에서 시계 방향으로 얼마나 돌렸는가.
   화면 면 안에서의 각이라 90도 넘게 꺾어도 이어진다. 눕혀 들수록 믿기 어려워지므로 그만큼 줄인다 */
export function tiltOf([x, y, z], T) { const t = T * Math.PI / 180, sx = Math.sin(t), sy = Math.cos(t), c = sx * y - sy * x, d = sx * x + sy * y, n = Math.hypot(x, y), a = Math.atan2(c, d) * 180 / Math.PI, k = clamp((n - .12) / .22); return k >= 1 ? a : a * k + Math.asin(clamp(c, -1, 1)) * 180 / Math.PI * (1 - k); }
/* T = 그림의 위쪽이 기기의 어느 쪽인가. 달리는 동안(input.hold)은 바꾸지 않는다. 세로 잠금을 끄고 많이 기울이면 아이폰이 화면을 스스로 돌리는데, 그때도 핸들은 이어져야 한다 */
const wrap = a => a - 360 * Math.round(a / 360);
const screenTurn = () => screen.orientation?.angle ?? (window.orientation || 0);
function onTilt(e) { if (e.beta == null || e.gamma == null) return; up = upOf(e.beta, e.gamma); if (!input.hold || T == null) T = screenTurn() + input.turn; const r = tiltOf(up, T); raw += wrap(r - raw); if (Math.abs(raw - input.zero) > 210) raw = input.zero + wrap(r - input.zero); /* 180도 언저리에서 왼쪽과 오른쪽이 뒤바뀌지 않게 */ input.flat = Math.hypot(up[0], up[1]) < .25; input.live = true; }

/* 단추를 누른 그 순간에 불러야 한다. 아이폰은 이때만 허락을 물을 수 있다 */
export async function startTilt() {
  input.why = ''; const D = globalThis.DeviceOrientationEvent; if (!input.touch) { input.mode = 'key'; return; }
  if (!globalThis.isSecureContext) input.why = '보안 주소(https)가 아니어서 기울기를 읽을 수 없습니다'; else if (!D) input.why = '이 기기에는 기울기 센서가 없습니다';
  else try { if (D.requestPermission && await D.requestPermission() !== 'granted') input.why = '동작 센서 사용이 허락되지 않았습니다'; else { removeEventListener('deviceorientation', onTilt); addEventListener('deviceorientation', onTilt); input.live = false; for (let i = 0; i < 16 && !input.live; i++) await new Promise(r => setTimeout(r, 70)); if (!input.live) input.why = '기울기 센서가 대답하지 않습니다'; } } catch { input.why = '기울기 센서를 켜지 못했습니다'; }
  input.mode = input.why ? 'drag' : 'tilt';
}
/* 세로 잠금을 켠 채 가로로 들면 화면은 세로다. 그때는 그림을 스스로 눕힌다. 어느 쪽으로 눕힐지는 지금 든 방향으로 정한다 */
export function layout(el, lock) { const tall = innerHeight > innerWidth && input.touch; if (!tall) input.turn = 0; else if (lock && !input.turn && T != null) { const t = wrap(T - screenTurn()); input.turn = Math.abs(Math.abs(t) - 90) < 1 ? t : up[0] < 0 || T < 0 ? -90 : 90; } else if (!lock || !input.turn) input.turn = input.live && Math.abs(up[0]) > .3 ? (up[0] > 0 ? 90 : -90) : input.turn || 90; const w = tall ? innerHeight : innerWidth, h = tall ? innerWidth : innerHeight; el.style.cssText = `width:${w}px;height:${h}px;transform:${input.turn ? `translate(${innerWidth / 2 - w / 2}px,${innerHeight / 2 - h / 2}px) rotate(${input.turn}deg)` : 'none'}`; el.dataset.turn = input.turn; return [w, h]; }
/* 지금 편하게 든 자세를 핸들의 가운데로. 너무 기운 자세는 20도까지만 */
export function center() { T = screenTurn() + input.turn; const r = input.live ? tiltOf(up, T) : 0; input.zero = clamp(r, -20, 20); input.tilt = 0; raw = r; still(); }

/* ---- 페달 : 누른 자리에서 시작해 위로 밀수록 깊다. 다시 누르면 늘 얕은 데서 시작한다 ---- */
/* 브레이크는 엑셀보다 길게 밀어야 끝까지 밟힌다. 그래야 굽이 앞에서 힘을 잘게 나눠 줄 수 있다 */
export const BRAKE = { travel: 128, first: .10 }; const PED = { gas: null, brake: null }, TRAVEL = { gas: 92, brake: BRAKE.travel }, FIRST = { gas: .07, brake: BRAKE.first }; let drag = null;
const local = e => { const t = input.turn * Math.PI / 180, x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2, W = input.turn ? innerHeight : innerWidth, H = input.turn ? innerWidth : innerHeight; return [x * Math.cos(t) + y * Math.sin(t) + W / 2, -x * Math.sin(t) + y * Math.cos(t) + H / 2, W, H]; };
export function bindPedals(el) {
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,.panel')) return; const [x, y, W, H] = local(e); try { el.setPointerCapture(e.pointerId); } catch { }
    const k = x > W * .62 ? 'gas' : x < W * .36 ? 'brake' : null; if (k && y > H * .26) { if (!PED[k]) { PED[k] = { id: e.pointerId, y, d: FIRST[k], T: Math.min(TRAVEL[k], y - 8) /* 높은 데서 밟아도 화면 안에서 끝까지 밀 수 있게 */ }; input.used = true; } } else if (input.mode === 'drag' && !drag) drag = { id: e.pointerId, x, v: 0 }; e.preventDefault(); });
  el.addEventListener('pointermove', e => { const [x, y] = local(e); for (const k in PED) { const p = PED[k]; if (p?.id === e.pointerId) { p.d = FIRST[k] + (p.y - y) / p.T * (1 - FIRST[k]); if (p.d > 1) { p.y = y + p.T; p.d = 1; } if (p.d < .02) { p.y = y - p.T * (FIRST[k] - .02) / (1 - FIRST[k]); p.d = .02; } } } if (drag?.id === e.pointerId) drag.v = (x - drag.x) * .32; });
  const off = e => { for (const k in PED) if (PED[k]?.id === e.pointerId) PED[k] = null; if (drag?.id === e.pointerId) drag = null; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, off);
}
export function releaseAll() { PED.gas = PED.brake = drag = null; keys.clear(); input.gas = input.brake = 0; }
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', Space: 'b' };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k || e.target?.tagName === 'TEXTAREA') return; keys.add(k); input.used = true; e.preventDefault(); }); addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', releaseAll);

/* 그림이 돌아갈 각. 손 떨림과 3도 안팎의 작은 보정은 흘려보내고(easy), 나머지는 묵직한 용수철처럼 따른다.
   천천히 움직일 때는 느슨하게(5), 크게 꺾거나 많이 벌어지면 단단하게(14.5) 당기고, 꺾는 빠르기(V.b)를 얹어 뒤처지지 않게 한다 */
const V = { g: 0, a: 0, b: 0, v: 0 }, easy = a => a * a * a / (a * a + 12);
function still() { input.view = V.g = V.a = V.b = V.v = 0; }
export function readView(dt) {
  if (input.mode !== 'tilt') return still(); if (!(dt > 0)) return;
  const g = easy(wrap(raw - input.zero)), q = (g - V.g) / dt; V.g = g; V.a += (q - V.a) * (1 - Math.exp(-dt * 16)); V.b += (q - V.b) * (1 - Math.exp(-dt * 36));
  const k = smooth(12, 50, Math.abs(V.a)), f = V.a * V.b > 0 ? Math.sign(V.a) * Math.min(Math.abs(V.a) * 1.6, Math.abs(V.b)) : 0, n = Math.max(1, Math.ceil(dt / .005)), h = dt / n;
  for (let i = 0; i < n; i++) { const e = g - input.view, w = 5 + 9.5 * Math.max(k, smooth(4, 16, Math.abs(e))); V.v += (w * w * e + 2 * w * (k * .8 * f - V.v)) * h; input.view += V.v * h; }
}
export function readInput(dt) {
  readView(dt);
  const go = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
  if (input.mode === 'tilt') { const d = raw - input.zero - input.tilt; input.tilt += d * Math.min(1, dt * (13 + 9 * Math.min(5, Math.abs(d)))); }      // 가만히 들면 떨림을 거르고, 빨리 돌리면 바로 따른다
  else if (input.mode === 'drag') input.tilt += ((drag ? drag.v : 0) - input.tilt) * Math.min(1, dt * 12);
  else { const t = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); input.tilt = go(input.tilt, t * 26, t ? 34 : 60); }
  const kg = keys.has('g'), kb = keys.has('b'); input.gas = PED.gas ? PED.gas.d : kg ? go(input.gas, .62, .9) : go(input.gas, 0, 7); input.brake = PED.brake ? PED.brake.d : kb ? go(input.brake, .55, 1.3) : go(input.brake, 0, 6);
}
