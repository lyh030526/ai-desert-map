// data/result.json → dist/ 정적 사이트 (패키지 없음)
//   SITE_URL=https://lyh030526.github.io/ai-desert-map node scripts/build.mjs
import fs from 'node:fs'; import crypto from 'node:crypto';
import { localIndex, localPage, home, groupPage, regionPage, checkPage, aboutPage, openIndex, openPage, brandPage, brandList, weekPage, gapPage, qIndex, qPage, comparePage, agePage, sidoPage, trendPage, vsPage, quizPage, listPage, meta, head, foot, esc } from '../src/render.mjs';
import { aliasesOf, norm } from '../src/brand.mjs';
import { Canvas, projector } from './png.mjs';

const d = JSON.parse(fs.readFileSync('data/result.json'));
d.error = fs.existsSync('data/raw/last-error.txt');
const site = (process.env.SITE_URL || 'http://localhost:4173').replace(/\/$/, ''), base = new URL(site).pathname.replace(/\/$/, '');
const href = (kind, arg = '', q = '') => {
  const p = { home: '/', g: `/g/${arg}/`, r: `/r/${arg}/`, check: '/check/', about: '/about/', img: `/img/${arg}`, open: arg ? `/open/${arg}/` : '/open/', week: '/week/', gap: '/gap/', q: arg ? `/q/${arg}/` : '/q/', compare: '/compare/', age: '/age/', sido: '/sido/', trend: '/trend/', vs: '/vs/', quiz: '/quiz/', list: '/list/', local: arg ? `/local/${arg}/` : '/local/', b: `/b/${encodeURIComponent(arg)}/` }[kind];
  return `${base}${p}${q ? `?${q}` : ''}`;
};
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/img', { recursive: true }); fs.mkdirSync('dist/data/r', { recursive: true });

// 1. 점 지도: 칸마다 가게 수만큼 크기, AI 추천 매장이 있으면 검정, 없으면 회색
const CELL = 0.03, W = 760;
// 땅 모양: 어느 업종이든 가게가 있는 칸을 옅은 회색으로 먼저 깐다
const land = new Set(d.groups.flatMap((g) => g.grid.map(([x, y]) => `${x},${y}`)));
const CITY = [['서울', 126.98, 37.57], ['인천', 126.62, 37.45, 1], ['강릉', 128.9, 37.75], ['청주', 127.49, 36.64], ['대전', 127.38, 36.35], ['전주', 127.15, 35.82], ['대구', 128.6, 35.87], ['광주', 126.85, 35.16, 1], ['울산', 129.31, 35.54], ['부산', 129.07, 35.18], ['제주', 126.53, 33.5]];
for (const g of d.groups) {
  const P = projector(W), c = new Canvas(W, P.h, '#ffffff'), max = Math.max(1, ...g.grid.map((x) => x[2]));
  const r = (t) => 2.4 + 6 * Math.sqrt(t / max);
  for (const k of land) { const [x, y] = k.split(',').map(Number), [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); c.dot(px, py, 3.2, '#eff1f3', 1); }
  g.labels = CITY.map(([n, lon, lat, l]) => { const [px, py] = P.xy(lon, lat); return { n, l, x: +(px / W * 100).toFixed(1), y: +(py / P.h * 100).toFixed(1) }; });
  for (const [x, y, t, a] of g.grid) if (!a) { const [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); c.dot(px, py, r(t), '#8e939a', 0.95); }
  for (const [x, y, t, a] of g.grid) if (a) { const [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); c.dot(px, py, r(t), '#111418', 1); }
  fs.writeFileSync(`dist/img/map-${g.key}.png`, c.png());
  // 어두운 판(첫 화면·업종 화면 큰 지도): 검은 바탕에 AI 추천은 흰 점(빛 번짐), 사막은 회색 점
  const k = new Canvas(W, P.h, '#111418');
  for (const q of land) { const [x, y] = q.split(',').map(Number), [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); k.dot(px, py, 3.2, '#232930', 1); }
  for (const [x, y, t, a] of g.grid) if (!a) { const [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); k.dot(px, py, r(t), '#727880', 0.95); }
  for (const [x, y, t, a] of g.grid) if (a) { const [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); k.dot(px, py, r(t) + 7, '#ffffff', 0.06); k.dot(px, py, r(t) + 3.5, '#ffffff', 0.14); }
  for (const [x, y, t, a] of g.grid) if (a) { const [px, py] = P.xy((x + 0.5) * CELL, (y + 0.5) * CELL); k.dot(px, py, r(t), '#ffffff', 1); }
  fs.writeFileSync(`dist/img/map-${g.key}-d.png`, k.png());
  // 확대해서 볼 때 쓰는 3배 큰 그림 (누를 때만 받는다)
  const Z = 3, z = new Canvas(W * Z, Math.round(P.h * Z), '#111418'), zr = (t) => 1.6 + 4.6 * Math.sqrt(t / max);
  const at = (x, y) => P.xy((x + 0.5) * CELL, (y + 0.5) * CELL).map((v) => v * Z);
  for (const q of land) { const [x, y] = q.split(',').map(Number), [px, py] = at(x, y); z.dot(px, py, 3.2 * Z * 0.75, '#232930', 1); }
  for (const [x, y, t, a] of g.grid) if (!a) { const [px, py] = at(x, y); z.dot(px, py, zr(t) * Z, '#727880', 0.95); }
  for (const [x, y, t, a] of g.grid) if (a) { const [px, py] = at(x, y); z.dot(px, py, zr(t) * Z + 12, '#ffffff', 0.08); }
  for (const [x, y, t, a] of g.grid) if (a) { const [px, py] = at(x, y); z.dot(px, py, zr(t) * Z, '#ffffff', 1); }
  fs.writeFileSync(`dist/img/map-${g.key}-z.png`, z.png());
  g.mapH = P.h;
  // AI 손님 흐름 지도: 동 중심점에서 AI가 보내는 매장까지 선을 긋는다. 흰 점 = 손님을 받는 매장(받는 주민이 많을수록 크게)
  const flow = (S, zr0, lw, la) => {
    const f = new Canvas(Math.round(W * S), Math.round(P.h * S), '#111418'), at = (lon, lat) => P.xy(lon, lat).map((v) => v * S);
    for (const q of land) { const [x, y] = q.split(',').map(Number), [px, py] = at((x + 0.5) * CELL, (y + 0.5) * CELL); f.dot(px, py, 3.2 * S * (S > 1 ? 0.75 : 1), '#1d2228', 1); }
    const hub = new Map(); let mx = 1;
    for (const x of d.dong) { const c = x.g[g.key]; if (!c?.to || x.lon == null || !x.pop || x.lon > 130.3) continue; const [a, b] = at(x.lon, x.lat), [e, h] = at(c.to[3], c.to[4]);
      if (c.to[2] !== x.code) f.line(a, b, e, h, '#c9ccd1', la, lw); const k = `${c.to[3]},${c.to[4]}`; const v = (hub.get(k) ?? 0) + x.pop; hub.set(k, v); mx = Math.max(mx, v); }
    for (const x of d.dong) { const c = x.g[g.key]; if (!c?.to || x.lon == null || !x.pop) continue; const [a, b] = at(x.lon, x.lat); f.dot(a, b, 0.9 * S, '#5b6068', 1); }
    for (const [k, v] of [...hub].sort((p, q) => p[1] - q[1])) { const [lon, lat] = k.split(',').map(Number), [a, b] = at(lon, lat), r = zr0 * S * (0.6 + 4.2 * Math.sqrt(v / mx)); f.dot(a, b, r + 2 * S, '#111418', 1); f.dot(a, b, r, '#ffffff', 1); }
    return f.png();
  };
  fs.writeFileSync(`dist/img/flow-${g.key}.png`, flow(1, 1, 0.55, 0.16));
  fs.writeFileSync(`dist/img/flow-${g.key}-z.png`, flow(3, 0.75, 0.9, 0.22));
}

// 1-2. 지역 질문(GenRank.com 지역 지수): "진주 미용실 추천해 줘"에 AI가 부른 동네 가게 (scripts/region.mjs가 만든 data/region.json)
const L = fs.existsSync('data/region.json') ? JSON.parse(fs.readFileSync('data/region.json')) : null;
if (L) {
  const dn = Object.fromEntries(d.dong.map((x) => [x.code, x]));
  const ent0 = (id) => (fs.existsSync(`data/raw/ent-${id}.json`) ? JSON.parse(fs.readFileSync(`data/raw/ent-${id}.json`)).entity : null);
  const tags = Object.fromEntries(d.groups.map((g) => [g.key, g.brands.filter((b) => b.rank <= d.top).flatMap((b) => aliasesOf({ name: b.name, ent: ent0(b.id) })).filter((a) => a.length >= 2)]));
  const T = { named: 0, matched: 0, local: 0, dongs: 0, none: 0, pop: 0, popNone: 0 };
  for (const r of Object.values(L.regions)) for (const [k, q] of Object.entries(r.q)) {
    const tg = tags[k] ?? [];
    q.shops = q.shops.map((s) => { const nm = norm(s[3] ?? s[0]), brand = tg.some((a) => (s[3] ? nm.startsWith(a) : a.length >= 3 && nm.includes(a))); return [s[0], s[1], s[2], s[4] ?? null, s[5] ?? null, s[6] ?? null, s[4] ? dn[s[4]]?.name ?? '' : '', brand ? 1 : 0]; });
    const ds = d.dong.filter((x) => r.codes.includes(x.sgg) && (x.g[k]?.total ?? 0) >= 3), hit = new Map();
    for (const s of q.shops) if (s[3]) hit.set(s[3], (hit.get(s[3]) ?? 0) + 1);
    const none = ds.filter((x) => !hit.has(x.code)).sort((a, b) => b.g[k].total - a.g[k].total);
    q.n = q.shops.length; q.m = q.shops.filter((s) => s[3]).length; q.local = q.shops.filter((s) => !s[7]).length;
    q.dongs = ds.length; q.none = none.length; q.noneTop = none.slice(0, 8).map((x) => [x.code, x.name, x.g[k].total]);
    q.top = [...hit].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, n]) => [c, dn[c]?.name ?? '', n]);
    if (r.level === 'sigungu') { T.named += q.n; T.matched += q.m; T.local += q.local; T.dongs += ds.length; T.none += none.length; }
  }
  L.total = T;
  // 한 동에 AI가 부른 가게가 가장 몰린 예 (위치를 찾은 가게 8곳 이상)
  L.piles = Object.values(L.regions).filter((r) => r.level === 'sigungu').flatMap((r) => Object.entries(r.q).map(([k, q]) => ({ slug: r.slug, name: r.name, key: k, m: q.m, top: q.top[0], share: q.m ? (q.top[0]?.[2] ?? 0) / q.m : 0 }))).filter((x) => x.m >= 8 && x.top).sort((a, b) => b.share - a.share || b.m - a.m).slice(0, 8);
  d.local = L;
}

// 2. 페이지
const css = fs.readFileSync('src/style.css', 'utf8');
const VER = crypto.createHash('sha1').update(css + fs.readFileSync('src/app.js') + fs.readFileSync('src/render.mjs') + fs.readFileSync('src/brand.mjs')).digest('hex').slice(0, 8);
// 카카오 지도 키는 HTML에 넣지 않는다: 지도를 그릴 때만 map.json에서 읽는다 (사이트 주소로 묶인 브라우저용 키). HTML에는 "지도 있음" 표시만
const KAKAO = (process.env.KAKAO_JS_KEY || '').trim(), HAS_MAP = /^[0-9a-f]{32}$/i.test(KAKAO);
const paths = [];
const doc = ({ title, desc }, path, body, here, og = 'og-home.png') => `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(site + path)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="AI 추천 사막 지도"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(site + path)}"><meta property="og:image" content="${esc(`${site}/img/${og}`)}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#111418"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Ccircle cx='5' cy='8' r='3' fill='%23a4a8ae'/%3E%3Ccircle cx='11' cy='8' r='3' fill='%23111418'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap">
<link rel="stylesheet" href="${base}/style.css?v=${VER}"><meta name="data" content="${base}/data/">${HAS_MAP ? '<meta name="map" content="on">' : ''}</head>
<body>${head(href, here)}${body}${foot(d, href)}<script type="module" src="${base}/app.js?v=${VER}"></script></body></html>`;
const ogOf = (k) => (fs.existsSync(`public/og/p-${k}.png`) ? `og-p-${k}.png` : 'og-home.png');
const out = (path, html) => { fs.mkdirSync(`dist${path}`, { recursive: true }); fs.writeFileSync(`dist${path}index.html`, html); paths.push(path); };

out('/', doc(meta('home', d), '/', home(d, href), 'home'));
for (const g of d.groups) out(`/g/${g.key}/`, doc(meta('g', d, g), `/g/${g.key}/`, groupPage(d, g, href), '', fs.existsSync(`public/og/g-${g.key}.png`) ? `og-g-${g.key}.png` : 'og-home.png'));
for (const s of d.sgg) out(`/r/${s.code}/`, doc(meta('r', d, s), `/r/${s.code}/`, regionPage(d, s, href)));
out('/check/', doc(meta('check', d), '/check/', checkPage(d, href), 'check', ogOf('check')));
out('/open/', doc(meta('open', d), '/open/', openIndex(d, href), 'open', ogOf('open')));
for (const g of d.groups) if (g.open.length) out(`/open/${g.key}/`, doc(meta('open', d, g), `/open/${g.key}/`, openPage(d, g, href), 'open', fs.existsSync(`public/og/g-${g.key}.png`) ? `og-g-${g.key}.png` : 'og-home.png'));
for (const { b, g } of brandList(d)) out(`/b/${b.slug}/`, doc(meta('b', d, { b, g }), `/b/${encodeURIComponent(b.slug)}/`, brandPage(d, g, b, href)));
out('/week/', doc(meta('week', d), '/week/', weekPage(d, href), '', ogOf('week')));
out('/gap/', doc(meta('gap', d), '/gap/', gapPage(d, href), '', ogOf('gap')));
out('/q/', doc(meta('q', d), '/q/', qIndex(d, href), '', ogOf('q')));
for (const g of d.groups) if (g.questions?.length) out(`/q/${g.key}/`, doc(meta('q', d, g), `/q/${g.key}/`, qPage(d, g, href)));
for (const [k, f] of [['age', agePage], ['sido', sidoPage], ['trend', trendPage], ['vs', vsPage], ['quiz', quizPage], ['list', listPage]]) out(`/${k}/`, doc(meta(k, d), `/${k}/`, f(d, href), '', ogOf(k)));
// 브랜드 대결용: 브랜드마다 시·군·구별 매장 수
fs.writeFileSync('dist/data/brands.json', JSON.stringify({ top: d.top, sgg: Object.fromEntries(d.sgg.map((x) => [x.code, `${x.sido.replace(/특별자치시|특별자치도|특별시|광역시|통합특별시/, '').replace(/^(경상|전라|충청)(남|북)도$/, (m, a, b) => ({ 경상: '경', 전라: '전', 충청: '충' }[a] + b)).replace(/도$/, '')} ${x.name}`])), brands: d.groups.flatMap((g) => g.brands.filter((b) => b.stores > 0).map((b) => ({ slug: b.slug, name: b.name, word: g.word, rank: b.rank, stores: b.stores, inc: b.inc ?? null, sgg: Object.fromEntries(d.sgg.filter((x) => x.g[g.key]?.b?.[b.slug]).map((x) => [x.code, x.g[g.key].b[b.slug]])) }))).filter((b, i, a) => a.findIndex((x) => x.slug === b.slug) === i) }));
out('/compare/', doc(meta('compare', d), '/compare/', comparePage(d, href), '', ogOf('compare')));
if (L) {
  out('/local/', doc(meta('local', d), '/local/', localIndex(d, href), 'local', ogOf('local')));
  for (const r of Object.values(L.regions)) out(`/local/${r.slug}/`, doc(meta('localr', d, r), `/local/${r.slug}/`, localPage(d, r, href), 'local', ogOf('local')));
  // 진단 화면용: 업종마다 {시군구코드: 지역}, 지역마다 AI가 부른 가게 [이름, 이번 주 부른 AI 수, 4주 언급, 동코드, 경도, 위도, 동 이름, 브랜드 여부]
  fs.mkdirSync('dist/data/region', { recursive: true });
  for (const g of d.groups) {
    const rs = Object.values(L.regions).filter((r) => r.q[g.key]).sort((a, b) => (a.level === 'sido' ? 0 : 1) - (b.level === 'sido' ? 0 : 1));
    if (!rs.length) continue;
    const sgg = {}; for (const r of rs) for (const c of r.codes) sgg[c] = r.slug;
    fs.writeFileSync(`dist/data/region/${g.key}.json`, JSON.stringify({ week: L.week, sgg, r: Object.fromEntries(rs.map((r) => { const q = r.q[g.key]; return [r.slug, { name: r.name, text: q.text, q: q.slug, models: q.models, n: q.n, m: q.m, local: q.local, dongs: q.dongs, none: q.none, shops: q.shops.slice(0, 80) }]; })) }));
  }
}
out('/about/', doc(meta('about', d), '/about/', aboutPage(d, href), '', ogOf('about')));
fs.writeFileSync('dist/404.html', doc({ title: '페이지를 찾을 수 없어요 | AI 추천 사막 지도', desc: '주소가 바뀌었거나 없는 페이지예요.' }, '/404.html', `<main class="nf"><p class="big404">404</p><h1>페이지를 <em>찾을 수 없어요</em></h1><p class="lead">주소가 바뀌었거나 없는 동네예요. 아래에서 다시 찾아 주세요.</p><p class="ctas"><a class="cta" href="${esc(href('home'))}">첫 화면</a><a class="cta ghost" href="${esc(href('check'))}">AI 진단</a></p></main>`).replace('<meta name="description"', '<meta name="robots" content="noindex"><meta name="description"'));

// 3. 브라우저가 쓰는 작은 데이터: 동네 이름 목록, 시군구마다 동 데이터, 업종과 브랜드 이름표
const places = [...d.sgg.map((s) => [s.name, s.sido, s.code, '']), ...d.dong.map((x) => { const s = d.sgg.find((y) => y.code === x.sgg); return [x.name, `${s?.sido ?? ''} ${s?.name ?? ''}`, x.sgg, x.code, x.lon, x.lat]; })];
fs.writeFileSync('dist/data/places.json', JSON.stringify(places));
for (const s of d.sgg) fs.writeFileSync(`dist/data/r/${s.code}.json`, JSON.stringify({ code: s.code, name: s.name, sido: s.sido, g: s.g, dong: d.dong.filter((x) => x.sgg === s.code) }));
// 가게 핀: 시군구·업종마다 한 파일 [상호, 경도, 위도, 브랜드 순위(0=브랜드 아님), 행정동코드]
if (fs.existsSync('data/points.json')) {
  fs.mkdirSync('dist/data/p', { recursive: true });
  for (const [sc, gs] of Object.entries(JSON.parse(fs.readFileSync('data/points.json')))) for (const [k, list] of Object.entries(gs)) fs.writeFileSync(`dist/data/p/${sc}-${k}.json`, JSON.stringify(list));
}
// 간판 계산기: 업종마다 [동코드, 경도, 위도, 주민, 가장 가까운 AI 추천 매장 km, 동 이름]
fs.mkdirSync('dist/data/sim', { recursive: true });
for (const g of d.groups) fs.writeFileSync(`dist/data/sim/${g.key}.json`, JSON.stringify(d.dong.filter((x) => x.pop && x.g[g.key] && x.lon != null).map((x) => [x.code, x.lon, x.lat, x.pop, x.g[g.key].near, x.name])));
if (HAS_MAP) fs.writeFileSync('dist/data/map.json', JSON.stringify({ kakao: KAKAO }));
const raw = (id) => (fs.existsSync(`data/raw/ent-${id}.json`) ? JSON.parse(fs.readFileSync(`data/raw/ent-${id}.json`)).entity : null);
fs.writeFileSync('dist/data/groups.json', JSON.stringify({ week: d.week, top: d.top, groups: d.groups.map((g) => ({ key: g.key, name: g.name, word: g.word, ask: g.ask, cat: g.cat, catName: g.catName, share: g.share, per10k: g.per10k ?? null,
  brands: g.brands.map((b) => ({ slug: b.slug, name: b.name, rank: b.rank, gRank: b.gRank, inc: b.inc ?? null, stores: b.stores, tags: aliasesOf({ name: b.name, ent: raw(b.id) }) })) })) }));

// 4. 정적 파일
fs.writeFileSync('dist/style.css', css);
fs.writeFileSync('dist/app.js', fs.readFileSync('src/app.js', 'utf8').replace(/from '\.\/(render|brand)\.mjs'/g, (m, n) => `from './${n}.mjs?v=${VER}'`));
for (const f of ['render.mjs', 'brand.mjs']) fs.copyFileSync(`src/${f}`, `dist/${f}`);
if (fs.existsSync('public/og')) for (const f of fs.readdirSync('public/og')) fs.copyFileSync(`public/og/${f}`, `dist/img/og-${f}`);
if (!fs.existsSync('dist/img/og-home.png')) fs.copyFileSync('dist/img/map-gym.png', 'dist/img/og-home.png');
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${esc(site + encodeURI(p))}</loc><lastmod>${d.week ?? ''}</lastmod></url>`).join('')}</urlset>\n`);
fs.writeFileSync('dist/.nojekyll', '');
console.log(`dist/ ${paths.length}쪽`);
