// data/ → dist/ : 화면 하나짜리 정적 사이트 (설치할 패키지 없음)
//   SITE_URL=https://lyh030526.github.io/ai-desert-map node scripts/build.mjs
import fs from 'node:fs';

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
const menu = read('src/menu.json'); // [메뉴 낱말들, 업종, 가게 이름에서 찾을 정규식]

const bits = (n) => n.toString(2).replaceAll('0', '').length;
const sameName = (name) => name.replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase();

// ---- 1. 질문마다 표 세기: 이번 주 답에서 가게마다 어느 AI가 불렀는지 ----
const regions = {}; // {지역: [이름, 시·도, 동네면 1]}
const questions = {}; // {지역: {업종: [찾는 것, 답한 AI, 불린 가게 수, 상위 10곳 [이름, 고른 AI, 4주 언급]]}}
const named = []; // 이름에 메뉴 말이 들어간 가게: [이름, 고른 AI, 4주 언급, 지역, 업종, 답한 AI, 지난 답이면 1]
const stat = { questions: 0, picked: 0, six: 0 };
let week = '';

for (const file of fs.readdirSync('data/raw/region')) {
  const q = read(`data/raw/region/${file}`);
  const [category, slug] = q.question.slug.split('--');
  const region = bySlug[slug];
  if (!region) continue;
  const [place, ...what] = q.question.text.replace(/ 추천해 줘$/, '').split(' ');
  if (q.week_start > week) week = q.week_start;

  const mentions = {}; // 최근 4주 언급 횟수
  for (const [id, , count] of q.cells) mentions[id] = (mentions[id] ?? 0) + count;

  const shops = new Map();
  let answered = 0;
  for (const answer of q.responses) {
    const ai = aiOf(answer.model_id);
    if (ai < 0) continue;
    if (answer.entities.length) answered |= 1 << ai;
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

  stat.questions++;
  if (bits(ranked[0].votes) >= 3) stat.picked++;
  if (bits(ranked[0].votes) === 6) stat.six++;

  const isMenu = (name) => menu.some(([, c, re]) => c === category && new RegExp(re).test(name.replace(/\s/g, '')));
  for (const s of ranked) if (isMenu(s.name)) named.push([s.name, s.votes, s.count, slug, category, answered]);
  // 이번 주에는 안 불렸지만 최근 4주에 불린 메뉴 가게
  const now = new Set(ranked.flatMap((s) => [...s.ids]));
  for (const [id, name] of q.entities) {
    if (now.has(id) || !isMenu(name)) continue;
    let votes = 0, count = 0;
    for (const [entity, model, n] of q.cells) {
      if (entity !== id || !(n > 0) || aiOf(model) < 0) continue;
      votes |= 1 << aiOf(model);
      count += n;
    }
    if (votes) named.push([name, votes, count, slug, category, 63, 1]);
  }

  const city = region.level === 'sido' ? region : byId[region.parent_id];
  regions[slug] ??= [place, SHORT[city?.name_ko] ?? '', region.level === 'sido' ? 0 : 1];
  (questions[slug] ??= {})[category] = [what.join(' '), answered, ranked.length, ranked.slice(0, 10).map((s) => [s.name, s.votes, s.count])];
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
const asked = {}; // {시군구코드: [동네 질문 지역, 시·도 질문 지역]}
for (const level of [1, 0])
  for (const slug in regions) if (regions[slug][2] === level) for (const code of codesOf(bySlug[slug])) (asked[code] ??= []).push(slug);

// ---- 3. 동네 이름 사전: 동 이름 → 시·군·구, 시·군·구 가운데 위치 ----
const index = Object.fromEntries(districts.map((d, i) => [d[2], i]));
const sum = districts.map(() => [0, 0, 0]);
const towns = {}; // {동 이름: [시·군·구 번호]}
for (const [name, , code, dong, lon, lat] of places) {
  if (!dong || lon == null || index[code] == null) continue;
  const i = index[code], s = sum[i];
  s[0] += lon; s[1] += lat; s[2]++;
  const list = (towns[name] ??= []);
  if (!list.includes(i)) list.push(i);
}
const cities = districts.map(([name, sido, code], i) => {
  const [x, y, n] = sum[i];
  return [name, GWANGJU.includes(code) ? '광주' : (SHORT[sido] ?? '전남'), asked[code] ?? [], +(x / (n || 1)).toFixed(3), +(y / (n || 1)).toFixed(3)];
});
const aliases = Object.fromEntries(all.filter((r) => regions[r.slug]).map((r) => [r.slug, r.aliases ?? []]));

// ---- 4. 화면 하나로 합치기 ----
const data = { week, R: regions, Q: questions, G: cities, T: towns, A: aliases, K: named, MENU: menu };
const [year, month, day] = week.split('-').map(Number);
const text = (file) => fs.readFileSync(file, 'utf8').trim();
const html = text('src/page.html')
  .replaceAll('__SITE__', site)
  .replace('__WEEK__', `${year}년 ${month}월 ${day}일`)
  .replace('__CSS__', () => text('src/style.css'))
  .replace('__APP__', () => text('src/app.js'))
  .replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c'));

// 옛 주소로 온 사람은 첫 화면으로 보낸다
const moved = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>SixPick 첫 화면으로 가요</title><meta http-equiv="refresh" content="0;url=${base}/"><link rel="canonical" href="${site}/"></head>
<body style="font:700 18px/1.6 sans-serif;padding:32px 20px"><p>주소가 바뀌었어요. <a href="${base}/">SixPick 첫 화면으로 가기</a></p></body></html>`;

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/data', { recursive: true });
fs.mkdirSync('dist/new');
fs.writeFileSync('dist/index.html', html);
fs.writeFileSync('dist/404.html', moved);
fs.writeFileSync('dist/new/index.html', moved);
if (fs.existsSync('public/og.png')) fs.copyFileSync('public/og.png', 'dist/og.png');
// 카카오 지도 키는 화면에 적지 않고, 지도를 그릴 때만 읽는다 (사이트 주소로 묶인 브라우저용 키)
const kakao = (process.env.KAKAO_JS_KEY || '').trim();
if (/^[0-9a-f]{32}$/i.test(kakao)) fs.writeFileSync('dist/data/map.json', JSON.stringify({ kakao }));
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc><lastmod>${week}</lastmod></url></urlset>\n`);
fs.writeFileSync('dist/.nojekyll', '');
console.log(`dist/ 질문 ${stat.questions}개, 지역 ${Object.keys(regions).length}곳, ${week} 주 | 3곳 이상이 고른 질문 ${stat.picked}개, 6곳이 모두 고른 질문 ${stat.six}개`);
