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
  assert.ok(pages.length > 250, `${pages.length}쪽`);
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

test('첫 화면: 바로 쓰는 입력, 지도, 동네 밖으로 보내는 길, 업종 목록, GenRank 링크', () => {
  const h = fs.readFileSync('dist/index.html', 'utf8');
  assert.match(h, /<h1>/); assert.match(h, /AI 추천 사막/);
  assert.match(h, /<img src="[^"]*(map|flow)-gym(-d)?\.png"[^>]*alt="[^"]+"/);
  assert.match(h, /<form class="ck hk"/); assert.match(h, /class="[^"]*locate/); assert.match(h, /class="far"/); assert.ok((h.match(/href="[^"]*\/g\/[a-z]+\/"/g) ?? []).length >= 6);
  assert.match(h, /href="https:\/\/www\.genrank\.com\/ko-kr"/);
  const gp = fs.readFileSync('dist/g/gym/index.html', 'utf8');
  assert.match(gp, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//); assert.match(gp, /href="https:\/\/www\.genrank\.com\/ko-kr\/c\//);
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

test('창업 빈자리와 브랜드 화면: 누가 무엇을 할지 이어진다', () => {
  const o = fs.readFileSync('dist/open/hair/index.html', 'utf8');
  assert.match(o, /가장 가까운 AI 추천 매장/); assert.match(o, /href="[^"]*\/check\/\?d=\d+&amp;g=hair"/);
  for (const g of R.groups) for (const x of g.open) assert.ok(x.near == null || x.near >= 2, `${g.key} 빈자리는 2km 넘게`);
  const bs = walk('dist/b').filter((f) => f.endsWith('index.html'));
  assert.ok(bs.length >= 30, `브랜드 화면 ${bs.length}쪽`);
  const b = fs.readFileSync(bs[0], 'utf8'); assert.match(b, /매장이 없는 지역/); assert.match(b, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
  const h = fs.readFileSync('dist/index.html', 'utf8'); assert.match(h, /사장님/); assert.match(h, /창업 준비자/); assert.match(h, /브랜드 담당자/);
});

test('더 읽을거리: 변동·큰 브랜드·질문·비교 화면과 인구 출처', () => {
  for (const p of ['week', 'gap', 'q', 'compare']) {
    const h = fs.readFileSync(`dist/${p}/index.html`, 'utf8');
    assert.match(h, /출처: GenRank\.com/, p); assert.match(h, /공공데이터포털/, p);
  }
  assert.match(fs.readFileSync('dist/index.html', 'utf8'), /행정안전부 행정동 주민등록 인구/);
  assert.match(fs.readFileSync('dist/gap/index.html', 'utf8'), /매장은 많은데 AI 1~10위 밖/);
  const qs = walk('dist/q').filter((f) => f.endsWith('index.html'));
  assert.ok(qs.length >= 5, `질문 화면 ${qs.length}쪽`);
  assert.match(fs.readFileSync(qs.find((f) => f.includes('/gym/')), 'utf8'), /href="https:\/\/www\.genrank\.com\/ko-kr\/q\//);
  for (const g of R.groups) { assert.ok(g.change && Number.isInteger(g.change.newDesert), g.key); if (g.allPop) assert.ok(g.desertPop <= g.allPop, g.key); }
});

test('AI별 답·홈페이지·나이대·시도·주간 기록·대결·퀴즈 화면', () => {
  for (const p of ['age', 'sido', 'trend', 'vs', 'quiz']) {
    const h = fs.readFileSync(`dist/${p}/index.html`, 'utf8');
    assert.match(h, /출처: GenRank\.com/, p); assert.match(h, /<h1>/, p);
  }
  assert.ok(R.sido.length >= 16 && R.sido.every((s) => s.per10k > 0), '시·도 16곳 이상');
  assert.ok(R.history.length >= 2 && R.history.every((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.week)), '주간 기록');
  for (const g of R.groups) if (g.age) assert.ok(g.age.young[0] <= g.age.young[1] && g.age.old[0] <= g.age.old[1], g.key);
  const B = JSON.parse(fs.readFileSync('dist/data/brands.json', 'utf8'));
  for (const b of B.brands) assert.equal(Object.values(b.sgg).reduce((a, n) => a + n, 0), b.stores, `${b.name} 시·군·구 합 = 매장 수`);
  const quiz = fs.readFileSync('dist/quiz/index.html', 'utf8');
  for (const m of quiz.matchAll(/data-a="([^"]+)"[\s\S]*?<div class="qo">([\s\S]*?)<\/div>/g)) assert.ok(m[2].includes(`>${m[1]}<`), `퀴즈 정답이 보기에 있음: ${m[1]}`);
});

test('시·군·구 표: 모든 시·군·구가 한 줄씩, 지역 화면으로 이어짐', () => {
  const h = fs.readFileSync('dist/list/index.html', 'utf8'), d = JSON.parse(fs.readFileSync('data/result.json', 'utf8'));
  assert.equal((h.match(/<tr data-sido=/g) ?? []).length, d.sgg.length);
  assert.match(h, /href="[^"]*\/r\/\d+\/"/); assert.match(h, /data-k="p"/);
});
