// 공유 그림(1200×630) → public/og.png. 화면의 아이콘과 이름이 바뀌었을 때만 다시 만든다
//   node scripts/og.mjs   (Playwright 필요)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const icon = fs.readFileSync('src/page.html', 'utf8').match(/<svg class="hand"[\s\S]*?<\/svg>/)[0];
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;700&display=swap">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;padding:70px 80px;background:#dfe5ea;color:#16181d;font:700 30px/1.5 'Noto Sans KR';display:flex;justify-content:space-between;align-items:center}
.name,h1{font-family:'Black Han Sans';font-weight:400}.name{font-size:44px}h1{font-size:92px;line-height:1.2;margin:42px 0 30px}p{color:#565c66}.hand{width:290px;flex:none}</style></head>
<body><div><p class="name" style="color:#16181d">SixPick</p><h1>AI 여섯 곳에<br>대신 물어봤어요</h1><p>가장 많이 추천한 딱 한 곳, 지도까지</p></div>${icon}</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
fs.mkdirSync('public', { recursive: true });
await page.screenshot({ path: 'public/og.png' });
await browser.close();
console.log('public/og.png');
