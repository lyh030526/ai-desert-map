// 공유 그림 (1200×630): 첫 화면과 업종마다. 그 주 숫자 + 점 지도. Playwright로 HTML을 찍는다.
//   node scripts/build.mjs && node scripts/og.mjs && node scripts/build.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
import { num, pct, josa, weekText } from '../src/render.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const d = JSON.parse(fs.readFileSync('data/result.json'));
// 지역 질문 한 줄: AI 답에 가게가 하나도 안 나오는 동네 비율 (build.mjs와 같은 셈은 dist/local 쪽에 있으므로 거기서 읽는다)
const LR = (() => { try { return fs.readFileSync('dist/local/index.html', 'utf8').match(/<p class="mega">([^<]+)<\/p>/)?.[1] ?? null; } catch { return null; } })();
const img = (k) => `data:image/png;base64,${fs.readFileSync(`dist/img/map-${k}.png`).toString('base64')}`;
const font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap">';
const page = (g, eye, title, line) => `<!DOCTYPE html><html><head><meta charset="utf-8">${font}<style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#fff;color:#111418;font-family:'Noto Sans KR',sans-serif;display:grid;grid-template-columns:1fr 430px;overflow:hidden}
.l{padding:56px 40px 48px 64px;display:flex;flex-direction:column;justify-content:space-between}
.eye{font-size:26px;font-weight:700;color:#4a5260}h1{font-weight:900;letter-spacing:-.035em;font-size:64px;line-height:1.2;margin-top:14px;word-break:keep-all}
h1 em{font-style:normal;text-decoration:underline;text-decoration-thickness:6px;text-underline-offset:10px}
.ln{font-size:28px;line-height:1.5;word-break:keep-all}.ln b{font-weight:900}
.f{display:flex;flex-direction:column;gap:4px;font-size:20px;color:#4a5260;font-weight:700}.f b{color:#111418;font-size:24px}
.r{background:#fff;box-shadow:inset 3px 0 0 #111418;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px}
.r img{max-height:560px;max-width:400px;width:auto;height:auto}.k{font-size:19px;color:#4a5260;margin-top:6px}.k i{display:inline-block;width:14px;height:14px;border-radius:50%;margin:0 6px 0 14px;vertical-align:-1px}
</style></head><body><div class="l"><div><p class="eye">${eye}</p><h1>${title}</h1></div><p class="ln">${line}</p><p class="f"><b>AI 추천 사막 지도</b><span>출처: GenRank.com · 공공데이터포털 · ${weekText(d.week)}</span></p></div>
<div class="r"><img src="${img(g.key)}"><p class="k"><i style="background:#111418"></i>AI 추천 있음<i style="background:#8e939a"></i>AI 추천 없음</p></div></body></html>`;

const gym = d.groups.find((g) => g.key === 'gym') ?? d.groups[0];
const jobs = [['home', page(gym, `AI에게 "${gym.ask}"라고 물으면`, `우리 동네 손님,<br>AI는 <em>어디로</em> 보낼까`, `${josa(gym.word, '이', '가')} 있는 동네 주민 <b>${pct(gym.outPop / gym.livePop, 0)}</b>를 AI는 동네 밖으로, 평균 <b>${gym.avgKm}km</b>. 위치만 누르면 우리 동네 길이 나와요`)]];
for (const g of d.groups) jobs.push([`g-${g.key}`, page(g, `${g.name} · AI에게 "${g.ask}"`, `AI가 추천하는 ${josa(g.word, '은', '는')}<br>전국의 <em>${pct(g.share)}</em>`, `${num(g.total)}곳 중 ${num(g.ai)}곳. ${josa(g.word, '이', '가')} ${d.min}곳 이상인 동네 ${num(g.dongs)}곳 중 <b>${num(g.deserts)}곳</b>은 AI 추천 매장이 하나도 없어요`)]);

// 화면마다 그 화면 내용에 맞춘 공유 그림
const G = d.groups, allT = G.reduce((a, g) => a + g.total, 0), allA = G.reduce((a, g) => a + g.ai, 0);
const openN = G.reduce((a, g) => a + g.open.length, 0), cafe = G.find((g) => g.key === 'cafe') ?? G[0];
const age20 = gym.bands?.find((x) => x.label === '20대'), ageP = age20 ? pct(age20.n[0] / age20.n[1], 0) : '';
for (const [k, eye, title, line] of [
  ['check', 'AI 진단 · 동네와 업종만 고르면', 'AI가 우리 동네 손님을<br><em>어디로</em> 보낼까', 'AI가 보내는 가게와 거리, 간판을 바꾸면 달라지는 길, AI가 알아듣는 가게 소개'],
  ['open', '창업 빈자리', '손님은 있는데<br>AI 추천 가게는 <em>없는</em> 동네', `같은 업종 가게는 많은데 AI 추천 매장은 2km 넘게 먼 동네 <b>${num(openN)}곳</b>`],
  ['list', '시·군·구 표로 고르기', '256개 시·군·구,<br>표에서 <em>바로</em>', `업종마다 가게 수, AI 추천 비율, 사막 동네를 정렬해 비교`],
  ['compare', '두 동네 비교', '두 동네를<br><em>나란히</em>', '표에서 동 이름을 눌러 고르면 업종마다 AI 추천 매장을 견줘요'],
  ['age', '나이대별 AI 추천 사막', `20대의 <em>${ageP}</em>는<br>AI 추천 ${josa(gym.word, '이', '가')} 없는 동네에`, '10세 미만부터 70세 이상까지, 나이대와 업종을 골라 보기'],
  ['sido', '시·도 순위', '주민 1만 명당<br>AI 추천 매장, <em>어디가</em> 많을까', '17개 시·도를 업종마다 견줘요'],
  ['trend', '주간 기록', 'AI 추천 사막은<br>매주 <em>달라져요</em>', 'GenRank.com AI 순위가 바뀔 때마다 사막 동네 수의 변화'],
  ['week', '이번 주 AI 순위 변동', 'AI 순위가 바뀌면<br>동네가 <em>바뀌어요</em>', '이번 주 새로 생긴 사막 동네와 사라진 사막 동네'],
  ['gap', 'AI가 모르는 큰 브랜드', '매장은 많은데<br>AI는 <em>모르는</em> 브랜드', '전국 매장 수와 AI 순위를 견줘 본 브랜드'],
  ['q', 'AI가 실제로 받은 질문', `"${cafe.question?.text ?? cafe.ask}"`, '업종마다 AI 6곳이 받은 질문과 답에 나온 브랜드'],
  ['vs', '브랜드 대결', '두 브랜드,<br>매장은 <em>어디에</em>', 'AI 순위와 시·군·구별 매장 수를 나란히'],
  ['quiz', 'AI 추천 퀴즈', 'AI가 1위로 꼽는 곳,<br><em>맞혀</em> 보세요', '이번 주 GenRank.com 순위로 매주 새 8문제'],
  ...(LR ? [['local', '도시 이름을 넣어 물으면', `AI가 부르는 가게<br>몇 동네에 <em>몰려요</em>`, `"진주 미용실 추천해 줘" 같은 GenRank.com 지역 질문 · 동네의 ${LR}는 AI 답에 가게 0곳`]] : []),
  ['about', '계산 방법', '숫자는<br>이렇게 <em>셌어요</em>', `GenRank.com AI 순위 × 상가정보 ${num(allT)}곳 × 주민등록 인구 · AI 추천 ${num(allA)}곳`],
]) jobs.push([`p-${k}`, page(gym, eye, title, line)]);

fs.mkdirSync('public/og', { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, html] of jobs) { await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `public/og/${name}.png` }); }
await b.close();
console.log(`public/og ${jobs.length}장`);
