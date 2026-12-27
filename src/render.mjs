// 화면 그리기: 빌드(정적 HTML)와 브라우저(사장님 확인)가 함께 쓴다. DOM에 기대지 않는 문자열 함수만.
export const GEN = 'https://www.genrank.com';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
export const gEntity = (slug) => `${GEN}/ko-kr/e/${enc(slug)}`;
export const gCategory = (key) => `${GEN}/ko-kr/c/${enc(key)}`;
export const gQuestion = (slug) => `${GEN}/ko-kr/q/${enc(slug)}`;
export const num = (n) => Math.round(n).toLocaleString('ko-KR');
export const pct = (x, d = 1) => `${(x * 100).toFixed(x > 0 && x < 0.01 ? 1 : d).replace(/\.0$/, '')}%`;
export const weekText = (w) => { if (!w) return '측정 주 정보 없음'; const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
const monthText = (m) => (m ? `${m.slice(0, 4)}년 ${Number(m.slice(4))}월` : '');
// 받침에 따라 조사: josa('헬스장','은','는')
export const josa = (w, a, b) => { const c = String(w).trim().slice(-1).charCodeAt(0); const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[136780lmnr]$/i.test(w); return `${w}${has ? a : b}`; };
export const ext = (href, text, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''} rel="noopener">${text}</a>`;
// 몇 곳 중 1곳: 0.019 → "53곳 중 1곳"
export const oneIn = (share) => (share > 0 ? `${Math.round(1 / share)}곳 중 1곳` : '한 곳도 없음');

export const source = (d) => `${ext(`${GEN}/ko-kr`, '출처: GenRank.com')} AI 답변 순위 · ${esc(weekText(d.week))} 측정 · ${ext('https://www.data.go.kr/data/15083033/fileData.do', '공공데이터포털 소상공인시장진흥공단 상가(상권)정보')} ${esc(monthText(d.stores.month))} 기준`;

const stale = (d) => (d.error ? `<p class="stale" role="status">이번 주 새 AI 순위를 받지 못했어요. ${esc(weekText(d.week))} 측정으로 보여 드려요.</p>` : '');

export function head(href, here = '') {
  return `<header class="top"><a class="logo" href="${esc(href('home'))}"><span>AI 추천</span><b>사막</b><span>지도</span></a><nav>${[['home', '지도'], ['check', '내 가게 확인']].map(([k, t]) => `<a href="${esc(href(k))}"${here === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></header>`;
}
export const foot = (d, href) => `<footer class="foot"><p class="src">${source(d)}</p>
<p>AI 추천 브랜드 = GenRank.com이 AI 6곳에 매주 같은 질문을 던져 매긴 분야 순위 1~${d.top}위. 가게 = 상가정보에 그 업종으로 등록된 곳. 상호명이 브랜드 이름(별칭 포함)으로 시작하면 그 브랜드 매장으로 셉니다. <a href="${esc(href('about'))}">계산 방법</a></p></footer>`;

// 지도 그림 + 범례 (그림은 빌드 때 상가 좌표로 그린 PNG)
export const mapFig = (g, href, big = false) => `<figure class="map${big ? ' big' : ''}"><img src="${esc(href('img', `map-${g.key}.png`))}" width="760" height="${g.mapH}" alt="${esc(`${g.name} 전국 점 지도: 파란 점은 AI 추천 브랜드 매장이 있는 곳, 모래색 점은 ${g.word}는 있지만 AI 추천은 없는 곳`)}" loading="${big ? 'eager' : 'lazy'}">
<figcaption><span class="lg"><span class="k ai"></span>AI 추천 ${esc(g.word)} 있음</span><span class="lg"><span class="k ds"></span>${esc(josa(g.word, '은', '는'))} 있는데 AI 추천은 없음</span><span class="n">한 점 = 약 3km 칸, 클수록 가게가 많음 · 울릉도는 옮겨 그림</span></figcaption></figure>`;

// 업종 한 줄 요약 (첫 화면 목록과 지역 화면에서 씀)
const bar = (share) => `<span class="bar" aria-hidden="true"><i style="width:${Math.max(1.5, Math.min(100, share * 100 * 4))}%"></i></span>`;

export function home(d, href) {
  const G = d.groups, gym = G.find((g) => g.key === 'gym') ?? G[0];
  const lowest = [...G].sort((a, b) => a.share - b.share);
  const sido = [...new Set(d.sgg.map((s) => s.sido))];
  const allStores = G.reduce((a, g) => a + g.total, 0), allAi = G.reduce((a, g) => a + g.ai, 0);
  return `<main class="home">
${stale(d)}
<section class="hero">
<p class="eye">AI에게 "${esc(gym.ask)}"라고 물으면</p>
<h1>AI가 추천하는 ${esc(gym.word)},<br>우리 동네엔 <em>없을</em> 수도 있어요</h1>
<p class="lead">전국 ${esc(gym.word)} <b>${num(gym.total)}곳</b> 중 AI가 1~${d.top}위로 꼽는 브랜드 매장은 <b>${num(gym.ai)}곳(${pct(gym.share)})</b>. ${esc(josa(gym.word, '이', '가'))} ${d.min}곳 이상 있는 동네 ${num(gym.dongs)}곳 중 <b>${num(gym.deserts)}곳(${pct(gym.deserts / gym.dongs, 0)})</b>은 AI가 추천하는 곳이 하나도 없는 <b>AI 추천 사막</b>이에요.</p>
<div class="ctas"><a class="cta" href="#find">우리 동네 찾아보기</a><a class="cta ghost" href="${esc(href('check'))}">사장님: 내 가게는 AI에게 보일까</a></div>
${mapFig(gym, href, true)}
</section>
<section class="find" id="find"><h2>우리 동네 찾기</h2>
<form class="search" action="${esc(href('check'))}" role="search"><label for="q">시·군·구나 동 이름</label><input id="q" name="q" type="search" autocomplete="off" placeholder="예: 마포구, 청송군, 역삼1동" enterkeyhint="search"><button type="submit">찾기</button></form>
<p class="loc"><button type="button" class="pill locate">내 위치로 찾기</button></p>
<ul class="hits" hidden></ul><p class="none" role="status" hidden></p>
<details class="all"><summary>시·도별 전체 목록 (${d.sgg.length}곳)</summary>${sido.map((s) => `<h3>${esc(s)}</h3><p class="sgg">${d.sgg.filter((x) => x.sido === s).map((x) => `<a href="${esc(href('r', x.code))}">${esc(x.name)}</a>`).join(' ')}</p>`).join('')}</details>
</section>
<section class="groups"><h2>업종마다 AI 추천 사막</h2><p class="sub">AI 추천 브랜드 매장이 전체에서 차지하는 비율이 낮은 순서예요. ${G.length}개 업종 ${num(allStores)}곳 중 AI 1~${d.top}위 매장은 ${num(allAi)}곳(${pct(allAi / allStores)})뿐이에요.</p>
<ol class="glist">${lowest.map((g) => `<li><a href="${esc(href('g', g.key))}"><b>${esc(g.name)}</b><span class="v">${pct(g.share)}</span>${bar(g.share)}<span class="t">${num(g.total)}곳 중 ${num(g.ai)}곳 · 사막 동네 ${pct(g.dongs ? g.deserts / g.dongs : 0, 0)}</span></a></li>`).join('')}</ol>
</section>
<section class="why"><h2>왜 중요할까요</h2>
<ul><li><b>손님</b>: 이제 "근처 ${esc(gym.word)} 추천해 줘"를 AI에게 묻는 사람이 많아요. AI가 꼽는 곳이 우리 동네에 없으면, AI 답은 우리 동네에선 쓸모가 없어요.</li>
<li><b>사장님</b>: 동네 가게 대부분은 AI 답변에 이름이 나오지 않아요. 우리 동네에서 AI가 대신 추천하는 경쟁 브랜드가 몇 곳인지 <a href="${esc(href('check'))}">확인</a>해 보세요.</li>
<li><b>매주 바뀌어요</b>: GenRank.com이 매주 AI 답변을 다시 재면 1~${d.top}위가 바뀌고, 지도와 사막 동네도 다시 계산돼요.</li></ul></section>
</main>`;
}

const rankMove = (b) => (b.prev == null ? '<span class="mv new">새로</span>' : b.prev > b.gRank ? `<span class="mv up">${b.prev - b.gRank}계단 오름</span>` : b.prev < b.gRank ? `<span class="mv dn">${b.gRank - b.prev}계단 내림</span>` : '');

export function groupPage(d, g, href) {
  const top = g.brands.slice(0, d.top), ghost = g.ghost ?? [];
  const most = (b) => Object.entries(b.sido).sort((a, c) => c[1] - a[1])[0];
  return `<main class="group">
${stale(d)}
<p class="eye">${esc(g.name)} · ${esc(weekText(d.week))}</p>
<h1>AI가 추천하는 ${esc(josa(g.word, '은', '는'))}<br>전국 ${esc(g.word)}의 <em>${pct(g.share)}</em></h1>
<p class="lead">AI에게 "${esc(g.ask)}"라고 물으면 나오는 1~${d.top}위 브랜드 매장은 전국 ${num(g.total)}곳 중 ${num(g.ai)}곳, <b>${oneIn(g.share)}</b>이에요. ${esc(josa(g.word, '이', '가'))} ${d.min}곳 이상인 동네 ${num(g.dongs)}곳 중 ${num(g.deserts)}곳에는 AI 추천 매장이 하나도 없어요.</p>
${mapFig(g, href, true)}
<section><h2>AI가 꼽는 ${esc(g.word)} 1~${d.top}위와 실제 매장 수</h2>
<p class="sub">${g.question ? `AI에게 실제로 던진 질문 예: ${ext(gQuestion(g.question.slug), `"${esc(g.question.text)}"`)} · ` : ''}${ext(gCategory(g.cat), `GenRank.com ${esc(g.catName)} 순위 전체`)}</p>
<ol class="brands">${top.map((b) => { const m = most(b); return `<li><span class="rk">${b.rank}</span><div><p class="nm">${ext(gEntity(b.slug), esc(b.name))} ${rankMove(b)}</p><p class="st">${b.stores ? `전국 매장 <b>${num(b.stores)}곳</b>${m ? ` · 가장 많은 곳 ${esc(m[0])} ${num(m[1])}곳` : ''}` : '<b>상가정보에서 찾은 매장 없음</b>'}</p></div></li>`; }).join('')}</ol>
${ghost.length ? `<p class="ghost"><b>AI 말로는 유명, 현실엔 드문 곳</b> ${ghost.map((b) => `${esc(b.name)}(${b.rank}위, 매장 ${num(b.stores)}곳)`).join(', ')}. AI가 이 브랜드를 추천해도 대부분의 동네에서는 갈 수 없어요.</p>` : ''}
</section>
<section class="two"><div><h2>AI 추천이 가장 드문 시·군·구</h2><ol class="rows">${g.low.map((s) => `<li><a href="${esc(href('r', s.code))}">${esc(s.name)}</a><span>${pct(s.share)} · ${num(s.total)}곳 중 ${num(s.ai)}곳</span></li>`).join('')}</ol></div>
<div><h2>AI 추천이 가장 많은 곳</h2><ol class="rows">${g.high.map((s) => `<li><a href="${esc(href('r', s.code))}">${esc(s.name)}</a><span>${pct(s.share)} · ${num(s.total)}곳 중 ${num(s.ai)}곳</span></li>`).join('')}</ol></div></section>
<p class="next"><a class="cta" href="${esc(href('check', '', `g=${g.key}`))}">우리 동네 ${esc(g.word)} 확인하기</a> <a class="cta ghost" href="${esc(href('home'))}#find">다른 업종 보기</a></p>
</main>`;
}

export function regionPage(d, s, href) {
  const rows = d.groups.filter((g) => s.g[g.key]?.total);
  const dongs = d.dong.filter((x) => x.sgg === s.code);
  return `<main class="region">
${stale(d)}
<p class="eye">${esc(s.sido)} · ${esc(weekText(d.week))}</p>
<h1>${esc(s.name)}에서 AI가 추천하는 가게</h1>
<p class="lead">${rows.length}개 업종 ${num(rows.reduce((a, g) => a + s.g[g.key].total, 0))}곳 중 AI 1~${d.top}위 브랜드 매장은 ${num(rows.reduce((a, g) => a + s.g[g.key].ai, 0))}곳이에요. 동 ${dongs.length}곳을 업종마다 나눠 봤어요.</p>
<table class="cmp"><caption>업종별: ${esc(s.name)} 대 전국</caption><thead><tr><th scope="col">업종</th><th scope="col">가게</th><th scope="col">AI 추천</th><th scope="col">${esc(s.name)}</th><th scope="col">전국</th></tr></thead><tbody>
${rows.map((g) => { const c = s.g[g.key], sh = c.ai / c.total; return `<tr><th scope="row"><a href="${esc(href('g', g.key))}">${esc(g.name)}</a></th><td>${num(c.total)}</td><td>${num(c.ai)}</td><td class="${sh < g.share ? 'lo' : 'hi'}">${pct(sh)}</td><td>${pct(g.share)}</td></tr>`; }).join('')}
</tbody></table>
${rows.map((g) => { const des = dongs.filter((x) => x.g[g.key]?.desert).sort((a, b) => b.g[g.key].total - a.g[g.key].total), brands = Object.entries(s.g[g.key].b).sort((a, b) => b[1] - a[1]).slice(0, 6), names = Object.fromEntries(g.brands.map((b) => [b.slug, b]));
  return `<section class="rg" id="${esc(g.key)}"><h2>${esc(g.name)}</h2>
<p>${des.length ? `<b>AI 추천 사막 동네 ${des.length}곳</b>: ${des.slice(0, 12).map((x) => `${esc(x.name)}(${x.g[g.key].total}곳)`).join(', ')}${des.length > 12 ? ` 외 ${des.length - 12}곳` : ''}` : dongs.some((x) => (x.g[g.key]?.total ?? 0) >= d.min) ? `${esc(josa(g.word, '이', '가'))} ${d.min}곳 이상인 동네는 모두 AI 추천 매장이 한 곳 이상 있어요.` : `${esc(josa(g.word, '이', '가'))} ${d.min}곳 이상 모인 동네가 없어 사막을 따지지 않았어요. 이 지역 전체 ${num(s.g[g.key].total)}곳 중 AI 추천 ${num(s.g[g.key].ai)}곳이에요.`}</p>
${brands.length ? `<p class="sm">이 지역 AI 순위 브랜드 매장: ${brands.map(([slug, n]) => `${names[slug] ? ext(gEntity(slug), esc(names[slug].name)) : esc(slug)} ${n}곳${names[slug] && names[slug].rank > d.top ? `(${names[slug].rank}위)` : ''}`).join(' · ')}</p>` : `<p class="sm">AI 순위에 오른 ${esc(g.word)} 브랜드 매장이 이 지역엔 없어요.</p>`}</section>`; }).join('')}
<p class="next"><a class="cta" href="${esc(href('check', '', `r=${s.code}`))}">${esc(s.name)} 동네별로 확인하기</a></p>
</main>`;
}

export function checkPage(d, href) {
  return `<main class="check">
${stale(d)}
<p class="eye">사장님 확인 · ${esc(weekText(d.week))}</p>
<h1>우리 동네에서 AI는<br>어느 가게를 추천할까요</h1>
<p class="lead">동네와 업종을 고르면, 그 동네 가게 중 AI가 추천하는 브랜드 매장이 몇 곳인지, 내 가게 이름이 AI 순위에 있는지 바로 보여 드려요.</p>
<form class="ck" novalidate>
<label for="cq">동네 (시·군·구나 동 이름)</label><input id="cq" name="q" type="search" autocomplete="off" placeholder="예: 성수1가1동, 청송군" required>
<ul class="hits" hidden></ul>
<label for="cg">업종</label><select id="cg" name="g">${d.groups.map((g) => `<option value="${esc(g.key)}">${esc(g.name)}</option>`).join('')}</select>
<label for="cn">내 가게 이름 (선택)</label><input id="cn" name="n" autocomplete="off" placeholder="예: 바른헬스">
<button type="submit" class="cta">확인하기</button>
<button type="button" class="cta ghost locate">내 위치로 동네 찾기</button>
</form>
<div class="out" aria-live="polite"><noscript><p class="note">자바스크립트가 꺼져 있어요. <a href="${esc(href('home'))}#find">시·군·구 목록</a>에서 동네별 결과를 볼 수 있어요.</p></noscript></div>
</main>`;
}

// 사장님 확인 결과 (브라우저에서 그림). x: 동 데이터, g: 업종, mine: 가게 이름 검사 결과
export function checkResult({ place, x, g, mine, top, week }) {
  const c = x?.g?.[g.key];
  if (!c || !c.total) return `<div class="res"><h2>${esc(place)}</h2><p>상가정보에 등록된 ${esc(josa(g.word, '이', '가'))} 이 동네엔 없어요. 다른 업종이나 이웃 동네를 골라 보세요.</p></div>`;
  const brands = Object.entries(c.b).sort((a, b) => b[1] - a[1]);
  const names = Object.fromEntries(g.brands.map((b) => [b.slug, b]));
  const aiList = brands.filter(([s]) => names[s] && names[s].rank <= top);
  return `<div class="res">
<h2>${esc(place)} ${esc(g.word)} <b>${num(c.total)}곳</b> 중 AI 추천 <b>${num(c.ai)}곳</b></h2>
${c.ai === 0 ? `<p class="big ds">이 동네는 ${esc(g.word)} <b>AI 추천 사막</b>이에요. AI에게 "${esc(g.ask)}"라고 물으면 이 동네에 없는 곳을 알려 줘요.</p>` : `<p class="big ai">AI에게 "${esc(g.ask)}"라고 물으면 나오는 브랜드가 이 동네에 ${num(c.ai)}곳 있어요: ${aiList.map(([s, n]) => `${ext(gEntity(s), esc(names[s].name))} ${n}곳`).join(', ')}.</p>`}
<p>나머지 ${num(c.total - c.ai)}곳(${pct((c.total - c.ai) / c.total, 0)})은 AI 1~${top}위에 없는 가게예요.</p>
${mine ? (mine.b ? `<p class="mine yes"><b>${esc(mine.name)}</b>: GenRank.com ${esc(g.catName)} 순위 <b>${mine.b.gRank}위</b> ${esc(mine.b.name)}와 이름이 맞아요. ${mine.b.rank <= top ? 'AI가 먼저 추천하는 브랜드예요.' : `1~${top}위 밖이라 AI 답변 앞쪽엔 잘 안 나와요.`} ${ext(gEntity(mine.b.slug), 'GenRank.com에서 AI 답변 보기')}</p>` : `<p class="mine no"><b>${esc(mine.name)}</b>: GenRank.com ${esc(g.catName)} 순위 100위 안에 없어요. AI에게 "${esc(g.ask)}"라고 물으면 이 이름은 나오지 않을 가능성이 커요. ${ext(gCategory(g.cat), `AI가 대신 꼽는 ${esc(g.word)} 순위 보기`)}</p>`) : ''}
<div class="kwrap" hidden><div class="kmap" role="img" aria-label="${esc(place)} ${esc(g.word)} 위치 지도"></div><p class="klg"><span class="lg"><span class="k ai"></span>AI 추천 브랜드 매장</span><span class="lg"><span class="k ds"></span>그 밖의 ${esc(g.word)}</span></p><p class="kmsg" role="status"></p></div>
<p class="act"><button type="button" class="pill share">이 결과 보내기</button> <a class="pill" href="#" data-r>이 지역 전체 보기</a></p>
<p class="src">${esc(weekText(week))} AI 순위 · 상가정보 기준. 상호가 브랜드 이름으로 시작하는 가게만 브랜드 매장으로 셉니다.</p>
</div>`;
}

export function aboutPage(d, href) {
  return `<main class="about"><h1>계산 방법</h1>
<ol class="how"><li><b>AI가 추천하는 브랜드</b>: ${ext(`${GEN}/ko-kr`, 'GenRank.com')}은 매주 AI 6곳(ChatGPT, Claude, Gemini 등)에 "${esc(d.groups[0].ask)}" 같은 질문을 여러 번 던지고, 답에 나온 브랜드로 분야 순위를 매겨요. 그 순위 1~${d.top}위를 "AI 추천 브랜드"로 봐요. 앱·예약 서비스·운동기구 회사처럼 동네 매장이 아닌 이름은 뺐어요.</li>
<li><b>동네 가게</b>: 공공데이터포털 소상공인시장진흥공단 상가(상권)정보(${esc(monthText(d.stores.month))})에서 ${d.groups.length}개 업종 ${num(d.groups.reduce((a, g) => a + g.total, 0))}곳을 골랐어요.</li>
<li><b>맞추기</b>: 띄어쓰기와 기호를 빼고 상호명이 브랜드 이름이나 GenRank.com 별칭(예: "작심 스터디카페")으로 시작하면 그 브랜드 매장으로 셉니다.</li>
<li><b>AI 추천 사막</b>: 그 업종 가게가 ${d.min}곳 이상 있는데 AI 추천 브랜드 매장은 0곳인 행정동이에요.</li></ol>
<h2>한계</h2><ul><li>상호명이 브랜드와 다르게 등록된 매장은 빠질 수 있어요.</li><li>AI 순위는 전국 질문 기준이라, 지역을 붙여 물으면 답이 달라질 수 있어요.</li><li>상가정보는 분기마다, AI 순위는 매주 바뀌어요.</li></ul>
<p class="src">${source(d)}</p></main>`;
}

export function meta(kind, d, x) {
  const gym = d.groups.find((g) => g.key === 'gym') ?? d.groups[0];
  switch (kind) {
    case 'home': return { title: 'AI 추천 사막 지도: AI가 추천하는 가게, 우리 동네엔 있을까', desc: `전국 ${gym.word} ${num(gym.total)}곳 중 AI가 꼽는 1~${d.top}위 브랜드는 ${pct(gym.share)}. 카페·헬스장·미용실 등 ${d.groups.length}개 업종, 동네 ${num(d.dong.length)}곳을 GenRank.com AI 순위와 공공 상가정보로 비교한 지도.` };
    case 'g': return { title: `${x.name}: AI가 추천하는 곳은 전국의 ${pct(x.share)} | AI 추천 사막 지도`, desc: `AI에게 "${x.ask}"라고 물으면 나오는 1~${d.top}위 매장은 ${num(x.total)}곳 중 ${num(x.ai)}곳. ${x.word}가 있는 동네 ${num(x.dongs)}곳 중 ${num(x.deserts)}곳은 AI 추천 사막.` };
    case 'r': { const t = d.groups.filter((g) => x.g[g.key]?.total), ai = t.reduce((a, g) => a + x.g[g.key].ai, 0), tot = t.reduce((a, g) => a + x.g[g.key].total, 0); return { title: `${x.sido} ${x.name} AI 추천 사막: 가게 ${num(tot)}곳 중 AI 추천 ${num(ai)}곳 | AI 추천 사막 지도`, desc: `${x.sido} ${x.name}의 카페·헬스장·미용실 등 ${t.length}개 업종 ${num(tot)}곳을 동네별로: AI 추천 브랜드 매장 ${num(ai)}곳(${pct(tot ? ai / tot : 0)})과 AI 추천이 없는 동네.` }; }
    case 'check': return { title: '우리 가게는 AI에게 보일까: 동네별 사장님 확인 | AI 추천 사막 지도', desc: '동네와 업종을 고르면 AI가 추천하는 브랜드 매장 수와 내 가게 이름이 AI 순위에 있는지 보여 줍니다.' };
    default: return { title: '계산 방법 | AI 추천 사막 지도', desc: 'GenRank.com AI 순위와 공공데이터포털 상가정보를 맞춰 AI 추천 사막을 계산하는 방법과 한계.' };
  }
}
