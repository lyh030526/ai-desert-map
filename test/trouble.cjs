// 브라우저로 안 되는 상황을 일부러 만들어 화면 안내를 확인한다 (먼저 node scripts/build.mjs)
//   node test/trouble.cjs
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve('dist'), PORT = 4191, types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
// 사이트가 /ai-desert-map/ 같은 하위 주소로 만들어졌으면 그 앞부분을 떼고 dist에서 찾는다
const BASE = (fs.readFileSync('dist/index.html', 'utf8').match(/name="data" content="([^"]*)\/data\/"/) ?? [, ''])[1];
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (BASE && p.startsWith(BASE + '/')) p = p.slice(BASE.length); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); return fs.createReadStream(path.join(ROOT, '404.html')).pipe(r); } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const U = `http://localhost:${PORT}${BASE}`, fake = fs.readFileSync('test/fake-kakao.js', 'utf8');
const places = JSON.parse(fs.readFileSync('dist/data/places.json')), d1 = places.find((p) => p[0] === '역삼1동');
let fail = 0;
const ok = (name, cond, got) => { console.log(`${cond ? '통과' : '실패'} ${name} | ${String(got).replace(/\s+/g, ' ').slice(0, 110)}`); if (!cond) fail++; };
(async () => {
  const b = await chromium.launch();
  const page = async (opt = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...opt }); await c.route((url) => !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url.href), (r) => r.abort()); return c.newPage(); }; // 바깥 글꼴은 막아 검사가 글꼴 서버에 묶이지 않게
  let p, t;
  const T = (s) => s.replace(/\s+/g, ' ').slice(0, 110), big = async () => T(await p.textContent('.t-out'));
  const wait = (re) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('.t-out').textContent), re.source, { timeout: 15000 });
  // 1. 첫 화면을 열면 바로 결과 (서버에서 미리 그린 숫자 + 지도)
  p = await page(); await p.goto(`${U}/`); await wait(/약 [\d,]+명/); t = await big(); ok('첫 화면 바로 결과', /간판을 달면/.test(t), t);
  await p.waitForTimeout(1200); t = await p.$eval('.t-map canvas', (c) => { const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let w = 0; for (let i = 0; i < a.length; i += 4) if (a[i] > 230 && a[i + 1] > 230) w++; return w; }); ok('지도 그림 (흰 길)', t > 500, `${t}px`);
  // 2. 동 이름으로 자리 옮기기
  await p.fill('#tq', '역삼1'); await p.waitForSelector('.hits button', { timeout: 15000 }); await p.click('.hits button'); await wait(/역삼1동/); t = await big(); ok('동 이름으로 자리', /역삼1동/.test(t) && /명/.test(t), t);
  ok('주소에 자리 남김', /at=127\.\d+,37\.\d+/.test(p.url()), p.url());
  // 3. 없는 동 이름
  await p.fill('#tq', '없는동네이름'); await p.waitForTimeout(700); t = await p.textContent('.hits'); ok('동 없음', /찾는 동이 없어요/.test(t), t);
  // 4. 업종 바꾸기 → 간판 버튼과 좋은 자리 목록도 바뀜
  await p.selectOption('#tg', 'hair'); await p.waitForFunction(() => !/스포애니/.test(document.querySelector('.t-brands').textContent), null, { timeout: 15000 }).catch(() => {}); t = await p.textContent('.t-brands'); ok('업종 바꾸면 간판도', /미용|헤어/.test(t) && !/스포애니/.test(t), T(t));
  t = await p.textContent('.t-best h2'); ok('좋은 자리 목록도', /미용실/.test(t), t);
  // 5. 내 이름 → 0명, 지역 질문 안내
  await p.click('.t-brands .chip[data-b=""]'); await wait(/0명/); t = await big(); ok('내 이름은 0명', /내 이름/.test(t) && /0명/.test(t), t);
  await p.waitForFunction(() => /동네|도시/.test(document.querySelector('.t-nx').textContent), null, { timeout: 15000 });
  await p.fill('[name=mn]', '바른미용실'); t = await p.textContent('.mko'); ok('가게 소개 만들기', /미용실 바른미용실/.test(t), t);
  // 6. 지도를 눌러 자리 옮기기
  await p.click('.t-brands .chip >> nth=0'); const bb = await (await p.$('.t-map canvas')).boundingBox(); await p.mouse.click(bb.x + bb.width * 0.62, bb.y + bb.height * 0.4); await p.waitForTimeout(900);
  t = await big(); ok('지도 눌러 자리', /근처에/.test(t), t);
  // 7. 공유 주소로 열면 같은 자리·업종·간판
  const share = p.url(); p = await page(); await p.goto(share); await wait(/간판을 달면/); t = await big(); ok('공유 주소 그대로', /근처에/.test(t) && (await p.inputValue('#tg')) === 'hair', t);
  // 8. 이미지 저장
  { const dl = p.waitForEvent('download', { timeout: 10000 }).catch(() => null); await p.click('.t-save'); const f = await dl; ok('이미지로 저장', !!f, f ? f.suggestedFilename() : '없음'); }
  // 9. 지역 질문이 있는 곳 (진주 평거동 미용실) → AI가 부른 동네 가게
  p = await page(); await p.goto(`${U}/?g=hair&d=48170710&b=`); await p.waitForFunction(() => /진주/.test(document.querySelector('.t-nx')?.textContent ?? ''), null, { timeout: 15000 });
  t = await p.textContent('.t-nx'); ok('지역 질문: AI가 부른 동네 가게', /동네 가게/.test(t) && /\d\.\dkm/.test(t) && /GenRank/.test(t), T(t));
  // 10. 계산 자료를 못 받음
  p = await page(); await p.route('**/data/sim/*.json', (r) => r.fulfill({ status: 500 })); await p.goto(`${U}/`); await p.waitForTimeout(1500); t = await big(); ok('계산 자료 오류', /불러오지 못했어요/.test(t), t);
  // 11. 동 목록을 못 받음
  p = await page(); await p.route('**/data/places.json', (r) => r.abort()); await p.goto(`${U}/`); await p.fill('#tq', '역삼'); await p.waitForTimeout(900); t = await p.textContent('.t-app'); ok('목록 못 받아도 멈추지 않음', /간판을 달면/.test(t), T(t));
  // 12. 내 위치 거부 / 허용
  p = await page(); await p.goto(`${U}/`); await p.click('.locate'); await p.waitForTimeout(900); t = await big(); ok('위치 거부', /허용하지 않았어요/.test(t), t);
  p = await page({ geolocation: { longitude: d1[4], latitude: d1[5] }, permissions: ['geolocation'] }); await p.goto(`${U}/`); await p.click('.locate'); await wait(/역삼1동/); ok('내 위치로 찾기', true, await big());
  // 13. 자바스크립트 꺼짐 → 미리 그린 결과와 좋은 자리 목록은 그대로
  p = await page({ javaScriptEnabled: false }); await p.goto(`${U}/`); t = await p.textContent('main'); ok('자바스크립트 꺼짐', /약 [\d,]+명/.test(t) && /가장 많이 보내 줄 자리/.test(t), T(t));
  // 14. 옛 주소 → 새 화면
  p = await page(); await p.goto(`${U}/check/?d=${d1[3]}&g=gym`); await p.waitForURL(/\/\?d=/, { timeout: 8000 }).catch(() => {}); await wait(/역삼1동/).catch(() => {}); t = await big(); ok('옛 진단 주소', /역삼1동/.test(t), `${p.url()} ${t}`);
  p = await page(); await p.goto(`${U}/open/hair/`); await p.waitForURL(/\/g\/hair\//, { timeout: 8000 }).catch(() => {}); ok('옛 빈자리 주소', /\/g\/hair\/$/.test(p.url()), p.url());
  // 15. 브랜드 화면 → 계산기
  { const bp = fs.readdirSync('dist/b')[0]; p = await page(); await p.goto(`${U}/b/${bp}/`); await p.click('.rows a >> nth=0'); await wait(/간판을 달면/); t = await big(); ok('브랜드 → 계산기', /간판을 달면/.test(t), t); }
  // 16. 지역 페이지
  p = await page(); await p.goto(`${U}/local/jinju/`); t = await p.textContent('main'); ok('지역 페이지', /진주/.test(t) && /AI 답에 하나도 안 나온 동네/.test(t), T(t));
  // 17. 카카오 지도 (가짜 SDK) → 진짜 지도 위에 길·매장·내 가게, 지도를 누르면 자리 이동
  const withMap = async (sdk) => { const q2 = await page(); await q2.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const m = document.createElement('meta'); m.name = 'map'; m.content = 'on'; document.head.append(m); }));
    await q2.route('**/data/map.json', (r) => r.fulfill({ contentType: 'application/json', body: '{"kakao":"test"}' })); await q2.route('https://dapi.kakao.com/**', sdk); return q2; };
  p = await withMap((r) => r.fulfill({ contentType: 'text/javascript', body: fake })); await p.goto(`${U}/`); await p.waitForSelector('.t-kmap .kme', { timeout: 10000 });
  t = await p.evaluate(() => ({ ks: document.querySelectorAll('.t-kmap .ks').length, kd: document.querySelectorAll('.t-kmap .kd.on').length, lines: window.__kl, cv: getComputedStyle(document.querySelector('.t-map canvas')).display === 'none' }));
  ok('카카오 지도 위 길·매장', t.ks > 0 && t.kd > 0 && t.lines > 0 && t.cv, JSON.stringify(t));
  { const before = await big(); const bb2 = await (await p.$('.t-kmap')).boundingBox(); await p.mouse.click(bb2.x + bb2.width * 0.8, bb2.y + bb2.height * 0.2); await p.waitForTimeout(900); t = await big(); ok('카카오 지도 눌러 자리', t !== before && /근처에/.test(t), t); }
  p = await withMap((r) => r.abort()); await p.goto(`${U}/`); await p.waitForTimeout(1500);
  ok('카카오 못 받으면 그림 지도', !(await p.$('.t-kmap')) && !(await p.$eval('.t-map canvas', (c) => c.hidden)) && /간판을 달면/.test(await big()), 'canvas');
  await b.close(); srv.close();
  console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
})();
