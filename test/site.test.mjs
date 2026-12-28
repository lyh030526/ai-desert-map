// node --test : 만들어진 화면과 데이터를 검사한다 (먼저 node scripts/build.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const html = fs.readFileSync('dist/index.html', 'utf8');
const D = JSON.parse(html.match(/type="application\/json">([\s\S]*?)<\/script>/)[1]);
const bits = (n) => n.toString(2).replaceAll('0', '').length;
const all = Object.entries(D.Q).flatMap(([region, q]) => Object.entries(q).map(([category, v]) => ({ region, category, v })));

test('제목·설명·주소·공유 그림·출처·측정 주', () => {
  assert.match(html, /<title>SixPick: /);
  assert.match(html, /name="description" content="[^"]{20,}"/);
  assert.match(html, /rel="canonical" href="https?:\/\/[^"]+\/"/);
  assert.match(html, /property="og:image" content="[^"]+\/og\.png"/);
  assert.ok(fs.existsSync('dist/og.png'), '공유 그림 파일');
  assert.match(html, /출처: GenRank\.com \d{4}년 \d+월 \d+일 주/);
  assert.match(html, /공공데이터포털 상가\(상권\)정보/);
  assert.doesNotMatch(html, /__[A-Z]+__/, '채우지 않은 자리');
  assert.doesNotMatch(html, /noindex/);
});

test('표 세기: 질문마다 AI 여섯 곳, 많이 고른 순서', () => {
  assert.ok(Object.keys(D.R).length >= 70 && all.length > 500, `지역 ${Object.keys(D.R).length}, 질문 ${all.length}`);
  for (const { region, category, v } of all) {
    const [what, answered, total, top] = v, id = `${region} ${category}`;
    assert.ok(D.R[region] && what && top.length && total >= top.length, id);
    for (const [name, votes, count] of top) assert.ok(name && votes > 0 && votes < 64 && (votes & ~answered) === 0 && count >= 0, `${id} ${name}`);
    for (let i = 1; i < top.length; i++) assert.ok(bits(top[i - 1][1]) >= bits(top[i][1]), `${id} 순서`);
  }
  for (let ai = 0; ai < 6; ai++) assert.ok(all.filter((x) => x.v[1] >> ai & 1).length > all.length / 2, `AI ${ai}의 답이 너무 적음`);
});

test('원본 답과 같은 표인지: 질문 하나를 손으로 다시 센다', () => {
  const [region, category] = ['mokpo', 'places-dining-western'];
  const q = JSON.parse(fs.readFileSync(`data/raw/region/${category}--${region}.json`));
  const [name, votes] = D.Q[region][category][3][0];
  const again = new Set(q.responses.filter((r) => r.entities.some((e) => e[1] === name)).map((r) => r.model_id));
  assert.equal(bits(votes), again.size, name);
});

test('지역 이름 사전: 전국 시·군·구와 동', () => {
  assert.ok(D.G.length > 200 && Object.keys(D.T).length > 2500);
  for (const [name, sido, , lon, lat] of D.G) assert.ok(sido && lon > 124 && lon < 132 && lat > 33 && lat < 39, name);
  for (const slug in D.R) assert.ok(D.G.some((g) => g[2].includes(slug)), `${slug}에 속한 시·군·구가 없음`);
});

test('키가 어디에도 없다', () => {
  const key = (process.env.GENRANK_API_KEY || '').trim();
  const files = [...walk('dist'), ...walk('src'), ...walk('scripts'), ...walk('test'), 'README.md'].filter((f) => !f.endsWith('.png') && !f.endsWith('map.json'));
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8');
    if (key) assert.ok(!s.includes(key), `${f}에 GenRank 키`);
    assert.doesNotMatch(s, /Bearer [A-Za-z0-9_-]{20,}/, f);
    assert.doesNotMatch(s, /appkey=[0-9a-f]{32}/i, f);
  }
});

test('옛 주소는 첫 화면으로', () => {
  for (const f of ['dist/404.html', 'dist/new/index.html']) assert.match(fs.readFileSync(f, 'utf8'), /http-equiv="refresh" content="0;url=[^"]*\/"/, f);
});
