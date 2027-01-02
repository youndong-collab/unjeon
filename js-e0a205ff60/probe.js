/* 화면 점검 : 이 기기에서 한 장을 그리는 데 무엇이 오래 걸리는지 잰다. 같은 자리를 여러 번 그리고 그래픽 장치가 다 끝날 때까지 기다려서 재므로, 화면 주기(16.7ms)에 묶이지 않은 진짜 시간이 나온다 */
const KIND = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material, k = m.customProgramCacheKey?.() + ''; return m.isShaderMaterial && o.geometry.isInstancedBufferGeometry ? '먼 나무' : /^tree/.test(k) ? '가까운 나무' : /^tuft/.test(k) ? '풀' : /^land/.test(k) ? '땅' : /^road/.test(k) ? '길' : /^hill/.test(k) ? '먼 산' : '나머지'; };
export async function probe({ renderer, world, draw, place, spots, size, scale, gauges, nav, say }) {
  const gl = renderer.getContext(), px = new Uint8Array(4), raf = () => new Promise(r => requestAnimationFrame(r)), mid = a => a.sort((x, y) => x - y)[a.length >> 1], end = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const iv = []; for (let i = 0, l = await raf(); i < 60; i++) { const t = await raf(); iv.push(t - l); l = t; }
  const time = async (o = {}, pre) => { const A = [], C = []; draw(false, o); end(); for (let k = 0; k < 4; k++) { await raf(); end(); const t = performance.now(); for (let i = 0; i < 6; i++) { pre?.(); draw(false, o); } const c = performance.now(); end(); A.push((performance.now() - t) / 6); C.push((c - t) / 6); } return [mid(A), mid(C)]; };
  const at = []; for (const s of spots) { say(`재는 중 ${at.length + 1} / ${spots.length + 14}`); place(s); at.push([s, ...await time()]); }
  const hard = at.reduce((a, b) => b[1] > a[1] ? b : a); place(hard[0]); const base = (await time())[0], cut = []; let n = spots.length; const tryIt = async (name, o, pre) => { say(`재는 중 ${++n} / ${spots.length + 14}`); cut.push([name, base - (await time(o, pre))[0]]); };
  await tryIt('거울', { mirror: false }); await tryIt('그림자', { shadow: false }); await tryIt('차 안', { cab: false }); await tryIt('바깥', { world: false }); await tryIt('마무리', { post: false });
  const G = new Map(); world.traverse(o => { if (o.isMesh) { const k = KIND(o); G.has(k) ? G.get(k).push(o) : G.set(k, [o]); } }); for (const [k, L] of G) { const m = L.map(o => o.layers.mask); for (const o of L) o.layers.mask = 0; await tryIt(k, {}); L.forEach((o, i) => o.layers.mask = m[i]); }
  size(scale / 2); await tryIt('선명도 절반', {}); size(scale); await tryIt('계기판', {}, gauges); await tryIt('지도', {}, nav);
  return { beat: mid(iv), at, hard: hard[0], base, again: (await time())[0], cut };
}
