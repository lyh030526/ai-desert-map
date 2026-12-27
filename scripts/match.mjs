// 상가정보(data/stores.tsv.gz) × GenRank.com 순위(data/raw) → data/result.json
// 가게 하나하나를 "AI가 추천하는 브랜드(분야 1~10위)의 매장인가"로 나누고, 전국·시군구·행정동으로 센다.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { GROUPS, TOP } from '../src/groups.mjs';
import { norm, aliasesOf, isStoreBrand } from '../src/brand.mjs';

const RAW = 'data/raw', read = (n) => (fs.existsSync(`${RAW}/${n}.json`) ? JSON.parse(fs.readFileSync(`${RAW}/${n}.json`)) : null);
const stores = JSON.parse(fs.readFileSync('data/stores.json'));
const prev = fs.existsSync('data/result.json') ? JSON.parse(fs.readFileSync('data/result.json')) : null;

// 1. 업종마다 AI 순위와 맞춤 이름표
const G = GROUPS.map((g) => {
  const r = read(`rank-${g.cat}`) ?? { rankings: [] };
  const list = (r.rankings ?? []).map((x) => ({ ...x, ent: read(`ent-${x.id}`)?.entity ?? null, q: read(`ent-${x.id}`)?.questions ?? [] }))
    .filter((x) => isStoreBrand(x));
  const brands = list.map((x, i) => ({ id: x.id, slug: x.slug, name: x.name.replace(/\s*\((?:[^)]*(?:브랜드|프랜차이즈|체인)[^)]*)\)\s*/g, '').trim(), rank: i + 1, gRank: x.rank, prev: x.previous_rank ?? null, aliases: aliasesOf(x), stores: 0, sido: {}, sgg: {} }));
  const q = list.flatMap((x) => x.q).find((x) => x.status === 'active') ?? null;
  return { ...g, catName: r.category?.name_ko ?? g.name, week: r.week_start ?? null, prevWeek: r.previous_week ?? null, brands, question: q && { slug: q.slug, text: q.text },
    total: 0, ai: 0, any: 0 };
});
const byKey = Object.fromEntries(G.map((g) => [g.key, g]));
// 이름표 → 브랜드 (긴 이름표부터 맞춰 "메가엠지씨커피"가 "메가"보다 먼저)
const tags = Object.fromEntries(G.map((g) => [g.key, g.brands.flatMap((b) => b.aliases.map((a) => [a, b])).sort((a, b) => b[0].length - a[0].length)]));
const which = (key, name) => { const s = norm(name); for (const [a, b] of tags[key]) if (s.startsWith(a)) return b; return null; };

// 2. 가게를 센다
const aiPts = {}, points = {}, sgg = {}, dong = {}, CELL = 0.03, grid = {};
const rows = zlib.gunzipSync(fs.readFileSync('data/stores.tsv.gz')).toString('utf8').split('\n').slice(1);
for (const line of rows) {
  if (!line) continue;
  const [name, key, sido, sCode, sName, dCode, dName, lon, lat] = line.split('\t');
  const g = byKey[key]; if (!g) continue;
  const b = which(key, name), top = b && b.rank <= TOP;
  g.total++; if (top) g.ai++; if (b) { g.any++; b.stores++; b.sido[sido] = (b.sido[sido] ?? 0) + 1; b.sgg[sCode] = (b.sgg[sCode] ?? 0) + 1; }
  if (top) (aiPts[key] ??= []).push([Number(lon), Number(lat)]);
  const S = (sgg[sCode] ??= { code: sCode, sido, name: sName, g: {} }), D = (dong[dCode] ??= { code: dCode, sgg: sCode, name: dName, g: {}, x: 0, y: 0, n: 0 });
  D.x += Number(lon); D.y += Number(lat); D.n++; // 동 중심점: 가게 좌표 평균 ("내 위치로 찾기"에 씀)
  // 가게 하나하나 (카카오 지도 핀). 브랜드 매장이면 브랜드 순위, 아니면 0
  ((points[sCode] ??= {})[key] ??= []).push([name, Number(lon), Number(lat), b ? b.rank : 0, dCode]);
  for (const X of [S, D]) { const c = (X.g[key] ??= { total: 0, ai: 0, any: 0, b: {} }); c.total++; if (top) c.ai++; if (b) { c.any++; c.b[b.slug] = (c.b[b.slug] ?? 0) + 1; } }
  const cx = Math.floor(Number(lon) / CELL), cy = Math.floor(Number(lat) / CELL), gk = (grid[key] ??= {}), cell = (gk[`${cx},${cy}`] ??= [cx, cy, 0, 0]);
  cell[2]++; if (top) cell[3]++;
}

// 3. 사막: 그 업종 가게가 MIN곳 이상 있는데 AI 추천 브랜드는 한 곳도 없는 행정동
const MIN = 3;
for (const g of G) {
  const ds = Object.values(dong).filter((d) => (d.g[g.key]?.total ?? 0) >= MIN);
  g.dongs = ds.length; g.deserts = ds.filter((d) => d.g[g.key].ai === 0).length;
  g.share = g.total ? g.ai / g.total : 0;
  const ss = Object.values(sgg).filter((s) => (s.g[g.key]?.total ?? 0) >= 30).map((s) => ({ code: s.code, name: `${s.sido} ${s.name}`, total: s.g[g.key].total, ai: s.g[g.key].ai, share: s.g[g.key].ai / s.g[g.key].total }));
  ss.sort((a, b) => a.share - b.share || b.total - a.total);
  g.low = ss.slice(0, 10); g.high = ss.slice(-5).reverse();
  g.zeroSgg = ss.filter((s) => s.ai === 0).length; g.sggCount = ss.length;
  // AI 순위는 높은데 매장이 거의 없는 브랜드 (AI 말로는 유명, 현실엔 드묾)
  // 0곳은 이름이 달리 등록됐을 수 있어 빼고, 1~9곳만 (예: 성심당은 대전에만)
  g.ghost = g.brands.filter((b) => b.rank <= TOP && b.stores > 0 && b.stores < 10);
  g.grid = Object.values(grid[g.key] ?? {});
}
for (const d of Object.values(dong)) for (const [k, c] of Object.entries(d.g)) c.desert = c.total >= MIN && c.ai === 0;

// 4. 가장 가까운 AI 추천 매장까지 거리 (동 중심점에서, km). 0.1도 칸으로 나눠 가까운 칸부터 찾는다
const km = (a, b) => { const k = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180); return Math.hypot((a[0] - b[0]) * k * 111.32, (a[1] - b[1]) * 110.57); };
for (const g of G) {
  const idx = {}, C = 0.1;
  for (const p of aiPts[g.key] ?? []) (idx[`${Math.floor(p[0] / C)},${Math.floor(p[1] / C)}`] ??= []).push(p);
  for (const d of Object.values(dong)) {
    const c = d.g[g.key]; if (!c) continue;
    const at = [d.x / d.n, d.y / d.n], cx = Math.floor(at[0] / C), cy = Math.floor(at[1] / C); let best = Infinity;
    for (let r = 0; r < 25 && best > (r - 1) * 8; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      for (const p of idx[`${cx + i},${cy + j}`] ?? []) best = Math.min(best, km(at, p));
    }
    c.near = Number.isFinite(best) ? +best.toFixed(1) : null;
  }
  // 창업 빈자리: 그 업종 가게(수요)는 많은데 AI 추천 매장은 0곳인 동. 가게가 많고 AI 추천 매장이 먼 순서
  // (가장 가까운 AI 추천 매장이 2km 넘게 떨어진 곳만: 바로 옆 동에 있으면 빈자리가 아니다)
  g.open = Object.values(dong).filter((d) => d.g[g.key]?.ai === 0 && d.g[g.key].total >= 5 && (d.g[g.key].near ?? 99) >= 2)
    .map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, total: d.g[g.key].total, near: d.g[g.key].near }))
    .sort((a, b) => b.total - a.total || (b.near ?? 99) - (a.near ?? 99)).slice(0, 60);
  // 브랜드마다 놓치는 지역: 그 업종 가게가 많은 시군구인데 이 브랜드 매장은 0곳
  const big = Object.values(sgg).filter((x) => (x.g[g.key]?.total ?? 0) >= 40);
  for (const b of g.brands) b.miss = big.filter((x) => !b.sgg[x.code]).sort((p, q) => q.g[g.key].total - p.g[g.key].total).slice(0, 15).map((x) => ({ code: x.code, name: `${x.sido} ${x.name}`, total: x.g[g.key].total }));
  for (const b of g.brands) { b.sggN = Object.keys(b.sgg).length; b.bigN = big.length; b.bigHas = big.filter((x) => b.sgg[x.code]).length; delete b.sgg; }
}

const old = prev ? Object.fromEntries(prev.groups.map((g) => [g.key, g])) : {};
const out = {
  week: G[0].week, prevWeek: G[0].prevWeek, stores: stores, min: MIN, top: TOP,
  groups: G.map(({ brands, ...g }) => ({ ...g, brands: brands.slice(0, 30).map(({ aliases, ...b }) => b), was: old[g.key] && old[g.key].week !== g.week ? { week: old[g.key].week, share: old[g.key].share, deserts: old[g.key].deserts, top: old[g.key].brands.slice(0, TOP).map((b) => b.slug) } : old[g.key]?.was ?? null })),
  sgg: Object.values(sgg).sort((a, b) => a.code.localeCompare(b.code)),
  dong: Object.values(dong).sort((a, b) => a.code.localeCompare(b.code)),
};
for (const d of out.dong) { d.lon = +(d.x / d.n).toFixed(5); d.lat = +(d.y / d.n).toFixed(5); delete d.x; delete d.y; delete d.n; }
fs.writeFileSync('data/result.json', JSON.stringify(out));
fs.writeFileSync('data/points.json', JSON.stringify(points)); // 저장소에 올리지 않음(.gitignore), 빌드가 시군구·업종별로 나눔
for (const g of out.groups) console.log(`${g.name}: ${g.total}곳 중 AI 1~${TOP}위 ${g.ai}곳 (${(g.share * 100).toFixed(1)}%), 사막 동 ${g.deserts}/${g.dongs}, 0% 시군구 ${g.zeroSgg}/${g.sggCount}`);
