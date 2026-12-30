// 두 곳 사이 이동 시간(분) 어림. 브라우저와 빌드가 같이 쓴다
// 전철: 역까지 가기 + 기다리기 + 타고 가기 + 갈아타기. 전철이 닿지 않으면 버스로 어림한다
let net = null;
const seen = new Map(), close = new Map(), told = new Map(); // 한 번 셈한 것은 기억해 둔다
const far = (a, b) => Math.hypot((a[0] - b[0]) * 111.3 * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), (a[1] - b[1]) * 111);
const road = (d) => d * 1.3; // 길은 직선의 1.3배로 본다
/** 역까지: 걷거나, 멀면 버스 */
const reach = (d) => Math.min((road(d) / 4) * 60, 6 + (road(d) / 15) * 60);
/** 전철 없이: 가까우면 걷거나 버스. none = 전철이 닿지 않는 곳이면 지방 버스와 시외버스까지 본다 */
const bus = (d, none) => Math.min(reach(d), none ? 10 + (road(d) / 20) * 60 : Infinity, none && d > 20 ? 30 + (road(d) / 65) * 60 : Infinity);
const CHANGE = 3; // 갈아타러 걷는 시간

export function rails({ stops, edges }) {
  const ways = stops.map(() => []);
  for (const [a, b, m] of edges) { ways[a].push([b, m]); ways[b].push([a, m]); }
  // 같은 역이거나 300m 안이면 갈아탈 수 있다. 다음 노선을 기다리는 시간까지 더한다
  stops.forEach((s, i) => stops.forEach((t, j) => { if (i !== j && s[3] !== t[3] && Math.abs(s[2] - t[2]) < 0.004) { const d = far([s[1], s[2]], [t[1], t[2]]); if (d < 0.3) ways[i].push([j, CHANGE + (d > 0.05 ? reach(d) : 0) + t[4]]); } }));
  net = { stops, ways };
  for (const m of [seen, close, told]) m.clear();
}
/** 걸어서나 버스로 갈 만한 역들: [역 번호, 분] */
const near = (at) => { const k = at.join(); if (!close.has(k)) close.set(k, net.stops.map((s, i) => [i, far(at, [s[1], s[2]])]).filter(([, d]) => d < 8).sort((a, b) => a[1] - b[1]).slice(0, 12).map(([i, d]) => [i, reach(d)])); return close.get(k); };
/** 한 출발지에서 모든 역까지 걸리는 시간 */
function from(at) {
  const k = at.join();
  if (seen.has(k)) return seen.get(k);
  const time = net.stops.map(() => Infinity), todo = near(at).map(([i, m]) => [m + net.stops[i][4], i]), done = new Set();
  for (const [m, i] of todo) time[i] = Math.min(time[i], m);
  while (todo.length) {
    let q = 0;
    for (let i = 1; i < todo.length; i++) if (todo[i][0] < todo[q][0]) q = i;
    const [m, i] = todo[q]; todo[q] = todo.at(-1); todo.pop();
    if (done.has(i)) continue;
    done.add(i);
    for (const [j, w] of net.ways[i]) if (m + w < time[j]) { time[j] = m + w; todo.push([m + w, j]); }
  }
  seen.set(k, time);
  return time;
}
/** 이 자리에 수도권 전철이 닿는지 */
export const railed = (at) => !!net && near(at).length > 0;
/** 두 곳 사이 이동 시간(분) */
export function mins(a, b) {
  const d = far(a, b);
  if (!net) return bus(d, true);
  const k = `${a.join()} ${b.join()}`;
  if (!told.has(k)) {
    const time = from(a), out = near(b);
    told.set(k, Math.min(bus(d, !out.length || !near(a).length), ...out.map(([i, m]) => time[i] + m)));
  }
  return told.get(k);
}
