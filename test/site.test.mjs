// node --test : 이름 맞추기 규칙, 계산 결과, 만들어진 모든 페이지를 검사한다 (먼저 node scripts/build.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { norm, aliasesOf, isStoreBrand } from '../src/brand.mjs';
import { josa, oneIn, pct } from '../src/render.mjs';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const pages = walk('dist').filter((f) => f.endsWith('index.html'));
const R = JSON.parse(fs.readFileSync('data/result.json'));

test('상호명 맞추기: 띄어쓰기·괄호·지점 이름을 떼고 비교', () => {
  assert.equal(norm('작심 스터디카페 (Zaksim)'), '작심스터디카페');
  const a = aliasesOf({ name: 'Jaksim Study Cafe', ent: { aliases: ['작심 스터디카페', '작심'] } });
  assert.ok(a.includes('작심스터디카페') && a.includes('작심'));
  assert.ok(aliasesOf({ name: '크린토피아 번동꿈의숲점' }).includes('크린토피아'), '지점 이름을 뗀다');
  assert.ok(!aliasesOf({ name: '커피' }).length, '흔한 말 하나로는 맞추지 않는다');
  assert.equal(isStoreBrand({ name: '네이버 예약' }), false);
  assert.equal(isStoreBrand({ name: '해머 스트렝스', ent: { type: 'fitness equipment manufacturer' } }), false);
  assert.equal(isStoreBrand({ name: '스포애니', ent: { type: 'gym chain' } }), true);
});

test('말 다듬기: 조사와 비율', () => {
  assert.equal(josa('헬스장', '은', '는'), '헬스장은');
  assert.equal(josa('카페', '은', '는'), '카페는');
  assert.equal(oneIn(0.019), '53곳 중 1곳');
  assert.equal(pct(0.0019), '0.2%');
});

test('계산 결과가 말이 된다', () => {
  assert.ok(R.groups.length >= 6);
  for (const g of R.groups) {
    assert.ok(g.total > 0 && g.ai <= g.total && g.share >= 0 && g.share <= 1, g.key);
    assert.ok(g.deserts <= g.dongs, `${g.key} 사막 동 수`);
    assert.ok(g.brands.length >= 5, `${g.key} AI 순위 브랜드`);
    assert.equal(g.ai, R.sgg.reduce((a, s) => a + (s.g[g.key]?.ai ?? 0), 0), `${g.key} 시군구 합 = 전국`);
  }
  assert.ok(R.sgg.length > 200 && R.dong.length > 3000);
});

test('모든 페이지: 제목·설명·주소·공유 그림·두 출처·측정 주', () => {
  assert.ok(pages.length > 150, `${pages.length}쪽`);
  const titles = new Set(), descs = new Set();
  for (const p of pages) {
    const h = fs.readFileSync(p, 'utf8');
    const t = h.match(/<title>([^<]+)<\/title>/)?.[1], d = h.match(/name="description" content="([^"]+)"/)?.[1];
    assert.ok(t && d, `${p} 제목·설명`);
    assert.ok(!titles.has(t) && !descs.has(d), `${p} 제목·설명이 다른 페이지와 같음`); titles.add(t); descs.add(d);
    assert.match(h, /rel="canonical"/, p); assert.match(h, /og:image/, p);
    assert.match(h, /출처: GenRank\.com/, p); assert.match(h, /공공데이터포털/, p); assert.match(h, /\d{4}년 \d+월 \d+일 주/, p);
  }
});

test('첫 화면: 가게 자리 계산기 하나 (업종·자리·간판 → 주민 수)', () => {
  const h = fs.readFileSync('dist/index.html', 'utf8');
  assert.match(h, /<h1>여기에 가게를 내면/); assert.match(h, /AI 추천 사막/);
  assert.match(h, /<select id="tg"/); assert.match(h, /id="tq"/); assert.match(h, /class="pill locate"/); assert.match(h, /class="t-brands"/);
  assert.match(h, /<canvas[^>]*aria-label="[^"]+"/); assert.match(h, /AI가 이 가게로 보내 줄 주민 <b>약 [\d,]+명<\/b>/);
  assert.match(h, /내 이름\(개인 가게\)/); assert.match(h, /class="spots"/);
  assert.match(h, /사장님/); assert.match(h, /창업 준비자/); assert.match(h, /브랜드 담당자/);
  assert.match(h, /href="https:\/\/www\.genrank\.com\/ko-kr"/); assert.match(h, /행정안전부 행정동 주민등록 인구/);
  const gp = fs.readFileSync('dist/g/gym/index.html', 'utf8');
  assert.match(gp, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//); assert.match(gp, /href="https:\/\/www\.genrank\.com\/ko-kr\/c\//);
});

test('좋은 자리 계산: 순서와 브라우저 계산기 자료', () => {
  for (const g of R.groups) {
    assert.ok(g.spots?.length >= 5, `${g.key} 자리 ${g.spots?.length}`);
    for (let i = 1; i < g.spots.length; i++) assert.ok(g.spots[i - 1].pop >= g.spots[i].pop, `${g.key} 순서`);
    const sim = JSON.parse(fs.readFileSync(`dist/data/sim/${g.key}.json`, 'utf8'));
    assert.ok(sim.length > 1000 && sim[0].length === 11, `${g.key} 계산 자료`);
  }
  const gi = fs.readFileSync('dist/g/index.html', 'utf8'); assert.equal((gi.match(/<li><a href="[^"]*\/g\/[a-z]+\/"/g) ?? []).length, R.groups.length);
});

test('키가 어디에도 없다', () => {
  const key = (process.env.GENRANK_API_KEY || '').trim();
  for (const f of [...walk('dist'), ...walk('src'), ...walk('scripts'), 'README.md'].filter((x) => fs.existsSync(x) && !/\.(png|gz)$/.test(x))) {
    const s = fs.readFileSync(f, 'utf8');
    if (key) assert.ok(!s.includes(key), `${f}에 GenRank 키`);
    assert.doesNotMatch(s, /Bearer [A-Za-z0-9_-]{20,}/, f);
  }
});

test('흔한 AI 디자인을 쓰지 않는다', () => {
  const css = fs.readFileSync('src/style.css', 'utf8');
  assert.doesNotMatch(css, /gradient\(|backdrop-filter|border-left:/);
  assert.doesNotMatch(fs.readFileSync('dist/index.html', 'utf8'), /\p{Extended_Pictographic}/u);
});

test('브랜드 화면: 매장이 없는 지역에서 계산기로 이어진다', () => {
  const bs = walk('dist/b').filter((f) => f.endsWith('index.html'));
  assert.ok(bs.length >= 30, `브랜드 화면 ${bs.length}쪽`);
  const b = fs.readFileSync(bs[0], 'utf8'); assert.match(b, /매장이 없는 지역/); assert.match(b, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
  assert.match(b, /href="[^"]*\/\?g=[a-z]+&amp;sgg=\d+&amp;b=/);
  const nf = fs.readFileSync('dist/404.html', 'utf8'); assert.match(nf, /location\.replace/);
});

test('시험 화면 /new/: 데이터와 비밀값', () => {
  const h = fs.readFileSync('dist/new/index.html', 'utf8'), D = JSON.parse(h.match(/type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.ok(Object.keys(D.R).length >= 70 && Object.values(D.Q).flatMap(Object.keys).length > 500, '지역과 질문 수');
  assert.ok(!/__[A-Z]+__/.test(h), '채우지 않은 자리'); assert.match(h, /name="robots" content="noindex"/);
  assert.ok(!/appkey=[0-9a-f]{32}/i.test(h), '지도 키는 화면에 적지 않는다');
});
