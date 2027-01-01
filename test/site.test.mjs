// node --test : 만들어진 페이지와 계산을 검사한다 (먼저 node scripts/build.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CAT, FOODS, ITEMS, aiShops, choose, inside, item, km, treat, votes, worth } from '../src/meet.mjs';
import { rails, mins } from '../src/rail.mjs';

const net = JSON.parse(fs.readFileSync('dist/data/rail.json', 'utf8'));
rails(net);

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const D = JSON.parse(fs.readFileSync('dist/data/meet.json', 'utf8')), A = D.areas;
const pages = walk('dist').filter((f) => f.endsWith('.html') && !/404|dist\/new/.test(f)).map((f) => [f, fs.readFileSync(f, 'utf8')]);
const pick1 = (html, re) => html.match(re)?.[1];

test('페이지마다 제 제목·설명·주소·공유 그림이 있고 겹치지 않는다', () => {
  assert.ok(pages.length > 1000, `페이지 ${pages.length}`);
  const seen = { title: new Set(), description: new Set(), canonical: new Set() };
  for (const [f, h] of pages) {
    const v = { title: pick1(h, /<title>([^<]{10,})<\/title>/), description: pick1(h, /name="description" content="([^"]{30,})"/), canonical: pick1(h, /rel="canonical" href="(https?:[^"]+\/)"/) };
    for (const k in v) { assert.ok(v[k], `${f} ${k}`); assert.ok(!seen[k].has(v[k]), `${f} ${k} 겹침: ${v[k]}`); seen[k].add(v[k]); }
    const og = pick1(h, /og:image" content="https?:\/\/[^/]+(?:\/sixpick)?\/([^"]+)"/);
    assert.ok(og && fs.existsSync(`dist/${og}`), `${f} 공유 그림 ${og}`);
    assert.equal(og === 'og.png', f === 'index.html' || f === 'dist/index.html', `${f} 공용 그림`);
    assert.doesNotMatch(h, /__[A-Z0-9]+__|undefined|NaN|noindex/, f);
  }
  const map = fs.readFileSync('dist/sitemap.xml', 'utf8');
  for (const u of seen.canonical) assert.ok(map.includes(`<loc>${u}</loc>`), `사이트맵에 없음 ${u}`);
});

test('결과가 첫 HTML에 있고 GenRank.com 질문 링크와 측정 주가 붙는다', () => {
  for (const [f, h] of pages) {
    if (h.includes('<main class="read">')) { // 약속 쪽지 없이 찾은 것만 싣는 페이지
      const fact = h.slice(h.indexOf('class="fact"'));
      assert.ok(fact.match(/https:\/\/www\.genrank\.com\/ko-kr\/q\/[a-z-]+--[a-z-]+"/g)?.length >= (f.includes('year/') ? 1 : 3), `${f} 근거 링크`);
      assert.match(fact, /\d{4}년 \d+월 \d+일 주 측정/, f);
      continue;
    }
    const out = h.slice(h.indexOf('id="out"'), h.indexOf('id="where"'));
    assert.match(out, /에서 만나요<\/h2>/, f);
    const stops = out.match(/class="stop"/g).length;
    assert.ok(out.match(/https:\/\/www\.genrank\.com\/ko-kr\/q\/(?:places|services)-[a-z-]+--[a-z-]+"/g)?.length >= stops, `${f} 근거 링크`);
    if (out.includes('class="versus"')) assert.ok(out.match(/class="versus"[\s\S]*?<\/table>/)[0].match(/genrank\.com\/ko-kr\/q\//g).length >= 4, `${f} 견준 두 동네의 근거`);
    assert.match(out, /\d{4}년 \d+월 \d+일 주 측정/, f);
  }
});

test('별칭은 도시 가운데가 아니라 제 위치를 가리킨다', () => {
  const at = (n) => D.places.find((p) => p[0] === n).slice(2);
  assert.ok(km(at('제주시'), at('서귀포')) > 20);
  for (const [n, city] of [['노형동', 'jeju'], ['사상', 'busan'], ['유성', 'daejeon'], ['계양', 'incheon']]) assert.ok(km(at(n), A[city].at) > 3, n);
});

test('첫 약속마다 다음에 비길 곳이 이번과 다르고, 막대의 숫자와 말이 맞다', () => {
  let seen = 0;
  for (const [f, h] of pages.filter(([f]) => f.includes('/meet/'))) {
    const then = h.match(/<p class="then">다음에 <b>([^<]+)<\/b>에서 만나면 (.+?)<\/p>/);
    if (!then) continue;
    seen++;
    assert.notEqual(then[1], h.match(/<h2>(.+?)에서 만나요<\/h2>/)[1], f);
    const both = [...h.matchAll(/이번 (\d+) \+ 다음 (\d+)/g)].map((m) => +m[1] + +m[2]), first = [...h.matchAll(/이번 (\d+) \+ 다음/g)].map((m) => +m[1]);
    const gap = Math.abs(both[0] - both[1]);
    if (/갚아요|빚이 없어요/.test(then[2])) assert.ok(gap <= 12, `${f} ${both}`); else assert.ok(gap <= Math.abs(first[0] - first[1]) + 2, `${f} ${both}`); // 반올림한 숫자 네 개라 2분까지 어긋난다
  }
  assert.ok(seen > 700, `${seen}쪽`);
});

test('안쪽 링크가 모두 열린다', () => {
  const have = new Set(pages.map(([, h]) => new URL(pick1(h, /rel="canonical" href="([^"]+)"/)).pathname));
  for (const [f, h] of pages) for (const [, u] of h.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) assert.ok(have.has(new URL(u, 'http://x').pathname), `${f} → ${u}`);
});

test('원본 답과 같은 추천 수인지 질문마다 다시 센다', () => {
  let n = 0;
  for (const slug in A) for (const c in A[slug].q) {
    const q = JSON.parse(fs.readFileSync(`data/raw/region/${CAT[c]}--${slug}.json`)), [name, bits] = A[slug].q[c][0];
    const same = (x) => x.replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase();
    const again = new Set(q.responses.filter((r) => r.entities.some((e) => same(e[1]) === same(name))).map((r) => r.model_id));
    assert.equal(votes(bits), again.size, `${slug} ${c} ${name}`);
    n++;
  }
  assert.ok(n > 230, `질문 ${n}`);
});

test('만날 동네: 가장 오래 걸리는 사람의 시간이 한가운데보다 크게 늘지 않는다', () => {
  const at = Object.values(A).map((a) => a.at);
  for (let i = 0; i < at.length; i++) for (let j = i; j < at.length; j++) for (const kind of [['meal', 'cafe'], ['cafe'], ['movie'], ['nail', 'meal.kr']]) {
    const p = choose(A, [at[i], at[j]], kind);
    assert.ok(p && p.shops.every((l) => votes(l[0].bits) >= 2));
    assert.ok(p.max <= p.middle.max + 7 + 1e-9);
    if (p.moved) assert.ok(p.power > p.middle.power);
  }
  const same = choose(A, [A['seoul-gangnam'].at, A['seoul-gangnam'].at]);
  assert.ok(km(same.at, A['seoul-gangnam'].at) <= 2);
  assert.ok(inside(A, 'mokpo', ['meal.w', 'cafe']).shops.length === 2);
});

test('시간 갚기: 더 걸렸던 사람은 이번에 더 오래 가지 않고, 합친 차이는 평균으로 줄어든다', () => {
  const metro = Object.values(A).filter((a) => ['서울', '경기', '인천'].includes(a.s) && !a.sido).map((a) => a.at), gap = (l) => Math.abs(l[0] - l[1]);
  let n = 0, before = 0, after = 0;
  for (let i = 0; i < metro.length; i++) for (let j = i + 1; j < metro.length; j += 3) {
    const at = [metro[i], metro[j]], one = choose(A, at), two = choose(A, at, undefined, one.far), more = one.far[0] > one.far[1] ? 0 : 1;
    if (gap(one.far) >= 12) assert.ok(two.far[more] <= one.far[more] + 6, `${one.name} → ${two.name}`);
    before += gap(one.far) * 2; after += gap(two.far.map((d, k) => d + one.far[k])); n++;
  }
  assert.ok(n > 200 && after < before * 0.75, `${(before / n).toFixed(1)} → ${(after / n).toFixed(1)}`);
  // 차이가 없으면 셈하지 않은 것과 같다
  assert.equal(choose(A, [metro[0], metro[9]], undefined, [7, 7]).slug, choose(A, [metro[0], metro[9]]).slug);
});

test('전철 시간: 운영 시간표와 어긋나지 않고, 어디서든 숫자가 나온다', () => {
  const at = (n, l) => { const s = net.stops.find((x) => x[0] === n && (!l || x[3] === l)); return [s[1], s[2]]; }, t = (a, b) => mins(at(a), at(b));
  // 각 역 정차 열차를 기다려(3~5분) 타고 가는 시간의 범위
  for (const [a, b, low, high] of [['강남', '홍대입구', 36, 46], ['부천', '영등포', 18, 30], ['수원', '서울역', 55, 72], ['수서', '동탄', 18, 30], ['강남', '판교', 13, 24]]) assert.ok(t(a, b) >= low && t(a, b) <= high, `${a} ${b} ${t(a, b).toFixed(0)}분`);
  assert.ok(Math.abs(t('노원', '강남') - t('강남', '노원')) < 4);
  assert.ok(new Set(net.stops.map((s) => s[0])).size > 600);
  for (const [, , x, y] of D.places.filter((_, i) => i % 40 === 0)) { const m = mins([x, y], [126.978, 37.566]); assert.ok(m > 0 && m < 900, `${x},${y} ${m}`); } // 제주에서 서울까지 버스로 어림해도 유한하다
});

test('코스 칸: 짧은 말이 오가도 같고, 이상한 말은 버린다', () => {
  for (const k in ITEMS) assert.equal(item(k).code, k);
  for (const f in FOODS) if (f) assert.equal(item(`meal.${f}`).code, `meal.${f}`);
  assert.equal(item('t~방탈출 카페').n, '방탈출 카페');
  for (const bad of ['', 'zzz', 't~', 'constructor', '__proto__']) assert.equal(item(bad), null, bad);
  for (const x of [...Object.values(ITEMS), ...Object.values(FOODS)]) assert.ok(x.cats || x.fit || x.n === '아무거나', x.n);
  const pasta = Object.entries(A).filter(([k, a]) => aiShops(a, k, item('meal.pasta')).length);
  assert.ok(pasta.length > 20, `파스타 집이 있는 동네 ${pasta.length}`);
  for (const [k, a] of pasta) assert.match(aiShops(a, k, item('meal.pasta'))[0].name, /파스타|스파게티/);
});

test('출발지 사전: 좌표가 모두 우리나라 안', () => {
  assert.ok(D.places.length > 3500, D.places.length);
  for (const [n, sub, x, y] of D.places) assert.ok(n && sub && x > 124 && x < 132 && y > 33 && y < 39, `${n} ${sub}`);
});

test('키가 어디에도 없다', () => {
  const key = (process.env.GENRANK_API_KEY || '').trim();
  for (const f of [...walk('dist'), ...walk('src'), ...walk('scripts'), ...walk('test'), 'README.md'].filter((f) => !f.endsWith('.png') && !f.endsWith('map.json'))) {
    const s = fs.readFileSync(f, 'utf8');
    if (key) assert.ok(!s.includes(key), `${f}에 GenRank 키`);
    assert.doesNotMatch(s, /Bearer [A-Za-z0-9_-]{20,}|appkey=[0-9a-f]{32}/i, f);
  }
});

test('사서 갚기: 덜 걸린 사람에게 빚만큼 더하고 최저임금으로 어림한다', () => {
  assert.deepEqual(treat([57, 45]), [0, 12]);
  assert.deepEqual(treat([30, 70], { far: [58, 26] }), null); // 합쳐서 10분 안이면 이미 갚은 것
  assert.deepEqual(treat([40, 40], { far: [58, 26] }), [0, 32]);
  assert.equal(treat([50, 48]), null);
  assert.equal(treat([50, 40, 30]), null);
  assert.equal(worth(60), '10,700원');
  assert.equal(worth(32), '5,710원');
});

test('이번 주 처음 나온 이름: 원본 4주 답에서 다시 센 GPT 비율이 화면에 적힌 값과 같다', () => {
  const same = (x) => x.replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toLowerCase(), used = new Set(Object.values(CAT));
  let all = 0, fresh = 0;
  for (const f of fs.readdirSync('data/raw/region')) {
    if (!used.has(f.split('--')[0])) continue;
    const q = JSON.parse(fs.readFileSync(`data/raw/region/${f}`)), gpt = q.responses.find((r) => r.model_id.startsWith('openai/'));
    if (!gpt) continue;
    const name = new Map([...q.entities, ...q.responses.flatMap((r) => r.entities)].map((e) => [e[0], same(e[1])]));
    for (const key of new Set(gpt.entities.map((e) => same(e[1])))) {
      let n = 0;
      for (const [id, m, count] of q.cells) if (m === gpt.model_id && name.get(id) && (name.get(id).includes(key) || key.includes(name.get(id)))) n += count;
      all++; if (n <= 1) fresh++;
    }
  }
  const pct = Math.round((fresh / all) * 100);
  assert.ok(fs.readFileSync('dist/first/index.html', 'utf8').includes(`${pct}%는 새 이름`), `${pct}`);
});

test('지난주 1위 카페가 바뀐 동네: 원본 주별 기록에서 다시 세어 화면의 수와 표가 맞다', () => {
  const html = fs.existsSync('dist/week/index.html') ? fs.readFileSync('dist/week/index.html', 'utf8') : '', said = html.match(/지난주 1위 카페,<br>(\d+)곳 중 (\d+)곳/);
  if (!said) return; // 새 측정이 막 나와 주별 기록을 아직 못 받은 때
  const rows = [...html.slice(said.index).matchAll(/<tr><th><a href="[^"]*\/q\/([^"]+)"[^>]*>[^<]*<\/a><\/th><td>([^<]+)<small>(\d)곳에서 (\d)곳<\/small><\/td><td>([^<]+)<small>(\d)곳에서 (\d)곳/g)];
  assert.equal(rows.length, +said[2]);
  const six = [/^anthropic\//, /^google\//, /^openai\//, /google-ai-overview$/, /naver-ai-mode$/, /naver-ai-overview$/];
  for (const [, q, old, a0, a1, now, b0, b1] of rows) {
    const h = JSON.parse(fs.readFileSync(`data/raw/history/${q}.json`, 'utf8'));
    const n = (name, back) => new Set(h.shops.find(([x]) => x.replace(/&/g, '&amp;') === name)[1].at(-back).map((i) => six.findIndex((re) => re.test(h.models[i]))).filter((i) => i >= 0)).size;
    assert.deepEqual([n(old, 2), n(old, 1), n(now, 2), n(now, 1)], [+a0, +a1, +b0, +b1], q);
    assert.ok(+a1 < +b1, q);
    assert.ok(h.shops.every(([, l]) => new Set(l.at(-2).map((i) => six.findIndex((re) => re.test(h.models[i]))).filter((i) => i >= 0)).size <= +a0), `${q} 지난주 1위`);
  }
});

test('손해 보는 동네: 원본 답과 전철 시간에서 다시 세어 45곳의 수가 맞다', () => {
  const html = fs.readFileSync('dist/lot/index.html', 'utf8'), rows = [...html.matchAll(/\/q\/places-cafes--([^"]+)"[^>]*>([^<]+)<\/a><\/th><td>(\d+)곳<\/td><td>(\d+)곳/g)].map(([, k, n, lose, win]) => ({ k, n, lose: +lose, win: +win }));
  const home = Object.keys(A).filter((k) => ['서울', '경기', '인천'].includes(A[k].s) && !A[k].sido), big = home.filter((k) => votes(A[k].q.k?.[0]?.[1] ?? 0) >= 5);
  assert.equal(rows.length, home.length);
  for (const { k, n, lose, win } of rows) {
    const g = home.filter((j) => j !== k).map((j) => { const [x, y] = big.map((c) => [mins(A[k].at, A[c].at), mins(A[j].at, A[c].at)]).sort((p, q) => Math.max(...p) - Math.max(...q))[0]; return x - y; });
    assert.deepEqual([g.filter((v) => v > 5).length, g.filter((v) => v < -5).length], [lose, win], n);
  }
  const top = html.match(/<h1>AI 인기 카페로 가면 ([^ ]+)[은는]<br>(\d+)곳 중 (\d+)곳/);
  assert.deepEqual([top[1], +top[2], +top[3]], [rows[0].n, home.length - 1, Math.max(...rows.map((x) => x.lose))]);
});

test('동네마다 손해 쪽: 제목의 횟수가 줄마다 적힌 시간에서 다시 센 수와 맞고, 줄마다 그 친구와 만날 곳으로 이어진다', () => {
  const lots = pages.filter(([f]) => /\/lot\/[^/]+\/index/.test(f));
  assert.ok(lots.length >= 40, `${lots.length}쪽`);
  for (const [f, h] of lots) {
    const [, all, lose] = h.match(/(\d+)번 중 <em>(\d+)번<\/em> 손해/), me = f.split(path.sep).at(-2);
    const rows = [...h.matchAll(/<tr><th><a href="[^"]*\/meet\/([^"]+)--([^"]+)\/">[^<]+<\/a><\/th><td>[^<]+<\/td><td>(\d+)분<\/td><td>(\d+)분/g)];
    assert.equal(rows.length, +all, f);
    assert.ok(rows.every(([, a, b]) => a === me || b === me), f);
    const diff = rows.map((r) => r[3] - r[4]); // 반올림한 분이라 5분 언저리는 어긋날 수 있다
    assert.ok(diff.filter((d) => d > 6).length <= +lose && +lose <= diff.filter((d) => d >= 5).length, `${f} ${lose}`);
    assert.equal(h.match(/<i class="lose"><\/i>/g)?.length ?? 0, +lose, f);
  }
});
