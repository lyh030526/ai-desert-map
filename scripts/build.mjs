// data/ → dist/ : 첫 화면, 두 동네 짝 페이지, 질문 페이지를 정적 HTML로 만든다 (설치할 패키지 없음)
//   SITE_URL=https://lyh030526.github.io/sixpick node scripts/build.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { CAT, CAT_NAME, NAMED, USUAL, choose, inside, note, km, votes as bits, proof, pin, esc, josa, weekText } from '../src/meet.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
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
let week = '';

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

  const shops = new Map();
  for (const answer of q.responses) {
    const ai = aiOf(answer.model_id);
    if (ai < 0) continue;
    for (const [id, name] of answer.entities) {
      const key = sameName(name);
      const shop = shops.get(key) ?? { name, votes: 0, ids: new Set() };
      shop.votes |= 1 << ai;
      shop.ids.add(id);
      shops.set(key, shop);
    }
  }
  const ranked = [...shops.values()]
    .map((s) => ({ ...s, count: [...s.ids].reduce((sum, id) => sum + (mentions[id] ?? 0), 0) }))
    .sort((a, b) => bits(b.votes) - bits(a.votes) || b.count - a.count);
  if (!ranked.length) continue;

  used++;
  const city = region.level === 'sido' ? region : byId[region.parent_id];
  const area = (areas[slug] ??= { n: place, s: SHORT[city?.name_ko] ?? '', sido: region.level === 'sido', q: {} });
  area.q[letter[category]] = ranked.filter((s, i) => i < 10 || NAMED.some((x) => x.cats.includes(letter[category]) && x.re.test(s.name.replace(/\s/g, '')))).map((s) => [s.name, s.votes, s.count]);
}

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
const cityName = (d) => (GWANGJU.includes(d[2]) ? '광주' : (SHORT[d[1]] ?? '전남'));
const starts = [
  ...Object.entries(areas).flatMap(([slug, a]) => [a.n, ...(bySlug[slug].aliases ?? []).filter((x) => x !== a.n)].map((n) => [n, a.s, ...a.at])),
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
const v = createHash('sha256').update(text('src/app.js') + text('src/meet.mjs') + text('src/style.css') + week).digest('hex').slice(0, 8);
const layout = text('src/page.html');
const urls = [];
const write = (file, body) => { fs.mkdirSync(`dist/${file}`.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(`dist/${file}`, body); };
function page({ path, title, description, og = 'og.png', talk = '', h1, lead, out, extra = '', data = {} }) {
  urls.push(path);
  const fill = { SITE: site, BASE: base, V: v, URL: `${site}/${path}`, TITLE: esc(title), DESC: esc(description), OG: `${site}/${og}`, TALK: talk, H1: h1, LEAD: lead, OUT: out, EXTRA: extra, PIN: pin(63).replace('<svg', '<svg class="hand"'), WEEK: weekText(week), DATA: JSON.stringify(data).replace(/</g, '\\u003c') };
  write(`${path}index.html`, layout.replace(/__([A-Z0-9]+)__/g, (_, k) => fill[k]));
}
const firsts = (pick) => pick.shops.map((l) => ({ ...l[0] }));
const card = (starts, pick, more) => note({ starts, pick, stops: firsts(pick), week, area: pick.name, ...more });
const shopText = (pick) => firsts(pick).map((s) => `${CAT_NAME[s.cat]} ${s.name}(AI ${bits(s.bits)}곳 추천)`).join(', ');
const ogOf = (slug) => (fs.existsSync(`public/og/${slug}.png`) ? `og/${slug}.png` : 'og.png');

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/data', { recursive: true });

// ---- 가운데인데 밀려나는 동네: 짝마다 거리로 고른 동네와 실제로 고른 동네를 견준다 ----
const cafes = zlib.gunzipSync(fs.readFileSync('data/stores.tsv.gz')).toString().split('\n').map((l) => l.split('\t')).filter((r) => r[1] === 'cafe').map((r) => [+r[7], +r[8]]);
const pushed = {}; // {거리로 가운데인 동네: {all:번, to:{옮겨 간 동네: 번}}}
for (const { pick: p } of pairs) { const m = (pushed[p.middle.slug] ??= { all: 0, out: 0, to: {} }); m.all++; if (p.moved) { m.out++; m.to[p.slug] = (m.to[p.slug] ?? 0) + 1; } }
const crowd = metro.filter((k) => areas[k].q.k?.length).map((k) => ({ k, n: areas[k].n, cafes: cafes.filter((c) => km(c, areas[k].at) < 2).length, top: areas[k].q.k[0], ...(pushed[k] ?? { all: 0, out: 0, to: {} }) }));
const out3 = crowd.filter((x) => x.all >= 30).sort((a, b) => b.out / b.all - a.out / a.all).slice(0, 3); // 가장 자주 밀려나는 세 곳
const firm = crowd.filter((x) => x.cafes >= 300).sort((a, b) => bits(b.top[1]) - bits(a.top[1]) || a.cafes - b.cafes)[0]; // 카페는 적어도 추천이 가장 모인 곳

/** 밀려나는 동네에서 옮겨 간 동네로 잇는 그림. 굵을수록 여러 쌍 */
function chart() {
  const flow = Object.entries(pushed).flatMap(([a, m]) => Object.entries(m.to).map(([b, n]) => ({ a, b, n }))).filter((f) => f.n >= 8 && areas[f.a].s === '서울' && areas[f.b].s === '서울').sort((x, y) => y.n - x.n);
  const keys = [...new Set(flow.flatMap((f) => [f.a, f.b]))], at = keys.map((k) => areas[k].at), W = 560, H = 430, cos = Math.cos((37.5 * Math.PI) / 180);
  const x0 = Math.min(...at.map((p) => p[0])), x1 = Math.max(...at.map((p) => p[0])), y0 = Math.min(...at.map((p) => p[1])), y1 = Math.max(...at.map((p) => p[1]));
  const k = Math.min((W - 130) / ((x1 - x0) * cos), (H - 130) / (y1 - y0)), X = (p) => W / 2 + (p[0] - (x0 + x1) / 2) * cos * k, Y = (p) => H / 2 + 14 - (p[1] - (y0 + y1) / 2) * k;
  const into = {};
  for (const f of flow) into[f.b] = (into[f.b] ?? 0) + f.n;
  const line = flow.map((f) => {
    const [ax, ay, bx, by] = [X(areas[f.a].at), Y(areas[f.a].at), X(areas[f.b].at), Y(areas[f.b].at)], cx = (ax + bx) / 2 + (by - ay) * 0.18, cy = (ay + by) / 2 - (bx - ax) * 0.18;
    return `<path stroke-width="${(1.5 + f.n / 7).toFixed(1)}" d="M${ax.toFixed(0)} ${ay.toFixed(0)}Q${cx.toFixed(0)} ${cy.toFixed(0)} ${bx.toFixed(0)} ${by.toFixed(0)}"/>`;
  });
  const goals = Object.keys(into).sort((a, b) => into[b] - into[a]).slice(0, 2);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="가운데인데 밀려나 옮겨 간 짝: ${flow.map((f) => `${areas[f.a].n}에서 ${areas[f.b].n} ${f.n}쌍`).join(', ')}">${line.join('')}${keys.map((s) => {
    const x = X(areas[s].at), y = Y(areas[s].at), goal = goals.includes(s), high = y < H / 2 && !goal, side = x > W - 90 ? 'end' : x < 90 ? 'start' : 'middle';
    const mark = goal ? pin(63).replace('<svg', `<svg x="${(x - 20).toFixed(1)}" y="${(y - 51).toFixed(1)}" width="40" height="51"`) : `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="8" fill="#fff" stroke="#16181d" stroke-width="4"/>`;
    const words = goal ? `${areas[s].n} +${into[s]}쌍` : pushed[s]?.out >= 8 ? `${areas[s].n} -${pushed[s].out}쌍` : areas[s].n;
    return `<g>${mark}<text x="${x.toFixed(0)}" y="${(high ? y - 18 : y + 30).toFixed(0)}" text-anchor="${side}">${words}</text></g>`;
  }).join('')}</svg>`;
}

// ---- 거리 갚기가 정말 공평하게 만드는지: 짝마다 두 번 만난다고 치고 차이를 잰다 ----
const spread = (l) => Math.max(...l) - Math.min(...l), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const twice = pairs.map((p) => { const at = [areas[p.a].at, areas[p.b].at], next = choose(areas, at, USUAL, p.pick.far); return [spread(p.pick.far) * 2, spread(next.far.map((d, i) => d + p.pick.far[i]))]; });
const [plainGap, paidGap] = [0, 1].map((i) => mean(twice.map((t) => t[i])));

// 첫 화면
const demoStarts = [{ n: '부천역', at: [126.782, 37.484] }, { n: '노원역', at: [127.061, 37.655] }];
const lastAt = { n: '영등포', at: areas['seoul-yeongdeungpo'].at }, demoLast = { n: lastAt.n, far: demoStarts.map((s) => km(s.at, lastAt.at)) };
const demo = choose(areas, demoStarts.map((s) => s.at), USUAL, demoLast.far);
const shown = ['gg-bucheon--seoul-nowon', 'gg-ilsan--gg-bundang', 'seoul-gangnam--seoul-mapo', 'incheon-songdo--seoul-gwangjin'].map((id) => pairs.find((p) => id === `${p.a}--${p.b}` || id === `${p.b}--${p.a}`)).filter(Boolean);
const [worst] = out3, cafeLink = (x) => `<a href="${proof('k', x.k)}" target="_blank" rel="noopener">AI ${bits(x.top[1])}곳, ${esc(x.top[0])}</a>`;
const crowdRow = (x) => `<tr><th>${x.n}</th><td>${x.cafes.toLocaleString('ko')}곳</td><td>${cafeLink(x)}</td><td>${Math.round((x.out / x.all) * 100)}%</td></tr>`;
page({
  path: '',
  title: 'SixPick: 우리 어디서 만나? 지난번에 온 거리까지 셈하는 약속 장소',
  description: '지난번에 더 멀리 온 친구가 이번엔 덜 오게, 지금까지 온 거리를 셈해서 만날 동네를 정해 줘요. AI 여섯 곳이 많이 추천한 밥집과 카페, 걸어 다닐 코스까지 한 장으로 보내세요.',
  talk: '<p class="talk"><span class="me">나만 맨날 멀리 가…</span><span class="you">그럼 어디서 봐?</span></p>',
  h1: '이번엔 네가 덜 와',
  lead: '친구와 지금까지 온 거리를 셈해서, 이번 약속은 공평한 동네와 걸어 다닐 코스로 정해 드려요.',
  out: card(demoStarts, demo, { head: '예시: 지난번엔 영등포에서 만났다면', last: demoLast }),
  data: { starts: demoStarts, last: lastAt, demo: true },
  extra: `<section class="fact"><div><h2>카페 많은 ${worst.n},<br>가운데여도 밀려나요</h2>
<p>수도권 동네 ${metro.length}곳을 둘씩 짝지은 ${pairs.length.toLocaleString('ko')}쌍을 계산했어요. ${worst.n}${josa(worst.n, '이', '가')} 거리로 딱 가운데인 ${worst.all}쌍 가운데 <b>${worst.out}쌍(${Math.round((worst.out / worst.all) * 100)}%)은 다른 동네에서 만나는 게 나았어요.</b> 가게는 많은데 AI들이 함께 꼽는 1위가 없거든요.</p>
<table class="crowd"><thead><tr><th>동네</th><th>2km 안 카페</th><th>1위 카페를 추천한 AI</th><th>밀려난 비율</th></tr></thead><tbody>${[...out3, firm].map(crowdRow).join('')}</tbody></table>
<h3>두 번만 만나도 차이가 ${plainGap.toFixed(1)}km에서 ${paidGap.toFixed(1)}km로</h3>
<p>${pairs.length.toLocaleString('ko')}쌍이 두 번 만난다고 치고 재 봤어요. 매번 가운데에서 만나면 한 사람이 평균 ${plainGap.toFixed(1)}km를 더 다녀요. 지난번 거리를 셈하면 ${paidGap.toFixed(1)}km로 줄어요.</p>
<p class="week"><a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정과 공공데이터포털 상가정보로 계산</p></div><figure>${chart()}<figcaption>가운데인데 밀려난 짝(-)과 대신 만나는 짝(+). 선이 굵을수록 많아요.</figcaption></figure></section>
<section class="pairs"><h2>다른 두 곳은 어디서 만날까요</h2><ul>${shown.map((p) => `<li><a href="${pairUrl(p)}">${pairName(p)} <span>${p.pick.name}</span></a></li>`).join('')}</ul><a class="all" href="${base}/list/">모든 짝 보기</a></section>`,
});

// 두 동네 짝 페이지
for (const p of pairs) {
  const { pick } = p, s = [p.a, p.b].map((k) => ({ n: areas[k].n, at: areas[k].at }));
  const near = pairs.filter((q) => q !== p && (q.a === p.a || q.b === p.a || q.a === p.b || q.b === p.b)).sort((x, y) => km(x.pick.at, pick.at) - km(y.pick.at, pick.at) || x.pick.max - y.pick.max).slice(0, 4);
  page({
    path: `meet/${p.a}--${p.b}/`,
    title: `${s[0].n} ${s[1].n} 중간 만남 장소: ${pick.name} 밥집과 카페 | SixPick`,
    description: `${s[0].n}${josa(s[0].n, '과', '와')} ${s[1].n}에서 출발하면 ${pick.name}에서 만나요. ${shopText(pick)}. ${weekText(week)} 측정.`,
    og: ogOf(pick.slug),
    h1: `${s[0].n}, ${s[1].n}<br>어디서 만나?`,
    lead: '출발지를 역이나 동 이름으로 바꾸면 더 정확해요.',
    out: card(s, pick),
    data: { starts: s },
    extra: `<section class="pairs"><h2>지난번에 한쪽으로 갔다면</h2><ul>${[p.a, p.b].map((k, i) => `<li><a href="${base}/?${esc(new URLSearchParams([...s.map((x) => ['p', `${x.n}~${x.at.join('~')}`]), ['l', `${s[i].n}~${s[i].at.join('~')}`]]))}">지난번 ${s[i].n} <span>이번엔 ${choose(areas, s.map((x) => x.at), USUAL, s.map((x) => km(x.at, s[i].at))).name}</span></a></li>`).join('')}</ul></section>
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
    out: card([], pick, { head: `${area.n} ${name} 약속`, why: here.length ? `수도권 짝 ${pairs.length.toLocaleString('ko')}쌍 가운데 ${here.length}쌍이 여기서 만나요.` : `"${area.n} ${name}"${josa(name, '을', '를')} AI 여섯 곳에 물은 답에서 골랐어요.` }),
    extra: here.length ? `<section class="pairs"><h2>${area.n}에서 만나는 두 곳</h2><ul>${here.slice(0, 6).map((q) => `<li><a href="${pairUrl(q)}">${pairName(q)}</a></li>`).join('')}</ul><a class="all" href="${base}/list/">모든 짝 보기</a></section>` : `<section class="pairs"><a class="all" href="${base}/list/">다른 동네 보기</a></section>`,
  });
}

// 모든 짝
page({
  path: 'list/',
  title: `수도권 두 동네 ${pairs.length.toLocaleString('ko')}쌍, 어디서 만날까 | SixPick`,
  description: `수도권 동네 ${metro.length}곳을 둘씩 짝지어 만날 동네를 모두 정했어요. ${popular.slice(0, 3).map(([k, l]) => `${areas[k].n} ${l.length}쌍`).join(', ')}.`,
  h1: '두 동네를<br>골라 보세요',
  lead: '목록에 없는 곳은 출발지에 직접 적으면 돼요.',
  out: card(demoStarts, demo, { head: '예시: 지난번엔 영등포에서 만났다면', last: demoLast }),
  data: { starts: demoStarts, last: lastAt, demo: true },
  extra: `<section class="list"><h2>만나는 동네로 찾기</h2>${popular.map(([k, l]) => `<details><summary>${areas[k].n} <span>${l.length}쌍</span></summary><p>${l.map((p) => `<a href="${pairUrl(p)}">${pairName(p)}</a>`).join(' ')}</p></details>`).join('')}
<h2>동네를 이미 정했다면</h2>${[...new Set(Object.values(areas).map((a) => a.s))].map((city) => `<details><summary>${city}</summary><p>${questions.filter((q) => areas[q.slug].s === city).map((q) => `<a href="${base}/${q.path}">${areas[q.slug].n} ${CAT_NAME[q.cat]}</a>`).join(' ')}</p></details>`).join('')}</section>`,
});

// 화면 조작에 쓰는 자료와 파일
fs.writeFileSync('dist/data/meet.json', JSON.stringify({ week, areas, places: starts }));
fs.writeFileSync('dist/style.css', text('src/style.css'));
fs.writeFileSync('dist/meet.js', text('src/meet.mjs'));
fs.writeFileSync('dist/app.js', text('src/app.js').replace("'./meet.mjs'", `'./meet.js?v=${v}'`).replace('data/${file}`', `data/\${file}?v=${v}\``));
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
console.log(`dist/ 페이지 ${urls.length}개 (짝 ${pairs.length}, 질문 ${questions.length}), 지역 ${Object.keys(areas).length}곳, 쓴 질문 ${used}/${allQuestions}, ${week} 주 | ${popular.slice(0, 5).map(([k, l]) => `${areas[k].n} ${l.length}`).join(', ')} | 거리만 잴 때와 다른 짝 ${moved} | 밀려남 ${out3.map((x) => `${x.n} ${x.out}/${x.all}`).join(', ')} | 두 번 만날 때 차이 ${plainGap.toFixed(1)} → ${paidGap.toFixed(1)}km | 예시 ${demo.name}`);
