/* 화면 점검 : 이 기기에서 무엇 때문에 화면이 늦는지 잰다.
   하나는 달리면서 잰다. 실제와 똑같이 달리며 일을 하나씩 쉬게 해서, 무엇을 쉬면 초당 60장이 되는지 본다.
   하나는 몰아서 잰다. 같은 자리를 잇달아 그리고 그래픽 장치가 다 끝날 때까지 기다려서, 화면 주기(16.7ms)에 묶이지 않은 시간을 얻는다. 이때는 기기가 가장 빠르게 돌므로 달릴 때보다 짧게 나온다 */
const raf = () => new Promise(r => requestAnimationFrame(r)), mid = a => a.sort((x, y) => x - y)[a.length >> 1];
/* go(dt, 쉬게 할 것) = 한 장만큼 달리고 그린다 */
export async function ride({ go, steps, say, sec = 2.6 }) {
  const out = []; for (const [name, o, on, off, long = sec] of steps) {
    say(`달리며 재는 중 ${out.length + 1} / ${steps.length}`); on?.(); const iv = [], js = []; let l = await raf(), t = 0; while (t < long) { const n = await raf(), d = Math.min(100, n - l); l = n; t += d / 1000; const a = performance.now(); go(d / 1000, n, o); if (t > (out.length ? .9 : .3)) { iv.push(d); js.push(performance.now() - a); } } off?.();
    const sum = iv.reduce((a, b) => a + b, 0); out.push([name, iv.length / sum * 1000, js.reduce((a, b) => a + b, 0) / js.length]); } return out;
}
export async function probe({ renderer, draw, place, spots, size, scale, say }) {
  const gl = renderer.getContext(), px = new Uint8Array(4), end = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const time = async (o = {}) => { const A = [], C = []; draw(false, o); end(); for (let k = 0; k < 4; k++) { await raf(); end(); const t = performance.now(); for (let i = 0; i < 6; i++) draw(false, o); const c = performance.now(); end(); A.push((performance.now() - t) / 6); C.push((c - t) / 6); } return [mid(A), mid(C)]; };
  const at = [], cut = []; for (const s of spots) { say(`몰아서 재는 중 ${at.length + 1} / ${spots.length}`); place(s); at.push([s, ...await time()]); } const base = (await time())[0];
  for (const [n, o] of [['거울', { mirror: false }], ['그림자', { shadow: false }], ['차 안', { cab: false }], ['바깥', { world: false }]]) cut.push([n, base - (await time(o))[0]]); size(scale / 2); cut.push(['선명도 절반', base - (await time())[0]]); size(scale); return { at, base, cut };
}
