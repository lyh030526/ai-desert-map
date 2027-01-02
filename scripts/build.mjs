// data/ → dist/ : 첫 화면, 두 동네 짝 페이지, 질문 페이지를 정적 HTML로 만든다 (설치할 패키지 없음)
//   SITE_URL=https://lyh030526.github.io/sixpick node scripts/build.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pageOf, shopPath as shopAt, call, fate, weekly, reply, backing, AI as AI_NAME, CAT, CAT_NAME, NAMED, USUAL, ahead, apart, news, trend, repay, field, seal, choose, inside, note, km, votes as bits, proof, pin, esc, josa, minText, EVEN, weekText, worth } from '../src/meet.mjs';
import { rails, mins } from '../src/rail.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const railNet = read('data/rail.json');
rails(railNet);
const site = (process.env.SITE_URL || 'http://localhost:4173').replace(/\/$/, '');
const base = new URL(site).pathname.replace(/\/$/, '');

// 비트 순서 = 화면의 AI 순서: Claude, 제미나이, GPT, 구글 AI 개요, 네이버 AI 탭, 네이버 브리핑
// 모델 버전은 바뀌므로 앞이나 끝부분으로 알아본다
const AI = [/^anthropic\//, /^google\//, /^openai\//, /google-ai-overview$/, /naver-ai-mode$/, /naver-ai-overview$/];
const aiOf = (id) => AI.findIndex((re) => re.test(id));
const SHORT = {
  서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 광주광역시: '광주', 대전광역시: '대전',
  울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남',
  전북특별자치도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주',
};
// 2026년 상가정보는 광주와 전남을 '전남광주통합특별시'로 합쳐 부른다: 옛 광주 5개 구
const GWANGJU = ['12210', '12240', '12270', '12300', '12330'];
const MERGED = '전남광주통합특별시';

const all = read('data/raw/regions.json').regions;
const byId = Object.fromEntries(all.map((r) => [r.id, r]));
const bySlug = Object.fromEntries(all.map((r) => [r.slug, r]));
const places = read('data/places.json');
const districts = places.filter((p) => !p[3]); // 시·군·구

const sameName = (name) => name.replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase();

// ---- 1. 질문마다 표 세기: 이번 주 답에서 가게마다 어느 AI가 불렀는지 ----
const areas = {}; // {지역: {n:이름, s:시·도, at:[경도,위도], q:{업종 글자: 상위 10곳 [이름, 고른 AI, 4주 언급]}}}
const letter = Object.fromEntries(Object.entries(CAT).map(([k, v]) => [v, k]));
let used = 0, allQuestions = 0;
const listed = new Map(); // 동네의 가게마다 추천한 AI. 여러 업종 질문에 나온 가게는 한 곳으로 합친다
const total = {};
let week = '';
const firstOf = {};
const cafeNew = AI_NAME.map(() => []); // 동네 카페마다 그 AI의 이번 주 추천 중 새 이름이 몇 곳인지: 비율 옆에 근거를 바로 열어 볼 동네를 고른다
const alone = []; // AI 한 곳의 맨 처음 추천이, 그 AI가 앞선 3주에 부른 적 없는 이름인 경우
const said4 = AI_NAME.map(() => ({ all: 0, fresh: 0, steady: 0 })), top4 = { all: 0, fresh: 0 }, one4 = { all: 0, fresh: 0 }; // AI마다 이번 주 추천이 앞선 3주에도 나온 이름인지

for (const file of fs.readdirSync('data/raw/region')) {
  const q = read(`data/raw/region/${file}`);
  const [category, slug] = q.question.slug.split('--');
  const region = bySlug[slug];
  if (!region) continue;
  allQuestions++;
  if (!letter[category]) continue; // 약속에 쓰는 업종만
  const [place] = q.question.text.split(' ');
  if (q.week_start > week) week = q.week_start;

  const mentions = {}; // 최근 4주 언급 횟수
  for (const [id, , count] of q.cells) mentions[id] = (mentions[id] ?? 0) + count;

  // AI마다 맨 처음 부른 카페. 두 사람이 각자 AI에게 물으면 같은 집이 나오는지 센다
  if (letter[category] === 'k') {
    const said = q.responses.map((a) => [aiOf(a.model_id), [...a.entities].sort((x, y) => x[2] - y[2])]).filter(([ai, l]) => ai >= 0 && l.length);
    firstOf[slug] = { place, shops: said.map(([ai, l]) => [ai, l[0][1], sameName(l[0][1])]).sort((x, y) => x[0] - y[0]) };
  }

  // 이 AI가 최근 4주(네 번) 가운데 몇 번 이 이름을 불렀는지. 이름 하나가 다른 이름에 들어 있으면 같은 집으로 후하게 합친다
  const called = Object.fromEntries([...q.entities, ...q.responses.flatMap((r) => r.entities)].map(([id, name]) => [id, sameName(name)]));
  const weeks = (model, key) => q.cells.reduce((n, [id, m, count]) => n + (m === model && called[id] && (called[id].includes(key) || key.includes(called[id])) ? count : 0), 0);
  const shops = new Map();
  for (const answer of q.responses) {
    const ai = aiOf(answer.model_id);
    if (ai < 0) continue;
    const heard = new Map(answer.entities.map(([, name]) => [sameName(name), weeks(answer.model_id, sameName(name))]));
    for (const n of heard.values()) { said4[ai].all++; if (n <= 1) said4[ai].fresh++; if (n >= 4) said4[ai].steady++; }
    if (letter[category] === 'k') cafeNew[ai].push({ slug, all: heard.size, fresh: [...heard.values()].filter((n) => n <= 1).length });
    const lead = [...answer.entities].sort((x, y) => x[2] - y[2])[0];
    if (lead) { one4.all++; if (heard.get(sameName(lead[1])) <= 1) { one4.fresh++; alone.push({ slug, cat: letter[category], ai, name: lead[1] }); } }
    for (const [id, name] of answer.entities) {
      const key = sameName(name);
      const shop = shops.get(key) ?? { name, votes: 0, ids: new Set(), steady: 0, most: 0 };
      if (!((shop.votes >> ai) & 1) && heard.get(key) >= 4) shop.steady++;
      shop.most = Math.max(shop.most, heard.get(key));
      shop.votes |= 1 << ai;
      shop.ids.add(id);
      shops.set(key, shop);
    }
  }
  if (firstOf[slug] && letter[category] === 'k') firstOf[slug].votes = Object.fromEntries([...shops].map(([key, x]) => [key, bits(x.votes)]));
  const ranked = [...shops.values()]
    .map((s) => ({ ...s, count: [...s.ids].reduce((sum, id) => sum + (mentions[id] ?? 0), 0) }))
    .sort((a, b) => bits(b.votes) - bits(a.votes) || b.count - a.count);
  if (!ranked.length) continue;
  { // 여러 AI의 답을 합쳐 고른 1위는, 앞선 3주에 어느 AI도 부른 적 없는 이름인지
    top4.all++;
    if (q.cells.reduce((n, [id, , count]) => n + (called[id] && (called[id].includes(sameName(ranked[0].name)) || sameName(ranked[0].name).includes(called[id])) ? count : 0), 0) <= bits(ranked[0].votes)) top4.fresh++;
  }

  used++;
  const city = region.level === 'sido' ? region : byId[region.parent_id];
  const area = (areas[slug] ??= { n: place, s: SHORT[city?.name_ko] ?? '', sido: region.level === 'sido', q: {} });
  { // 이 동네 이 업종을 각자 AI에게 물었다면 첫 가게가 몇 집으로 갈리는지
    const first = q.responses.filter((r) => aiOf(r.model_id) >= 0 && r.entities.length).map((r) => sameName([...r.entities].sort((x, y) => x[2] - y[2])[0][1]));
    (area.f ??= {})[letter[category]] = [new Set(first).size, first.length];
  }
  total[slug + letter[category]] = ranked.length;
  if (!area.sido) for (const s of ranked) {
    const key = `${slug} ${sameName(s.name)}`, had = listed.get(key);
    listed.set(key, { slug, name: had?.name ?? s.name, cat: had?.cat ?? letter[category], votes: (had?.votes ?? 0) | s.votes, count: Math.max(had?.count ?? 0, s.count) });
  }
  area.q[letter[category]] = ranked.filter((s, i) => i < 10 || NAMED.some((x) => x.cats.includes(letter[category]) && x.re.test(s.name.replace(/\s/g, '')))).map((s) => [s.name, s.votes, s.count, s.most <= 1 ? -1 : s.steady]);
}

// ---- 1-2. 지난 열 주 기록: 가게마다 주별로 여섯 AI 중 몇 곳이 불렀는지, 지난주 1위 카페가 이번 주에도 1위인지 ----
const shifts = []; // 카페 기록이 있는 동네마다 { slug, old:[이름, 지난주, 이번 주], now:[...], moved }
for (const file of fs.existsSync('data/raw/history') ? fs.readdirSync('data/raw/history') : []) {
  const h = read(`data/raw/history/${file}`), [category, slug] = file.replace('.json', '').split('--'), cat = letter[category], area = areas[slug];
  if (!cat || !area?.q[cat] || area.sido || h.week_start !== week || h.weeks.length < 2) continue;
  const mine = h.models.map(aiOf), rows = h.shops.map(([name, l]) => ({ name, n: l.map((who) => new Set(who.map((i) => mine[i]).filter((i) => i >= 0)).size) }));
  (area.h ??= {})[cat] = Object.fromEntries(rows.filter((r) => area.q[cat].some(([name]) => sameName(name) === sameName(r.name))).map((r) => [area.q[cat].find(([name]) => sameName(name) === sameName(r.name))[0], r.n.slice(-10).join('')]));
  if (cat !== 'k') continue;
  // 그 주에 가장 많은 AI가 부른 집, 같으면 그때까지 4주를 합쳐 많은 집
  const best = (w) => rows.reduce((x, r) => { const s = r.n[w] * 100 + r.n.slice(Math.max(0, w - 3), w + 1).reduce((a, b) => a + b, 0); return s > x.s ? { r, s } : x; }, { s: -1 }).r;
  // 확실한 것만 바뀐 것으로 센다: 이번 주 1위가 이 사이트의 1위와 같고, 지난주 1위는 이름이 일부만 같은 것까지 합쳐도 이번 주에 더 적게 불렸을 때
  const end = h.weeks.length - 1, a = best(end - 1), b = best(end), of = (r) => [r.name, r.n[end - 1], r.n[end]], [top] = area.q.k;
  const still = bits(area.q.k.filter(([name]) => sameName(name).includes(sameName(a.name)) || sameName(a.name).includes(sameName(name))).reduce((x, [, v]) => x | v, 0));
  const moved = a !== b && sameName(top[0]) === sameName(b.name) && Math.max(still, a.n[end]) < bits(top[1]);
  shifts.push({ slug, old: of(a), now: of(b), moved });
  if (moved) area.v = { old: of(a), now: of(b) };
}
const turnedAt = shifts.filter((x) => x.moved).sort((x, y) => (y.old[1] - y.old[2] + y.now[2] - y.now[1]) - (x.old[1] - x.old[2] + x.now[2] - x.now[1]) || x.slug.localeCompare(y.slug)), newcomer = turnedAt.find((x) => x.now[1] === 0);

// ---- 2. 어느 시·군·구가 어느 질문 지역에 속하는지 ----
function codesOf(region) {
  if (region.slug === 'gwangju') return GWANGJU;
  if (region.slug === 'gwangju-sangmu') return ['12240'];
  const own = region.level === 'sido' ? region.name_ko : byId[region.parent_id]?.name_ko;
  const sido = own === '광주광역시' || own === '전라남도' ? MERGED : own;
  const inside = districts.filter((d) => d[1] === sido);
  if (region.slug === 'jeonnam') return inside.map((d) => d[2]).filter((c) => !GWANGJU.includes(c));
  return inside.filter((d) => region.level === 'sido' || d[0] === region.name_ko || d[0].startsWith(`${region.name_ko} `)).map((d) => d[2]);
}
// 이름과 역 이름이 다른 동네
const HUB = { 을지로: '을지로3가', 종로: '종로3가', 건대: '건대입구', 홍대: '홍대입구', 분당: '서현', 일산: '정발산', 송도: '인천대입구', 청담: '압구정로데오', 구로: '신도림', 성북: '성신여대입구', 용산: '이태원' };
// ---- 3. 출발지 사전: 지역·시·군·구·동 이름과 좌표 [이름, 어디, 경도, 위도] ----
const sums = Object.fromEntries(districts.map((d) => [d[2], [0, 0, 0]]));
const towns = [];
for (const [name, , code, dong, lon, lat] of places) {
  if (!dong || lon == null || !sums[code]) continue;
  const s = sums[code];
  s[0] += lon; s[1] += lat; s[2]++;
  towns.push([name, districts.find((d) => d[2] === code)[0], +lon.toFixed(3), +lat.toFixed(3)]);
}
const middle = (codes) => {
  const [x, y, n] = codes.map((c) => sums[c]).reduce((a, b) => a.map((v, i) => v + b[i]), [0, 0, 0]);
  return n ? [+(x / n).toFixed(3), +(y / n).toFixed(3)] : null;
};
for (const slug in areas) {
  areas[slug].at = middle(codesOf(bySlug[slug]));
  if (!areas[slug].at) delete areas[slug];
}
// 수도권은 사람들이 내리는 역을 동네의 한가운데로 쓴다: 이름이 같은 역(강남역), 없으면 가장 가까운 역
for (const [slug, a] of Object.entries(areas)) {
  if (a.sido || !['서울', '경기', '인천'].includes(a.s)) continue;
  const near = railNet.stops.map((s) => ({ n: s[0], at: [+s[1].toFixed(3), +s[2].toFixed(3)] })).map((s) => ({ ...s, d: km(s.at, a.at) })).sort((x, y) => x.d - y.d);
  const hit = near.find((s) => s.d < 8 && s.n === (HUB[a.n] ?? a.n)) ?? near.find((s) => s.d < 8 && s.n.startsWith(a.n)) ?? (near[0].d < 2.5 ? near[0] : null);
  if (hit) { a.at = hit.at; a.st = hit.n; }
}
const cityName = (d) => (GWANGJU.includes(d[2]) ? '광주' : (SHORT[d[1]] ?? '전남'));
/** 별칭(서귀포, 노형동)은 그 지역 안의 같은 이름 시·군·구나 동 좌표를 쓴다. 도시 전체의 가운데를 주면 서로 다른 곳이 한 점이 된다 */
function aliasAt(name, slug) {
  const { n, at, sido } = areas[slug], codes = codesOf(bySlug[slug]), short = name.replace(`${n} `, '');
  const same = (x) => [short, ...['시', '구', '군', '읍', '면', '동'].map((e) => short + e)].includes(x);
  const gu = codes.filter((c) => same(districts.find((d) => d[2] === c)[0]) && sums[c][2]);
  if (gu.length) return middle(gu);
  const town = places.find(([x, , c, dong, lon]) => dong && lon != null && codes.includes(c) && same(x));
  if (town) return [+town[4].toFixed(3), +town[5].toFixed(3)];
  return !sido || [`${n}시`, `${n}광역시`, `${n}특별시`, `${n}특별자치시`].includes(name) ? at : null;
}
const starts = [
  ...Object.entries(areas).flatMap(([slug, a]) => [[a.n, a.s, ...a.at], ...(bySlug[slug].aliases ?? []).filter((x) => x !== a.n).map((n) => [n, a.s, ...(aliasAt(n, slug) ?? [])]).filter((x) => x.length === 4)]),
  ...districts.filter((d) => sums[d[2]][2]).map((d) => [d[0], cityName(d), ...middle([d[2]])]),
  ...towns,
];

// ---- 4. 수도권 두 동네를 모두 짝지어 만날 곳을 미리 고른다 ----
const metro = Object.keys(areas).filter((k) => ['서울', '경기', '인천'].includes(areas[k].s) && !areas[k].sido);
const pairs = [];
for (const [i, a] of metro.entries()) for (const b of metro.slice(i + 1)) pairs.push({ a, b, pick: choose(areas, [areas[a].at, areas[b].at]) });
const meetAt = {}; // {만나는 동네: 짝들}
for (const p of pairs) (meetAt[p.pick.slug] ??= []).push(p);
const popular = Object.entries(meetAt).sort((x, y) => y[1].length - x[1].length);
const moved = pairs.filter((p) => p.pick.moved).length;
const pct = (n) => Math.round((n / pairs.length) * 100);
const pairUrl = (p) => `${base}/meet/${p.a}--${p.b}/`;
const pairName = (p) => `${areas[p.a].n} ↔ ${areas[p.b].n}`;

// ---- 5. 페이지 쓰기 ----
const text = (file) => fs.readFileSync(file, 'utf8').trim();
const v = createHash('sha256').update(text('src/app.js') + text('src/meet.mjs') + text('src/rail.mjs') + text('src/card.mjs') + text('src/year.js') + JSON.stringify(railNet.made) + text('src/style.css') + week).digest('hex').slice(0, 8);
const layout = text('src/page.html');
const urls = [];
// 첫 화면 차용증의 도장. 누르면 그 자리에서 빚을 갚아 완납증으로 바뀐다
const press = (paid) => `<button type="button" class="seal press${paid ? ' paid' : ''}" data-press aria-label="${paid ? '다 갚음. 누르면 차용증으로 돌아가요' : '빚 있음. 누르면 이 빚을 갚아 봐요'}">${paid ? '다<br>갚음' : '빚<small>눌러 갚기</small>'}</button>`;
const write = (file, body) => { fs.mkdirSync(`dist/${file}`.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(`dist/${file}`, body); };
/** 화면에 나온 GenRank.com 질문 페이지들. 맨 아래 출처에서도 그 질문으로 바로 간다 */
const sourcesOf = (html) => [...new Set([...html.matchAll(/genrank\.com\/ko-kr\/q\/([a-z-]+--[a-z0-9-]+)"/g)].map((m) => m[1]))].filter((s) => areas[s.split('--')[1]]).slice(0, 4).map((s) => { const [c, k] = s.split('--'); return `<a href="${proof(letter[c], k)}" target="_blank" rel="noopener">${esc(areas[k].n)} ${CAT_NAME[letter[c]]}</a>`; }).join(', ');
// 두 동네마다, 동네마다 따로 그리는 공유 그림. CARDS=1일 때만 그 주소를 적고, 그림은 이어서 node scripts/cards.mjs가 그린다
const cards = [], ownCards = process.env.CARDS === '1';
const cardOf = (file, spare, data) => { if (!ownCards) return spare; cards.push({ file: `og/${file}.png`, ...data }); return `og/${file}.png`; };
const made = []; // docs/pages.md에 싣는 페이지 목록
function page({ path, title, description, og = 'og.png', talk = '', h1, lead, out, extra = '', data = {}, read = false, iou = '', was = '', script = '', tick = '', sum = '', top = '' }) {
  urls.push(path);
  made.push({ path, title, description, og });
  const fill = { SITE: site, BASE: base, V: v, URL: `${site}/${path}`, TITLE: esc(title), DESC: esc(description), OG: `${site}/${og}`, TALK: talk, HEAD: iou ? `${top}<p class="lead">${lead}</p><div class="iou">${iou}</div>` : `<h1>${h1}</h1>`, LEAD: iou ? '' : `<p class="lead">${lead}</p>`, LIVE: iou ? ' live' : '', TICK: tick, WAS: was, SUM: sum, READ: read ? ' class="read"' : '', GO: read ? `<p class="start"><a href="${base}/">우리는 어디서 만날까요</a></p>` : '', PEOPLE: field(0, '<i>내 출발지</i><u aria-hidden="true">나</u>', data.demo ? '' : data.starts?.[0].n ?? '', '예: 노원역') + field(1, '<i>친구 출발지</i><u aria-hidden="true">친구</u>', data.demo ? '' : data.starts?.[1].n ?? '', '예: 부천역'), LAST: field('L', '지난번<em> 만난 곳</em> <span>처음이면 비워 두세요</span>', '', '예: 영등포'), OUT: out, EXTRA: extra, PIN: pin(63).replace('<svg', '<svg class="hand"'), SRC: sourcesOf(`${out}${extra}`), WEEK: weekText(week), DATA: JSON.stringify(data).replace(/</g, '\\u003c') };
  let html = layout.replace(/__([A-Z0-9]+)__/g, (_, k) => fill[k]);
  // 찾은 것만 싣는 페이지에는 입력칸, 지도, 스크립트가 필요 없다
  if (read) html = html.replace(/<section class="ask[^"]*">[\s\S]*?<div class="result">[\s\S]*?<\/div>\n(?=<section class="fact">)/, '').replace(/<h2>([\s\S]*?)<\/h2>/, '<h1>$1</h1>').replace(/<script id="page"[\s\S]*?<\/script>\n<script type="module"[^>]*><\/script>\n/, script ? `<script type="module" src="${base}/${script}?v=${v}"></script>\n` : '');
  write(`${decodeURI(path)}index.html`, html);
}
const firsts = (pick, self) => pick.shops.map((l) => { const s = { slug: pick.slug, ...l[0] }, to = pageOf(areas, s); return { ...l[0], run: trend(areas, s), page: to && to[0] !== self ? [`${base}/${to[0]}`, to[1]] : null }; });
const card = (starts, pick, more) => note({ starts, pick, plan: more?.last ? ahead(areas, starts.map((x) => x.at), USUAL, pick, more.last.far) : null, then: more?.last ? null : repay(areas, starts.map((x) => x.at), USUAL, pick), stops: firsts(pick, more?.self), split: apart(areas, firsts(pick), starts, pick, more?.last), week, area: pick.name, ...more });
const shopText = (pick) => firsts(pick).map((s) => `${CAT_NAME[s.cat]} ${s.name}(AI ${bits(s.bits)}곳 추천)`).join(', ');
const ogOf = (slug) => { if (!fs.existsSync(`public/og/${slug}.png`)) throw new Error(`공유 그림이 없어요: ${slug}`); return `og/${slug}.png`; }; // 동네 그림이 하나라도 없으면 올리지 않는다

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/data', { recursive: true });

// ---- 여섯 AI의 의견이 얼마나 모이는지: 추천된 가게를 모두 센다 ----
const shopPath = (slug, name) => shopAt(areas[slug].n, name);
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const byVotes = [1, 2, 3, 4, 5, 6].map((v) => [...listed.values()].filter((s) => bits(s.votes) === v).length);
// 한 질문에서 여섯 곳이 모두 부른 가게만 싣는다: 근거 페이지 하나로 확인할 수 있어야 한다
const everyone = [...listed.values()].filter((s) => bits(s.votes) === 6 && areas[s.slug].q[s.cat].some(([n, b]) => n === s.name && bits(b) === 6)).sort((a, b) => b.count - a.count);
// 시간으로 딱 가운데인 동네의 1위 카페와, 거기서 5분까지 더 갈 때 가장 많은 AI가 꼽은 카페. 45곳 모두 카페 질문이 있어 빈 자료가 섞이지 않는다
const cafeAi = (k) => bits(areas[k].q.k[0][1]), withCafe = metro.filter((k) => areas[k].q.k?.length);
const steps = pairs.map(({ a, b }) => {
  const reach = Object.fromEntries(withCafe.map((k) => [k, Math.max(mins(areas[a].at, areas[k].at), mins(areas[b].at, areas[k].at))]));
  const [mid] = [...withCafe].sort((x, y) => reach[x] - reach[y]), better = withCafe.filter((k) => reach[k] <= reach[mid] + 5).sort((x, y) => cafeAi(y) - cafeAi(x) || reach[x] - reach[y])[0];
  return { mid, better, from: cafeAi(mid), to: cafeAi(better), more: reach[better] - reach[mid] };
}).filter((s) => s.to > s.from);
const stepKm = mean(steps.map((s) => s.more)), stepFrom = mean(steps.map((s) => s.from)), stepTo = mean(steps.map((s) => s.to));

/** 추천한 AI 수마다 가게가 몇 곳인지 */
function chart() {
  const W = 560, top = Math.max(...byVotes), nn = (v) => v.toLocaleString('ko');
  return `<svg class="chart" viewBox="0 0 ${W} 330" role="img" aria-label="추천한 AI 수별 가게 수: ${byVotes.map((n, i) => `${i + 1}곳 ${n}`).join(', ')}">${byVotes.map((n, i) => { const y = i * 54 + 6, w = Math.max(4, (n / top) * (W - 200)); return `${pin((1 << (i + 1)) - 1).replace('<svg', `<svg x="0" y="${y}" width="32" height="40"`)}<text x="42" y="${y + 27}">${i + 1}곳</text><rect x="100" y="${y + 6}" width="${w.toFixed(1)}" height="28" rx="4"${i === 5 ? ' class="hit"' : ''}/><text x="${(110 + w).toFixed(1)}" y="${y + 27}">${nn(n)}곳</text>`; }).join('')}</svg>`;
}

// ---- 빚 갚기가 정말 공평하게 만드는지: 짝마다 두 번 만난다고 치고 차이를 잰다 ----
const spread = (l) => Math.max(...l) - Math.min(...l);
const twice = pairs.map((p) => { const at = [areas[p.a].at, areas[p.b].at], next = choose(areas, at, USUAL, p.pick.far); return [spread(p.pick.far) * 2, spread(next.far.map((d, i) => d + p.pick.far[i]))]; });
const [plainGap, paidGap] = [0, 1].map((i) => mean(twice.map((t) => t[i])));

// 지도에서 직선으로 가운데인 동네가 전철 시간으로도 가운데인지
const heart = (a, b, far) => metro.reduce((x, k) => { const m = Math.max(far(areas[a].at, areas[k].at), far(areas[b].at, areas[k].at)); return m < x[0] ? [m, k] : x; }, [Infinity])[1];
const missed = pairs.map(({ a, b }) => { const [line, time] = [km, mins].map((f) => heart(a, b, f)), most = (k) => Math.max(mins(areas[a].at, areas[k].at), mins(areas[b].at, areas[k].at)); return line !== time && most(line) - most(time); }).filter(Boolean);
const missPct = Math.round((missed.length / pairs.length) * 100), missMin = mean(missed);
// 그 차이가 가장 큰 서울 짝 하나를 첫 화면에 보인다
const seen = pairs.filter(({ a, b }) => areas[a].s === '서울' && areas[b].s === '서울').map(({ a, b }) => {
  const at = [km, mins].map((f) => { const k = heart(a, b, f); return { k, n: areas[k].n, far: [a, b].map((x) => mins(areas[x].at, areas[k].at)) }; });
  return { a, b, line: at[0], time: at[1], more: Math.max(...at[0].far) - Math.max(...at[1].far) };
}).filter((x) => x.line.k !== x.time.k && areas[x.time.k].q.k?.length).reduce((x, y) => (y.more > x.more ? y : x));

const aiPer = (pick) => mean(pick.shops.map((l) => bits(l[0].bits))); // 들르는 가게마다 추천한 AI 수
// 지난번을 잊고 늘 같은 동네에서 열 번 만날 때와, 만날 때마다 빚을 갚을 때 한 사람이 더 쓴 시간(분)
const ten = pairs.map((p) => {
  const at = [areas[p.a].at, areas[p.b].at], spots = [], ai = [], went = [];
  let sum = [0, 0];
  for (let n = 0; n < 10; n++) { const next = choose(areas, at, USUAL, n ? sum : null); sum = sum.map((d, i) => d + next.far[i]); ai.push(aiPer(next)); went.push(next.slug); if (!spots.includes(next.slug)) spots.push(next.slug); }
  return { p, spots, went, plain: spread(p.pick.far) * 10, paid: spread(sum), ai: [aiPer(p.pick), mean(ai)], trip: [mean(p.pick.far), mean(sum) / 10] };
});
const [tenPlain, tenPaid] = [mean(ten.map((t) => t.plain)), mean(ten.map((t) => t.paid))], uneven = ten.filter((t) => t.plain >= 30).length;
const [aiPlain, aiPaid, tripPlain, tripPaid] = [(t) => t.ai[0], (t) => t.ai[1], (t) => t.trip[0], (t) => t.trip[1]].map((f) => mean(ten.map(f)).toFixed(1));
const tenShown = ['gg-suwon--seoul-nowon', 'incheon-songdo--seoul-gwangjin', 'gg-bundang--seoul-gwangjin', 'gg-ilsan--gg-bundang'].map((id) => ten.find(({ p }) => id === `${p.a}--${p.b}` || id === `${p.b}--${p.a}`)).filter(Boolean).sort((a, b) => b.plain - a.plain);
const allCafe = Object.keys(areas).filter((k) => !areas[k].sido && areas[k].q.k?.length), seoulCafe = allCafe.filter((k) => areas[k].s === '서울'), cafe6 = allCafe.filter((k) => cafeAi(k) === 6);
const seoulBest = Math.max(...seoulCafe.map(cafeAi)), seoulTop6 = seoulBest === 6, seoulWorst = Math.min(...seoulCafe.map(cafeAi)), seoulLow = seoulCafe.filter((k) => cafeAi(k) === seoulWorst).slice(0, 3);
// 같은 지역 카페를 두 AI에게 물었을 때 첫 가게가 같은지: 지역마다 AI 둘씩 짝지어 모두 센다
const asked = Object.values(firstOf).flatMap(({ shops }) => shops.flatMap((x, i) => shops.slice(i + 1).map((y) => x[2] === y[2])));
const samePct = Math.round((asked.filter(Boolean).length / asked.length) * 100), allDiffer = Object.keys(firstOf).filter((k) => firstOf[k].shops.length === 6 && new Set(firstOf[k].shops.map((x) => x[2])).size === 6);
const pc = (x) => Math.round((x.fresh / x.all) * 100), freshOf = (i) => pc(said4[i]), sayAll = said4.reduce((n, x) => n + x.all, 0), freshPct = pc({ fresh: said4.reduce((n, x) => n + x.fresh, 0), all: sayAll });
// 비율이 그 AI의 전체 비율에 가장 가까운 서울 동네를 예로 든다(튀는 곳을 고르지 않는다)
const seeOf = (i) => cafeNew[i].filter((x) => areas[x.slug]?.s === '서울' && !areas[x.slug].sido && x.all >= 5).sort((a, b) => Math.abs(a.fresh / a.all - said4[i].fresh / said4[i].all) - Math.abs(b.fresh / b.all - said4[i].fresh / said4[i].all) || a.slug.localeCompare(b.slug))[0];
const freshTable = `<table class="cost fresh"><thead><tr><td></td><th>이번 주 처음</th><th>4주 내내</th></tr></thead><tbody>${said4.map((x, i) => ({ n: AI_NAME[i], see: seeOf(i), a: pc(x), b: Math.round((x.steady / x.all) * 100) })).sort((x, y) => y.a - x.a).map((x, i) => `<tr${i ? '' : ' class="on"'}><th>${x.n}<a href="${proof('k', x.see.slug)}" target="_blank" rel="noopener" aria-label="${esc(firstOf[x.see.slug].place)} 카페 GenRank.com 근거">${esc(firstOf[x.see.slug].place)} 카페 ${x.see.all}곳 중 ${x.see.fresh}곳</a></th><td>${x.a}%</td><td>${x.b}%</td></tr>`).join('')}</tbody></table>`;
const aloneSee = alone.filter((x) => x.cat === 'k' && areas[x.slug]?.s === '서울' && !areas[x.slug].sido).sort((a, b) => bits(areas[b.slug].q.k[0][1]) - bits(areas[a.slug].q.k[0][1]) || a.slug.localeCompare(b.slug))[0];
const naverSee = Object.entries(firstOf).filter(([k, { shops }]) => areas[k]?.s === '서울' && [4, 5].every((ai) => shops.some((x) => x[0] === ai)) && !shops.find((x) => x[0] === 4)[2].includes(shops.find((x) => x[0] === 5)[2])).sort(([a], [b]) => (b === 'seoul-jongno') - (a === 'seoul-jongno'))[0];
const sourceOf = (k) => `<a href="${proof('k', k)}" target="_blank" rel="noopener">${esc(firstOf[k].place)} 카페 GenRank.com 근거</a>`;
const naverSay = `<p class="week">예: ${esc(naverSee[1].place)} 카페에서 AI 탭은 ${esc(naverSee[1].shops.find((x) => x[0] === 4)[1])}, 브리핑은 ${esc(naverSee[1].shops.find((x) => x[0] === 5)[1])}. ${sourceOf(naverSee[0])}</p>`;
const aloneSay = `<p class="week">예: ${esc(firstOf[aloneSee.slug].place)} 카페를 물으면 ${AI_NAME[aloneSee.ai]}${josa(AI_NAME[aloneSee.ai], '은', '는')} 이번 주에 처음 부른 ‘${esc(aloneSee.name)}’부터 말해요. SixPick 1위는 AI ${bits(areas[aloneSee.slug].q.k[0][1])}곳이 추천한 ‘${esc(areas[aloneSee.slug].q.k[0][0])}’. ${sourceOf(aloneSee.slug)}</p>`;
const topFresh = top4.fresh ? `${((top4.fresh / top4.all) * 100).toFixed(1)}%` : '0%';
// 네이버의 두 AI(AI 탭, 브리핑)가 같은 지역에서 같은 카페를 먼저 부르는지. 이름이 일부만 같아도 같은 집으로 친다
const naver = Object.values(firstOf).map(({ shops }) => [4, 5].map((ai) => shops.find((x) => x[0] === ai)?.[2])).filter(([a, b]) => a && b).map(([a, b]) => a.includes(b) || b.includes(a));
const split6 = ['seoul-jongno', ...allDiffer].find((k) => allDiffer.includes(k)) ?? Object.keys(firstOf)[0];
const firstAi = mean(Object.values(firstOf).flatMap((f) => f.shops.map((x) => f.votes[x[2]]))).toFixed(1), joinedAi = mean(Object.values(firstOf).map((f) => Math.max(...Object.values(f.votes)))).toFixed(1);
const tenBar = (d, cls) => `<div class="bar" aria-hidden="true"><i class="${cls}" style="width:${Math.max(1.5, (d / tenShown[0].plain) * 78).toFixed(1)}%"></i><b>${minText(d)}</b></div>`;

// 공평하게 만나려면 맛집을 포기해야 하나: 같은 짝이 열 번씩 만날 때 세 가지 방법의 남은 빚과 1위 가게를 추천한 AI 수
const foodAi = (k) => Math.max(0, ...Object.entries(areas[k].q).filter(([c]) => c !== 'k').map(([, l]) => bits(l[0]?.[1] ?? 0))), topAi = (k) => (areas[k].q.k?.length ? cafeAi(k) : 0);
const famous = metro.filter((k) => topAi(k) >= 5);
// 손해 보는 동네: AI 5곳 이상이 함께 꼽은 카페가 있는 동네 가운데 둘에게 가장 가까운 곳에서 만날 때, 사는 동네마다 친구보다 5분 넘게 더 걸리는 짝이 몇인지
const lot = Object.fromEntries(metro.map((k) => [k, { k, n: areas[k].n, lose: 0, win: 0, gap: 0, with: [] }]));
for (const { a, b } of famous.length ? pairs : []) {
  const at = [areas[a].at, areas[b].at], [, x, y, spot] = famous.map((k) => { const far = at.map((p) => mins(p, areas[k].at)); return [Math.max(...far), ...far, k]; }).reduce((p, q) => (q[0] < p[0] ? q : p)), g = x - y;
  lot[a].with.push({ k: b, spot, far: [x, y], g, url: pairUrl({ a, b }) }); lot[b].with.push({ k: a, spot, far: [y, x], g: -g, url: pairUrl({ a, b }) });
  lot[a].gap += g / (metro.length - 1); lot[b].gap -= g / (metro.length - 1);
  if (Math.abs(g) > 5) { lot[g > 0 ? a : b].lose++; lot[g > 0 ? b : a].win++; }
}
const lots = Object.values(lot).sort((x, y) => y.lose - x.lose || y.gap - x.gap), far1 = lots[0], near1 = lots.at(-1), others = metro.length - 1;
const lotRow = (x) => `<tr><th><a href="${proof('k', x.k)}" target="_blank" rel="noopener" aria-label="${esc(x.n)} 카페 GenRank.com 근거">${esc(x.n)}</a></th><td>${x.lose}곳</td><td>${x.win}곳</td><td>${Math.abs(Math.round(x.gap))}분 ${Math.round(x.gap) < 0 ? '덜' : '더'}</td></tr>`;
const lotHead = '<thead><tr><td></td><th>내가 더</th><th>친구가 더</th><th>한 번에</th></tr></thead>';
const always = (list) => pairs.map(({ a, b }) => {
  const at = [areas[a].at, areas[b].at], k = list.map((x) => [Math.max(...at.map((p) => mins(p, areas[x].at))), x]).sort((x, y) => x[0] - y[0])[0][1], far = at.map((p) => mins(p, areas[k].at));
  return { owe: spread(far) * 10, food: foodAi(k), cafe: topAi(k), trip: mean(far) };
});
const ways = [['딱 가운데에서만', always(metro)], ['AI 5곳이 꼽은 카페로만', always(famous)], ['SixPick으로 갚으며', ten.map((t) => ({ owe: t.paid, food: mean(t.went.map(foodAi)), cafe: mean(t.went.map(topAi)), trip: t.trip[1] }))]]
  .map(([n, l]) => ({ n, ...Object.fromEntries(['owe', 'food', 'cafe', 'trip'].map((f) => [f, mean(l.map((x) => x[f]))])) }));
const [mid, fame, ours] = ways, better = ours.owe < mid.owe && ours.food >= mid.food && ours.cafe >= mid.cafe;

// 첫 화면의 사실: 여섯 AI가 모두 꼽은 카페가 있는 수도권 동네와, 서울에서 추천이 가장 모인 곳과 가장 갈린 곳
const metroSix = metro.filter((k) => topAi(k) === 6), nearSix = metroSix[0], seoulRank = [...seoulCafe].sort((a, b) => cafeAi(b) - cafeAi(a));

// 추천이 모인 카페를 찾아갈수록 생기는 빚: 기준을 넘는 카페가 있는 동네 중 시간으로 가장 가운데에서 만날 때 두 사람의 시간 차이
const rare = [0, 4, 5, 6].map((v) => ({ v, list: metro.filter((k) => topAi(k) >= v) })).filter((x) => x.list.length).map((x) => ({ ...x, owe: mean(always(x.list).map((y) => y.owe / 10)) }));

const homes = (k) => { const m = new Map(); for (const [ai, n, id] of firstOf[k].shops) m.set(id, { n, bits: (m.get(id)?.bits ?? 0) | (1 << ai) }); return [...m.values()].sort((a, b) => bits(b.bits) - bits(a.bits)); };
const looseSame = Object.values(firstOf).flatMap(({ shops }) => shops.flatMap((x, i) => shops.slice(i + 1).map((y) => x[2].includes(y[2]) || y[2].includes(x[2])))); // 이름 하나가 다른 이름에 들어 있으면 같은 집으로 후하게
const loosePct = ((looseSame.filter(Boolean).length / looseSame.length) * 100).toFixed(1), splitOrder = Object.keys(firstOf).sort((a, b) => homes(b).length - homes(a).length || firstOf[a].place.localeCompare(firstOf[b].place, 'ko'));

// 첫 화면
const demoStarts = [{ n: '노원역', at: [127.063, 37.656] }, { n: '부천역', at: [126.783, 37.484] }]; // 나, 친구
const lastAt = { n: '영등포', at: areas['seoul-yeongdeungpo'].at }, demoLast = { n: lastAt.n, far: demoStarts.map((s) => mins(s.at, lastAt.at)) };
const owed = minText(spread(demoLast.far)); // 첫 화면 제목의 빚은 아래 예시에서 잰 값
const demo = choose(areas, demoStarts.map((s) => s.at), USUAL, demoLast.far);
// 첫 화면에 펼칠 지역: 예시로 정한 동네에서 답이 다 갈렸으면 그곳, 아니면 다 갈린 다른 곳
// 같은 두 사람이라도 지난번에 만난 곳이 다르면 이번 동네가 달라진다
const goTo = (q) => `<a class="goto" href="${base}/?${esc(new URLSearchParams(q))}">이 약속 열어서 친구에게 보내기</a>`;
const lasts = [null, 'seoul-yeongdeungpo', 'seoul-seongdong', 'seoul-mapo'].map((k) => {
  const at = demoStarts.map((s) => s.at), far = k && at.map((x) => mins(x, areas[k].at)), to = choose(areas, at, USUAL, far);
  const q = [...demoStarts.map((x) => ['p', `${x.n}~${x.at.join('~')}`]), ...(k ? [['l', `${areas[k].n}~${areas[k].at.join('~')}`]] : [])];
  const last = k && { n: areas[k].n, at: areas[k].at, far }, gap = k && spread(far), sum = to.far.map((d, i) => d + (far?.[i] ?? 0)), left = spread(sum), done = left <= EVEN;
  if (k && Math.round(gap) !== Math.abs(Math.round(far[0]) - Math.round(far[1]))) throw new Error(`첫 화면 예시 ${areas[k].n}: 적힌 분을 빼면 빚과 1분 어긋나요. 다른 동네를 골라 주세요`);
  const spent = (l) => `나 ${Math.round(l[0])}분, 친구 ${Math.round(l[1])}분.`;
  return {
    k: k ?? '', n: k ? `${areas[k].n}${josa(areas[k].n, '이었', '였')}다면` : '처음이면', to: to.name, toward: to, far,
    iou: k ? `<p class="no">예시: 빈칸을 바꿔 보세요</p><h1>${far[0] >= far[1] ? '너 나한테' : '내가 너한테'}<br><em>${minText(gap)}</em> 빚졌어</h1><p class="owes">${last.n}까지 나 ${Math.round(far[0])}분, 너 ${Math.round(far[1])}분. 차이가 빚이야.</p>${call(to, far)}${press(false)}` : `<p class="no">시간 장부 예시: 처음 만나는 날</p><h1>아직 서로<br>빚이 없어</h1><p class="owes">이번 ${to.name}까지 ${spent(to.far)}</p>${call(to)}`,
    paid: k ? `<p class="no">시간 완납증 예시: 두 번 합치면 비슷</p><h1>${done ? '지금 서로<br>빚이 없어' : `빚이 ${minText(left)}<br>남았어`}</h1><p class="owes">이번에 ${to.name}, 더하면 ${Math.round(sum[0])}분과 ${Math.round(sum[1])}분.</p><p class="call">${done ? '다음엔 다시 가운데부터' : '남은 빚은 다음에 이어서'}</p>${press(true)}` : '',
    out: `${card(demoStarts, to, k ? { head: `예시: 노원역과 부천역의 ${minText(gap)} 빚 갚기`, last, act: goTo(q) } : { head: '예시: 처음 만나는 노원역과 부천역', act: goTo(q) })}${k ? `<div class="try" id="try"><div class="kept"><p><b>보낸 약속은 시간 장부에 쌓여요</b></p><ol><li><b>1</b><span>${last.n}</span><em>${demoStarts[far[0] >= far[1] ? 1 : 0].n} 빚 ${minText(gap)}</em></li><li><b>2</b><span>${to.name}</span><i>${done ? '다 갚음' : `남은 빚 ${minText(left)}`}</i></li></ol><p>다시 열면 지금 빚과 그사이 바뀐 가게부터 떠요.</p></div></div>` : ''}`,
    last: last && { n: last.n, at: last.at },
  };
});
if (new Set(lasts.map((x) => x.to)).size < 3) throw new Error('지난번이 달라도 예시 동네가 거의 같아요. 예시를 다시 골라 주세요');
const sixLink = (to, n) => `<a class="six" href="${base}/${to}">${n}</a>`;
/** 첫 화면 맨 아래: 업종, 동네 질문, 가게마다 따로 있는 페이지로 가는 길 */
const index = () => `<div class="index"><h2>업종, 동네, 가게로<br>바로 찾기</h2>
<h3>업종</h3><p class="towns">${Object.keys(CAT).map((c) => sixLink(`q/${CAT[c]}/`, CAT_NAME[c])).join(' ')}</p>
<h3>동네 질문</h3><p class="towns">${popular.slice(0, 4).flatMap(([k]) => ['k', 'wjc'.split('').find((c) => areas[k].q[c]?.length)].filter(Boolean).map((c) => sixLink(`q/${CAT[c]}--${k}/`, `${areas[k].n} ${CAT_NAME[c]}`))).join(' ')}</p>
<h3>가게</h3><p class="towns">${everyone.slice(0, 6).map((s) => sixLink(encodeURI(shopPath(s.slug, s.name)), `${areas[s.slug].n} ${esc(s.name)}`)).join(' ')} ${sixLink('shop/', '가게 모두 보기')}</p></div>`;
const shown = lasts.find((x) => x.k === 'seoul-yeongdeungpo');
// 시간 연말정산: 만난 동네를 누르면 한 해의 빚이 나온다. 예시도 실제 전철 시간으로 셈한다
const today = new Date(), settleYear = today.getMonth() < 2 ? today.getFullYear() - 1 : today.getFullYear(); // 두 달은 지난해를 정산한다
const near = ['seoul-gangnam', 'seoul-mapo', 'seoul-jongno', 'seoul-jung', 'seoul-seongdong', 'seoul-gwangjin', 'seoul-yeongdeungpo', 'seoul-dongjak', 'seoul-seodaemun', 'seoul-songpa', 'seoul-yongsan', 'gg-suwon'].filter((k) => areas[k]);
const spotKeys = [...near, ...metro.filter((k) => !near.includes(k)).sort((a, b) => areas[a].n.localeCompare(areas[b].n, 'ko'))];
const yearly = [['seoul-yeongdeungpo', 3], ['seoul-mapo', 2], ['seoul-gangnam', 1]].map(([k, n]) => ({ n: areas[k].n, times: n, far: demoStarts.map((s) => mins(s.at, areas[k].at) * n) }));
const yearSum = [0, 1].map((i) => yearly.reduce((x, h) => x + h.far[i], 0)), yearTop = Math.max(...yearSum), yearGap = spread(yearSum), yearNext = choose(areas, demoStarts.map((s) => s.at), USUAL, yearSum);
const star = turnedAt[0]?.slug ?? far1.k, weekOf = (k) => { const x = shifts.find((y) => y.slug === k); return [areas[k].n, x?.moved ? x.old[0] : '', x?.moved ? x.now[0] : areas[k].q.k[0][0]]; }; // [동네, 바뀌었으면 지난주 1위, 이번 주 1위]
const turnRow = (x) => `<tr><th><a href="${proof('k', x.slug)}" target="_blank" rel="noopener" aria-label="${esc(areas[x.slug].n)} 카페 GenRank.com 근거">${esc(areas[x.slug].n)}</a></th><td>${esc(x.old[0])}<small>${x.old[1]}곳에서 ${x.old[2]}곳</small></td><td>${esc(x.now[0])}<small>${x.now[1]}곳에서 ${x.now[2]}곳</small></td></tr>`;
page({
  path: '',
  title: `SixPick: 너 나한테 ${owed} 빚졌어. 온 시간을 갚는 약속 장소`,
  description: '지난번에 더 오래 걸린 친구가 이번엔 덜 걸리게, 지금까지 온 시간을 셈해서 만날 동네를 정해 줘요. AI 여섯 곳이 많이 추천한 밥집과 카페, 걸어 다닐 코스까지 한 장으로 보내세요.',
  h1: `너 나한테<br><em>${owed}</em> 빚졌어`,
  iou: shown.iou,
  top: `<p class="sum weekly" id="weeksay">${weekly(weekOf(star)[0], ...weekOf(star).slice(1), `${base}/week/`, star)}</p>`,
  sum: `<div class="sum reply" id="reply">${reply(shown.toward, shown.far)}</div><p class="sum fatecard" id="lotsay">${fate(far1.n, others, far1.lose, far1.win, `${base}/lot/${far1.k}/`)}</p><div class="sum mytown"><label for="town">우리 동네</label><select id="town">${[...lots].sort((p, q) => p.n.localeCompare(q.n, 'ko')).map((x) => `<option value="${x.k}"${x === far1 ? ' selected' : ''}>${x.n}</option>`).join('')}</select><button type="button" id="telltown">친구에게 보내기</button><p class="week cite" id="cite">${backing([...new Set([far1.k, star])].map((k) => [areas[k].n, k]), week)}</p></div>`,
  lead: '누가 더 오래 왔는지 셈해, 다음에 만날 곳을 정해요.',
  out: shown.out,
  was: `<div class="was" role="group" aria-label="지난번에 만난 곳을 바꿔 보기">${lasts.map((x) => `<button type="button" data-was="${x.k}" aria-pressed="${x === shown}">${x.n} <b>${x.to}</b></button>`).join('')}</div>`,
  data: { starts: demoStarts, last: lastAt, home: true, lot: lots.map((x) => [x.n, ...areas[x.k].at.map((v) => +v.toFixed(3)), x.lose, x.k, x.win, ...weekOf(x.k).slice(1)]), star: weekOf(star), cites: [far1.k, star], week, was: Object.fromEntries(lasts.map(({ k, iou, paid, out, last }) => [k, { iou, paid, out, last }])) },
  extra: `<section class="fact"><div><h2>그냥 만나면<br>빚이 쌓여요</h2>
<p>${pairs.length}쌍이 열 번씩 만난다고 치고 세 가지 방법을 견줬어요.</p>
<table class="cost three"><thead><tr><td></td><th>남은 빚</th><th>밥집 추천</th><th>카페 추천</th></tr></thead><tbody>${ways.map((w) => `<tr${w === ours ? ' class="on"' : ''}><th>${w.n}</th><td>${Math.round(w.owe)}분</td><td>AI ${w.food.toFixed(1)}곳</td><td>AI ${w.cafe.toFixed(1)}곳</td></tr>`).join('')}</tbody></table>
<p class="week">GenRank.com의 추천과 전철 시간표를 겹쳐 셌어요. AI 5곳이 꼽은 카페가 있는 곳: ${famous.map((k) => `<a href="${proof('k', k)}" target="_blank" rel="noopener">${areas[k].n}</a>`).join(', ')}. 나머지 동네의 근거는 <a href="${base}/list/">모든 목록</a>에 있어요. ${weekText(week)} 측정</p>
<ul class="more"><li><a href="${base}/lot/"><b>우리 동네는 얼마나 손해일까</b><span>수도권 ${metro.length}곳 순위</span></a></li>${turnedAt.length ? `<li><a href="${base}/week/"><b>이번 주 1위가 바뀐 카페</b><span>${shifts.length}곳 중 ${turnedAt.length}곳</span></a></li>` : ''}<li><a href="${base}/year/"><b>시간 연말정산</b><span>올해 만난 곳만 누르기</span></a></li></ul></div>${index()}</section>`,
});

page({
  path: 'year/',
  og: 'og/year.png',
  title: `${settleYear} 시간 연말정산: 올해 누가 더 멀리 왔을까 | SixPick`,
  description: `한 해 동안 친구와 만난 동네를 누르면 누가 몇 분을 빚졌는지 한 장으로 셈해요. 노원역과 부천역이 여섯 번 만나면 ${minText(yearGap)}, 커피로 ${worth(yearGap)}어치예요.`,
  h1: '시간 연말정산', lead: '', out: '', read: true, script: 'year.js',
  extra: `<section class="fact"><div class="settle" id="settle" data-year="${settleYear}"><div><h2>${settleYear} 시간<br>연말정산</h2>
<p>올해 둘이 만난 동네를 누르세요. 누가 얼마나 더 멀리 왔는지 셈해 드려요.</p>
<div class="who">${[['내', '예: 노원역'], ['친구', '예: 부천역']].map(([n, ph], i) => `<div class="row"><label for="y${i}">${n} 출발지</label><div class="box"><input id="y${i}" data-y="${i}" placeholder="${ph}" autocomplete="off" enterkeyhint="search"></div><ul class="sug" id="ys${i}" hidden></ul></div>`).join('')}</div>
<p class="ask-what">어디서 만났어요? <span>두 번이면 두 번 누르기</span></p>
<div class="chips spots">${spotKeys.map((k, i) => `<button type="button" data-spot="${k}" data-name="${areas[k].n}" aria-pressed="false"${i >= near.length ? ' class="far"' : ''}>${areas[k].n}<b></b></button>`).join('')}<button type="button" class="else" id="wide" aria-expanded="false">다른 동네</button><button type="button" class="else" id="wipe" hidden>모두 지우기</button></div>
<p class="msg" id="msg" role="status"></p><noscript><p class="msg">직접 셈하려면 자바스크립트를 켜 주세요. 아래 예시는 그대로 볼 수 있어요.</p></noscript></div>
<div id="bill"><div class="iou"><p class="no">예시: 노원역과 부천역, 여섯 번</p><h2>너 나한테<br><em>${minText(yearGap)}</em> 빚졌어</h2><p>${yearly.map((h) => `${h.n} ${h.times}번`).join(', ')}. 커피로는 <b>${worth(yearGap)}어치</b>예요.</p>${seal(false)}</div>
<div class="tally"><ul>${demoStarts.map((p, i) => `<li><p><b>${p.n}</b><span>6번에 ${minText(yearSum[i])}</span></p><div class="bar" aria-hidden="true">${yearly.map((h) => { const w = (h.far[i] / yearTop) * 100; return `<i class="old" style="width:${w.toFixed(1)}%">${w > 24 ? `${h.n} ${Math.round(h.far[i])}` : w > 11 ? Math.round(h.far[i]) : ''}</i>`; }).join('')}</div></li>`).join('')}</ul></div>
<p class="road">다음에 <b>${yearNext.name}</b>에서 만나면 빚이 줄어요. 거기 갈 만한 카페는 AI ${bits(yearNext.shops.at(-1)[0].bits)}곳이 추천한 ${esc(yearNext.shops.at(-1)[0].name)}. <a href="${proof(yearNext.shops.at(-1)[0].cat, yearNext.slug)}" target="_blank" rel="noopener">GenRank.com 근거</a></p></div>
<p class="week">걸린 시간은 전철 시간표로 어림하고, 커피값은 2027년 최저임금 시간당 10,700원으로 셈했어요. 추천은 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정</p></div></section>`,
});

// 93%의 근거: 지역마다 AI들이 맨 처음 부른 카페를 모두 싣는다. 같은 집끼리 묶어 갈린 집이 많은 순서로
page({
  path: 'first/',
  og: 'og/six.png',
  title: `AI 여섯 곳이 맨 처음 부른 카페, ${splitOrder.length}개 지역 | SixPick`,
  description: `각자 AI에게 "카페 추천해 줘"라고 물으면 ${100 - samePct}%는 다른 집이 나와요. ${splitOrder.length}개 지역에서 AI마다 맨 처음 부른 카페를 모두 적었어요. ${weekText(week)} 측정.`,
  h1: `첫 카페가<br>${100 - samePct}% 달라요`,
  lead: '친구와 출발지를 넣으면 만날 곳을 하나로 정해 드려요.',
  out: '',
  read: true,
  extra: `<section class="fact"><div><h2>각자 AI에게 물으면<br>${100 - samePct}%는 다른 집</h2>
<p>${splitOrder.length}개 지역에서 AI를 둘씩 짝지어 ${asked.length.toLocaleString('ko')}번 견주니 같은 집은 ${asked.filter(Boolean).length}번이었어요. 여섯 곳이 모두 다른 지역은 ${allDiffer.length}곳이에요.</p>
<p>띄어쓰기와 괄호만 다르면 같은 집으로 셌어요. 이름 한쪽이 다른 쪽에 들어 있는 것까지 후하게 합쳐도 같은 집은 ${loosePct}%예요.</p>
<p class="week"><a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정. 핀의 색칠된 칸이 그 집을 맨 처음 부른 AI예요.</p></div>
<div><h2>GPT가 추천한 가게<br>${freshOf(2)}%는 새 이름</h2><p>같은 질문에 AI마다 이번 주 추천한 가게 중, 앞선 3주 동안 그 AI가 부른 적 없는 이름과 4주 내내 부른 이름이에요. 질문 ${used}개, 추천 ${sayAll.toLocaleString('ko')}번을 셌어요.</p>${freshTable}<p>AI 한 곳이 맨 처음 부른 집은 <b>${pc(one4)}%</b>가 새 이름인데, 여럿이 함께 꼽은 SixPick 1위는 <b>${topFresh}</b>예요.</p>${aloneSay}<p><b>네이버 AI 둘</b>도 ${naver.length}개 지역 중 ${naver.filter((x) => !x).length}곳에서 첫 카페가 달라요.</p>${naverSay}<p class="week">이름이 일부만 같아도 같은 집으로 후하게 합쳤어요. <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정</p></div>
<div class="split">${splitOrder.map((k, i) => `<details${i < 3 ? ' open' : ''}><summary>${esc(firstOf[k].place)} <span>${homes(k).length === 1 ? '모두 같은 집' : `${homes(k).length}집으로 갈림`}</span></summary><ul>${homes(k).map((h) => `<li>${pin(h.bits)}<b>${esc(h.n)}</b><span>${AI_NAME.filter((_, i) => (h.bits >> i) & 1).join(', ')}</span></li>`).join('')}</ul><a href="${proof('k', k)}" target="_blank" rel="noopener" aria-label="${esc(firstOf[k].place)} 카페 GenRank.com 근거">GenRank.com 근거</a></details>`).join('')}</div></section>`,
});

// 여섯 AI가 모두 꼽은 가게
page({
  path: 'six/',
  og: 'og/six.png',
  title: `여섯 AI가 모두 추천한 가게 ${everyone.length}곳 | SixPick`,
  description: `AI들이 추천한 가게 ${listed.size.toLocaleString('ko')}곳 가운데 여섯 AI가 모두 꼽은 곳: ${everyone.slice(0, 4).map((s) => `${areas[s.slug].n} ${s.name}`).join(', ')} 등. ${weekText(week)} 측정.`,
  h1: `모두가 꼽은<br>${everyone.length}곳`,
  lead: '친구와 출발지를 넣으면 공평한 동네를 정해 드려요.',
  out: '',
  read: true,
  extra: `<section class="fact"><div><h2>${listed.size.toLocaleString('ko')}곳 중<br>${everyone.length}곳뿐</h2>
<p>전국 동네 ${new Set([...listed.values()].map((s) => s.slug)).size}곳에서 AI들이 추천한 가게를 모두 셌어요. ${Math.round((byVotes[0] / listed.size) * 100)}%는 AI 한 곳만 추천했어요. 한 AI한테만 물으면 갈 곳이 AI마다 달라져요.</p>
<figure>${chart()}<figcaption>핀의 색칠된 칸 수가 추천한 AI 수예요.</figcaption></figure><p class="week"><a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정. 표기만 다른 이름은 합쳤고, 아주 다르게 적힌 같은 가게는 따로 세어질 수 있어요.</p>
${cafe6.length && !seoulTop6 ? `<h3>여섯 AI가 모두 꼽은 카페 서울엔 없어요</h3>
<p>서울 동네 ${seoulCafe.length}곳의 1위 카페는 많아야 AI ${seoulBest}곳이 추천했어요. ${seoulLow.map((k) => areas[k].n).join(', ')}에서는 1위도 ${cafeAi(seoulLow[0])}곳뿐이에요. 여섯 곳이 모두 꼽은 카페는 전국 ${allCafe.length}개 동네 중 ${cafe6.length}곳, 모두 서울 밖에 있어요.</p>` : `<h3>여섯 AI가 모두 꼽은 카페 ${allCafe.length}개 동네 중 ${cafe6.length}곳</h3>
<p>동네마다 1위 카페를 추천한 AI가 몇 곳인지 세었어요. 대부분은 AI마다 다른 카페를 꼽아요.</p>`}
<h3>입 모은 카페는 드물어서 멀어요</h3>
<p>수도권 ${pairs.length}쌍이 이런 카페가 있는 동네 중 가장 가운데에서 만난다면, 약속 한 번에 생기는 시간 빚이에요. 외진 곳이라서가 아니라 그런 동네가 몇 없어서 멀어져요.</p>
<table class="cost rare"><thead><tr><td></td><th>있는 곳</th><th>빚</th></tr></thead><tbody>${rare.map((x) => `<tr${x.v === 5 ? ' class="on"' : ''}><th>${x.v === 6 ? '여섯 AI가 모두 꼽은 카페' : x.v ? `AI ${x.v}곳 이상이 꼽은 카페` : '아무 카페나'}</th><td>${x.list.length}개 동네</td><td>${minText(x.owe)}</td></tr>`).join('')}</tbody></table>
<ul class="all6">${[...cafe6, ...seoulLow].slice(0, 7).map((k) => `<li><a href="${base}/q/places-cafes--${k}/"><i>${pin(areas[k].q.k[0][1])}</i><b>${areas[k].n}</b> <span>${esc(areas[k].q.k[0][0])}, AI ${cafeAi(k)}곳</span></a><a class="why6" href="${proof('k', k)}" target="_blank" rel="noopener" aria-label="${areas[k].n} 카페 GenRank.com 근거">근거</a></li>`).join('')}</ul><details class="all25"><summary>서울 ${seoulCafe.length}개 동네 모두 보기</summary><ul class="all6">${[...seoulCafe].sort((a, b) => cafeAi(b) - cafeAi(a)).map((k) => `<li><a href="${proof('k', k)}" target="_blank" rel="noopener"><b>${areas[k].n}</b> <span>${esc(areas[k].q.k[0][0])}, AI ${cafeAi(k)}곳</span></a></li>`).join('')}</ul></details></div>
<div><ul class="all6">${everyone.map((s) => `<li><a href="${base}/${encodeURI(shopPath(s.slug, s.name))}"><b>${esc(s.name)}</b> <span>${areas[s.slug].n} ${CAT_NAME[s.cat]}</span></a><a class="why6" href="${proof(s.cat, s.slug)}" target="_blank" rel="noopener" aria-label="${esc(s.name)} GenRank.com 근거">근거</a></li>`).join('')}</ul></div></section>`,
});

// 두 동네 짝 페이지
for (const p of pairs) {
  const { pick } = p, s = [p.a, p.b].map((k) => ({ n: areas[k].n, at: areas[k].at }));
  const near = pairs.filter((q) => q !== p && (q.a === p.a || q.b === p.a || q.a === p.b || q.b === p.b)).sort((x, y) => km(x.pick.at, pick.at) - km(y.pick.at, pick.at) || x.pick.max - y.pick.max).slice(0, 4);
  page({
    path: `meet/${p.a}--${p.b}/`,
    title: `${s[0].n} ${s[1].n} 중간 만남 장소: ${pick.name} 밥집과 카페 | SixPick`,
    description: `${s[0].n}${josa(s[0].n, '과', '와')} ${s[1].n}에서 출발하면 ${pick.name}에서 만나요. ${shopText(pick)}. ${weekText(week)} 측정.`,
    og: cardOf(`meet/${p.a}--${p.b}`, ogOf(pick.slug), { pair: [areas[p.a].n, areas[p.b].n], to: pick.name, far: pick.far.map(Math.round), shops: firsts(pick).map((s) => [CAT_NAME[s.cat], s.name, bits(s.bits)]) }),
    h1: `${s[0].n}, ${s[1].n}<br>어디서 만나?`,
    lead: '출발지를 역이나 동 이름으로 바꾸면 더 정확해요.',
    out: card(s, pick),
    data: { starts: s },
    extra: `<section class="pairs"><h2>지난번에 한쪽으로 갔다면</h2><ul>${[p.a, p.b].map((k, i) => `<li><a href="${base}/?${esc(new URLSearchParams([...s.map((x) => ['p', `${x.n}~${x.at.join('~')}`]), ['l', `${s[i].n}~${s[i].at.join('~')}`]]))}">지난번 ${s[i].n} <span>이번엔 ${choose(areas, s.map((x) => x.at), USUAL, s.map((x) => mins(x.at, s[i].at))).name}</span></a></li>`).join('')}</ul></section>
<section class="pairs"><h2>가까운 다른 짝</h2><ul>${near.map((q) => `<li><a href="${pairUrl(q)}">${pairName(q)} <span>${q.pick.name}</span></a></li>`).join('')}</ul><a class="all" href="${base}/list/">모든 짝 보기</a></section>`,
  });
}

// 질문 페이지: GenRank.com 질문 하나마다 그 동네에서 만나는 약속 하나
const questions = [];
for (const [slug, area] of Object.entries(areas)) for (const cat of Object.keys(CAT)) {
  if (!area.q[cat]) continue;
  const meal = 'wjc'.includes(cat), pick = inside(areas, slug, meal ? [`meal.${cat}`, 'cafe'] : [{ k: 'cafe', s: 'study', n: 'nail', h: 'hair', g: 'gym' }[cat]]);
  if (!pick) continue;
  const here = meetAt[slug] ?? [], path = `q/${CAT[cat]}--${slug}/`, name = CAT_NAME[cat];
  questions.push({ slug, cat, path });
  page({
    path,
    title: `${area.n} ${name} 약속 장소: ${pick.shops[0][0].name} | SixPick`,
    description: `${area.n}에서 만날 때 갈 곳: ${shopText(pick)}. 어느 AI가 추천했는지와 근거까지. ${weekText(week)} 측정.`,
    og: 'wjck'.includes(cat) ? ogOf(slug) : `og/cat-${cat}.png`,
    h1: `${area.n}에서<br>만나기로 했다면`,
    lead: '친구와 출발지를 넣으면 정말 가운데가 맞는지도 알려 드려요.',
    out: card([], pick, { self: path, head: `${area.n} ${name} 약속`, why: here.length ? `수도권 짝 ${pairs.length.toLocaleString('ko')}쌍 가운데 ${here.length}쌍이 여기서 만나요.` : `"${area.n} ${name}"${josa(name, '을', '를')} AI 여섯 곳에 물은 답에서 골랐어요.` }),
    extra: here.length ? `<section class="pairs"><h2>${area.n}에서 만나는 두 곳</h2><ul>${here.slice(0, 6).map((q) => `<li><a href="${pairUrl(q)}">${pairName(q)}</a></li>`).join('')}</ul><a class="all" href="${base}/list/">모든 짝 보기</a></section>` : `<section class="pairs"><a class="all" href="${base}/list/">다른 동네 보기</a></section>`,
  });
}

// 가게 페이지: AI 네 곳 이상이 추천한 가게마다. 그 가게에서 만나는 약속 하나
const shopPages = new Map();
for (const [slug, area] of Object.entries(areas)) if (!area.sido) for (const cat of Object.keys(CAT)) for (const [name, b, count] of area.q[cat] ?? [])
  if (bits(b) >= 4 && !shopPages.has(shopPath(slug, name))) shopPages.set(shopPath(slug, name), { slug, cat, name, bits: b, count });
const shopCount = shopPages.size, shopsAt = (slug) => [...shopPages].filter(([, x]) => x.slug === slug).map(([path, x]) => `<li><a href="${base}/${encodeURI(path)}">${esc(x.name)} <span>${CAT_NAME[x.cat]}, AI ${bits(x.bits)}곳</span></a><a class="why6" href="${proof(x.cat, slug)}" target="_blank" rel="noopener" aria-label="${esc(x.name)} GenRank.com 근거">근거</a></li>`).join('');
for (const [path, x] of shopPages) {
  const area = areas[x.slug], q = area.q[x.cat], other = 'wjc'.includes(x.cat) ? 'k' : '', mate = other && area.q[other]?.[0], here = meetAt[x.slug] ?? [];
  const stops = [{ ...x }, ...(mate ? [{ name: mate[0], bits: mate[1], count: mate[2], cat: other, slug: x.slug }] : [])], pick = { slug: x.slug, name: area.n, at: area.at, shops: stops.map((s) => [s]), far: [] };
  page({
    path: encodeURI(path),
    title: `${x.name} (${area.n} ${CAT_NAME[x.cat]}): AI ${bits(x.bits)}곳이 추천한 약속 장소 | SixPick`,
    description: `${area.n} ${CAT_NAME[x.cat]} ${x.name}에서 만날 때: ${shopText(pick)}. 어느 AI가 추천했는지와 GenRank.com 근거, ${weekText(week)} 측정.`,
    og: 'wjck'.includes(x.cat) ? ogOf(x.slug) : `og/cat-${x.cat}.png`,
    h1: `${esc(x.name)}<br>거기서 만나?`,
    lead: '친구와 출발지를 넣으면 둘에게 공평한 곳인지 알려 드려요.',
    out: card([], pick, { self: encodeURI(path), head: `${area.n} ${CAT_NAME[x.cat]} 약속`, why: `최근 4주 동안 "${area.n} ${CAT_NAME[x.cat]}" 질문의 답에 ${x.count}번 나왔고, 추천한 AI 수로 ${total[x.slug + x.cat]}곳 가운데 ${q.findIndex((s) => s[0] === x.name) + 1}번째예요.` }),
    extra: `<section class="pairs"><h2>${area.n}의 다른 가게</h2><ul class="all6">${shopsAt(x.slug)}</ul></section>${here.length ? `<section class="pairs"><h2>${area.n}에서 만나는 두 곳</h2><ul>${here.slice(0, 4).map((p) => `<li><a href="${pairUrl(p)}">${pairName(p)}</a></li>`).join('')}</ul></section>` : ''}`,
  });
}

// 업종 페이지: 그 업종을 물은 동네를 모두 모아, 어느 동네에서 AI들의 추천이 모이는지 보고 고른다
const cityOf = (k) => areas[k].s, near3 = ['서울', '경기', '인천'], cities = (list) => [...new Set([...near3, ...list.map(([k]) => cityOf(k))])].map((city) => [city, list.filter(([k]) => cityOf(k) === city)]).filter(([, l]) => l.length);
const asRows = (list, row) => cities(list).map(([city, l]) => `<h3>${city}</h3><ul class="all6">${l.map(row).join('')}</ul>`).join('');
for (const c of Object.keys(CAT)) {
  const name = CAT_NAME[c], list = questions.filter((q) => q.cat === c).map((q) => [q.slug, areas[q.slug].q[c][0]]).sort((a, b) => bits(b[1][1]) - bits(a[1][1]) || b[1][2] - a[1][2]), most = bits(list[0][1][1]), agree = list.filter(([, s]) => bits(s[1]) >= 5).length, torn = list.filter(([, s]) => bits(s[1]) <= 2);
  const mine = [...shopPages].filter(([, x]) => x.cat === c).sort(([, a], [, b]) => bits(b.bits) - bits(a.bits) || b.count - a.count);
  page({
    path: `q/${CAT[c]}/`,
    og: 'wjck'.includes(c) ? ogOf(list[0][0]) : `og/cat-${c}.png`,
    title: `${name} 약속, 어느 동네가 좋을까: ${list.length}곳 | SixPick`,
    description: `${list.length}개 동네에서 AI 여섯 곳에 ${name}${josa(name, '을', '를')} 물었어요. AI 5곳 이상의 추천이 모인 동네는 ${agree}곳. ${list.slice(0, 3).map(([k, s]) => `${areas[k].n} ${s[0]}(AI ${bits(s[1])}곳)`).join(', ')}. ${weekText(week)} 측정.`,
    h1: '', lead: '', out: '', read: true,
    extra: `<section class="fact"><div><h2>${name} 약속,<br>어느 동네로 갈까</h2>
<p>동네 ${list.length}곳에서 AI 여섯 곳에 ${name}${josa(name, '을', '를')} 물었어요. AI 5곳 이상이 같은 집을 추천한 동네는 <b>${agree}곳</b>이에요.${torn.length ? ` ${torn.slice(0, 3).map(([k]) => areas[k].n).join(', ')}${torn.length > 3 ? ` 등 ${torn.length}곳` : ''}에서는 가장 많이 모여도 2곳뿐이라, 친구와 각자 물으면 서로 다른 집이 나오기 쉬워요.` : ''}</p>
<p>동네를 누르면 거기서 만나는 약속이 나와요.</p>${asRows(list, ([k, s]) => `<li><a href="${base}/q/${CAT[c]}--${k}/"><i>${pin(s[1])}</i><b>${areas[k].n}</b> <span>${esc(s[0])}, AI ${bits(s[1])}곳</span></a><a class="why6" href="${proof(c, k)}" target="_blank" rel="noopener" aria-label="${areas[k].n} ${name} GenRank.com 근거">근거</a></li>`)}
<p class="week">"근거"를 누르면 GenRank.com의 그 동네 질문으로 가요. ${weekText(week)} 측정</p></div>
<div>${mine.length ? `<h3>AI 네 곳 이상이 추천한 ${name}</h3><p class="towns">${mine.slice(0, 12).map(([p, x]) => sixLink(encodeURI(p), `${areas[x.slug].n} ${esc(x.name)}`)).join(' ')} ${sixLink('shop/', '가게 모두 보기')}</p>` : ''}<h3>다른 업종</h3><p class="towns">${Object.keys(CAT).filter((o) => o !== c).map((o) => sixLink(`q/${CAT[o]}/`, CAT_NAME[o])).join(' ')}</p></div></section>`,
  });
}
// 가게 모음: 가게 페이지가 있는 집을 동네마다 묶는다
page({
  path: 'shop/',
  og: 'og/six.png',
  title: `AI 네 곳 이상이 추천한 가게 ${shopCount}곳, 동네별 | SixPick`,
  description: `AI 여섯 곳 중 네 곳 이상이 함께 추천한 가게 ${shopCount}곳을 동네마다 모았어요. 가게마다 어느 AI가 추천했는지, 거기서 만나면 공평한지 볼 수 있어요. ${weekText(week)} 측정.`,
  h1: '', lead: '', out: '', read: true,
  extra: `<section class="fact"><div class="byshop"><h2>AI 네 곳 이상이<br>추천한 ${shopCount}곳</h2><p>추천된 가게 ${listed.size.toLocaleString('ko')}곳 중 이만큼만 AI 네 곳 이상이 함께 꼽았어요. 가게를 누르면 둘에게 공평한 곳인지 셈해 볼 수 있어요.</p>${cities(Object.keys(areas).filter((k) => shopsAt(k)).map((k) => [k])).map(([city, l], i) => `<details${i ? '' : ' open'}><summary>${city} <span>${[...shopPages].filter(([, x]) => cityOf(x.slug) === city).length}곳</span></summary>${l.map(([k]) => `<h3>${areas[k].n}</h3><ul class="all6">${shopsAt(k)}</ul>`).join('')}</details>`).join('')}<p class="week">"근거"를 누르면 GenRank.com의 그 동네 질문으로 가요. ${weekText(week)} 측정</p></div></section>`,
});

// 첫 화면에서 덜어 낸 두 표: 동네 손해 순위와 이번 주에 바뀐 1위
page({
  path: 'lot/',
  og: ownCards ? `og/lot/${far1.k}.png` : 'og/six.png',
  title: `우리 동네는 얼마나 손해일까: 수도권 ${metro.length}곳 순위 | SixPick`,
  description: `AI 인기 카페에서 친구와 만나면 ${far1.n} 사람은 ${others}번 중 ${far1.lose}번, ${near1.n} 사람은 ${near1.lose}번 더 오래 가요. 수도권 ${metro.length}개 동네를 모두 셌어요. ${weekText(week)} 측정.`,
  h1: '', lead: '', out: '', read: true,
  extra: `<section class="fact"><div id="lot"><h2>AI 인기 카페로 가면 ${far1.n}${josa(far1.n, '은', '는')}<br>${others}곳 중 ${far1.lose}곳보다 손해</h2>
<p>AI 5곳 이상이 함께 꼽은 카페는 수도권 ${metro.length}개 동네 중 ${famous.length}곳에만 있어요. 그중 둘에게 가장 가까운 곳에서 만나면, ${far1.n} 사람은 다른 동네 ${others}곳 중 ${far1.lose}곳의 친구보다 더 오래 걸려요. ${near1.n} 사람은 ${near1.lose}곳뿐이에요.</p>
<table class="cost lot">${lotHead}<tbody>${lots.map(lotRow).join('')}</tbody></table>
<p class="week">GenRank.com의 추천과 전철 시간표를 겹쳐 셌어요. 5분 넘게 차이 날 때만 세요. 카페가 있는 곳: ${famous.map((k) => `<a href="${proof('k', k)}" target="_blank" rel="noopener">${areas[k].n}</a>`).join(', ')}. ${weekText(week)} 측정</p>
<h3>동네마다 친구에게 보낼 카드</h3><p class="towns">${[...lots].sort((p, q) => p.n.localeCompare(q.n, 'ko')).map((y) => `<a class="six" href="${base}/lot/${y.k}/">${y.n}</a>`).join(' ')}</p></div></section>`,
});
if (turnedAt.length) page({
  path: 'week/',
  og: 'og/six.png',
  title: `이번 주 1위가 바뀐 카페 ${turnedAt.length}곳, ${weekText(week)} | SixPick`,
  description: `AI 여섯 곳에게 한 주 뒤 같은 질문을 했더니 수도권 ${shifts.length}개 동네 중 ${turnedAt.length}곳의 1위 카페가 바뀌었어요. 지난주와 이번 주 1위를 나란히 적었어요.`,
  h1: '', lead: '', out: '', read: true,
  extra: `<section class="fact"><div id="turn"><h2>지난주 1위 카페,<br>${shifts.length}곳 중 ${turnedAt.length}곳이 바뀌었어요</h2>
<p>같은 질문을 한 주 뒤에 다시 물었을 뿐이에요.${newcomer ? ` ${esc(areas[newcomer.slug].n)} ${esc(newcomer.now[0])}${josa(newcomer.now[0], '은', '는')} 지난주엔 한 곳도 부르지 않았는데 이번 주엔 AI ${newcomer.now[2]}곳이 불러요.` : ''} 그래서 지난달에 저장해 둔 추천 대신, 만날 때마다 새로 정해요.</p>
<table class="cost turn"><thead><tr><td></td><th>지난주 1위</th><th>이번 주 1위</th></tr></thead><tbody>${turnedAt.map(turnRow).join('')}</tbody></table>
<p class="week">동네를 누르면 GenRank.com 근거로 가요. ${weekText(week)} 측정. 숫자는 여섯 AI 중 그 카페를 부른 곳</p></div><div><h3>1위가 그대로인 동네</h3><p>${shifts.filter((x) => !x.moved).map((x) => `<a href="${proof('k', x.slug)}" target="_blank" rel="noopener">${areas[x.slug].n}</a> ${esc(areas[x.slug].q.k[0][0])}`).join(', ')}</p></div></section>`,
});

// 동네마다 손해 성적표: AI 인기 카페에서 다른 동네 친구와 한 번씩 만나면 누가 더 오래 가는지. 줄마다 그 친구와 공평하게 만날 곳으로 이어진다
const marks = (x) => `<div class="fate44" role="img" aria-label="${others}번 중 ${x.lose}번은 내가, ${x.win}번은 친구가 더 오래 가요">${'<i class="lose"></i>'.repeat(x.lose)}${'<i></i>'.repeat(others - x.lose - x.win)}${'<i class="theirs"></i>'.repeat(x.win)}</div>`;
for (const [i, x] of famous.length ? lots.entries() : []) {
  const near = [...x.with].sort((p, q) => q.g - p.g), worst = near[0], name = `${x.n} 사람은`;
  const row = (w) => `<tr><th><a href="${w.url}">${areas[w.k].n}</a></th><td>${areas[w.spot].n}</td><td>${Math.round(w.far[0])}분</td><td>${Math.round(w.far[1])}분</td></tr>`;
  const head = '<thead><tr><td>친구 동네</td><th>만나는 곳</th><th>나</th><th>친구</th></tr></thead>';
  page({
    path: `lot/${x.k}/`,
    og: cardOf(`lot/${x.k}`, ogOf(x.k), { lot: x.n, lose: x.lose, win: x.win, all: others }),
    title: `${name} ${others}번 중 ${x.lose}번 손해: AI 인기 카페에서 만나면 | SixPick`,
    description: `${x.n}에서 수도권 ${others}개 동네 친구와 AI 인기 카페에서 한 번씩 만나면 ${x.lose}번은 내가, ${x.win}번은 친구가 더 오래 가요. 친구 동네마다 공평하게 만날 곳도 정해 뒀어요. ${weekText(week)} 측정.`,
    h1: '', lead: '', out: '', read: true, script: 'lot.js',
    extra: `<section class="fact"><div class="fate"><h2>${name}<br>${others}번 중 <em>${x.lose}번</em> 손해</h2>
<p>다른 동네 친구 ${others}명과 AI 인기 카페에서 한 번씩 만날 때, 내가 더 오래 가는 횟수예요. 수도권 ${metro.length}개 동네 중 ${i ? `<b>${i + 1}번째</b>로` : '<b>가장</b>'} 많아요.</p>
${marks(x)}
<p class="tell"><b class="lose">내가 더 ${x.lose}</b> <b>비슷 ${others - x.lose - x.win}</b> <b class="theirs">친구가 더 ${x.win}</b></p>
<button type="button" class="go" id="tell" data-text="${x.n} 사람은 ${others}번 중 ${x.lose}번 손해래. 너희 동네는?">친구에게 보내고 견주기</button><p class="msg" id="msg" role="status"></p>
<h3>누구를 만날 때 손해일까요</h3><p>${areas[worst.k].n} 친구와 ${areas[worst.spot].n}에서 만나면 ${minText(worst.g)} 더 가요. 동네를 누르면 둘에게 공평한 곳이 나와요.</p>
<table class="cost lot fates">${head}<tbody>${near.slice(0, 5).map(row).join('')}</tbody></table>
<details class="each"><summary>친구 동네 ${others}곳 모두 보기</summary><table class="cost lot fates">${head}<tbody>${near.slice(5).map(row).join('')}</tbody></table></details>
<h3>다른 동네는요?</h3><p class="towns">${[...lots].sort((p, q) => p.n.localeCompare(q.n, 'ko')).map((y) => (y === x ? `<b>${y.n}</b>` : `<a class="six" href="${base}/lot/${y.k}/">${y.n}</a>`)).join(' ')}</p>
<p class="week">AI 5곳 이상이 함께 꼽은 카페가 있는 ${famous.map((k) => `<a href="${proof('k', k)}" target="_blank" rel="noopener">${areas[k].n}</a>`).join(', ')} 가운데 둘에게 가장 가까운 곳에서 만난다고 쳤어요. 5분 넘게 차이 날 때만 세요. GenRank.com ${weekText(week)} 측정, 시간은 전철 시간표로 어림했어요.</p></div></section>`,
  });
}

// 모든 짝
page({
  path: 'list/',
  og: 'og/list.png',
  title: `수도권 두 동네 ${pairs.length.toLocaleString('ko')}쌍, 어디서 만날까 | SixPick`,
  description: `수도권 동네 ${metro.length}곳을 둘씩 짝지어 만날 동네를 모두 정했어요. ${popular.slice(0, 3).map(([k, l]) => `${areas[k].n} ${l.length}쌍`).join(', ')}.`,
  h1: '두 동네를<br>골라 보세요',
  lead: '목록에 없는 곳은 출발지에 직접 적으면 돼요.',
  out: '',
  read: true,
  extra: `<section class="fact"><div class="tens"><h2>지난번을 잊으면 열 번에<br>${minText(tenPlain)} 빚</h2>
<p>추천이 모인 동네는 딱 가운데에 드물어서, 늘 같은 동네에서 만나면 매번 같은 사람이 더 가요. ${pairs.length}쌍을 계산하니 평균 ${minText(tenPlain)}, 시간을 갚으면 ${minText(tenPaid)}이에요.</p><p>시간은 전철로 쟀어요. ${missPct}%의 짝은 지도에서 가운데인 동네가 시간으로는 가운데가 아니에요. 거기서 만나면 평균 ${minText(missMin)} 더 걸려요.</p><p>${areas[seen.a].n}${josa(areas[seen.a].n, '과', '와')} ${areas[seen.b].n}, 전철로 걸리는 시간이에요.</p>
<table class="cost mid"><thead><tr><td></td><th>${areas[seen.a].n}</th><th>${areas[seen.b].n}</th></tr></thead><tbody>${[['지도 가운데', seen.line], ['시간 가운데', seen.time]].map(([n, x], i) => `<tr${i ? ' class="on"' : ''}><th>${n} ${x.n}</th>${x.far.map((d) => `<td>${minText(d)}</td>`).join('')}</tr>`).join('')}</tbody></table>
<p>수도권 ${pairs.length}쌍 중 ${missPct}%가 이래요. ${seen.time.n}에는 AI ${bits(areas[seen.time.k].q.k[0][1])}곳이 추천한 카페 ${esc(areas[seen.time.k].q.k[0][0])}도 있어요.</p>
<p class="week"><a href="${proof('k', seen.time.k)}" target="_blank" rel="noopener">${seen.time.n} 카페 GenRank.com 근거</a> ${weekText(week)} 측정. 시간은 시간표로 어림한 값</p><h3>공평하면 맛집을 포기해야 할까?</h3><p>${better ? '아니었어요. ' : ''}같은 ${pairs.length}쌍이 열 번씩 만난다고 치면, 시간을 갚을 때가 딱 가운데에서만 만날 때보다 빚은 ${ours.owe < mid.owe ? '적고' : '많고'} 1위 가게를 추천한 AI는 ${better ? '많아요' : '비슷해요'}. 한 번에 가는 시간은 ${Math.abs(ours.trip - mid.trip) < 1 ? '거의 같아요' : `${minText(Math.abs(ours.trip - mid.trip))} ${ours.trip > mid.trip ? '더 걸려요' : '덜 걸려요'}`}. 카페만 보면 유명한 곳만 찾는 쪽이 낫지만 빚이 ${Math.round(fame.owe)}분으로 늘어요.</p><table class="cost three"><thead><tr><td></td><th>남은 빚</th><th>밥집 추천</th><th>카페 추천</th></tr></thead><tbody>${ways.map((w) => `<tr${w === ours ? ' class="on"' : ''}><th>${w.n}</th><td>${Math.round(w.owe)}분</td><td>AI ${w.food.toFixed(1)}곳</td><td>AI ${w.cafe.toFixed(1)}곳</td></tr>`).join('')}</tbody></table><p class="week">추천 AI 수는 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정. 많이 정해진 동네의 근거: ${popular.slice(0, 4).map(([k]) => `<a href="${proof('k', k)}" target="_blank" rel="noopener">${areas[k].n}</a>`).join(', ')}. 시간은 전철 시간표와 노선 길이로 어림했어요.</p><p class="key"><i class="old"></i>지난번을 잊으면 <i class="new"></i>시간을 갚으면</p></div><div class="tens">${tenShown.map(({ p, plain, paid, spots }) => `<div class="ten"><h3><a href="${pairUrl(p)}">${pairName(p)}</a></h3><span class="sr">열 번 만나면 지난번을 잊으면 ${minText(plain)}, 시간을 갚으면 ${minText(paid)} 차이</span>${tenBar(plain, 'old')}${tenBar(paid, 'new')}<p class="at"><span>번갈아 만난 곳</span> ${spots.slice(0, 3).map((k) => `<a href="${proof(areas[k].q.k ? 'k' : 'w', k)}" target="_blank" rel="noopener">${areas[k].n}</a>`).join(' ')}</p></div>`).join('')}
<p class="week">동네를 누르면 GenRank.com 근거로 가요. <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정, 전철 시간으로 계산</p></div></section><section class="list"><h2>만나는 동네로 찾기</h2>${popular.map(([k, l]) => `<details><summary>${areas[k].n} <span>${l.length}쌍</span></summary><p>${l.map((p) => `<a href="${pairUrl(p)}">${pairName(p)}</a>`).join(' ')}</p></details>`).join('')}
<h2>AI 네 곳 이상이 추천한 가게</h2>${Object.keys(areas).filter((k) => shopsAt(k)).map((k) => `<details><summary>${areas[k].n}</summary><p>${[...shopPages].filter(([, x]) => x.slug === k).map(([p, x]) => `<a href="${base}/${encodeURI(p)}">${esc(x.name)}</a>`).join(' ')}</p></details>`).join('')}
<h2>동네를 이미 정했다면</h2>${[...new Set(Object.values(areas).map((a) => a.s))].map((city) => `<details><summary>${city}</summary><p>${questions.filter((q) => areas[q.slug].s === city).map((q) => `<a href="${base}/${q.path}">${areas[q.slug].n} ${CAT_NAME[q.cat]}</a>`).join(' ')}</p></details>`).join('')}</section>`,
});

// 화면 조작에 쓰는 자료와 파일
fs.writeFileSync('dist/data/meet.json', JSON.stringify({ week, areas, places: starts }));
fs.writeFileSync('dist/style.css', text('src/style.css'));
fs.copyFileSync('data/rail.json', 'dist/data/rail.json');
fs.writeFileSync('dist/rail.js', text('src/rail.mjs'));
fs.writeFileSync('dist/meet.js', text('src/meet.mjs').replace("'./rail.mjs'", `'./rail.js?v=${v}'`));
const linked = (f) => text(f).replace("'./card.mjs'", `'./card.js?v=${v}'`).replace("'./meet.mjs'", `'./meet.js?v=${v}'`).replace("'./rail.mjs'", `'./rail.js?v=${v}'`).replace('data/${file}`', `data/\${file}?v=${v}\``);
if (ownCards) fs.writeFileSync('dist/data/cards.json', JSON.stringify(cards));
for (const f of ['card.mjs', 'year.js', 'lot.js']) fs.writeFileSync(`dist/${f.split('.')[0]}.js`, linked(`src/${f}`));
fs.writeFileSync('dist/app.js', linked('src/app.js'));
fs.cpSync('public', 'dist', { recursive: true });
// 옛 주소로 온 사람은 첫 화면으로 보낸다
const gone = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>SixPick 첫 화면으로 가요</title><meta http-equiv="refresh" content="0;url=${base}/"><link rel="canonical" href="${site}/"></head>
<body style="font:700 18px/1.6 sans-serif;padding:32px 20px"><p>주소가 바뀌었어요. <a href="${base}/">SixPick 첫 화면으로 가기</a></p></body></html>`;
write('404.html', gone);
write('new/index.html', gone);
// 카카오 지도 키는 화면에 적지 않고, 지도를 그릴 때만 읽는다 (사이트 주소로 묶인 브라우저용 키)
const kakao = (process.env.KAKAO_JS_KEY || '').trim();
if (/^[0-9a-f]{32}$/i.test(kakao)) fs.writeFileSync('dist/data/map.json', JSON.stringify({ kakao }));
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${site}/${u}</loc><lastmod>${week}</lastmod></url>`).join('\n')}</urlset>\n`);
fs.writeFileSync('dist/.nojekyll', '');
console.log(`모인 카페를 찾아가면: ${rare.map((x) => `${x.v}곳 ${x.list.length} ${x.owe.toFixed(1)}분`).join(', ')}`);
console.log(`지도 가운데가 시간 가운데가 아닌 짝 ${missed.length} (${missPct}%), 평균 ${missMin.toFixed(1)}분 손해`);
console.log(`열 번 만나면: ${ways.map((w) => `${w.n} 빚 ${w.owe.toFixed(1)}분 밥 ${w.food.toFixed(1)} 카페 ${w.cafe.toFixed(1)} 한 번 ${w.trip.toFixed(1)}분`).join(' | ')} | 유명한 동네 ${famous.length}`);
// 화면과 README에 적은 숫자를 어디서 어떻게 셌는지. 새 측정이 나오면 같이 바뀐다
const aiSum = splitOrder.map((k) => `| [${firstOf[k].place}](${proof('k', k)}) | ${[0, 1, 2, 3, 4, 5].map((i) => firstOf[k].shops.find(([ai]) => ai === i)?.[1].replaceAll('|', '/') ?? '').join(' | ')} |`);
// 페이지마다 주소, 제목, 설명, 공유 그림이 정말 다른지 저장소에서도 볼 수 있게 적어 둔다
const kinds = [['첫 화면과 모음', /^((first|list|year|six|shop)\/)?$/], ['업종', /^q\/(?!.*--)[a-z-]+\/$/], ['두 동네', /^meet\//], ['동네마다 손해', /^lot\//], ['동네와 업종', /^q\/.*--/], ['가게', /^shop\/./]].map(([n, re]) => [n, made.filter((p) => re.test(p.path))]);
const sampleAt = made.find((p) => p.path === 'q/places-cafes--seoul-gwangjin/') ?? made.find((p) => p.path.startsWith('q/')), sampleHtml = fs.readFileSync(`dist/${decodeURI(sampleAt.path)}index.html`, 'utf8');
fs.writeFileSync('docs/pages.md', `# 따로 열리는 페이지 ${made.length}개

\`node scripts/build.mjs\`가 페이지를 만들면서 쓰는 파일입니다. 손으로 고치지 않습니다. 완성된 HTML은 GitHub Pages에만 올라가고 저장소에는 없어서, 실제로 만든 주소와 제목을 여기에 적습니다. 전체 주소는 [sitemap.xml](${site}/sitemap.xml)에 있습니다.

- 제목이 같은 페이지: ${made.length - new Set(made.map((p) => p.title)).size}개
- 설명이 같은 페이지: ${made.length - new Set(made.map((p) => p.description)).size}개
- 공유 그림: ${new Set(made.map((p) => p.og)).size}가지

${kinds.map(([n, l]) => `## ${n} ${l.length}개\n\n| 주소 | 제목 | 설명 | 공유 그림 |\n|---|---|---|---|\n${l.filter((_, i) => i % Math.max(1, Math.floor(l.length / 12)) === 0).slice(0, 12).map((p) => `| [/${decodeURI(p.path)}](${site}/${p.path}) | ${p.title.replaceAll('|', '/')} | ${p.description.replaceAll('|', '/')} | [${p.og}](${site}/${p.og}) |`).join('\n')}`).join('\n\n')}

## 한 페이지의 첫 HTML 그대로: /${decodeURI(sampleAt.path)}

스크립트를 실행하지 않고 서버가 보낸 글자입니다.

\`\`\`html
${sampleHtml.match(/<title>[\s\S]*?<meta property="og:image" [^>]*>/)[0]}
${sampleHtml.match(/<ol class="stops">[\s\S]*?<\/ol>/)[0].replace(/<svg[\s\S]*?<\/svg>/g, '')}
\`\`\`
`);
fs.writeFileSync('docs/numbers.md', `# 숫자를 센 방법

\`node scripts/build.mjs\`가 저장된 답(\`data/raw/region/\`)과 전철 자료(\`data/rail.json\`)로 다시 세어 쓰는 파일입니다. 손으로 고치지 않습니다. GenRank.com ${weekText(week)} 측정.

| 숫자 | 값 | 센 방법 | 자료 |
|---|---|---|---|
| 두 AI의 첫 카페가 다른 비율 | ${100 - samePct}% | ${splitOrder.length}개 지역에서 AI를 둘씩 견준 ${asked.length}번 중 ${asked.length - asked.filter(Boolean).length}번 | GenRank.com, 아래 표 |
| 이름이 일부만 같아도 같은 집으로 칠 때 | ${(100 - loosePct).toFixed(1)}% | 위와 같음 | GenRank.com |
| GPT 추천 중 이번 주 처음 나온 이름 | ${freshOf(2)}% | 질문 ${used}개에서 GPT가 이번 주 추천한 ${said4[2].all.toLocaleString('ko')}번 중, 앞선 3주에 GPT가 부른 적 없는 ${said4[2].fresh.toLocaleString('ko')}번. 이름이 일부만 같아도 같은 집으로 침 | GenRank.com 최근 4주 언급 |
| 여섯 AI를 합치면 | ${freshPct}% | 추천 ${sayAll.toLocaleString('ko')}번 중 ${said4.reduce((n, x) => n + x.fresh, 0).toLocaleString('ko')}번 | GenRank.com 최근 4주 언급 |
| AI 한 곳의 맨 처음 추천이 새 이름 | ${pc(one4)}% | ${one4.all.toLocaleString('ko')}번 중 ${one4.fresh}번 | GenRank.com 최근 4주 언급 |
| 여러 AI를 합친 1위가 새 이름 | ${topFresh} | 질문 ${top4.all}개의 1위 중, 앞선 3주에 어느 AI도 부르지 않던 이름 ${top4.fresh}개 | GenRank.com 최근 4주 언급 |
| 네이버 AI 둘의 첫 카페가 다른 지역 | ${naver.length}곳 중 ${naver.filter((x) => !x).length}곳 | AI 탭과 브리핑의 첫 카페. 이름이 일부만 같아도 같은 집으로 침 | GenRank.com |
| 지도 가운데와 시간 가운데가 다른 짝 | ${missPct}% | 수도권 ${metro.length}개 동네의 ${pairs.length}쌍 중 ${missed.length}쌍 | 전철 자료 |
| 지도만 보고 정할 때 더 걸리는 시간 | ${missMin.toFixed(1)}분 | 위 ${missed.length}쌍에서 오래 걸리는 사람의 평균 | 전철 자료 |
| 친구보다 더 오래 가는 짝이 가장 많은 동네 | ${far1.n}, ${others}곳 중 ${far1.lose}곳 | AI 5곳 이상이 꼽은 카페가 있는 ${famous.length}곳 가운데 가장 가까운 곳에서 만날 때, 5분 넘게 더 걸리는 친구의 동네 수. 가장 적은 곳은 ${near1.n} ${near1.lose}곳 | GenRank.com과 전철 자료 |
| 열 번 만난 뒤 남는 빚 | 가운데에서만 ${Math.round(mid.owe)}분, SixPick ${Math.round(ours.owe)}분 | ${pairs.length}쌍이 열 번씩 만난다고 치고 계산 | GenRank.com과 전철 자료 |
| 여섯 AI가 모두 꼽은 가게 | ${everyone.length}곳 | AI가 추천한 ${listed.size.toLocaleString('ko')}곳 중 | GenRank.com |

이동 시간은 시간표로 어림한 값이고, 실제 사람들의 이동 기록이 아닙니다.

## 지역마다 여섯 AI가 맨 처음 부른 카페

지역 이름을 누르면 GenRank.com 근거가 열립니다.

| 지역 | ${AI_NAME.join(' | ')} |
|---|${'---|'.repeat(AI_NAME.length)}
${aiSum.join('\n')}
`);
console.log(`dist/ 페이지 ${urls.length}개 (짝 ${pairs.length}, 질문 ${questions.length}), 지역 ${Object.keys(areas).length}곳, 쓴 질문 ${used}/${allQuestions}, ${week} 주 | ${popular.slice(0, 5).map(([k, l]) => `${areas[k].n} ${l.length}`).join(', ')} | 시간만 잴 때와 다른 짝 ${moved} | 모두 꼽은 ${everyone.length}/${listed.size}, ${byVotes.join(' ')} | 한 AI의 첫 추천이 새 이름 ${pc(one4)}%, 합친 1위가 새 이름 ${pc(top4)}% | 새 이름 ${said4.map(pc)} | 가게 ${shopCount} | 옆 동네까지 견주면 느는 짝 ${steps.length}, ${stepKm.toFixed(1)}분, ${stepFrom.toFixed(1)} → ${stepTo.toFixed(1)} | 열 번 ${tenPlain.toFixed(1)} → ${tenPaid.toFixed(1)}분, 30분 넘는 짝 ${uneven} | 가게당 AI ${aiPlain} → ${aiPaid}, 오는 거리 ${tripPlain} → ${tripPaid} | 두 AI의 첫 카페가 같음 ${samePct}% (${asked.filter(Boolean).length}/${asked.length}), 첫 가게 ${firstAi} → 합치면 ${joinedAi}, 여섯 다 다른 지역 ${allDiffer.length}/${Object.keys(firstOf).length} | 두 번 만날 때 차이 ${plainGap.toFixed(1)} → ${paidGap.toFixed(1)}분 | 예시 ${demo.name}`);
