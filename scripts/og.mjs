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
// 첫 화면의 공유 그림은 시간 차용증 한 장. 빚은 첫 화면의 예시와 같은 값
const owed = fs.readFileSync('dist/index.html', 'utf8').match(/<em>([^<]+)<\/em>/)[1];
const home = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await home.setContent(`<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@700&display=swap"><style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;padding:44px;background:#dfe5ea;color:#16181d;font:700 36px/1.4 'Noto Sans KR'}
div{position:relative;height:542px;padding:46px 60px;background:#fff;border:7px solid #16181d}div::before{content:'';position:absolute;inset:11px;border:3px solid #16181d}h1{font:400 142px/1.12 'Black Han Sans';margin:14px 0 26px}em{font-style:normal;color:#d3261c}
i{position:absolute;right:64px;top:58px;width:200px;height:200px;border:12px solid;border-radius:50%;display:grid;place-content:center;text-align:center;font:400 58px/1.05 'Black Han Sans';transform:rotate(-11deg)}b{position:absolute;right:64px;bottom:44px;font:400 48px/1 'Black Han Sans'}</style><div><p>시간 차용증</p><h1>너 나한테<br><em>${owed}</em> 빚졌어</h1><p>갚는 방법: 다음엔 더 오기, 아니면 커피</p><i>빚<br>있음</i><b>SixPick</b></div>`, { waitUntil: 'networkidle' });
await home.evaluate(() => document.fonts.ready);
await home.screenshot({ path: 'public/og.png' });
for (const [c, h] of [['n', '네일 받고 만나요'], ['h', '머리 하고 만나요'], ['g', '운동하고 만나요'], ['s', '같이 공부해요']]) await shot(`og/cat-${c}`, h, '동네마다 AI 여섯 곳이 많이 추천한 곳');
await page.waitForTimeout(800);
await shot('og/six', '여섯 AI가 모두 꼽은 가게', '12,000곳 넘는 추천 가게 중에서');
{ // 연말정산도 첫 화면처럼 차용증 한 장으로
  const [, year, owe] = fs.readFileSync('dist/year/index.html', 'utf8').match(/data-year="(\d+)"[\s\S]*?<em>([^<]+)<\/em>/);
  await home.evaluate(([y, o]) => { document.querySelector('p').textContent = `${y} 시간 연말정산`; document.querySelector('em').textContent = o; document.querySelector('h1').style.fontSize = '122px'; document.querySelector('p:last-of-type').textContent = '올해 만난 동네만 누르면 셈해 드려요'; }, [year, owe]);
  await home.screenshot({ path: 'public/og/year.png' });
}
await shot('og/list', '너와 나, 어디서 만나?', '수도권 두 동네 990쌍의 만날 곳');
if (process.argv[2] === 'main') { await browser.close(); process.exit(); }
for (const slug in areas) await shot(`og/${slug}`, `${areas[slug].n}에서 만나요`, '가운데 동네의 밥집과 걸어갈 카페');
await browser.close();
console.log('공유 그림', Object.keys(areas).length + 1);
