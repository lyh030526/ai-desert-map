// 실제 브라우저로 잘 되는 상황과 안 되는 상황을 만들어 화면을 확인한다 (먼저 node scripts/build.mjs)
//   node test/trouble.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve('dist'), PORT = 4191;
const BASE = new URL(fs.readFileSync('dist/index.html', 'utf8').match(/rel="canonical" href="([^"]+)"/)[1]).pathname.replace(/\/$/, '');
const U = `http://localhost:${PORT}${BASE}`;
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p), found = f.startsWith(ROOT) && fs.existsSync(f);
  res.writeHead(found ? 200 : 404, { 'content-type': found ? (types[path.extname(f)] ?? 'text/plain') : types['.html'] });
  fs.createReadStream(found ? f : path.join(ROOT, '404.html')).pipe(res);
}).listen(PORT);

let fail = 0;
const ok = (name, cond, got) => { console.log(`${cond ? '통과' : '실패'} ${name} | ${String(got).replace(/\s+/g, ' ').slice(0, 110)}`); if (!cond) fail++; };

(async () => {
  const browser = await chromium.launch();
  // map: 'fake' 가짜 지도, 'off' 지도 서버가 안 됨
  const open = async ({ map = 'off', url = '/', at, ...opt } = {}) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opt });
    await c.route((u) => u.hostname !== 'localhost', (r) => (map === 'fake' && r.request().url().includes('dapi.kakao.com') ? r.fulfill({ contentType: 'text/javascript', path: 'test/fake-kakao.js' }) : r.abort()));
    await c.route('**/data/map.json', (r) => (map === 'fake' ? r.fulfill({ json: { kakao: 'fake' } }) : r.fulfill({ status: 404 })));
    if (at) await c.addInitScript((v) => { window.__near = v; }, at);
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on('pageerror', (e) => ok('화면 오류 없음', false, e.message));
    await p.goto(U + url);
    return p;
  };
  const out = async (p) => (await p.textContent('#out')).replace(/\s+/g, ' ');
  const ask = async (p, q) => { await p.fill('#q', q); await p.keyboard.press('Enter'); return out(p); };

  const jobs = [
    async () => {
      const p = await open();
      let t = await out(p); ok('열자마자 예시 결과', /AI 6곳 중 \d곳이 골랐어요/.test(t), t);
      ok('지도가 안 되면 지도와 내 위치만 숨김', !(await p.isVisible('#where')) && !(await p.isVisible('#me')), '숨김');
      t = await ask(p, '홍대에서 분위기 좋은 카페 추천해 줘'); ok('문장에서 지역과 찾는 것 뽑기', /홍대/.test(t) && /카페 추천해 줘/.test(t) && /골랐어요/.test(t), t);
      t = await ask(p, '서울에서 유명한 카레집'); ok('넓은 지역 + 메뉴', /서울 · 카레/.test(t), t);
      t = await ask(p, '강남 헬스장'); ok('의견이 갈리면 억지로 고르지 않음', /의견이 갈려요|\d곳이 골랐어요/.test(t), t);
      t = await ask(p, '중구 카페'); ok('같은 이름이 여러 곳', /어느 곳이에요/.test(t), t);
      await p.click('#out .chip'); t = await out(p); ok('고르면 바로 결과', /카페/.test(t) && !/어느 곳/.test(t), t);
      t = await ask(p, '없는동네구 카페'); ok('모르는 지역', /어디인지 모르겠어요/.test(t), t);
      t = await ask(p, ''); ok('빈칸', /무엇을 찾으세요/.test(t), t);
      t = await ask(p, '<img src=x onerror=alert(1)> 카페'); ok('이상한 글자도 안전', (await p.$('#out img')) === null, t);
      t = await ask(p, '울릉군 세차장'); ok('결과가 없는 지역은 가까운 곳 안내', /가까운/.test(t), t);
    },
    async () => {
      const p = await open({ map: 'fake', at: [126.39, 34.81] });
      await p.waitForSelector('.pin'); const n = await p.$$eval('.pin', (l) => l.map((e) => e.textContent));
      ok('지도에 가게마다 번호와 이름', n.length >= 2 && n.every((x) => /^1?\d\D/.test(x.replace(/^\d(?=\d)/, ''))), n.join(', '));
      const go = await p.$eval('.go', (a) => `${a.textContent} ${a.href}`); ok('가게 페이지로 연결', /평점·리뷰 보기 https:\/\/place\.map\.kakao\.com/.test(go), go);
    },
    async () => {
      const at = { longitude: 126.9236, latitude: 37.5563 };
      const p = await open({ map: 'fake', at: [126.9236, 37.5563], geolocation: at, permissions: ['geolocation'] });
      await p.waitForSelector('#me:not([hidden])'); await p.click('#me'); await p.waitForSelector('.pin.meat'); const t = await out(p); ok('내 위치에서 가까운 곳', /내 위치에서 \d/.test(t), t);
    },
    async () => {
      const p = await open({ map: 'fake' });
      await p.waitForSelector('#me:not([hidden])'); await p.click('#me'); await p.waitForFunction(() => /꺼져|찾지 못했/.test(document.querySelector('#msg').textContent)); const t = await p.textContent('#msg'); ok('위치 거부', /지역 이름/.test(t), t);
    },
    async () => {
      const p = await open({ javaScriptEnabled: false }); const t = await p.textContent('main'); ok('자바스크립트 꺼짐', /SixPick/.test(t), t);
    },
    async () => {
      for (const u of ['/g/gym/', '/new/', '/local/jinju/']) { const p = await open({ url: u }); await p.waitForSelector('#q'); ok(`옛 주소 ${u}`, new URL(p.url()).pathname === `${BASE}/`, p.url()); }
    },
    async () => {
      for (const width of [320, 390, 768, 1280]) {
        const p = await open({ map: 'fake', at: [126.39, 34.81], viewport: { width, height: 800 } });
        await p.waitForSelector('.pin');
        const m = await p.evaluate(() => {
          const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
          const tap = Math.min(...[...document.querySelectorAll('button,input,.go,.next a')].filter(seen).map((e) => e.getBoundingClientRect().height));
          const font = Math.min(...[...document.querySelectorAll('main *')].filter((e) => seen(e) && !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize)));
          return { over: document.documentElement.scrollWidth - innerWidth, tap, font };
        });
        ok(`폭 ${width}: 가로 넘침 0, 누르는 곳 44px, 글자 12px 이상`, m.over <= 0 && m.tap >= 44 && m.font >= 12, JSON.stringify(m));
      }
    },
  ];
  await Promise.all(jobs.map((j) => j().catch((e) => ok('검사 중 멈춤', false, e.message))));
  await browser.close(); server.close();
  console.log(fail ? `${fail}개 실패` : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
