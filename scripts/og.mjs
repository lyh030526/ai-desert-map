// 공유 그림 (1200×630): 첫 화면과 업종마다. 그 주 숫자 + 점 지도. Playwright로 HTML을 찍는다.
//   node scripts/build.mjs && node scripts/og.mjs && node scripts/build.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { num, pct, josa, weekText } from '../src/render.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const d = JSON.parse(fs.readFileSync('data/result.json'));
// 지역 질문 한 줄: AI 답에 가게가 하나도 안 나오는 동네 비율 (build.mjs와 같은 셈은 dist/local 쪽에 있으므로 거기서 읽는다)
const LR = (() => { try { return fs.readFileSync('dist/local/index.html', 'utf8').match(/<p class="mega">([^<]+)<\/p>/)?.[1] ?? null; } catch { return null; } })();
const img = (k) => `data:image/png;base64,${fs.readFileSync(fs.existsSync(`dist/img/flow-${k}.png`) ? `dist/img/flow-${k}.png` : `dist/img/map-${k}.png`).toString('base64')}`;
const font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap">';
const page = (g, eye, title, line) => `<!DOCTYPE html><html><head><meta charset="utf-8">${font}<style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#fff;color:#111418;font-family:'Noto Sans KR',sans-serif;display:grid;grid-template-columns:1fr 430px;overflow:hidden}
.l{padding:56px 40px 48px 64px;display:flex;flex-direction:column;justify-content:space-between}
.eye{font-size:26px;font-weight:700;color:#4a5260}h1{font-weight:900;letter-spacing:-.035em;font-size:64px;line-height:1.2;margin-top:14px;word-break:keep-all}
h1 em{font-style:normal;text-decoration:underline;text-decoration-thickness:6px;text-underline-offset:10px}
.ln{font-size:28px;line-height:1.5;word-break:keep-all}.ln b{font-weight:900}
.f{display:flex;flex-direction:column;gap:4px;font-size:20px;color:#4a5260;font-weight:700}.f b{color:#111418;font-size:24px}
.r{background:#111418;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px}
.r img{max-height:560px;max-width:400px;width:auto;height:auto}.k{font-size:19px;color:#c2c7ce;margin-top:6px}.k i{display:inline-block;width:14px;height:14px;border-radius:50%;margin:0 6px 0 14px;vertical-align:-1px}
</style></head><body><div class="l"><div><p class="eye">${eye}</p><h1>${title}</h1></div><p class="ln">${line}</p><p class="f"><b>AI 추천 사막 지도</b><span>출처: GenRank.com · 공공데이터포털 · ${weekText(d.week)}</span></p></div>
<div class="r"><img src="${img(g.key)}"><p class="k">선 = 동네마다 AI가 손님을 보내는 매장까지</p></div></body></html>`;

const gym = d.groups.find((g) => g.key === 'gym') ?? d.groups[0];
const S = (d2) => { const s2 = d.sgg.find((y) => y.code === d2.sgg); return `${s2 ? `${s2.name} ` : ''}${d2.name}`; };
const sp = gym.spots?.[0];
const jobs = [['home', page(gym, '가게 자리 계산기 · 창업 준비자·사장님·브랜드 담당자', `여기에 가게를 내면,<br>AI가 손님을 <em>몇 명</em><br>보내 줄까`, sp ? `예: ${gym.word}은 ${S(sp)}에 AI 추천 간판을 달면 반경 3km 주민 <b>${num(sp.pop)}명</b>의 AI 길이 이 가게로 바뀌어요` : '자리와 간판을 고르면 AI가 보내 줄 주민 수를 계산해요')]];
for (const g of d.groups) { const t = g.spots?.[0]; jobs.push([`g-${g.key}`, page(g, `${g.name} · 업종별 좋은 자리`, `AI가 손님을<br>가장 많이 보내 줄 <em>자리</em>`, t ? `1위 ${S(t)}: 반경 3km 주민 <b>${num(t.pop)}명</b>, 지금은 AI가 평균 ${t.before}km 밖으로 보내요` : `AI에게 "${g.ask}"라고 물으면`)]); }
const G = d.groups, allT = G.reduce((a, g) => a + g.total, 0);
for (const [k, eye, title, line] of [
  ['open', '업종별 좋은 자리', 'AI가 손님을<br>가장 많이 보내 줄 <em>동네</em>', `12개 업종마다 AI 추천 간판으로 가게를 냈을 때 길이 가장 많이 바뀌는 자리`],
  ...(LR ? [['local', '도시 이름을 넣어 물으면', `AI가 부르는 가게<br>몇 동네에 <em>몰려요</em>`, `"진주 미용실 추천해 줘" 같은 GenRank.com 지역 질문 · 동네의 ${LR}는 AI 답에 가게 0곳`]] : []),
  ['about', '계산 방법', '숫자는<br>이렇게 <em>셌어요</em>', `GenRank.com AI 순위 × 상가정보 ${num(allT)}곳 × 주민등록 인구`],
]) jobs.push([`p-${k}`, page(gym, eye, title, line)]);

fs.mkdirSync('public/og', { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, html] of jobs) { await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `public/og/${name}.png` }); }
await b.close();
console.log(`public/og ${jobs.length}장`);
