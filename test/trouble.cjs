// 실제 브라우저로 잘 되는 상황과 안 되는 상황을 만들어 화면을 확인한다 (먼저 node scripts/build.mjs)
//   node test/trouble.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve('dist'), PORT = 4191;
const BASE = new URL(fs.readFileSync('dist/index.html', 'utf8').match(/rel="canonical" href="([^"]+)"/)[1]).pathname.replace(/\/$/, '');
const U = `http://localhost:${PORT}${BASE}`;
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p), found = f.startsWith(ROOT) && fs.existsSync(f);
  res.writeHead(found ? 200 : 404, { 'content-type': found ? (types[path.extname(f)] ?? 'text/plain') : types['.html'] });
  fs.createReadStream(found ? f : path.join(ROOT, '404.html')).pipe(res);
}).listen(PORT);

let fail = 0;
const asked = [];
const ok = (name, cond, got) => { console.log(`${cond ? '통과' : '실패'} ${name} | ${String(got).replace(/\s+/g, ' ').slice(0, 110)}`); if (!cond) fail++; };

(async () => {
  const browser = await chromium.launch();
  const sizes = []; // 화면마다 잰 값: docs/screens.md로 남긴다
  // map: 'fake' 가짜 지도, 'off' 지도 서버가 안 됨
  const open = async ({ map = 'off', fonts = false, walk = true, url = '/', store, todo = true, ...opt } = {}) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opt });
    await c.route((u) => u.hostname !== 'localhost' && !(fonts && /^fonts\./.test(u.hostname)), (r) => (map === 'fake' && r.request().url().includes('dapi.kakao.com') ? r.fulfill({ contentType: 'text/javascript', path: 'test/fake-kakao.js' }) : r.abort()));
    await c.route('**/data/map.json*', (r) => (map === 'fake' ? r.fulfill({ json: { kakao: 'fake' } }) : r.fulfill({ status: 404 })));
    // 가짜 걷는 길: 두 점 사이에 꺾이는 곳 하나를 넣는다
    if (walk) await c.route('https://routing.openstreetmap.de/**', (r) => {
      const spots = new URL(r.request().url()).pathname.split('/').pop().split(';').map((p) => p.split(',').map(Number));
      asked.push(r.request().url());
      return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { code: 'Ok', routes: [{ legs: spots.slice(1).map(() => ({ distance: 640 })), geometry: { coordinates: spots.flatMap((s, i) => (i ? [[spots[i - 1][0], s[1]], s] : [s])) } }] } });
    });
    if (store) await c.addInitScript((v) => { for (const k in v) localStorage.setItem(k, JSON.stringify(v[k])); }, store);
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on('pageerror', (e) => ok('화면 오류 없음', false, e.message));
    await p.goto(U + url);
    p.todo = todo;
    return p;
  };
  const out = async (p) => (await p.textContent('#out')).replace(/\s+/g, ' ');
  const edit = async (p) => { if (await p.isVisible('[data-edit]')) await p.click('[data-edit]'); }; // 약속이 나오면 입력칸은 한 줄로 접힌다
  const wide = async (p) => { if (await p.isVisible('[data-last]')) await p.click('[data-last]'); }; // 지난번 칸은 눌러야 펴진다
  const put = async (p, i, text) => { await edit(p); if (i === 'L') await wide(p); await p.fill(`#p${i}`, text); await p.waitForSelector(`#s${i} button`); const first = await p.textContent(`#s${i} li`); await p.click(`#s${i} button`); if (i && await p.evaluate(() => /^(pL|go)$/.test(document.activeElement.id) && document.querySelectorAll('#people input').length === 2 && [...document.querySelectorAll('#people input')].every((x) => x.value))) await p.click('#go'); return first; };
  const meet = async (p, a, b) => { await put(p, 0, a); await put(p, 1, b); await p.waitForSelector('.acts'); if (p.todo && (await p.getAttribute('[data-fold=todo]', 'aria-expanded')) === 'false') await p.click('[data-fold=todo]'); return out(p); };
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('met') ?? '[]'));

  const jobs = [
    async () => {
      const p = await open({ map: 'fake' });
      await meet(p, '강남', '마포');
      await p.click('[data-kind=sing]'); await p.waitForFunction(() => document.querySelectorAll('.stop').length === 3);
      let t = await p.textContent('.stop:last-child'); ok('노래방은 앞 가게 둘레에서', /노래방 1호/.test(t) && /AI 추천은 아니에요/.test(t) && !/GenRank/.test(t), t);
      await p.fill('#own', '만화카페'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelectorAll('.stop').length === 4); t = await out(p); ok('직접 적은 말로 네 곳 코스', /만화카페 1호/.test(t) && (await p.$$eval('#kind [aria-pressed=true]', (l) => l.map((e) => e.textContent).join())) === '1밥,2카페,3노래방,4만화카페', await p.$$eval('#kind [aria-pressed=true]', (l) => l.map((e) => e.textContent).join()));
      await p.click('[data-kind=walk]'); ok('다섯 번째는 막고 알려 줌', /네 곳까지/.test(await p.textContent('#msg')), await p.textContent('#msg'));
      const u = p.url(), names = await p.$$eval('.stop h3', (l) => l.map((e) => e.textContent).join()); const q = await open({ map: 'fake', url: `/${new URL(u).search}` }); await q.waitForSelector('.acts'); const same = await q.$$eval('.stop h3', (l) => l.map((e) => e.textContent).join()); ok('네 곳 코스 링크도 그대로', same === names, `${names} / ${same}`);
      await p.click('[data-food=kr]'); await p.waitForFunction(() => /한식 맛집 \d호/.test(document.querySelector('.stop h3').textContent)); ok('한식으로 바꾸기', true, await p.textContent('.stop h3'));
      await p.click('[data-act=next]'); await p.waitForTimeout(300); ok('카카오맵에서 찾은 곳도 다른 가게로', true, await p.$$eval('.stop h3', (l) => l.map((e) => e.textContent).join()));
      for (const k of ['meal', 'cafe', 'sing']) await p.click(`[data-kind=${k}]`); await p.click('[data-own]'); ok('다 빼면 하나는 남김', /적어도 한 곳/.test(await p.textContent('#msg')), await p.textContent('#msg'));
      await p.fill('#own', '없는것'); await p.click('#add'); await p.waitForFunction(() => /직접 골라/.test(document.querySelector('#out').textContent)); ok('못 찾은 것은 못 찾았다고', true, await p.textContent('.stop:last-child'));
      const x = await open({ url: '/?p=a~127~37.5&p=b~127.1~37.6&k=t~%3Cimg%20src=x%3E,zzz,constructor' }); await x.waitForSelector('.stop'); ok('링크의 이상한 말도 안전', !(await x.$('main img')), await x.textContent('.stop h3'));
    },
    async () => {
      const p = await open({ map: 'fake' });
      await meet(p, '강남', '마포'); await p.waitForFunction(() => /길로 640m/.test(document.querySelector('.gap').textContent)); ok('걷는 시간을 실제 길로', true, await p.textContent('.gap'));
      await p.click('[data-view=near]'); await p.waitForSelector('#osm'); const l = await p.evaluate(() => window.__lines.map((o) => [o.path.length, o.strokeStyle])); ok('가게 둘레에 길대로 선', l.length === 1 && l[0][0] === 5 && l[0][1] === 'solid', JSON.stringify(l));
      await p.click('[data-view=way]'); await p.waitForTimeout(200); ok('오는 길로 돌아오면 걷는 길은 사라짐', (await p.evaluate(() => window.__lines.length)) === 2 && !(await p.$('#osm')), '선 2개');
      const homes = await p.evaluate(() => new URLSearchParams(location.search).getAll('p').map((t) => t.split('~').slice(1).join())); ok('길 서버에 출발지를 보내지 않음', asked.length > 0 && !asked.some((u) => homes.some((h) => u.includes(h))), asked[0]);
      const q = await open({ map: 'fake', walk: false }); await meet(q, '강남', '마포'); await q.click('[data-view=near]'); await q.waitForTimeout(400); const s = await q.evaluate(() => window.__lines.map((o) => o.strokeStyle)); ok('길을 못 받으면 곧은 점선', s.join() === 'shortdash' && /직선/.test(await q.textContent('.gap')), await q.textContent('.gap'));
    },
    async () => {
      const p = await open();
      let t = await out(p); ok('열자마자 예시 약속', /예시: 노원역과 부천역의 .*분 빚 갚기.*에서 만나요.*지난번 \d+ \+ 이번 \d+/.test(t), t);
      await p.fill('#p1', '노원'); await p.$eval('#go', (x) => x.click()); await p.waitForFunction(() => /출발지를 적어/.test(document.querySelector('#msg').textContent)); t = await p.textContent('#msg'); ok('한 칸만 비면 무엇을 적을지 알림', /내 출발지를 적어/.test(t), t); await p.fill('#p1', ''); await p.fill('#p1', '부천'); await p.waitForSelector('#s1 button'); await p.$eval('#go', (x) => x.click()); await p.waitForFunction(() => /출발지를 적어/.test(document.querySelector('#msg').textContent)); ok('추천 목록이 떠 있을 때 눌러도 빠진 칸을 알림', /내 출발지를 적어/.test(await p.textContent('#msg')), await p.textContent('#msg')); await p.fill('#p1', '');
      { const e = await open(); await e.waitForSelector('.payby'); await e.click('#go'); await e.waitForSelector('.acts'); ok('세 칸이 다 비면 예시 그대로 해 보고, 장부에는 남기지 않음', /건대/.test(await e.textContent('.win h2')) && (await e.inputValue('#pL')) === '영등포' && (await saved(e)).length === 0, await e.textContent('.win h2')); }
      { const e = await open({ todo: false }); await e.waitForSelector('.payby'); const h = () => e.textContent('.iou'), a = await h(); await e.fill('#p0', '분당'); await e.waitForFunction(() => /분당/.test(document.querySelector('.iou').textContent)); const b = await h(); { const say = await e.textContent('#lotsay'); ok('내 동네를 적으면 우리 동네의 손해로 바뀜', /분당 사람은 44번 중 \d+번 손해/.test(say), say); const wk = await e.textContent('#weeksay'); { const re = await e.textContent('#reply'), iou = await e.textContent('.iou .call'); ok('답장도 차용증이 부른 동네와 같은 말로 바뀜', (/네가 .+까지 와/.test(iou) && /까지 갚으러 갈게/.test(re)) || (/내가 .+까지 갈게/.test(iou) && /그래, 네가/.test(re)) || (/에서 만나자/.test(iou) && /에서 봐/.test(re)), `${iou} / ${re}`); } ok('이번 주 소식도 내 동네로 바뀜', /분당 (.+ → .+|1위는 그대로 .+)/.test(wk), wk); } { const g = await open({ todo: false }); await g.route('**/app.js*', async (r) => { await new Promise((y) => setTimeout(y, 1200)); await r.continue(); }); await g.goto(`${U}/`, { waitUntil: 'commit' }); await g.waitForSelector('#telltown'); await g.selectOption('#town', 'seoul-nowon'); await g.waitForFunction(() => /노원 사람은/.test(document.querySelector('#lotsay').textContent)).catch(() => {}); const say = await g.textContent('#lotsay'); ok('화면이 늦게 준비돼도 먼저 고른 동네를 놓치지 않음', /노원 사람은/.test(say) && (await g.inputValue('#p0')) === '노원', say); await g.close(); } { const g = await open({ todo: false }); await g.waitForSelector('.payby'); await g.evaluate(() => { navigator.share = async (x) => { window.sent = x; }; }); await g.waitForLoadState('networkidle'); await g.selectOption('#town', 'seoul-nowon'); await g.waitForFunction(() => /노원/.test(document.querySelector('.iou').textContent)); await g.click('#telltown'); await g.waitForFunction(() => window.sent); const sent = JSON.stringify(await g.evaluate(() => window.sent)), card = await g.textContent('#lotsay'); ok('동네만 골라도 카드와 차용증이 바뀌고 그 카드를 보냄', /노원 사람은/.test(card) && (await g.inputValue('#p0')) === '노원' && /lot\/seoul-nowon/.test(sent), `${card} ${sent}`); await g.close(); } await e.fill('#p1', '도봉'); await e.click('#s1 button'); await e.fill('#pL', '강남'); await e.click('#sL button'); await e.waitForFunction(() => /우리 시간 차용증/.test(document.querySelector('.iou').textContent)); const c = await h(), m = c.match(/(\d+)분, 도봉\D*(\d+)분/); ok('칸을 바꾸면 단추를 누르기 전에 빚이 바뀜', a !== b && b !== c && /남은 빈칸은 예시/.test(b) && Math.abs(m[1] - m[2]) === +c.match(/한테(\d+)분/)[1], `${b} → ${c}`);
        await e.waitForSelector('.iou .call b'); const called = await e.textContent('.iou .call b'), line = await e.textContent('.iou .call');
        { const duel = await e.textContent('#lotsay'), src = await e.$$eval('#cite a', (l) => l.map((a) => a.href)); ok('친구 동네까지 적으면 둘을 견주고 근거도 바뀜', /분당 \d+번, 도봉 \d+번 손해/.test(duel) && src.length === 2 && /gg-bundang/.test(src[0]) && /seoul-dobong/.test(src[1]), `${duel} ${src}`); }
        await e.click('#go'); await e.waitForSelector('.acts'); ok('약속이 나오면 첫 화면 카드는 숨김', !(await e.isVisible('.mytown')) && !(await e.isVisible('#cite')) && !(await e.isVisible('#lotsay')), ''); { const to = await e.textContent('#out .win h2'); ok('차용증이 부른 동네가 실제 약속과 같음', to.startsWith(called) && /(까지 와|까지 갈게|에서 만나자)$/.test(line), `${line} / ${to}`); } const one = await saved(e); const z = await open({ todo: false, store: { met: one } }); await z.waitForSelector('.iou [data-next]'); ok('장부가 있으면 첫 화면 카드 대신 내 차용증부터', !(await z.isVisible('.mytown')) && !(await z.isVisible('#cite')) && !(await z.isVisible('#lotsay')), ''); ok('보내지 않아도 다음에 열면 내 빚부터', one.length === 1 && one[0].jot === 1 && /빚졌어/.test(await z.textContent('.iou')) && !(await z.isVisible('.result')), await z.textContent('.iou')); }
      await p.fill('#p0', '없는곳없는곳'); await p.$eval('#go', (x) => x.click()); await p.waitForFunction(() => /찾지 못했/.test(document.querySelector('#msg').textContent)); ok('모르는 출발지', true, await p.textContent('#msg'));
      await p.fill('#p0', '<img src=x onerror=alert(1)>'); await p.waitForTimeout(400); ok('이상한 글자도 안전', (await p.$('main img')) === null, '그림 없음');
      t = await meet(p, '수원', '노원'); ok('지도가 안 돼도 약속은 정해짐', /에서 만나요/.test(t) && !(await p.isVisible('#where')), t);
      await p.click('[data-kind=movie]'); await p.waitForFunction(() => document.querySelectorAll('.stop').length === 3); t = await p.textContent('.stop:last-child'); ok('지도 없이 영화', /직접 골라 주세요/.test(t), t);
      await p.click('[data-kind=movie]'); await p.waitForFunction(() => document.querySelectorAll('.stop').length === 2);
      await p.click('[data-food=j]'); await p.waitForFunction(() => /일식/.test(document.querySelector('.stop').textContent)); ok('일식으로 바꾸기', true, await out(p));
    },
    async () => {
      const p = await open({ map: 'fake', acceptDownloads: true });
      await p.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.sent = t; } } }); });
      const t = await meet(p, '강남', '마포'); ok('걸어갈 카페까지', /걸어서 약 \d+분/.test(t) && /검사로 1/.test(t), t);
      const u = p.url(); ok('약속마다 주소', /p=.*&p=.*&s=/.test(u), decodeURIComponent(u));
      const first = await p.textContent('.stop h3'); await p.click('[data-act=next]'); const all = await p.$$eval('.stop h3', (l) => l.map((e) => e.textContent).join()); ok('다른 가게로', all && p.url() !== u, `${first} → ${all}`);
      await p.click('[data-act=send]'); await p.waitForFunction(() => window.sent); ok('보낼 글과 주소', /에서 만나자!.*\nhttp/.test(await p.evaluate(() => window.sent)), await p.evaluate(() => window.sent.split('\n')[0]));
      ok('간 가게 기억', (await saved(p)).length === 1 && (await p.isVisible('#past')), JSON.stringify((await saved(p))[0].shops));
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=cal]')]); const ics = fs.readFileSync(await d.path(), 'utf8'); ok('달력 파일', /BEGIN:VEVENT[\s\S]*DTSTART:\d{8}T\d{6}Z[\s\S]*LOCATION:검사로 1/.test(ics), ics.replace(/\r\n/g, ' ').slice(60));
      const gone = (await saved(p))[0].shops; await p.click('[data-fold=when]'); await p.fill('#when', '2030-05-04T18:30'); await p.waitForTimeout(700); const now = await p.$$eval('.stop h3', (l) => l.map((e) => e.textContent)); ok('다음 약속은 간 가게를 빼고', !now.some((n) => gone.includes(n)), now.join());
      const card = await out(p), memo = await p.inputValue('#pL'); ok('다음 약속은 지난번 시간을 이어서 셈함', /지난번 \d+ \+ 이번 \d+/.test(card) && memo.length > 1, `${memo} | ${card}`);
      await p.click('[data-act=send]'); await p.waitForTimeout(300); const both = await saved(p); ok('시간을 합쳐 기억', both.length === 2 && both.every((m) => m.far.length === 2) && /강남 · 마포 2번/.test(await p.textContent('#past')), await p.textContent('#past'));
      { const mine = await p.textContent('.iou'); ok('장부가 있으면 맨 위가 내 진짜 차용증', /(빚졌어|빚이 없어)/.test(mine) && /강남|마포/.test(mine) && !/예시/.test(mine) && !!(await p.$('.iou [data-next]')), mine); }
      { await p.evaluate(() => { window.sent = null; }); await p.click('[data-move]'); await p.waitForFunction(() => window.sent); const go = (await p.evaluate(() => window.sent)).split('\n')[1], o = await open({ todo: false, url: `/${new URL(go).hash}` }); await o.waitForTimeout(300); ok('장부를 다른 휴대폰으로 옮김', (await saved(o)).length === 2 && !/예시/.test(await o.textContent('.iou')) && !(await o.url()).includes('#'), await o.textContent('.iou')); await o.waitForTimeout(600); ok('다시 온 사람에게는 예시를 숨김', !(await o.isVisible('.result')) && (await o.inputValue('#p1')) === '' && !(await o.getAttribute('#go', 'aria-busy')), await o.inputValue('#p0'));
        const bad = await open({ todo: false, url: `/#book=${encodeURIComponent(JSON.stringify([{ url: 'javascript:alert(1)', area: 'x', shops: [], people: [{ n: 'a', at: [1, 2] }], far: [1] }]))}` }); await bad.waitForTimeout(300); ok('이상한 장부 주소는 받지 않음', (await saved(bad)).length === 0, '0건'); }
      const w = await open({ map: 'fake', url: `/${new URL(p.url()).search}` }); await w.waitForSelector('.acts'); ok('받은 링크에도 시간 셈이 그대로', (await w.textContent('.tally')) === (await p.textContent('.tally')) && (await saved(w)).length === 1, await w.textContent('.tally'));
      const q = await open({ map: 'fake', url: new URL(u).search.replace(/^/, '/') }); await q.waitForSelector('.acts'); ok('받은 링크로 같은 약속', (await q.textContent('.stop h3')) === first, await out(q));
    },
    async () => {
      const p = await open({ map: 'fake' });
      await meet(p, '부천', '노원'); const plain = await p.textContent('.win h2');
      await put(p, 'L', '부천'); await p.waitForSelector('.tally .old'); const t = await out(p), h = await p.textContent('.win h2'); ok('지난번에 만난 곳을 넣으면 멀리 온 쪽으로', plain !== h && /지난번 부천에서 노원 쪽이 .* 더 걸렸어요/.test(t), `${plain} → ${h} | ${t}`);
      await p.click('[data-act=next]'); await p.waitForTimeout(200); const r = await open({ map: 'fake', url: `/${new URL(p.url()).search}` }); await r.waitForSelector('.tally'); ok('지난번 만난 곳도 링크로', (await r.textContent('.win h2')) === h && (await r.inputValue('#pL')) === '부천', r.url());
      await p.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }); });
      await p.click('[data-act=send]'); await p.waitForFunction(() => /장부에 적/.test(document.querySelector('#done').textContent)); const m0 = (await saved(p))[0], was = m0.far.map((d, i) => d + m0.base.far[i]); await p.click('[data-fold=when]'); await p.fill('#when', '2030-05-04T18:30'); await p.dispatchEvent('#when', 'change'); await p.waitForFunction(() => /지금까지/.test(document.querySelector('.tally')?.textContent)); const next = await p.textContent('.tally'); ok('보낸 뒤 날짜만 바꿔도 이어서 셈함', was.every((d) => next.includes(`지금까지 ${Math.round(d)} +`)), `${was} | ${next}`);
      await p.click('[data-act=send]'); await p.waitForFunction(() => /3번/.test(document.querySelector('#past').textContent)); await p.click('#past [data-next]'); await p.waitForFunction(() => document.querySelectorAll('.tally li:first-child .old').length === 3); ok('장부에서 다음 약속 잡기', (await p.inputValue('#when')) > '2030-05-04', await p.textContent('.tally'));
      await p.click('[data-pic]'); await p.waitForSelector('.shot img'); ok('장부 그림 만들기', await p.evaluate(async () => { const i = document.querySelector('.shot img'); await i.decode(); return i.naturalWidth === 1080 && /분/.test(i.alt); }), await p.getAttribute('.shot img', 'alt'));
      await p.click('[data-act=pic]'); await p.waitForSelector('#snap img'); ok('이번 약속 시간 그림 만들기', /분/.test(await p.getAttribute('#snap img', 'alt')), await p.getAttribute('#snap img', 'alt'));
      await p.click('.book summary'); await p.click('[data-undo]'); await p.waitForTimeout(150); ok('안 만난 약속은 장부에서 뺌', /2번/.test(await p.textContent('.book p')) && (await saved(p)).length === 1, await p.textContent('#past')); await p.click('.book summary'); await p.click('[data-undo]'); await p.waitForTimeout(150); ok('다 빼면 장부도 사라짐', !(await p.isVisible('#past')), '숨김');
      await edit(p); await wide(p); await p.fill('#pL', '');  await p.waitForTimeout(250); await p.click('#go'); await p.waitForSelector('.first'); ok('지우면 그냥 가운데로', (await p.textContent('.win h2')) === plain, await p.textContent('.win h2'));
      await edit(p); await wide(p); await p.fill('#pL', '없는곳없는곳'); await p.waitForTimeout(400); await p.$eval('#go', (x) => x.click()); await p.waitForFunction(() => /지난번에 만난/.test(document.querySelector('#msg').textContent)); ok('모르는 지난번 장소', true, await p.textContent('#msg'));
      { const old = [{ area: '을지로', shops: ['가'], t: '2026-12-26T18:30', url: `${p.url().split('?')[0]}?x=1`, people: [{ n: '분당', at: [127.1, 37.38] }, { n: '도봉', at: [127.04, 37.68] }], far: [20, 12], base: null }]; const v = await open({ todo: false, url: `/#book=${encodeURIComponent(JSON.stringify(old))}` }); await v.waitForTimeout(300); const got = await saved(v); ok('거리로 적은 옛 장부를 시간으로 바꿈', got.length === 1 && got[0].u === 'm' && got[0].far.join() === '40,24' && /16분/.test(await v.textContent('.iou')), JSON.stringify(got.map((m) => m.far))); }
      const x = await open({ map: 'fake', url: '/?p=a~127~37.5&p=b~127.1~37.6&o=1~zz~1~%3Cimg%20src=x%3E&l=%3Cb%3E~9~9' }); await x.waitForSelector('.acts'); ok('망가진 시간 셈은 무시', !(await x.$('.tally .old')) && !(await x.$('main img')), await x.textContent('.win h2'));
    },
    async () => {
      const p = await open({ map: 'fake' });
      const e1 = await open({ map: 'fake', todo: false }), tools = await e1.$$eval('#f input, #f button', (l) => l.filter((e) => e.offsetParent).map((e) => e.id || e.textContent)); ok('첫 화면은 칸 셋과 단추 하나, 도움 둘', tools.length === 6 && !(await e1.isVisible('#tune')), tools.join());
      const t1 = await meet(e1, '분당', '도봉'); ok('첫 약속부터 다음에 비길 곳까지', /빚져요.*다음에 .+에서 만나면/.test(t1) && (await e1.$$('.bar .soon')).length === 2 && !(await e1.$('.plan')), t1);
      await e1.waitForFunction(() => !document.querySelector('#out').getAnimations().length); const at = await e1.evaluate(() => ({ y: scrollY, top: document.querySelector('#out').getBoundingClientRect().top, even: document.querySelector('.then').getBoundingClientRect().bottom, send: document.querySelector('.sendbar').getBoundingClientRect(), form: document.querySelector('#f').offsetHeight })); ok('약속이 나오면 입력칸은 접히고, 시간 셈과 보내기가 첫 화면에', at.form === 0 && at.top < 220 && at.even < at.send.top && Math.round(at.send.bottom) <= 844, JSON.stringify(at));
      const word = (await e1.textContent('.then b')); await e1.evaluate(() => { navigator.share = async () => {}; }); await e1.click('[data-act=send]'); await e1.click('#past [data-next]'); await e1.waitForSelector('.tally .old'); const h1 = await e1.textContent('.win h2'); ok('다음 약속은 말한 동네로', h1 === `${word}에서 만나요` && /말한 다음 동네/.test(await out(e1)), `${word} → ${h1} | ${await e1.textContent('.tally')}`);
      const e2 = await open({ map: 'fake', todo: false, url: `/${new URL(e1.url()).search}` }); await e2.waitForSelector('.sendbar'); ok('받은 링크에서도 말한 동네', (await e2.textContent('.win h2')) === h1, await e2.textContent('.win h2'));
      const e3 = await open({ map: 'fake', todo: false, url: `/${new URL(e1.url()).search.replace(/g=[^&]*/, 'g=constructor')}` }); await e3.waitForSelector('.sendbar'); ok('이상한 동네 값은 무시', /에서 만나요/.test(await e3.textContent('.win h2')), await e3.textContent('.win h2'));
      await e1.click('[data-edit]'); ok('고치기를 누르면 다시 펼침', await e1.isVisible('#p0') && (await e1.inputValue('#p0')) === '분당', '');
      const m = await open({ todo: false }); await put(m, 0, '부천'); await put(m, 1, '노원'); await put(m, 'L', '영등포'); await m.waitForSelector('.tally .old'); await edit(m); await m.click('[data-before]'); await put(m, 'L', '강남'); await m.waitForFunction(() => document.querySelectorAll('.tally li:first-child .old').length === 2); const l2 = m.url(); ok('지난 약속을 여러 번 넣기', (new URL(l2)).searchParams.getAll('l').length === 2 && /그전에 영등포/.test(await m.textContent('#last')), await m.textContent('.tally'));
      const m2 = await open({ todo: false, url: '/' + new URL(l2).search }); await m2.waitForSelector('.acts'); ok('받은 링크에도 여러 번이 이어짐', await m2.textContent('.tally') === await m.textContent('.tally'), await m2.textContent('.tally'));
      const pl = await m.textContent('.plan'); ok('앞으로 두 번 더 만날 곳', /이번.+다음.+그다음/.test(pl) && /세 번째엔/.test(pl), pl);
      const rd = await open({ todo: false, url: '/six/' }); ok('모은 글 페이지는 내용부터', await rd.isVisible('.fact h1') && !(await rd.$('.ask')) && await rd.isVisible('.start a'), '');
      // 제안을 고르지 않고 적기만 한 채 버튼을 한 번 누른다
      const t = await open({ todo: false }); await t.waitForSelector('#p1'); await t.fill('#p0', '강남'); await t.fill('#p1', '일산'); await wide(t); await t.fill('#pL', '마포'); await t.$eval('#go', (x) => x.click()); await t.waitForFunction(() => document.querySelector('.acts')); ok('적기만 하고 버튼 한 번에 정해짐', /마포/.test(await t.textContent('.bar')) && !/예시/.test(await out(t)), await out(t));
      const f = await open({ todo: false }); await f.waitForSelector('#p1'); await f.fill('#p0', '강남'); await f.fill('#p1', '없는곳없는곳'); await f.$eval('#go', (x) => x.click()); await f.waitForFunction(() => /찾지 못했어요/.test(document.querySelector('#msg').textContent)); ok('한 곳만 모르면 그 칸을 알려 줌', /없는곳/.test(await f.textContent('#msg')) && await f.evaluate(() => document.activeElement.id === 'p1'), await f.textContent('#msg'));
      const h = await open({ todo: false }); await h.waitForSelector('#p1'); await h.fill('#p0', '해운대'); await h.fill('#p1', '서면'); await h.$eval('#go', (x) => x.click()); await h.waitForSelector('.acts'); ok('지하철 자료가 없는 곳은 버스로 어림했다고 적음', /버스 시간을 어림/.test(await out(h)), await h.textContent('.straight')); ok('한쪽으로 치우치면 밝힘', /치우쳤어요|딱 가운데에는 AI 추천이 모인 동네가 없어요/.test(await out(h)), await out(h));
      const s = await put(p, 0, '수원시 팔달구 정조로 825'); const v = await p.inputValue('#p0'); ok('자세한 주소도 찾고 동까지만 남김', /정조로 825/.test(s) && v === '신풍동', `${s} → ${v}`);
      await p.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.sent = t; } } }); });
      await p.click('#invite'); await p.waitForFunction(() => window.sent); const text = await p.evaluate(() => decodeURIComponent(window.sent)); ok('초대 링크에 집 주소가 없음', /신풍동/.test(text) && !/정조로/.test(text), text);
      const q = await open({ map: 'fake', url: `/${new URL(text.split('\n')[1]).search}` }); ok('초대받은 화면', /신풍동에서 출발하는 친구/.test(await q.textContent('#hi')), await q.textContent('#hi'));
      await put(q, 1, '건대'); await q.waitForSelector('.acts'); ok('친구가 출발지를 넣으면 약속', /에서 만나요/.test(await out(q)), await out(q));
    },
    async () => {
      const p = await open({ map: 'fake', geolocation: { longitude: 126.9236, latitude: 37.5563 }, permissions: ['geolocation'] });
      await p.click('[data-here]'); await p.waitForFunction(() => document.querySelector('#p0').value); ok('내 위치는 동 이름으로', /[동가]$/.test(await p.inputValue('#p0')), await p.inputValue('#p0'));
      const q = await open({ map: 'fake' }); await q.click('[data-here]'); await q.waitForFunction(() => /꺼져|찾지 못했/.test(document.querySelector('#msg').textContent)); ok('위치 거부', true, await q.textContent('#msg'));
      await meet(q, '수원', '노원'); await q.click('#more'); ok('세 사람', (await q.$$('#people .row')).length === 3, '칸 3개'); await put(q, 2, '일산'); await q.waitForFunction(() => document.querySelectorAll('.tally li').length === 3); ok('세 사람 약속', /수원.*노원.*일산/.test(await out(q)), await out(q));
    },
    async () => {
      const p = await open({ store: { start: { n: '수원', at: [127.01, 37.28] } } }); ok('지난 출발지 기억', (await p.inputValue('#p0')) === '수원', await p.inputValue('#p0'));
      const q = await open({ url: '/?p=a~x~y&p=%3Cb%3E~127~37&k=zzz&t=1' }); await q.waitForSelector('#hi:not([hidden])'); ok('망가진 링크', (await q.$('#hi b b')) === null, await q.textContent('#hi'));
      const sl = await open(); await sl.route('**/data/meet.json*', async (r) => { await new Promise((k) => setTimeout(k, 5500)); await r.continue().catch(() => {}); }); await sl.reload({ waitUntil: 'commit' }); await sl.waitForSelector('#p0'); await sl.fill('#p0', '수원'); await sl.fill('#p1', '노원'); await sl.$eval('#go', (x) => x.click()); await sl.waitForFunction(() => /찾고 있어요/.test(document.querySelector('#msg').textContent)); await sl.waitForFunction(() => /오래 걸리고/.test(document.querySelector('#msg').textContent)); await sl.waitForSelector('.acts'); await sl.waitForFunction(() => !/오래|찾고 있어요/.test(document.querySelector('#msg').textContent)); ok('느리면 알리고, 끝나면 지움', true, await sl.textContent('#msg'));
      const ap = await open(); await ap.route('**/app.js*', (r) => r.abort()); await ap.reload(); await ap.waitForFunction(() => /새로 고침/.test(document.querySelector('#msg').textContent)); ok('화면 코드를 못 받아도 알림', await ap.isVisible('#out h2'), await ap.textContent('#msg'));
      const no = await open(); await no.route('**/data/meet.json*', async (r) => { const j = await (await r.fetch()).json(); j.areas = {}; await r.fulfill({ json: j }); }); await no.reload(); await no.fill('#p0', '수원'); await no.fill('#p1', '노원'); await no.$eval('#go', (x) => x.click()); await no.waitForFunction(() => /찾지 못했어요/.test(document.querySelector('#msg').textContent)); ok('맞는 동네가 없으면 알림', true, await no.textContent('#msg'));
      const cu = await open({ todo: false }); await cu.evaluate(() => { navigator.share = async () => {}; }); await put(cu, 0, '분당'); await put(cu, 1, '노원'); await cu.waitForSelector('.payby'); const owes = await cu.textContent('.even');
      await cu.click('[data-pay=cup]'); ok('커피로 갚으면 두 막대가 같아지고 도장', await cu.locator('.bar .cup').count() === 1 && await cu.locator('.win .seal.paid').count() === 1 && /[\d,]+원어치/.test(await cu.textContent('.then')) && await cu.evaluate(() => { const [a, b] = [...document.querySelectorAll('.win .bar')].map((x) => [...x.children].reduce((n, i) => n + parseFloat(i.style.width), 0)); return Math.abs(a - b) < 0.5; }), `${owes} → ${await cu.textContent('.even')} ${await cu.textContent('.then')}`);
      await cu.click('[data-act=send]'); await cu.waitForFunction(() => /장부에/.test(document.querySelector('#done').textContent)); const url = cu.url(); ok('커피로 갚은 약속은 빚 없이 장부에', /서로 빚이 없어요/.test(await cu.textContent('#past')) && /c=1/.test(url), url.split('?')[1]?.slice(-60));
      const fr = await open({ todo: false, url: `/${new URL(url).search}` }); await fr.waitForSelector('.win .seal.paid'); ok('받은 친구에게도 갚은 약속으로 보임', /서로 빚이 없어요/.test(await fr.textContent('#past')), await fr.textContent('.even'));
      await fr.click('[data-pay=way]'); ok('갚는 방법을 되돌리면 다시 빚', await fr.locator('.win .seal.paid').count() === 0 && /빚졌어요/.test(await fr.textContent('#past')), await fr.textContent('.even'));
      const de = await open({ todo: false }); await de.waitForSelector('.win .payby'); const went = await de.textContent('.win h2'); await de.click('[data-pay=cup]'); await de.waitForSelector('.win .bar .cup'); ok('예시에서도 커피로 갚으면 가운데에서 만남', await de.textContent('.win h2') !== went && await de.locator('#try').count() === 1 && await de.isVisible('#p0'), `${went} → ${await de.textContent('.win h2')} ${await de.textContent('.then')}`);
      await de.click('[data-pay=way]'); await de.waitForFunction((t) => document.querySelector('.win h2').textContent === t, went); ok('더 오기로 되돌림', await de.locator('.bar .cup').count() === 0, went);
      await de.click('#out .goto'); await de.waitForSelector('.sendbar'); await de.click('[data-pay=cup]'); await de.waitForSelector('.win .bar .cup'); const li = await open({ todo: false, url: `/${new URL(de.url()).search}` }); await li.waitForSelector('.win .bar .cup'); ok('지난 빚을 커피로 갚는 약속도 링크로', await li.textContent('.win h2') === await de.textContent('.win h2') && /서로 빚이 없어요/.test(await li.textContent('#past')), await li.textContent('.tally'));
      const met = await fr.evaluate(() => localStorage.getItem('met')), rt = await open({ todo: false, store: { met: JSON.parse(met) } }); await rt.waitForSelector('[data-settle]'); const card = await rt.textContent('.iou'); await rt.click('[data-settle]'); ok('다시 열어 커피로 갚았다고 누르면 완납증', /완납증/.test(await rt.textContent('.iou')) && /커피로 갚음/.test(await rt.textContent('#past')), card);
      const bk = await open({ todo: false, store: { met: [{ area: '을지로', shops: ['오구반점', '커피한약방'], t: '2026-12-20T15:00', url: `${new URL(de.url()).origin}/?x=1`, people: [{ n: '노원역', at: [127.063, 37.656] }, { n: '부천역', at: [126.783, 37.484] }], far: [30, 62], base: null, u: 'm' }] } }); await bk.waitForSelector('.iou .news li'); const nw = await bk.textContent('.iou .news'); ok('다시 열면 빚 아래에 이번 주 소식과 근거 링크', /지난번 간 곳/.test(nw) && /이번에 갈 곳/.test(nw) && await bk.locator('.iou .news a[href*="genrank.com/ko-kr/q/"]').count() === 2, nw);
      await rt.click('.ledger summary'); await rt.click('.book details summary'); await rt.click('[data-unsettle]'); ok('커피 취소하면 다시 차용증', /빚졌어/.test(await rt.textContent('.iou')), await rt.textContent('.iou h1'));
      const pr = await open({ todo: false }); ok('첫 화면은 나, 친구, 지난번 세 칸', await pr.locator('.ask form input:visible').count() === 3, String(await pr.locator('.ask form input:visible').count()));
      await pr.fill('#p0', '노원'); await pr.fill('#p1', '부천'); await pr.$eval('#go', (x) => x.click()); await pr.waitForSelector('.prior'); const was = await pr.textContent('.win h2'), at = await pr.textContent('.prior button'); await pr.click('.prior button'); await pr.waitForSelector('.tally .old'); ok('지난번 만난 곳을 한 번 눌러 빚부터 갚기', (await pr.textContent('.tally')).includes(at) && await pr.locator('.prior').count() === 0, `${was} → ${await pr.textContent('.win h2')} (${at})`);
      const tr = await open({ todo: false }); await tr.waitForLoadState('networkidle'); ok('갚는 방법 바로 아래에서 약속을 열어 보냄', await tr.evaluate(() => document.querySelector('.payby').getBoundingClientRect().bottom <= document.querySelector('.goto').getBoundingClientRect().top && document.querySelector('.goto').getBoundingClientRect().height >= 44)); await tr.click('#out .goto'); await tr.waitForSelector('.acts'); await tr.waitForSelector('.sendbar [data-act=send]'); ok('예시를 한 번 눌러 바로 써 보기', /건대/.test(await tr.textContent('#out h2')), await tr.textContent('.tally'));
      const c = await open(); await c.route('**/data/meet.json*', (r) => r.abort()); await c.reload(); await c.fill('#p0', '수원'); await c.$eval('#go', (x) => x.click()); await c.waitForFunction(() => /인터넷/.test(document.querySelector('#msg').textContent)); ok('자료를 못 받음', /인터넷을 확인/.test(await c.textContent('#msg')) && /만나요/.test(await out(c)), await c.textContent('#msg'));
    },
    async () => {
      for (const u of ['/', '/meet/gg-bundang--gg-ilsan/', '/q/places-cafes--jinju/']) { const p = await open({ url: u, javaScriptEnabled: false }); const t = await out(p); ok(`자바스크립트 없이도 결과 ${u}`, /에서 만나요.*AI \d곳이 추천/.test(t), t); }
      for (const u of ['/g/gym/', '/new/', '/local/jinju/']) { const p = await open({ url: u }); await p.waitForSelector('#people .row'); ok(`옛 주소 ${u}`, new URL(p.url()).pathname === `${BASE}/`, p.url()); }
    },
    async () => { // 차용증을 받은 친구가 도장을 찍어 돌려보낸다
      const share = (p) => p.evaluate(() => { navigator.share = async (x) => { window.sent = x; }; }), sent = async (p) => { await p.waitForFunction(() => window.sent); return p.evaluate(() => window.sent); };
      const a = `분당~127.123~37.385`, b = `도봉~127.046~37.679`, mine = { start: { n: '분당', at: [127.123, 37.385] } };
      const f = await open({ todo: false, url: `/?p=${a}&p=${b}&l=강남~127.028~37.498&k=meal,cafe&t=2027-01-09T18:30` }); await f.waitForSelector('.letter');
      const say = await f.textContent('.letter'); ok('받은 친구에게는 보낸 사람의 차용증이 뜸', /분당 친구가 보낸 차용증너 나한테27분 빚졌어/.test(say) && /네가 건대까지 와/.test(say) && (await f.textContent('[data-act=send]')) === '도장 찍고 답장하기', say);
      await f.reload(); await f.waitForSelector('.letter'); ok('새로고침해도 누구 빚인지 그대로', (await f.textContent('.letter')) === say, await f.textContent('.letter'));
      await share(f); await f.click('[data-act=send]'); const r = await sent(f); ok('도장을 찍으면 붉게 바뀌고 답장이 감', !!(await f.$('.letter .seal.paid')) && /^도장 찍었어!/.test(r.text) && /[?&]y=1/.test(r.url), r.text);
      const g = await open({ todo: false, store: mine, url: r.url.slice(r.url.indexOf('/?')) }); await g.waitForSelector('.letter'); const back = await g.textContent('.letter'); ok('보낸 사람에게 도장 찍힌 답장이 뜸', /도봉 친구의 답장그래, 네가건대까지 와/.test(back) && !!(await g.$('.letter .seal.paid')), back);
      await g.reload(); await g.waitForSelector('.letter'); ok('답장도 새로고침해도 그대로', (await g.textContent('.letter')) === back, '');
      await g.click('.payby [data-pay=cup]'); await g.waitForFunction(() => !/의 답장/.test(document.querySelector('.letter').textContent)); ok('약속을 바꾸면 옛 도장은 지워짐', !(await g.$('.letter .seal.paid')), await g.textContent('.letter'));
      const own = await open({ todo: false, store: mine, url: `/?p=${a}&p=${b}&l=강남~127.028~37.498&t=2027-01-09T18:30` }); await own.waitForSelector('.acts'); ok('내가 보낸 링크를 내가 열면 편지가 아님', !(await own.$('.letter')), '');
    },
    async () => { // 시간 연말정산
      const p = await open({ todo: false, url: '/year/' }), sees = async () => (await p.textContent('#bill')).replace(/\s+/g, ' ');
      ok('연말정산 예시가 처음부터 있음', /1?\d?시간? ?\d*분? ?빚졌어/.test(await sees()), (await sees()).slice(0, 80));
      await p.route('**/data/meet.json*', async (r) => { await new Promise((y) => setTimeout(y, 700)); await r.continue(); }); await p.waitForLoadState('networkidle'); { const got = p.waitForResponse('**/data/meet.json*'); await p.click('[data-spot=seoul-gangnam]'); await got; await p.waitForTimeout(700); } /* 자료가 늦게 와도 안내가 남아야 한다 */ ok('출발지가 없으면 무엇을 넣을지 알려 줌', /내 출발지/.test(await p.textContent('#msg')), await p.textContent('#msg'));
      await p.fill('#y0', '분당'); await p.click('#ys0 button'); await p.fill('#y1', '노원'); await p.waitForSelector('#ys1 button'); await p.press('#y1', 'Enter'); await p.waitForSelector('#share');
      const one = await p.textContent('#bill em'), n = (t) => +(t.match(/(\d+)시간/)?.[1] ?? 0) * 60 + +(t.match(/(\d+)분/)?.[1] ?? 0);
      for (let i = 0; i < 2; i++) await p.click('[data-spot=seoul-gangnam]'); await p.waitForFunction((t) => document.querySelector('#bill em').textContent !== t, one); await p.waitForTimeout(150); const three = await p.textContent('#bill em');
      ok('세 번 만나면 빚도 세 배', Math.abs(n(three) - n(one) * 3) <= 2, `${one} → ${three}`);
      await p.evaluate(() => { navigator.share = async (o) => { window.sent = o; }; }); await p.click('#share'); const sent = await p.evaluate(() => window.sent);
      const f = await open({ todo: false, url: `/year/${new URL(sent.url).search}` }); await f.waitForSelector('#share'); ok('받은 친구도 같은 빚을 보고 처지가 뒤바뀜', await f.textContent('#bill em') === three && (await f.textContent('#bill h2')).slice(0, 2) !== (await p.textContent('#bill h2')).slice(0, 2), await f.textContent('#bill h2'));
      const pay = new URL(await p.getAttribute('.paynow', 'href'), p.url()); const g = await open({ todo: false, url: `/${pay.search}` }); await g.waitForSelector('.sendbar'); ok('연말정산의 빚을 이어서 약속을 잡음', /까지 합쳐서|지난번/.test(await g.textContent('#trip')), (await g.textContent('.tally')).slice(0, 120));
      const y = await p.getAttribute('#settle', 'data-year'), met = [1, 2].map((d) => ({ area: '종로', shops: ['a'], t: `${y}-03-0${d}T18:30`, url: `${d}`, u: 'm', people: [{ n: '노원', at: [127.062, 37.655] }, { n: '분당', at: [127.123, 37.385] }], far: [37, 58] }));
      const b = await open({ todo: false, url: '/year/', store: { met, start: { n: '분당', at: [127.123, 37.385] } } }); await b.waitForSelector('#share'); ok('시간 장부가 있으면 알아서 채움', await b.textContent('[data-spot=seoul-jongno] b') === '2번' && await b.inputValue('#y0') === '분당', await b.textContent('#msg'));
      await b.click('#wipe'); ok('모두 지우기', await b.locator('[data-spot][aria-pressed=true]').count() === 0 && !(await b.textContent('#bill')), await b.textContent('#msg'));
      const x = await open({ todo: false, url: '/year/' }); await x.route('**/data/meet.json*', (r) => r.abort()); await x.click('[data-spot=seoul-gangnam]'); await x.waitForFunction(() => /인터넷/.test(document.querySelector('#msg').textContent)); ok('연말정산에서 자료를 못 받음', true, await x.textContent('#msg'));
    },
    ...[320, 390, 768, 1280].map((width) => async () => {
      for (const url of ['/', '/?p=분당~127.11~37.38&p=도봉~127.04~37.66', '/six/', '/meet/gg-bundang--gg-ilsan/', '/q/places-cafes--jinju/', '/list/', '/first/', '/year/', '/lot/', '/lot/incheon-songdo/', '/week/', '/q/places-cafes/', '/shop/']) {
        const p = await open({ map: 'fake', url, todo: false, viewport: { width, height: 800 } });
        if (!/\/(q|six|list|first|year|lot|week|shop)\//.test(url)) await p.waitForSelector('.pin.start');
        { const thin = await p.$$eval('.all6 li > a:first-child, .towns a', (l) => l.filter((x) => x.offsetParent && x.getBoundingClientRect().height > 90).map((x) => x.textContent)); ok(`${url} 폭 ${width}: 찌그러진 이름 없음`, !thin.length, thin.slice(0, 2).join()); }
        if (width === 390 && url === '/') { const low = (q) => p.evaluate((x) => Math.round(document.querySelector(x).getBoundingClientRect().bottom + scrollY), q), ends = [await low('#weeksay'), await low('#go'), await low('#reply'), await low('#cite')]; ok('휴대폰 첫 화면(844px)에 이번 주 소식, 차용증과 단추, 친구 답장, 손해 카드와 근거가 다 보임', ends[0] < 100 && ends[1] < 500 && ends[2] < 600 && ends[3] < 845, ends.join()); }
        if (!/\/(six|list)\//.test(url)) for (const f of ['todo', 'when']) if (await p.isVisible('#tune')) await p.click(`[data-fold=${f}]`);
        const m = await p.evaluate(() => {
          const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; };
          const small = [...document.querySelectorAll('button,input,summary,main a')].filter((e) => seen(e) && !e.closest('.foot,.week,.pin,#osm') && e.closest('.box')?.getBoundingClientRect().height !== 0 && e.getBoundingClientRect().height < 44).map((e) => e.textContent.slice(0, 12));
          const font = Math.min(...[...document.querySelectorAll('main *')].filter((e) => seen(e) && !e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize)));
          // 끝까지 내렸을 때 큰 덩어리끼리 겹치지 않는지
          scrollTo(0, document.body.scrollHeight);
          const box = [...document.querySelectorAll('main > *')].map((e) => [e.className || e.tagName, e.getBoundingClientRect()]).filter(([, r]) => r.height);
          const cross = box.flatMap(([n, a], i) => box.slice(i + 1).filter(([, b]) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1).map(([m]) => `${n}×${m}`));
          const tap = Math.floor(Math.min(...[...document.querySelectorAll('button,input,summary,main a')].filter((e) => seen(e) && !e.closest('.foot,.week,.pin,#osm')).map((e) => (e.closest('.box') ?? e).getBoundingClientRect().height)));
          return { cross, over: document.documentElement.scrollWidth - innerWidth, small, font, tap };
        });
        sizes.push([url, width, m.over > 0 ? m.over : 0, m.cross.length, m.tap, m.font]);
        ok(`폭 ${width} ${url}: 겹침 0, 넘침 0, 누르는 곳 44px, 글자 13px 이상`, !m.cross.length && m.over <= 0 && !m.small.length && m.font >= 13, JSON.stringify(m));
        await p.context().close();
      }
    }),
  ];
  await Promise.all(jobs.map((j) => j().catch((e) => ok('검사 중 멈춤', false, `${/trouble\.cjs:\d+:\d+/.exec(e.stack)?.[0]} ${e.message}`))));
  // 폭 390에서 위에서부터 무엇이 어떤 크기로 놓이는지
  const order = async (url, parts) => {
    const p = await open({ map: 'fake', fonts: true, url, todo: false }); await p.waitForSelector('.payby'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
    return p.evaluate((parts) => parts.flatMap(([name, css]) => { const e = document.querySelector(css); if (!e) return []; const r = e.getBoundingClientRect(), s = getComputedStyle(e), hex = (c) => `#${c.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('')}`; return [`| ${name} | ${Math.round(r.top + scrollY)}px | ${Math.round(r.height)}px | ${s.fontFamily.includes('Black Han') && s.fontFamily.indexOf('Black Han') < 3 ? 'Black Han Sans' : 'Noto Sans KR'} ${Math.round(parseFloat(s.fontSize))}px | ${hex(s.color)} |`]; }).join('\n'), parts);
  };
  { // 같은 두 사람도 지난번에 만난 곳만 바꾸면 빚과 이번 동네가 달라진다. 입력 없이 첫 화면에서
    const p = await open({}), got = []; await p.waitForTimeout(300);
    for (const b of await p.$$('[data-was]')) { await b.click(); await p.waitForTimeout(250); got.push([await b.$eval('b', (x) => x.textContent), await p.textContent('#out .win h2'), await p.textContent('.iou h1'), await b.getAttribute('aria-pressed')]); }
    ok('지난번만 바꿔도 답이 넷으로 갈림', got.length === 4 && new Set(got.map((x) => x[0])).size === 4 && new Set(got.map((x) => x[2])).size === 4 && got.every((x) => x[1] === `${x[0]}에서 만나요` && x[3] === 'true'), got.map((x) => x.slice(0, 3).join(' ')).join(' / ')); await p.close();
  }
  for (const width of [390, 320]) { const p = await open({ viewport: { width, height: 844 } }); await p.waitForTimeout(300); const h0 = await p.textContent('.iou h1'), y0 = (await p.locator('#go').boundingBox()).y; await p.click('[data-press]'); const h1 = await p.textContent('.iou'), y1 = (await p.locator('#go').boundingBox()).y; await p.click('[data-press]'); ok(`외상 도장을 누르면 갚아지고, 다시 누르면 돌아옴 ${width}`, /32분/.test(h0) && /빚이 없어/.test(h1) && /다갚음/.test(h1) && Math.abs(y1 - y0) < 1 && (await p.textContent('.iou h1')) === h0, `${h1} ${y0} ${y1}`); await p.close(); }
  const HEAD = '| 위에서부터 | 시작 | 높이 | 글꼴 | 글씨 색 |\n|---|---|---|---|---|\n';
  const [homeOrder, metOrder] = await Promise.all([
    order('/', [['우리 동네 손해 카드', '#lotsay b'], ['동네 고르기와 친구에게 보내기', '.mytown'], ['차용증 제목 "너 나한테 32분 빚졌어"', '.iou h1'], ['빚진 시간만 붉게', '.iou h1 em'], ['무엇을 하는 곳인지 한 문장', '.lead'], ['나, 친구, 지난번 만난 곳 칸', '#f'], ['빚 갚을 약속 잡기 단추', '#go'], ['이번 주 1위 카페', '#weeksay'], ['친구가 돌려보낸 답장', '#reply'], ['예시 약속의 동네 이름', '.win h2'], ['두 사람의 시간 막대', '.tally ul']]),
    order('/?p=분당~127.11~37.38&p=도봉~127.04~37.66', [['접힌 입력 한 줄(고치기)', '#trip'], ['만날 동네', '.win h2'], ['두 사람의 시간 막대', '.tally ul'], ['누가 몇 분 빚졌는지', '.even'], ['갚는 방법 두 가지', '.payby'], ['첫 가게 이름', '.win h3']]),
  ]);
  const NAME = { '/': '첫 화면', '/six/': '여섯 AI가 모두 꼽은 가게', '/meet/gg-bundang--gg-ilsan/': '두 동네 약속', '/q/places-cafes--jinju/': '동네 카페 약속', '/list/': '모든 목록', '/first/': 'AI마다 첫 카페', '/year/': '시간 연말정산', '/lot/incheon-songdo/': '우리 동네 손해', '/lot/': '동네 손해 순위', '/week/': '이번 주 바뀐 1위', '/q/places-cafes/': '카페 업종', '/shop/': '가게 모음' };
  sizes.sort((x, y) => x[0].localeCompare(y[0]) || x[1] - y[1]);
  if (!fail) require('fs').writeFileSync('docs/screens.md', `# 화면을 브라우저로 잰 값\n\n\`node test/trouble.cjs\`가 실제 크로미움에서 화면을 열어 재고, 모두 통과했을 때만 이 파일을 씁니다. 손으로 고치지 않습니다.\n\n| 화면 | 폭 | 가로 넘침 | 겹친 덩어리 | 가장 낮은 누르는 곳 | 가장 작은 글씨 |\n|---|---|---|---|---|---|\n${sizes.map(([u, w, ...m]) => `| ${NAME[u] ?? '정해진 약속'} | ${w}px | ${m[0]}px | ${m[1]} | ${m[2]}px | ${m[3]}px |`).join('\n')}\n\n## 폭 390 첫 화면: 한 화면(844px)에 드는 것\n\n${HEAD}${homeOrder}\n\n## 폭 390 약속 화면: 읽는 순서\n\n\"친구에게 보내기\"는 순서와 상관없이 늘 화면 맨 아래에 붙어 있습니다.\n\n${HEAD}${metOrder}\n`);
  await browser.close(); server.close();
  console.log(fail ? `${fail}개 실패` : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
