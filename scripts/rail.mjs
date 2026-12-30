// 수도권 전철의 역과 역 사이 걸리는 시간을 만든다 → data/rail.json (노선이 바뀔 때만 다시 돌린다)
//   git clone https://github.com/wantaekchoi/seoul-subway && node scripts/rail.mjs seoul-subway
// 원본: 1~9호선 토요일 열차 시간표(서울특별시 열린데이터광장), 역 위치와 노선(오픈스트리트맵 기여자, ODbL)
import fs from 'node:fs';

const dir = process.argv[2], read = (f) => JSON.parse(fs.readFileSync(`${dir}/data/${f}`, 'utf8'));
const net = read('network.json'), trains = read('timetable-2.json');
const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1], NOW = 2027;
const open = net.segments.filter((s) => !(s.t > NOW));
/** 급행만 건너뛰는 구간인지: 같은 노선의 다른 역들을 거쳐도 거의 같은 길이로 이어지면 급행 길이다 */
function skips(s) {
  const same = open.filter((x) => x.l === s.l && x !== s && x.m < s.m), best = new Map([[s.a, 0]]), todo = [s.a];
  while (todo.length) {
    const at = todo.shift();
    for (const x of same) if (x.a === at || x.b === at) { const to = x.a === at ? x.b : x.a, d = best.get(at) + x.m; if (d < s.m * 1.15 && d < (best.get(to) ?? Infinity)) { best.set(to, d); todo.push(to); } }
  }
  return best.has(s.b);
}
const segments = open.filter((s) => !skips(s));

// 1~9호선: 이웃한 두 역 사이를 실제 열차가 가는 시간의 가운데 값
const runs = new Map(), stops = new Map(), key = (l, a, b) => `${l} ${Math.min(a, b)} ${Math.max(a, b)}`;
for (const t of trains) t.s.forEach((s, i) => {
  const at = t.t + t.o[i];
  if (at >= 14 * 3600 && at < 20 * 3600) stops.set(`${t.l} ${s}`, (stops.get(`${t.l} ${s}`) ?? 0) + 1); // 약속 시간대에 서는 열차 수
  if (i) { const k = key(t.l, s, t.s[i - 1]); if (!runs.has(k)) runs.set(k, []); runs.get(k).push(t.o[i] - t.o[i - 1]); }
});
// 시간표가 없는 노선: 1~9호선에서 잰 '길이와 시간의 관계'(최소제곱)로 어림한다
const known = segments.map((s) => [s.m, runs.get(key(s.l, s.a, s.b))]).filter(([, r]) => r?.length > 4).map(([m, r]) => [m, mid(r)]);
const n = known.length, mx = known.reduce((x, k) => x + k[0], 0) / n, my = known.reduce((x, k) => x + k[1], 0) / n;
const slope = known.reduce((x, k) => x + (k[0] - mx) * (k[1] - my), 0) / known.reduce((x, k) => x + (k[0] - mx) ** 2, 0), rest = my - slope * mx;
const FAST = { 'GTX-A': 100, 신분당: 70, 공항철도: 80 }; // 역 사이를 빨리 달리는 노선의 평균 속도(km/h). 운영사가 알리는 전체 소요시간에 맞췄다

const nodes = new Map(), edges = [];
const node = (l, s) => { const k = `${l} ${s}`; if (!nodes.has(k)) nodes.set(k, nodes.size); return nodes.get(k); };
let timed = 0;
for (const s of segments) {
  const r = runs.get(key(s.l, s.a, s.b)), real = r?.length > 4;
  if (real) timed++;
  const sec = real ? mid(r) : FAST[s.l] ? 30 + (s.m / FAST[s.l]) * 3.6 : rest + slope * s.m;
  edges.push([node(s.l, s.a), node(s.l, s.b), +(sec / 60).toFixed(1)]);
}
const list = [...nodes].map(([k]) => {
  const [l, i] = [k.slice(0, k.lastIndexOf(' ')), +k.slice(k.lastIndexOf(' ') + 1)], st = net.stations.find((x) => x.i === i), c = stops.get(k);
  // 기다리는 시간 = 열차 간격의 절반. 시간표가 없는 노선은 10분 간격으로 본다
  return [st.n, +st.lon.toFixed(4), +st.lat.toFixed(4), l, c ? +Math.min(10, Math.max(1.5, 360 / c)).toFixed(1) : 5];
});
fs.writeFileSync('data/rail.json', JSON.stringify({ made: net.generated, stops: list, edges }));
console.log(`역 ${new Set(list.map((x) => x[0])).size}곳, 노선 ${new Set(list.map((x) => x[3])).size}개, 구간 ${edges.length}개 (시간표 ${timed}개, 급행 구간 ${open.length - segments.length}개 뺌), 어림: ${rest.toFixed(0)}초 + 시속 ${(3.6 / slope).toFixed(0)}km`);
