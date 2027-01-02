/* 기록 옮기기. 홈 화면 아이콘은 저마다 저장하는 곳이 따로라, 새로 추가한 아이콘은 빈 기록으로 시작한다. 그래서 기록을 글자로 복사해 새 아이콘에 붙여 넣는다.
   덮어쓰지 않고 합친다. 거듭 붙여 넣거나 새 아이콘에서 먼저 달렸어도 잃는 것이 없다. 그림 없이 셈만 한다 */
import { load, add, KINDS, TOPS, WHEN } from './rank.js';
const HEAD = 'FULL LOOP 기록 ', num = Number.isFinite, nums = a => Array.isArray(a) && a.length > 1 && a.length <= 2000 && a.every(num);
export const LAPS = Object.values(WHEN).flatMap(w => ['Road', 'Rain', 'Pass', 'PassRain', 'GT', 'GTRain'].map(k => 'unjeonLap' + k + w));
const SETS = { unjeonFeel: v => v !== '' && num(+v) && +v > 0 && +v < 10, unjeonRival: v => v === '0' || v === '1' };
const read = s => { try { return JSON.parse(s ?? 'null'); } catch { return null; } }, lapOf = b => b && num(b.t) && b.t > 20 && b.t < 36000 && nums(b.p) ? { t: b.t, p: b.p, o: nums(b.o) && b.o.length === b.p.length ? b.o : null } : null;
export const count = R => KINDS.reduce((n, k) => n + R[k].length, 0);
/* get(이름) → 저장된 글. 돌려주는 것 : { text: 복사할 글, n: 기록 수 } */
export function pack(get) { const rank = load(get('unjeonRank')), lap = {}, set = {}; for (const k of LAPS) { const b = lapOf(read(get(k))); if (b) lap[k] = b; } for (const k in SETS) { const v = get(k); if (v != null && SETS[k](v)) set[k] = v; } return { n: count(rank), text: HEAD + JSON.stringify({ v: 1, rank, lap, set }) }; }
/* 붙여 넣은 글을 읽는다. 다른 글이거나 잘렸으면 null */
export function unpack(text) { const s = String(text ?? ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (!s.includes(HEAD.trim()) || a < 0 || b < a) return null; const o = read(s.slice(a, b + 1)); return o?.v === 1 && o.rank && typeof o.rank === 'object' ? o : null; }
/* 합친다. put(이름, 글)로 저장한다. 돌려주는 것 : { n: 새로 들어온 기록 수, all: 옮겨 온 글에 든 기록 수, R: 합친 순위표 } */
export function merge(o, get, put) {
  const R = load(get('unjeonRank')), M = load(JSON.stringify(o.rank)); let n = 0;
  for (const k of KINDS) for (const r of M[k]) if (!R[k].some(x => x.d === r.d && Math.abs(x.t - r.t) < .002) && add(R[k], r)) n++;
  for (const k of TOPS) if (M[k] && !(R[k]?.g >= M[k].g)) R[k] = M[k];
  put('unjeonRank', JSON.stringify(R));
  for (const k of LAPS) { const b = lapOf(o.lap?.[k]), mine = lapOf(read(get(k))); if (b && !(mine?.t <= b.t)) put(k, JSON.stringify(b)); }
  for (const k in SETS) { const v = o.set?.[k]; if (typeof v === 'string' && SETS[k](v)) put(k, v); }
  return { n, all: count(M), R };
}
