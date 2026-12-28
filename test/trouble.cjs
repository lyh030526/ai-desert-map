// 브라우저로 안 되는 상황을 일부러 만들어 화면 안내를 확인한다 (먼저 node scripts/build.mjs)
//   node test/trouble.cjs
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve('dist'), PORT = 4191, types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
// 사이트가 /ai-desert-map/ 같은 하위 주소로 만들어졌으면 그 앞부분을 떼고 dist에서 찾는다
const BASE = (fs.readFileSync('dist/index.html', 'utf8').match(/name="data" content="([^"]*)\/data\/"/) ?? [, ''])[1];
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (BASE && p.startsWith(BASE + '/')) p = p.slice(BASE.length); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const U = `http://localhost:${PORT}${BASE}`, fake = fs.readFileSync('test/fake-kakao.js', 'utf8');
const places = JSON.parse(fs.readFileSync('dist/data/places.json')), d1 = places.find((p) => p[0] === '역삼1동');
let fail = 0;
const ok = (name, cond, got) => { console.log(`${cond ? '통과' : '실패'} ${name} | ${String(got).replace(/\s+/g, ' ').slice(0, 110)}`); if (!cond) fail++; };
(async () => {
  const b = await chromium.launch();
  const page = async (opt = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...opt }); await c.route((url) => !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url.href), (r) => r.abort()); return c.newPage(); }; // 바깥 글꼴은 막아 검사가 글꼴 서버에 묶이지 않게
  let p, t;
  // 1. 동네 이름이 안 맞음
  p = await page(); await p.goto(`${U}/check/`); await p.fill('#cq', '없는동네이름'); await p.click('form.ck button[type=submit]'); await p.waitForTimeout(800);
  t = await p.textContent('.check .out'); ok('동네 없음', /맞는 동이 없어요/.test(t), t);
  // 2. 동네 목록을 못 받음
  p = await page(); await p.route('**/data/places.json', (r) => r.abort()); await p.goto(`${U}/check/`); await p.fill('#cq', '역삼'); await p.waitForTimeout(800);
  t = await p.textContent('.check .out'); ok('목록 못 받음', /불러오지 못했어요/.test(t), t);
  // 3. 느린 응답
  p = await page(); await p.route('**/data/r/*.json', async (r) => { await new Promise((z) => setTimeout(z, 6500)); r.continue(); });
  await p.goto(`${U}/check/?d=${d1[3]}&g=gym`); await p.waitForTimeout(5800);
  t = await p.textContent('.check .out'); ok('느린 응답', /오래 걸려요/.test(t), t);
  await p.waitForSelector('.res', { timeout: 5000 }); ok('느려도 결과', true, await p.textContent('.res h2'));
  // 4. 지역 데이터 오류
  p = await page(); await p.route('**/data/r/*.json', (r) => r.fulfill({ status: 500 })); await p.goto(`${U}/check/?d=${d1[3]}&g=gym`); await p.waitForTimeout(800);
  t = await p.textContent('.check .out'); ok('데이터 오류', /불러오지 못했어요/.test(t), t);
  // 5. 결과 + 내 가게 이름
  p = await page(); await p.goto(`${U}/check/?d=${d1[3]}&g=gym&n=${encodeURIComponent('바른헬스')}`); await p.waitForSelector('.res');
  t = await p.textContent('.res'); ok('결과와 내 가게', /AI 추천/.test(t) && /바른헬스/.test(t), t);
  // 6. 빈 결과: 그 업종 가게가 없는 동
  const R = JSON.parse(fs.readFileSync('data/result.json')), empty = R.dong.find((x) => !x.g.mala);
  p = await page(); await p.goto(`${U}/check/?d=${empty.code}&g=mala`); await p.waitForSelector('.res');
  t = await p.textContent('.res'); ok('빈 결과', /이 동네엔 없어요/.test(t), t);
  // 7. 내 위치 거부
  p = await page(); await p.goto(`${U}/check/`); await p.click('.locate'); await p.waitForTimeout(800);
  t = await p.textContent('.check .out'); ok('위치 거부', /허용하지 않았어요/.test(t), t);
  // 8. 내 위치 허용 → 가장 가까운 동
  p = await page({ geolocation: { longitude: d1[4], latitude: d1[5] }, permissions: ['geolocation'] }); await p.goto(`${U}/check/`); await p.click('.locate'); await p.waitForSelector('.res', { timeout: 8000 });
  t = await p.textContent('.res .rtop'); ok('내 위치로 찾기', t.includes('역삼1동'), t);
  // 9. 카카오 지도 키 없음 → 지도 칸 숨김, 나머지는 그대로
  ok('키 없으면 지도 숨김', await p.$eval('.kwrap', (e) => e.hidden), 'hidden');
  // 10. 카카오 지도 (가짜 SDK) → 가게 핀
  p = await page(); await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const m = document.createElement('meta'); m.name = 'map'; m.content = 'on'; document.head.append(m); })); await p.route('**/data/map.json', (r) => r.fulfill({ contentType: 'application/json', body: '{"kakao":"0123456789abcdef0123456789abcdef"}' }));
  await p.route('https://dapi.kakao.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: fake }));
  await p.goto(`${U}/check/?d=${d1[3]}&g=cafe`); await p.waitForSelector('.pin', { timeout: 8000 });
  const n = await p.$$eval('.pin', (x) => x.length), ai = await p.$$eval('.pin.ai', (x) => x.length);
  await p.click('.pin.ai'); t = await p.textContent('.kmsg'); ok('가게 핀', n > 5 && ai > 0 && /위/.test(t), `${n}곳, AI ${ai}곳, ${t}`);
  // 11. 카카오 SDK를 못 받음 → 지도 칸만 숨김
  p = await page(); await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const m = document.createElement('meta'); m.name = 'map'; m.content = 'on'; document.head.append(m); })); await p.route('**/data/map.json', (r) => r.fulfill({ contentType: 'application/json', body: '{"kakao":"0123456789abcdef0123456789abcdef"}' }));
  await p.route('https://dapi.kakao.com/**', (r) => r.abort()); await p.goto(`${U}/check/?d=${d1[3]}&g=cafe`); await p.waitForSelector('.res'); await p.waitForTimeout(600);
  ok('SDK 못 받음', await p.$eval('.kwrap', (e) => e.hidden) && /AI 추천/.test(await p.textContent('.res')), 'hidden');
  // 12-1. 다시 열면 지난 진단과 비교
  p = await page(); await p.goto(`${U}/check/`); await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ week: '2026-12-13', ai: 3, total: 90 })), `ad:${d1[3]}:gym`);
  await p.goto(`${U}/check/?d=${d1[3]}&g=gym`); await p.waitForSelector('.res'); t = await p.textContent('.was'); ok('지난 진단과 비교', /지난번\(12월 13일 주\)/.test(t), t);
  // 12-2. 두 동네 비교와 이미지 카드
  { const d2 = places.find((x) => x[0] === '송도1동') ?? places.filter((x) => x[3])[5];
    p = await page(); await p.goto(`${U}/compare/?a=${d1[3]}&b=${d2[3]}`); await p.waitForSelector('.cmpres', { timeout: 15000 }); t = await p.textContent('.cmpres h2'); ok('두 동네 비교', t.includes(d1[0]) && t.includes(d2[0]), t);
    p = await page(); await p.goto(`${U}/check/?d=${d1[3]}&g=gym`); await p.waitForSelector('.card'); const dl = p.waitForEvent('download', { timeout: 10000 }).catch(() => null); await p.click('.card'); const f = await dl; ok('이미지 카드 저장', !!f, f ? 'png' : '없음'); }
  // 12-3. 브랜드 대결과 퀴즈
  p = await page(); await p.goto(`${U}/vs/`); await p.waitForSelector('.cmpres', { timeout: 15000 }); await p.selectOption('#vb', { index: 3 }); await p.waitForTimeout(400); t = await p.textContent('.cmpres h2'); ok('브랜드 대결', /vs/.test(t), t);
  p = await page(); await p.goto(`${U}/quiz/`); for (let i = 0; i < 20 && await p.$('.qi.cur .qb:not([disabled])'); i++) { await p.click('.qi.cur .qb >> nth=0'); await p.click('.qi.cur .qnext'); } t = await p.textContent('.qend h2'); ok('퀴즈 점수', /\d+ \/ \d+/.test(t), t);
  // 12-4. 지역 화면에 동 안내 줄 (지도 점 꾸밈과 섞여 찌그러지면 안 됨)
  p = await page(); await p.goto(`${U}/r/${d1[2]}/?d=${d1[3]}`); await p.waitForSelector('.dpin', { timeout: 15000 }); t = await p.evaluate(() => document.querySelector('.dpin').getBoundingClientRect().width); ok('지역 화면 동 안내', t > 200, `${Math.round(t)}px`);
  // 12. 자바스크립트 꺼짐
  p = await page({ javaScriptEnabled: false }); await p.goto(`${U}/check/`); t = await p.textContent('.check .out'); ok('자바스크립트 꺼짐', /시·군·구 표/.test(t), t);
  // 12-4. 첫 화면 지도 확대
  p = await page(); await p.goto(`${U}/`); await p.click('.zbtn'); await p.waitForSelector('dialog.zoomv[open] .zin img', { timeout: 10000 }); await p.click('.zbar [data-a=in]'); t = await p.$eval('.zin', (e) => e.style.transform); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok('지도 확대', /scale\(1\.6/.test(t) && !(await p.$('dialog.zoomv')), t);
  // 12-3. 두 동네를 표에서 A·B로 고르기
  p = await page(); await p.goto(`${U}/compare/`); await p.waitForSelector('.ptab .dn', { timeout: 15000 }); await p.click('#ca'); await p.click('.ptab .dn >> nth=0'); await p.click('.ptab .dn >> nth=1'); await p.waitForSelector('.cmpres', { timeout: 15000 }); ok('표에서 두 동네 고르기', true, await p.textContent('.cmpres h2'));
  // 12-5. 첫 화면에서 바로: 동 이름 → AI가 보내는 길, 간판 계산기, 가게 소개, 다시 찾아오면 지난 동네
  p = await page(); await p.goto(`${U}/`); await p.selectOption('#cg', 'hair'); await p.fill('#cq', '거창읍'); await p.waitForSelector('.hits button', { timeout: 15000 }); await p.click('.hits button >> nth=0'); await p.click('.ck button[type=submit]');
  await p.waitForSelector('.route', { timeout: 15000 }); t = await p.textContent('.route'); ok('첫 화면 AI가 보내는 길', /km/.test(t) && /밖/.test(t), t.replace(/\s+/g, ' ').slice(0, 80));
  await p.click('.simb button >> nth=0'); await p.waitForFunction(() => /명/.test(document.querySelector('.simout').textContent), null, { timeout: 15000 }); t = await p.textContent('.simout .sr'); ok('간판 계산기', /주민 [\d,]+명/.test(t), t.slice(0, 80));
  await p.click('.simb button[data-b=""]'); t = await p.textContent('.simout .sr'); ok('AI 순위 밖 간판은 0명', /0명/.test(t), t.slice(0, 60));
  await p.fill('[name=mn]', '바른미용실'); t = await p.textContent('.mko'); ok('가게 소개 만들기', /거창읍 미용실 바른미용실/.test(t), t.slice(0, 60));
  await p.goto(`${U}/`); await p.waitForSelector('.route', { timeout: 15000 }); t = await p.textContent('.hwas'); ok('다시 찾아오면 지난 동네 바로', /거창읍/.test(t), t);
  // 12-6. 지역 질문: 측정하는 지역(진주 평거동 미용실)은 AI가 부른 동네 가게, 측정 안 하는 지역(거창읍)은 그렇다고 안내
  t = await p.textContent('.local'); ok('지역 질문 없는 곳 안내', /아직|지역 질문/.test(t), t.replace(/\s+/g, ' ').slice(0, 60));
  p = await page(); await p.goto(`${U}/check/?d=48170710&g=hair`); await p.waitForSelector('.local:not([hidden]) .lsay', { timeout: 15000 }); t = await p.textContent('.local'); ok('지역 질문: AI가 부른 동네 가게', /평거동/.test(t) && /\d+km/.test(t) && /GenRank/.test(t), t.replace(/\s+/g, ' ').slice(0, 80));
  p = await page(); await p.goto(`${U}/local/jinju/`); t = await p.textContent('main'); ok('지역 페이지', /진주/.test(t) && /AI 답에 하나도 안 나온 동네/.test(t), t.replace(/\s+/g, ' ').slice(0, 60));
  await b.close(); srv.close();
  console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
})();
