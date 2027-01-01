// 두 동네마다, 동네마다 공유 그림(1200×630)을 그린다: CARDS=1 node scripts/build.mjs 다음에 node scripts/cards.mjs (Playwright 필요)
// 측정 주마다 만날 곳과 숫자가 바뀌어서 저장소에 두지 않고 배포할 때마다 새로 그린다
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const list = JSON.parse(fs.readFileSync('dist/data/cards.json', 'utf8')), words = [...new Set(JSON.stringify(list) + '에서 만나요분사람은번중손해 너희 동네는?더오래가는친구와인기카페다른AI곳추천SixPick0123456789·')].join('');
const head = `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@700&display=swap"><style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;padding:44px;background:#dfe5ea;color:#16181d;font:700 34px/1.4 'Noto Sans KR';word-break:keep-all}
main{position:relative;height:542px;padding:40px 54px;background:#fff;border:7px solid #16181d}h1{font:400 104px/1.12 'Black Han Sans';margin:4px 0 22px;white-space:nowrap}em{font-style:normal;color:#d3261c}.n{position:absolute;right:54px;bottom:34px;font:400 44px/1 'Black Han Sans'}
.b{display:flex;align-items:center;gap:20px;margin-bottom:14px}.b span{width:170px;white-space:nowrap}.b i{display:block;height:58px;background:#16181d;color:#fff;font-style:normal;line-height:58px;padding-left:16px}.s{position:absolute;left:54px;bottom:32px;max-width:850px;font-size:30px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.m{display:grid;grid-template-columns:repeat(22,1fr);gap:8px;margin-top:8px}.m i{aspect-ratio:1;border:4px solid #16181d;border-radius:7px;background:#c6ced7}.m .l{background:#d3261c}.m .w{background:#fff}</style><body>`;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const draw = (c) => c.lot
  ? `<main><p>AI 인기 카페에서 다른 동네 친구와 만나면</p><h1>${esc(c.lot)} 사람은<br>${c.all}번 중 <em>${c.lose}번</em> 손해</h1><div class="m">${'<i class="l"></i>'.repeat(c.lose)}${'<i></i>'.repeat(c.all - c.lose - c.win)}${'<i class="w"></i>'.repeat(c.win)}</div><p class="s">너희 동네는?</p><p class="n">SixPick</p></main>`
  : `<main><p>${c.pair.map(esc).join(' · ')}</p><h1>${esc(c.to)}에서 만나요</h1>${c.pair.map((n, i) => `<div class="b"><span>${esc(n)}</span><i style="width:${Math.max(110, (c.far[i] / Math.max(...c.far, 1)) * 800)}px">${c.far[i]}분</i></div>`).join('')}<p class="s">${c.shops.map(([k, n, v]) => `${k} ${esc(n)}`).join(' · ')}</p><p class="n">SixPick</p></main>`;
const browser = await chromium.launch(), t0 = Date.now(), todo = [...list];
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`${head}<div id="all" style="font-family:'Black Han Sans'">${esc(words)}</div><div>${esc(words)}</div>`, { waitUntil: 'networkidle' });
  const ready = await page.evaluate(async (w) => { await Promise.all(["40px 'Black Han Sans'", "700 40px 'Noto Sans KR'"].map((f) => document.fonts.load(f, w))); return [...document.fonts].filter((f) => f.status === 'loaded').length; }, words);
  if (ready < 2) throw new Error('글꼴을 받지 못했어요');
  for (let c; (c = todo.pop());) {
    await page.evaluate((h) => { document.body.innerHTML = h; }, draw(c));
    fs.mkdirSync(`dist/${c.file}`.replace(/\/[^/]*$/, ''), { recursive: true });
    await page.screenshot({ path: `dist/${c.file}` });
  }
}));
await browser.close();
fs.rmSync('dist/data/cards.json');
console.log(`공유 그림 ${list.length}장, ${Math.round((Date.now() - t0) / 1000)}초`);
