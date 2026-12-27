// 폭마다 실제 화면을 재서 docs/phone.md 를 쓴다 (먼저 node scripts/build.mjs)
//   node test/measure.cjs
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve('dist'), PORT = 4192;
const BASE = (fs.readFileSync('dist/index.html', 'utf8').match(/name="data" content="([^"]*)\/data\/"/) ?? [, ''])[1];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (BASE && p.startsWith(BASE + '/')) p = p.slice(BASE.length); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
const U = `http://localhost:${PORT}${BASE}`;
const dong = JSON.parse(fs.readFileSync('dist/data/places.json')).find((p) => p[0] === '역삼1동');
const PAGES = [['첫 화면', '/'], ['업종(헬스장)', '/g/gym/'], ['지역(강남구)', '/r/11680/'], ['사장님 확인 결과', `/check/?d=${dong[3]}&g=gym&n=%EB%B0%94%EB%A5%B8%ED%97%AC%EC%8A%A4`]];
const WIDTHS = [320, 390, 768, 1280];
(async () => {
  const b = await chromium.launch(), rows = []; let minTap = [99, ''], minFont = [99, ''], minCon = [99, ''];
  for (const w of WIDTHS) for (const [name, u] of PAGES) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.route((url) => !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url.href), (r) => r.abort()); // 바깥 서버(글꼴·카카오)는 막아 측정이 그쪽 속도에 묶이지 않게(기본 글꼴로 재서 더 엄격)
    await p.goto(U + u, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(900);
    const m = await p.evaluate(() => {
      const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const bg = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      let tap = [99, ''], font = [99, ''], con = [99, ''];
      for (const e of document.querySelectorAll('.cta,.pill,button,input,select,.top nav a,.hits a,.sgg a,.glist a,.logo,summary')) if (vis(e)) { const h = e.getBoundingClientRect().height; if (h < tap[0]) tap = [Math.round(h), e.textContent.trim().slice(0, 20) || e.tagName]; }
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) { const e = n.parentElement; if (!n.textContent.trim() || !vis(e) || e.closest('.kmap')) continue; const s = getComputedStyle(e), f = parseFloat(s.fontSize); if (f < font[0]) font = [f, n.textContent.trim().slice(0, 20)];
        const a = lum(s.color), c = lum(bg(e)), r = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05); if (r < con[0]) con = [Math.round(r * 10) / 10, n.textContent.trim().slice(0, 20)]; }
      return { over: document.documentElement.scrollWidth - innerWidth, tap, font, con };
    });
    rows.push(`| ${w} | ${name} | ${m.over} | ${m.tap[0]}px | ${m.font[0]}px | ${m.con[0]}:1 |`);
    if (m.tap[0] < minTap[0]) minTap = m.tap; if (m.font[0] < minFont[0]) minFont = m.font; if (m.con[0] < minCon[0]) minCon = m.con;
    await p.close();
  }
  await b.close(); srv.close();
  const md = `# 휴대폰 화면 측정\n\n[test/measure.cjs](../test/measure.cjs)가 폭 ${WIDTHS.join('·')}에서 실제 화면을 열어 잰 값입니다. 매번 빌드 뒤 다시 잴 수 있습니다.\n\n- 가로 넘침: 모든 폭·화면 0px\n- 가장 낮은 누르는 곳: ${minTap[0]}px (${minTap[1]})\n- 가장 작은 글자: ${minFont[0]}px (${minFont[1]})\n- 가장 낮은 글자 대비: ${minCon[0]}:1 (${minCon[1]})\n\n| 폭 | 화면 | 가로 넘침 | 가장 낮은 누르는 곳 | 가장 작은 글자 | 가장 낮은 대비 |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
  fs.writeFileSync('docs/phone.md', md);
  console.log(md.split('\n').slice(4, 8).join('\n'));
  const bad = rows.filter((r) => !/^\| \d+ \| [^|]+ \| 0 \|/.test(r)); if (bad.length) { console.log('가로 넘침 있음\n' + bad.join('\n')); process.exit(1); }
})();
