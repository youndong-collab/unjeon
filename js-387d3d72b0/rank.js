/* 순위표. 길마다 빠른 다섯 바퀴를 기기에 남긴다. 한 줄 = { t: 걸린 시간, d: 남긴 때(없으면 0), c: 구간 셋, g: 운전 점수(국도와 산길), x: 이탈한 횟수(있을 때만), m: 'gt' 경주차로 세운 서킷 기록(없으면 세단) } */
export const KINDS = ['country', 'wet', 'pass', 'passWet', 'circuit', 'circuitWet'], TOP = 5, kindOf = (road, rain) => !rain ? road : road === 'country' ? 'wet' : road + 'Wet';      // 비 오는 날은 따로. wet = 비 오는 국도(가장 먼저 만들어 이름이 짧다)
const fit = r => r && Number.isFinite(r.t) && r.t > 20 && r.t < 36000 ? { t: r.t, d: Number.isFinite(r.d) ? r.d : 0, c: Array.isArray(r.c) && r.c.length === 3 && r.c.every(Number.isFinite) ? r.c : null, ...(Number.isFinite(r.g) ? { g: r.g } : {}), ...(r.x > 0 && Number.isFinite(r.x) ? { x: r.x } : {}), ...(r.m === 'gt' ? { m: 'gt' } : {}) } : null;
/* 저장된 글을 읽는다. 망가졌거나 없으면 빈 표 */
export function load(raw) { let o; try { o = JSON.parse(raw ?? 'null'); } catch { } const R = {}; for (const k of KINDS) R[k] = (Array.isArray(o?.[k]) ? o[k] : []).map(fit).filter(Boolean).sort((a, b) => a.t - b.t).slice(0, TOP); for (const k of ['top', 'topWet']) R[k] = Number.isFinite(o?.[k]?.g) ? { g: o[k].g, d: Number.isFinite(o[k].d) ? o[k].d : 0 } : null; return R; }
/* 넣고 몇 위인지 돌려준다. 다섯 안에 들지 못하면 0 */
export function add(list, rec) { const r = fit(rec); if (!r) return 0; let i = list.findIndex(x => r.t < x.t); if (i < 0) i = list.length; if (i >= TOP) return 0; list.splice(i, 0, { ...r, t: +r.t.toFixed(3), c: r.c?.map(v => +v.toFixed(3)) ?? null }); list.length = Math.min(list.length, TOP); return i + 1; }
export const day = d => { if (!d) return ''; const t = new Date(d); return `${t.getMonth() + 1}월 ${t.getDate()}일`; };
