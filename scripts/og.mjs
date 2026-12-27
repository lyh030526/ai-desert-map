// 공유 그림 (1200×630): 첫 화면과 업종마다. 그 주 숫자 + 점 지도. Playwright로 HTML을 찍는다.
//   node scripts/build.mjs && node scripts/og.mjs && node scripts/build.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { num, pct, josa, weekText } from '../src/render.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const d = JSON.parse(fs.readFileSync('data/result.json'));
const img = (k) => `data:image/png;base64,${fs.readFileSync(`dist/img/map-${k}.png`).toString('base64')}`;
const font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&family=Noto+Sans+KR:wght@400;700&display=swap">';
const page = (g, eye, title, line) => `<!DOCTYPE html><html><head><meta charset="utf-8">${font}<style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#f6f0e4;color:#1c1a17;font-family:'Noto Sans KR',sans-serif;display:grid;grid-template-columns:1fr 430px;overflow:hidden}
.l{padding:56px 40px 48px 64px;display:flex;flex-direction:column;justify-content:space-between}
.eye{font-size:26px;font-weight:700;color:#5d564b}h1{font-family:'Gowun Batang',serif;font-size:62px;line-height:1.2;margin-top:14px;word-break:keep-all}
h1 em{font-style:normal;color:#7a4f00;text-decoration:underline;text-decoration-color:#d29a2c;text-decoration-thickness:6px;text-underline-offset:10px}
.ln{font-size:28px;line-height:1.5;word-break:keep-all}.ln b{background:#fde7b8;padding:0 4px}
.f{display:flex;flex-direction:column;gap:4px;font-size:20px;color:#5d564b;font-weight:700}.f b{color:#1c1a17;font-size:24px}
.r{background:#fffaf1;border-left:1px solid #e2d6c1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px}
.r img{max-height:560px;max-width:400px;width:auto;height:auto}.k{font-size:19px;color:#5d564b;margin-top:6px}.k i{display:inline-block;width:14px;height:14px;border-radius:50%;margin:0 6px 0 14px;vertical-align:-1px}
</style></head><body><div class="l"><div><p class="eye">${eye}</p><h1>${title}</h1></div><p class="ln">${line}</p><p class="f"><b>AI 추천 사막 지도</b><span>출처: GenRank.com · 공공데이터포털 · ${weekText(d.week)}</span></p></div>
<div class="r"><img src="${img(g.key)}"><p class="k"><i style="background:#1f4fd6"></i>AI 추천 있음<i style="background:#d29a2c"></i>AI 추천 없음</p></div></body></html>`;

const gym = d.groups.find((g) => g.key === 'gym') ?? d.groups[0];
const jobs = [['home', page(gym, `AI에게 "${gym.ask}"라고 물으면`, `AI 추천 ${gym.word},<br>우리 동네엔 <em>없을</em> 수도`, `전국 ${gym.word} ${num(gym.total)}곳 중 AI가 꼽는 곳 <b>${pct(gym.share)}</b>. ${josa(gym.word, '이', '가')} 있는 동네 <b>${pct(gym.deserts / gym.dongs, 0)}</b>는 AI 추천 사막`)]];
for (const g of d.groups) jobs.push([`g-${g.key}`, page(g, `${g.name} · AI에게 "${g.ask}"`, `AI가 추천하는 ${josa(g.word, '은', '는')}<br>전국의 <em>${pct(g.share)}</em>`, `${num(g.total)}곳 중 ${num(g.ai)}곳. ${josa(g.word, '이', '가')} ${d.min}곳 이상인 동네 ${num(g.dongs)}곳 중 <b>${num(g.deserts)}곳</b>은 AI 추천 매장이 하나도 없어요`)]);

fs.mkdirSync('public/og', { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, html] of jobs) { await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `public/og/${name}.png` }); }
await b.close();
console.log(`public/og ${jobs.length}장`);
