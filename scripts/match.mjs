// 상가정보(data/stores.tsv.gz) × GenRank.com 순위(data/raw) → data/result.json
// 가게 하나하나를 "AI가 추천하는 브랜드(분야 1~10위)의 매장인가"로 나누고, 전국·시군구·행정동으로 센다.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { GROUPS, TOP } from '../src/groups.mjs';
import { norm, aliasesOf, isStoreBrand } from '../src/brand.mjs';

const RAW = 'data/raw', read = (n) => (fs.existsSync(`${RAW}/${n}.json`) ? JSON.parse(fs.readFileSync(`${RAW}/${n}.json`)) : null);
const stores = JSON.parse(fs.readFileSync('data/stores.json'));
const prev = fs.existsSync('data/result.json') ? JSON.parse(fs.readFileSync('data/result.json')) : null;

// 브랜드 홈페이지의 AI 준비도(GenRank가 읽은 robots.txt·llms.txt·사이트맵): AI 검색 로봇을 막았나
const AI_BOTS = ['gptbot', 'chatgpt-user', 'oai-searchbot', 'claudebot', 'claude-user', 'claude-searchbot', 'google-extended', 'perplexitybot', 'perplexity-user', 'yeti', 'daum', 'ccbot', 'meta-externalagent', 'bytespider', 'amazonbot', 'applebot-extended'];
const siteOf = (e) => { const s = e?.site, r = s?.reading; if (!r) return null; const c = r.crawlers ?? {}; return { host: s.host, status: r.status, blocked: AI_BOTS.filter((k) => c[k] && c[k] !== 'open'), llms: !!r.llms_txt, sitemap: !!r.sitemap, cited: s.cited_answers ?? 0 }; };
// 1. 업종마다 AI 순위와 맞춤 이름표
const G = GROUPS.map((g) => {
  const r = read(`rank-${g.cat}`) ?? { rankings: [] };
  const list = (r.rankings ?? []).map((x) => ({ ...x, ent: read(`ent-${x.id}`)?.entity ?? null, q: read(`ent-${x.id}`)?.questions ?? [] }))
    .filter((x) => isStoreBrand(x));
  const brands = list.map((x, i) => ({ id: x.id, slug: x.slug, name: x.name.replace(/\s*\((?:[^)]*(?:브랜드|프랜차이즈|체인)[^)]*)\)\s*/g, '').trim(), rank: i + 1, gRank: x.rank, prev: x.previous_rank ?? null, aliases: aliasesOf(x), site: siteOf(x.ent), inc: x.ent?.score_summary?.inclusion_rate_4w ?? null, stores: 0, sido: {}, sgg: {} }));
  const q = list.flatMap((x) => x.q).find((x) => x.status === 'active') ?? null;
  // AI가 실제로 받은 질문: 브랜드 자료에 적힌 질문마다 어느 브랜드가 얼마나 자주 나왔나 (4주)
  const qs = {};
  list.forEach((x, i) => { for (const y of x.q) { if (y.status !== 'active' || y.inclusion_rate_4w == null) continue; const Q = (qs[y.slug] ??= { slug: y.slug, text: y.text, brands: [] }); Q.brands.push({ slug: x.slug, name: x.name.replace(/\s*\([^)]*\)\s*/g, '').trim(), rank: i + 1, rate: +y.inclusion_rate_4w.toFixed(3), models: (y.models ?? []).map((m) => [m.model_id.split('/').pop(), m.trials, m.mentions]) }); } });
  const questions = Object.values(qs).map((Q) => ({ ...Q, brands: Q.brands.sort((a, b) => b.rate - a.rate).slice(0, 8) })).sort((a, b) => b.brands.length - a.brands.length || b.brands[0].rate - a.brands[0].rate).slice(0, 8);
  return { ...g, catName: r.category?.name_ko ?? g.name, week: r.week_start ?? null, prevWeek: r.previous_week ?? null, brands, questions, question: q && { slug: q.slug, text: q.text },
    total: 0, ai: 0, any: 0 };
});
const byKey = Object.fromEntries(G.map((g) => [g.key, g]));
// 지난주 1~10위(GenRank 지난 순위 기준): 이번 주와 사막이 어떻게 달라졌는지 같은 가게로 다시 센다
for (const g of G) { const was = g.brands.filter((b) => b.prev != null).sort((a, b) => a.prev - b.prev).slice(0, TOP); for (const b of was) b.wasTop = true; }
// 이름표 → 브랜드 (긴 이름표부터 맞춰 "메가엠지씨커피"가 "메가"보다 먼저)
const tags = Object.fromEntries(G.map((g) => [g.key, g.brands.flatMap((b) => b.aliases.map((a) => [a, b])).sort((a, b) => b[0].length - a[0].length)]));
const which = (key, name) => { const s = norm(name); for (const [a, b] of tags[key]) if (s.startsWith(a)) return b; return null; };

// 2. 가게를 센다
const unk = {}, aiPts = {}, points = {}, sgg = {}, dong = {}, CELL = 0.03, grid = {};
const rows = zlib.gunzipSync(fs.readFileSync('data/stores.tsv.gz')).toString('utf8').split('\n').slice(1);
for (const line of rows) {
  if (!line) continue;
  const [name, key, sido, sCode, sName, dCode, dName, lon, lat] = line.split('\t');
  const g = byKey[key]; if (!g) continue;
  const b = which(key, name), top = b && b.rank <= TOP, wtop = b?.wasTop;
  g.total++; if (top) g.ai++; if (b) { g.any++; b.stores++; b.sido[sido] = (b.sido[sido] ?? 0) + 1; b.sgg[sCode] = (b.sgg[sCode] ?? 0) + 1; }
  if (top) (aiPts[key] ??= []).push([Number(lon), Number(lat), name, b.slug, dCode]);
  if (!b) { const w = norm(name.split(/\s+/)[0] ?? ''); if (w.length >= 2) { const u = (unk[key] ??= {}); u[w] = (u[w] ?? 0) + 1; } }
  const S = (sgg[sCode] ??= { code: sCode, sido, name: sName, g: {} }), D = (dong[dCode] ??= { code: dCode, sgg: sCode, name: dName, g: {}, x: 0, y: 0, n: 0 });
  D.x += Number(lon); D.y += Number(lat); D.n++; // 동 중심점: 가게 좌표 평균 ("내 위치로 찾기"에 씀)
  // 가게 하나하나 (카카오 지도 핀). 브랜드 매장이면 브랜드 순위, 아니면 0
  ((points[sCode] ??= {})[key] ??= []).push([name, Number(lon), Number(lat), b ? b.rank : 0, dCode]);
  for (const X of [S, D]) { const c = (X.g[key] ??= { total: 0, ai: 0, any: 0, b: {} }); c.total++; if (top) c.ai++; if (wtop) c.wai = (c.wai ?? 0) + 1; if (b) { c.any++; c.b[b.slug] = (c.b[b.slug] ?? 0) + 1; } }
  const cx = Math.floor(Number(lon) / CELL), cy = Math.floor(Number(lat) / CELL), gk = (grid[key] ??= {}), cell = (gk[`${cx},${cy}`] ??= [cx, cy, 0, 0]);
  cell[2]++; if (top) cell[3]++;
}

// 3. 사막: 그 업종 가게가 MIN곳 이상 있는데 AI 추천 브랜드는 한 곳도 없는 행정동
const MIN = 3;
// 업종을 뜻하는 흔한 낱말 (상호 첫 낱말이 이것뿐이면 브랜드가 아니다)
const GENERIC_WORDS = /^(카페|커피|cafe|coffee|베이커리|제과|빵집|헬스|헬스장|피트니스|fitness|gym|짐|헤어|hair|미용실|미용|헤어샵|헤어살롱|살롱|세탁|세탁소|크리닝|클리닝|치킨|피자|버거|분식|김밥|마라탕|마라|독서실|스터디카페|스터디|학원|수학|영어|교습소|공부방|네일|nail|네일샵|네일아트|세차|세차장|손세차|자동차|스시|초밥|일식|돈까스|돈가스|라멘|우동|횟집|회|경양식|레스토랑|파스타|스테이크|양식|주식회사|유한회사|더|the|뉴|new|신|명품|본점|1호점|2호점|우리|행복한|좋은|맛있는|원조|진|서울|부산|대구|인천|광주|대전|울산|제주)$/;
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
    const at = [d.x / d.n, d.y / d.n], cx = Math.floor(at[0] / C), cy = Math.floor(at[1] / C); let best = Infinity, bp = null;
    for (let r = 0; r < 25 && best > (r - 1) * 8; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      for (const p of idx[`${cx + i},${cy + j}`] ?? []) { const k2 = km(at, p); if (k2 < best) { best = k2; bp = p; } }
    }
    c.near = Number.isFinite(best) ? +best.toFixed(1) : null;
    // AI가 이 동네 손님을 보내는 곳: 가장 가까운 AI 추천 매장 [상호, 브랜드, 행정동코드, 경도, 위도]
    c.to = bp ? [bp[2], bp[3], bp[4], +bp[0].toFixed(5), +bp[1].toFixed(5)] : null;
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

// 4-2. 주민등록 인구(행정동): 1만 명당 AI 추천 매장, AI 추천 사막에 사는 사람
const POP = fs.existsSync('data/pop.json') ? JSON.parse(fs.readFileSync('data/pop.json')) : null;
if (POP) {
  for (const d of Object.values(dong)) { const p = POP.dong[d.code]; d.pop = p?.[0] ?? null; d.young = p?.[1] ?? null; d.old = p?.[2] ?? null; }
  const allPop = Object.values(POP.dong).reduce((a, n) => a + n[0], 0), allYoung = Object.values(POP.dong).reduce((a, n) => a + n[1], 0), allOld = Object.values(POP.dong).reduce((a, n) => a + n[2], 0);
  for (const g of G) {
    const ds = Object.values(dong).filter((d) => d.pop && d.g[g.key]);
    g.per10k = +(g.ai / allPop * 1e4).toFixed(2);
    g.desertPop = ds.filter((d) => d.g[g.key].desert).reduce((a, d) => a + d.pop, 0);
    g.noAiPop = Object.values(dong).filter((d) => d.pop && !(d.g[g.key]?.ai)).reduce((a, d) => a + d.pop, 0); // 동네 안에 AI 추천 매장이 없는 곳에 사는 사람
    g.allPop = allPop;
    // 나이대: 20~39세와 65세 이상 중 AI 추천 사막 동네에 사는 비율, 청년이 많은데 사막인 동네
    const dz = ds.filter((d) => d.g[g.key].desert);
    g.age = { young: [dz.reduce((a, d) => a + (d.young ?? 0), 0), allYoung], old: [dz.reduce((a, d) => a + (d.old ?? 0), 0), allOld] };
    // 10살 단위: 나이대마다 [사막 동네에 사는 사람, 전체], 그 나이대가 많은데 사막인 동네 5곳
    g.bands = (POP.cols ?? []).slice(3).map((label, j) => { const i = j + 3, all = Object.values(POP.dong).reduce((a, n) => a + (n[i] ?? 0), 0); const v = (d) => POP.dong[d.code]?.[i] ?? 0;
      return { label, n: [dz.reduce((a, d) => a + v(d), 0), all], top: dz.filter((d) => v(d)).sort((x, y) => v(y) - v(x)).slice(0, 5).map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, n: v(d), total: d.g[g.key].total })) }; });
    g.youngDesert = dz.filter((d) => d.young).sort((a, b) => b.young - a.young).slice(0, 5).map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, young: d.young, pop: d.pop, total: d.g[g.key].total }));
    g.oldDesert = dz.filter((d) => d.old).sort((a, b) => b.old - a.old).slice(0, 5).map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, old: d.old, pop: d.pop, total: d.g[g.key].total }));
    // AI가 보내는 길: 동네 안에 AI 추천 매장이 없어 동네 밖으로 보내지는 주민, 주민 1명이 AI 추천 매장까지 가는 평균 거리, 가장 멀리 보내는 동네
    const live = Object.values(dong).filter((d) => d.pop && d.g[g.key]?.to);
    g.outPop = live.filter((d) => d.g[g.key].to[2] !== d.code).reduce((a, d) => a + d.pop, 0);
    g.livePop = live.reduce((a, d) => a + d.pop, 0);
    g.avgKm = +(live.reduce((a, d) => a + d.pop * d.g[g.key].near, 0) / (g.livePop || 1)).toFixed(1);
    g.far = live.filter((d) => d.g[g.key].total >= MIN).sort((a, b) => b.g[g.key].near - a.g[g.key].near).slice(0, 10).map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, pop: d.pop, total: d.g[g.key].total, near: d.g[g.key].near, to: d.g[g.key].to, toName: dong[d.g[g.key].to[2]]?.name ?? '', toSgg: dong[d.g[g.key].to[2]]?.sgg ?? '' }));
    // AI가 손님을 몰아주는 매장: 여러 동네 손님이 같은 매장으로 보내지는 곳 (주민 수 순)
    const hub = new Map();
    for (const d of live) { const t = d.g[g.key].to, k = `${t[0]}|${t[3]}|${t[4]}`; const h = hub.get(k) ?? { to: t, dongs: 0, pop: 0, outDongs: 0, maxKm: 0, toName: dong[t[2]]?.name ?? '', toSgg: dong[t[2]]?.sgg ?? '' }; h.dongs++; h.pop += d.pop; if (t[2] !== d.code) h.outDongs++; h.maxKm = Math.max(h.maxKm, d.g[g.key].near); hub.set(k, h); }
    g.hubN = hub.size; g.routed = live.length;
    g.hubs = [...hub.values()].sort((a, b) => b.pop - a.pop).slice(0, 10).map((h) => ({ ...h, maxKm: +h.maxKm.toFixed(1) }));
    const hs = [...hub.values()].sort((a, b) => b.pop - a.pop); let acc = 0, k50 = 0; for (const h of hs) { acc += h.pop; k50++; if (acc >= g.livePop / 2) break; }
    g.half = k50; // 주민 절반을 받는 매장 수
    // 가게 내기 좋은 자리: 동 중심점에 AI 1~10위 간판 매장을 하나 낸다고 보고, 반경 SR km 안에서
    // 지금 AI가 보내는 매장보다 이 자리가 가까워지는 동의 주민을 더한다 (브라우저 계산기와 같은 셈)
    const SR = 3, cell = 0.05, bucket = new Map(), kk = (a, b) => `${Math.floor(a / cell)},${Math.floor(b / cell)}`;
    const pts = live.filter((d) => d.n).map((d) => Object.assign(Object.create(d), { lon: d.x / d.n, lat: d.y / d.n }));
    for (const d of pts) { const k = kk(d.lon, d.lat); if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push(d); }
    const km = (a, b) => { const c = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180); return Math.hypot((a.lon - b.lon) * c * 111.32, (a.lat - b.lat) * 110.57); };
    const spots = [];
    for (const s of pts) {
      if ((s.g[g.key].total ?? 0) < 1) continue; // 그 업종 가게가 있는 동네에만 (상권이 있는 곳)
      let pop = 0, n = 0, before = 0; const bx = Math.floor(s.lon / cell), by = Math.floor(s.lat / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of bucket.get(`${bx + i},${by + j}`) ?? []) {
        const k = km(s, d), near = d.g[g.key].near; if (k <= SR && (near == null || k < near - 0.05)) { pop += d.pop; n++; before += d.pop * (near ?? 0); }
      }
      if (pop) spots.push({ code: s.code, sgg: s.sgg, name: s.name, lon: +s.lon.toFixed(5), lat: +s.lat.toFixed(5), pop, dongs: n, before: +(before / pop).toFixed(1), total: s.g[g.key].total, to: s.g[g.key].to });
    }
    spots.sort((a, b) => b.pop - a.pop);
    // 같은 동네 근처가 줄줄이 나오지 않게: 앞에 고른 자리와 3km 넘게 떨어진 곳만
    g.spots = []; for (const s of spots) { if (g.spots.every((t) => km(s, t) > SR)) g.spots.push(s); if (g.spots.length >= 10) break; }
    g.crowd = ds.filter((d) => d.g[g.key].ai === 0 && d.g[g.key].total >= MIN).sort((a, b) => b.pop - a.pop).slice(0, 10).map((d) => ({ code: d.code, sgg: d.sgg, name: d.name, pop: d.pop, total: d.g[g.key].total, near: d.g[g.key].near }));
  }
}

// 5. 이번 주 변동: 1~10위에 새로 든·빠진 브랜드, 그 때문에 새로 생기거나 사라진 사막 동네
for (const g of G) {
  const now = new Set(g.brands.filter((b) => b.rank <= TOP).map((b) => b.slug)), was = new Set(g.brands.filter((b) => b.wasTop).map((b) => b.slug));
  const pick = (b) => ({ slug: b.slug, name: b.name, rank: b.rank, gRank: b.gRank, prev: b.prev, stores: b.stores });
  const ds = Object.values(dong).filter((d) => (d.g[g.key]?.total ?? 0) >= MIN);
  g.change = { in: g.brands.filter((b) => now.has(b.slug) && !was.has(b.slug)).map(pick), out: g.brands.filter((b) => was.has(b.slug) && !now.has(b.slug)).map(pick),
    up: g.brands.filter((b) => b.rank <= TOP && b.wasTop && b.prev != null && b.prev > b.gRank).map(pick).sort((a, b) => (b.prev - b.gRank) - (a.prev - a.gRank)).slice(0, 5),
    down: g.brands.filter((b) => b.rank <= TOP && b.wasTop && b.prev != null && b.prev < b.gRank).map(pick).sort((a, b) => (b.gRank - b.prev) - (a.gRank - a.prev)).slice(0, 5),
    newDesert: ds.filter((d) => d.g[g.key].ai === 0 && (d.g[g.key].wai ?? 0) > 0).length, goneDesert: ds.filter((d) => d.g[g.key].ai > 0 && !(d.g[g.key].wai ?? 0)).length };
  // 6. AI가 모르는 큰 이름: 브랜드로 안 잡힌 가게의 첫 낱말 중 많이 쓰인 것 (AI 순위 100위 안에 없음)
  const skip = new Set([...g.subs.map(norm), norm(g.word), norm(g.name)]);
  g.unknown = Object.entries(unk[g.key] ?? {}).filter(([w, n]) => n >= 20 && !skip.has(w) && !GENERIC_WORDS.test(w) && !/(세탁소|세탁|세차장|업소명없음|개인과외|기타교육기관|교습소)$/.test(w) && !g.brands.some((b) => b.aliases.some((a) => a.length >= 3 && (w.startsWith(a.slice(0, 3)) && Math.abs(w.length - a.length) <= 1)))).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, n]) => ({ word: w, stores: n }));
  g.quiet = g.brands.filter((b) => b.rank > TOP && b.stores >= 20).sort((a, b) => b.stores - a.stores).slice(0, 6).map(pick);
}
for (const d of Object.values(dong)) for (const c of Object.values(d.g)) delete c.wai;
for (const s2 of Object.values(sgg)) for (const c of Object.values(s2.g)) delete c.wai;
// 7. AI마다 다른 답: 질문 기록을 모델별로 모아 브랜드 언급률(4주)
for (const g of G) {
  const m = {};
  for (const Q of g.questions) for (const b of Q.brands) for (const [id, t, n] of b.models ?? []) { const x = ((m[id] ??= {})[b.slug] ??= { slug: b.slug, name: b.name, rank: b.rank, t: 0, n: 0 }); x.t += t; x.n += n; }
  g.byModel = Object.entries(m).map(([id, bs]) => ({ id, brands: Object.values(bs).filter((b) => b.t).map((b) => ({ slug: b.slug, name: b.name, rank: b.rank, rate: +(b.n / b.t).toFixed(3) })).sort((a, b) => b.rate - a.rate).slice(0, 5) })).sort((a, b) => a.id.localeCompare(b.id));
}
// 8. 시·도 순위: 주민 1만 명당 AI 추천 매장
let sido = null;
if (POP) {
  const S = {};
  for (const d of Object.values(dong)) { const s2 = sgg[d.sgg]; if (!s2 || !d.pop) continue; (S[s2.sido] ??= { name: s2.sido, pop: 0, g: {} }).pop += d.pop; }
  for (const s2 of Object.values(sgg)) { const x = S[s2.sido]; if (!x) continue; for (const [k, c] of Object.entries(s2.g)) { const y = (x.g[k] ??= { ai: 0, total: 0 }); y.ai += c.ai; y.total += c.total; } }
  sido = Object.values(S).map((x) => { const ai = Object.values(x.g).reduce((a, c) => a + c.ai, 0), total = Object.values(x.g).reduce((a, c) => a + c.total, 0); return { ...x, ai, total, per10k: +(ai / x.pop * 1e4).toFixed(2) }; }).sort((a, b) => b.per10k - a.per10k);
}
// 9. 주간 기록: 매주 한 줄씩 쌓는다 (data/history.json). 처음엔 지난주 사막 수를 이번 주 변동으로 되짚어 넣는다
const HIST = fs.existsSync('data/history.json') ? JSON.parse(fs.readFileSync('data/history.json')) : [];
const row = (week, f) => ({ week, g: Object.fromEntries(G.map((g) => [g.key, f(g)])) });
if (!HIST.length && G[0].prevWeek) HIST.push(row(G[0].prevWeek, (g) => ({ deserts: g.deserts - g.change.newDesert + g.change.goneDesert, ai: null, top: g.brands.filter((b) => b.wasTop).sort((a, b) => a.prev - b.prev).slice(0, 3).map((b) => b.name) })));
const nowRow = row(G[0].week, (g) => ({ deserts: g.deserts, ai: g.ai, top: g.brands.slice(0, 3).map((b) => b.name) }));
const hi = HIST.findIndex((h) => h.week === nowRow.week); if (hi >= 0) HIST[hi] = nowRow; else HIST.push(nowRow);
HIST.sort((a, b) => a.week.localeCompare(b.week));
fs.writeFileSync('data/history.json', JSON.stringify(HIST));

const old = prev ? Object.fromEntries(prev.groups.map((g) => [g.key, g])) : {};
const out = {
  week: G[0].week, prevWeek: G[0].prevWeek, stores: stores, pop: POP && { month: POP.month, source: POP.source, url: POP.url }, min: MIN, top: TOP, sido, history: HIST,
  groups: G.map(({ brands, ...g }) => ({ ...g, brands: brands.slice(0, 30).map(({ aliases, ...b }) => b), was: old[g.key] && old[g.key].week !== g.week ? { week: old[g.key].week, share: old[g.key].share, deserts: old[g.key].deserts, top: old[g.key].brands.slice(0, TOP).map((b) => b.slug) } : old[g.key]?.was ?? null })),
  sgg: Object.values(sgg).sort((a, b) => a.code.localeCompare(b.code)),
  dong: Object.values(dong).sort((a, b) => a.code.localeCompare(b.code)),
};
for (const d of out.dong) { d.lon = +(d.x / d.n).toFixed(5); d.lat = +(d.y / d.n).toFixed(5); delete d.x; delete d.y; delete d.n; }
fs.writeFileSync('data/result.json', JSON.stringify(out));
fs.writeFileSync('data/points.json', JSON.stringify(points)); // 저장소에 올리지 않음(.gitignore), 빌드가 시군구·업종별로 나눔
for (const g of out.groups) console.log(`${g.name}: ${g.total}곳 중 AI 1~${TOP}위 ${g.ai}곳 (${(g.share * 100).toFixed(1)}%), 사막 동 ${g.deserts}/${g.dongs}, 0% 시군구 ${g.zeroSgg}/${g.sggCount}`);
