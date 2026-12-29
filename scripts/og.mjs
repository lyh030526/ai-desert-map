// 공유 그림(1200×630): 첫 화면용 public/og.png, 만나는 동네마다 public/og/{지역}.png
// 이름이나 아이콘이 바뀌었을 때만 다시 만든다: node scripts/build.mjs && node scripts/og.mjs   (Playwright 필요)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pin } from '../src/meet.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const { areas } = JSON.parse(fs.readFileSync('dist/data/meet.json', 'utf8'));
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@700&display=swap">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;padding:64px 80px;background:#dfe5ea;color:#16181d;font:700 34px/1.5 'Noto Sans KR';word-break:keep-all}
.n{font:400 44px/1 'Black Han Sans'}h1{font:400 118px/1.15 'Black Han Sans';margin:70px 0 26px;white-space:nowrap}
.l{position:absolute;left:92px;right:92px;bottom:92px;height:14px;background:#16181d}.l::before,.l::after{content:'';position:absolute;top:-13px;width:40px;height:40px;border:11px solid #16181d;border-radius:50%;background:#fff}.l::before{left:-14px}.l::after{right:-14px}
svg{position:absolute;right:300px;bottom:99px;height:190px;width:149px}</style></head><body><p class="n">SixPick</p><h1></h1><p id="p"></p><div class="l"></div>${pin(63)}</body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
fs.mkdirSync('public/og', { recursive: true });
const shot = async (file, h, p) => {
  await page.evaluate(([h, p]) => { document.querySelector('h1').textContent = h; document.querySelector('#p').textContent = p; return document.fonts.ready; }, [h, p]);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `public/${file}.png` });
};
await shot('og', '너 나한테 10km 빚졌어', '거리를 갚는 약속');
await page.waitForTimeout(800);
await shot('og', '너 나한테 10km 빚졌어', '덜 온 친구가 더 오는 약속 장소');
for (const [c, h] of [['n', '네일 받고 만나요'], ['h', '머리 하고 만나요'], ['g', '운동하고 만나요'], ['s', '같이 공부해요']]) await shot(`og/cat-${c}`, h, '동네마다 AI 여섯 곳이 많이 추천한 곳');
await shot('og/six', '여섯 AI가 모두 꼽은 가게', '12,000곳 넘는 추천 가게 중에서');
await shot('og/list', '너와 나, 어디서 만나?', '수도권 두 동네 990쌍의 만날 곳');
if (process.argv[2] === 'main') { await browser.close(); process.exit(); }
for (const slug in areas) await shot(`og/${slug}`, `${areas[slug].n}에서 만나요`, '가운데 동네의 밥집과 걸어갈 카페');
await browser.close();
console.log('공유 그림', Object.keys(areas).length + 1);
