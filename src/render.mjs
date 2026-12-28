// 화면 그리기: 빌드(정적 HTML)와 브라우저(사장님 확인)가 함께 쓴다. DOM에 기대지 않는 문자열 함수만.
export const GEN = 'https://www.genrank.com';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const enc = encodeURIComponent;
export const gEntity = (slug) => `${GEN}/ko-kr/e/${enc(slug)}`;
export const gCategory = (key) => `${GEN}/ko-kr/c/${enc(key)}`;
export const gQuestion = (slug) => `${GEN}/ko-kr/q/${enc(slug)}`;
export const man = (n) => (n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString('ko-KR')}만` : Math.round(n).toLocaleString('ko-KR'));
export const num = (n) => Math.round(n).toLocaleString('ko-KR');
export const pct = (x, d = 1) => `${(x * 100).toFixed(x > 0 && x < 0.01 ? 1 : d).replace(/\.0$/, '')}%`;
export const weekText = (w) => { if (!w) return '측정 주 정보 없음'; const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
const monthText = (m) => (m ? `${m.slice(0, 4)}년 ${Number(m.slice(4))}월` : '');
// 받침에 따라 조사: josa('헬스장','은','는')
export const josa = (w, a, b) => { const c = String(w).trim().slice(-1).charCodeAt(0); const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 > 0 : /[136780lmnr]$/i.test(w); return `${w}${has ? a : b}`; };
export const ext = (href, text, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''} rel="noopener">${text}</a>`;
// 몇 곳 중 1곳: 0.019 → "53곳 중 1곳"
export const oneIn = (share) => (share > 0 ? `${Math.round(1 / share)}곳 중 1곳` : '한 곳도 없음');

export const source = (d) => `${ext(`${GEN}/ko-kr`, '출처: GenRank.com')} AI 답변 순위 · ${esc(weekText(d.week))} 측정 · ${ext('https://www.data.go.kr/data/15083033/fileData.do', '공공데이터포털 소상공인시장진흥공단 상가(상권)정보')} ${esc(monthText(d.stores.month))} 기준${d.pop ? ` · ${ext(d.pop.url, '행정안전부 행정동 주민등록 인구')} ${esc(d.pop.month.slice(0, 4))}년 ${Number(d.pop.month.slice(5, 7))}월 말` : ''}`;

// 데이터 옆 GenRank.com 원본 링크: 한 업종이면 순위·질문·상위 브랜드, 여러 업종이면 업종마다 순위
export const grOne = (d, g) => `<p class="grsrc"><b>GenRank.com 원본</b><span>${esc(weekText(d.week))} 측정</span>${ext(gCategory(g.cat), `${esc(g.catName ?? g.name)} AI 순위`)}${g.question ? ext(gQuestion(g.question.slug), `질문 "${esc(g.question.text)}"`) : ''}${g.brands.slice(0, 3).map((b) => ext(gEntity(b.slug), `${esc(b.name)} ${b.gRank ?? b.rank}위`)).join('')}</p>`;
export const grAll = (d, G = d.groups, q = false) => `<p class="grsrc"><b>GenRank.com 원본</b><span>${esc(weekText(d.week))} 측정 · ${q ? '업종별 질문' : '업종별 AI 순위'}</span>${G.map((g) => (q && g.question ? ext(gQuestion(g.question.slug), esc(g.name)) : ext(gCategory(g.cat), esc(g.name)))).join('')}</p>`;
const stale = (d) => (d.error ? `<p class="stale" role="status">이번 주 새 AI 순위를 받지 못했어요. ${esc(weekText(d.week))} 측정으로 보여 드려요.</p>` : '');

export function head(href, here = '') {
  return `<header class="top"><a class="logo" href="${esc(href('home'))}" aria-label="AI 추천 사막 지도 첫 화면" lang="en"><span>AI</span><b>Desert</b><span>Map</span></a><nav>${[['home', '계산기'], ['gi', '<span class="lw">업종별 </span>좋은 자리'], ['local', '<span class="lw">지역 </span>질문']].map(([k, t]) => `<a href="${esc(href(k))}"${here === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></header>`;
}
export const foot = (d, href) => { const [y, m, dd] = d.week.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, dd + 7)); return `<footer class="foot"><div class="ftop"><div class="fbrand"><p class="logo" lang="en">AI <span>Desert</span> Map</p><p class="fnext">매주 자동 갱신 · 다음 갱신 <b>${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일</b></p></div>
<ul class="flinks"><li><a href="${esc(href('home'))}">가게 자리 계산기</a></li><li><a href="${esc(href('gi'))}">업종별 좋은 자리</a></li><li><a href="${esc(href('local'))}">지역으로 물으면</a></li><li><a href="${esc(href('about'))}">계산 방법</a></li></ul></div>
<p class="src">${source(d)}</p>
<p>AI 추천 간판 = GenRank.com이 AI 6곳에 매주 같은 질문을 던져 매긴 업종 순위 1~${d.top}위 브랜드. 가게 = 상가정보에 그 업종으로 등록된 곳. <a href="${esc(href('about'))}">계산 방법</a></p></footer>`; };

// 지도 그림 + 범례 (그림은 빌드 때 상가 좌표로 그린 PNG)
export const mapFig = (g, href, big = false) => {
  const pins = (g.labels ?? []).map((c) => `<span class="city${c.l ? ' l' : ''}" style="left:${c.x}%;top:${c.y}%">${esc(c.n)}</span>`).join('');
  if (big) return `<figure class="map big dark"><figcaption class="mtop"><span class="mk">전국 ${esc(g.word)} 지도 · AI 1~10위 기준</span><span class="ms"><b>${pct(g.share)}</b>만 AI가 추천</span><span class="mt">전국 ${esc(g.word)} ${num(g.total)}곳 중 ${num(g.ai)}곳</span></figcaption>
<div class="pic" data-z="${esc(href('img', `map-${g.key}-z.png`))}"><button type="button" class="zbtn" aria-label="${esc(g.word)} 지도 크게 보기">확대</button><img src="${esc(href('img', `map-${g.key}-d.png`))}" width="760" height="${g.mapH}" alt="${esc(`${g.name} 전국 점 지도: 흰 점은 AI 추천 브랜드 매장이 있는 곳, 회색 점은 ${g.word}는 있지만 AI 추천은 없는 곳`)}" loading="eager">${pins}</div>
<p class="mleg"><span class="lg"><span class="k ai"></span>AI 추천 ${esc(g.word)} 있는 동네 <b>${pct(g.dongs ? 1 - g.deserts / g.dongs : 0, 0)}</b></span><span class="lg"><span class="k ds"></span>없는 동네 <b>${pct(g.dongs ? g.deserts / g.dongs : 0, 0)}</b></span><span class="n">점 하나 = 약 3km 칸, 클수록 가게가 많아요</span></p></figure>`;
  return `<figure class="map"><div class="pic"><img src="${esc(href('img', `map-${g.key}.png`))}" width="760" height="${g.mapH}" alt="${esc(`${g.name} 전국 점 지도: 검은 점은 AI 추천 브랜드 매장이 있는 곳, 회색 점은 ${g.word}는 있지만 AI 추천은 없는 곳`)}" loading="lazy">${pins}</div>
<figcaption><span class="lg"><span class="k ai"></span>AI 추천 ${esc(g.word)} 있음</span><span class="lg"><span class="k ds"></span>${esc(josa(g.word, '은', '는'))} 있는데 AI 추천은 없음</span><span class="n">점 하나 = 약 3km 칸, 클수록 가게가 많아요</span></figcaption></figure>`;
};

// 업종 한 줄 요약 (첫 화면 목록과 지역 화면에서 씀)
export const tiles = (xs) => `<div class="tiles">${xs.map(([v, l]) => `<p><b>${v}</b>${l}</p>`).join('')}</div>`;
export const split = (share, left, lLabel, right, rLabel) => `<div class="split"><p class="a"><b>${left}</b>${lLabel}</p><p class="o"><b>${right}</b>${rLabel}</p>${bar(share)}</div>`;
const bar = (share) => `<span class="bar" aria-hidden="true"><i style="width:${share > 0 ? Math.max(1.5, Math.min(100, share * 100)) : 0}%"></i></span>`;

// 브랜드 화면 예시로 쓸 "AI 1위인데 매장이 없는 큰 지역이 가장 많은" 브랜드
const top1 = (G) => G.flatMap((g) => g.brands.slice(0, 1).filter((b) => b.stores > 0).map((b) => ({ ...b, g }))).sort((a, b) => (b.bigN - b.bigHas) / (b.bigN || 1) - (a.bigN - a.bigHas) / (a.bigN || 1))[0];
export const brandList = (d) => { const seen = new Set(); return d.groups.flatMap((g) => g.brands.slice(0, d.top).filter((b) => b.stores > 0 && !seen.has(b.slug) && seen.add(b.slug)).map((b) => ({ b, g }))); };

// AI가 손님을 가장 멀리 보내는 동네 (동네 → AI 추천 매장, 직선 km)
export const farList = (d, g, href, n = 10) => !g.far?.length ? '' : `<ol class="far">${g.far.slice(0, n).map((f) => { const s2 = d.sgg.find((y) => y.code === f.sgg), t2 = d.sgg.find((y) => y.code === f.toSgg); return `<li><a href="${esc(href('check', '', `d=${f.code}&g=${g.key}`))}"><span class="fme"><b>${esc(f.name)}</b>${esc(s2 ? `${s2.sido.replace('전남광주통합특별시', '광주·전남').replace(/특별자치도|특별자치시|특별시|광역시|도$/, '')} ${s2.name}` : '')} · 주민 ${man(f.pop)}명</span><span class="fln" aria-hidden="true"></span><span class="fkm">${f.near}km</span><span class="fto"><b>${esc(f.to[0])}</b>${esc(t2 ? `${t2.name} ` : '')}${esc(f.toName)}</span></a></li>`; }).join('')}</ol>`;

// AI 손님 흐름 지도: 동네마다 AI가 손님을 보내는 매장까지 선을 긋는다
export const flowFig = (g, href, on = true) => `<figure class="map big dark flow" data-g="${esc(g.key)}"${on ? '' : ' hidden'}><figcaption class="mtop"><span class="mk">AI가 그리는 손님의 길 · 전국 ${esc(g.word)}</span><span class="ms"><b>${num(g.routed)}개 동</b>의 손님이 <b>${num(g.hubN)}곳</b>으로</span><span class="mt">주민 절반은 매장 ${num(g.half)}곳으로 모여요</span></figcaption>
<div class="pic" data-z="${esc(href('img', `flow-${g.key}-z.png`))}"><button type="button" class="zbtn" aria-label="${esc(g.word)} 손님 흐름 지도 크게 보기">확대</button><img src="${esc(href('img', `flow-${g.key}.png`))}" width="760" height="${g.mapH}" alt="${esc(`${g.name} 손님 흐름 지도: 선 하나는 한 동네 손님을 AI가 보내는 길, 흰 점은 그 손님을 받는 AI 추천 매장`)}" loading="${on ? 'eager' : 'lazy'}">${(g.labels ?? []).map((c) => `<span class="city${c.l ? ' l' : ''}" style="left:${c.x}%;top:${c.y}%">${esc(c.n)}</span>`).join('')}</div>
<p class="mleg"><span class="lg"><span class="k ln"></span>한 동네 손님을 AI가 보내는 길</span><span class="lg"><span class="k ai"></span>손님을 받는 매장, 클수록 주민이 많아요</span><span class="n">동 중심점에서 가장 가까운 AI 1~10위 매장, 직선</span></p></figure>`;
export const hubList = (d, g, n = 5) => !g.hubs?.length ? '' : `<ol class="hub">${g.hubs.slice(0, n).map((h, i) => { const t2 = d.sgg.find((y) => y.code === h.toSgg); return `<li><span class="hk2">${i + 1}</span><span class="hn"><b>${esc(h.to[0])}</b>${esc(t2 ? `${t2.sido.replace('전남광주통합특별시', '광주·전남').replace(/특별자치도|특별자치시|특별시|광역시|도$/, '')} ${t2.name} ` : '')}${esc(h.toName)}</span><span class="hv"><b>${num(h.dongs)}개 동 · ${man(h.pop)}명</b>가장 먼 동네 ${h.maxKm}km</span><a class="go" href="${esc(kakaoTo(h.to))}" rel="noopener">카카오맵</a></li>`; }).join('')}</ol>`;

// 지역 질문: GenRank.com 지역 지수에서 "진주 미용실 추천해 줘"처럼 도시를 넣어 물은 답
const sidoShort = (n) => String(n ?? '').replace('전남광주통합특별시', '광주·전남').replace(/특별자치도|특별자치시|특별시|광역시/, '').replace(/^(경상|전라|충청)(남|북)도$/, (m, a, b) => `${a[0]}${b}`).replace(/도$/, '');
const shopRow = (s, i, km) => `<li><span class="hk2">${i + 1}</span><span class="hn"><b>${esc(s[0])}</b>${s[6] ? `${esc(s[6])}` : '위치 못 찾음'}${s[7] ? ' · AI 1~10위 브랜드' : ' · 동네 가게'}</span><span class="hv"><b>${km != null ? `${km}km` : `AI ${s[1]}곳`}</b>${km != null ? `이번 주 AI ${s[1]}곳` : `4주 ${s[2]}번`}</span></li>`;
export function localIndex(d, href) {
  const L = d.local, T = L.total, G = Object.fromEntries(d.groups.map((g) => [g.key, g]));
  const regs = Object.values(L.regions), sidos = [...new Set(regs.map((r) => r.sido))];
  return `<main class="localix">
<p class="eye">GenRank.com 지역 지수 · ${esc(weekText(L.week))}</p>
<h1>도시 이름을 넣어 물으면<br>AI는 <em>어느 동네</em> 가게를 부를까요</h1>
<p class="lead">GenRank.com은 "진주 미용실 추천해 줘"처럼 도시를 넣은 질문도 매주 AI 6곳에 물어요. 시·군·구 ${num(regs.filter((r) => r.level === 'sigungu').length)}곳의 최근 4주 답에 나온 가게 ${num(T.named)}곳을 상가정보에서 찾아 ${num(T.matched)}곳의 위치를 붙였어요.</p>
<section class="poster2 lpost"><p class="mega">${pct(T.none / (T.dongs || 1), 0)}</p><h2>의 동네는 도시 이름을 넣어 물어도<br>AI 답에 <em>가게가 하나도</em> 안 나와요</h2>
<p class="lead">그 업종 가게가 3곳 이상 있는 동네 ${num(T.dongs)}곳 중 ${num(T.none)}곳이에요. 반대로 AI가 부른 가게의 <b>${pct(T.local / (T.named || 1), 0)}</b>는 전국 AI 1~${d.top}위 브랜드가 아닌 <b>동네 가게</b>예요. 지역을 넣어 물으면 내 가게 이름도 불릴 수 있다는 뜻이에요.</p></section>
<section><h2>AI가 부른 가게가 한 동네에 몰린 곳</h2><p class="sub">위치를 찾은 가게 중 한 동에 있는 비율이에요.</p>
<ol class="hub">${L.piles.map((x, i) => `<li><span class="hk2">${i + 1}</span><span class="hn"><b>${esc(x.name)} ${esc(G[x.key]?.word ?? '')}</b><a href="${esc(href('local', x.slug))}">AI가 부른 가게 보기</a></span><span class="hv"><b>${esc(x.top[1])} ${pct(x.share, 0)}</b>${num(x.top[2])}곳 / ${num(x.m)}곳</span></li>`).join('')}</ol></section>
<section><h2>지역 고르기</h2>${sidos.map((sd) => `<h3 class="lsd">${esc(sidoShort(sd))}</h3><ul class="chips">${regs.filter((r) => r.sido === sd).sort((a, b) => (a.level === 'sido' ? -1 : 1) - (b.level === 'sido' ? -1 : 1) || a.name.localeCompare(b.name)).map((r) => `<li><a class="chip" href="${esc(href('local', r.slug))}">${esc(r.level === 'sido' ? `${sidoShort(r.name)} 전체` : r.name)} <small>${Object.keys(r.q).length}개 업종</small></a></li>`).join('')}</ul>`).join('')}</section>
<p class="note">위치는 AI가 부른 가게 이름을 그 지역 상가정보 상호와 맞춰, 한 곳으로 정해질 때만 붙였어요. 상가정보에 없거나 이름이 달라 못 찾은 가게도 목록에는 나와요. 출처: GenRank.com 지역 지수 (질문마다 원본 링크).</p>
</main>`;
}
export function localPage(d, r, href) {
  const G = Object.fromEntries(d.groups.map((g) => [g.key, g]));
  const qs = Object.entries(r.q).filter(([k]) => G[k]).sort((a, b) => b[1].n - a[1].n);
  return `<main class="localpg">
<p class="eye"><a href="${esc(href('local'))}">지역으로 물으면</a> · ${esc(sidoShort(r.sido))} · ${esc(weekText(d.local.week))}</p>
<h1>${esc(r.level === 'sido' ? sidoShort(r.name) : `${sidoShort(r.sido)} ${r.name}`)}에서 AI에게 물으면<br><em>부르는 가게</em></h1>
<p class="lead">GenRank.com이 이번 주 AI 6곳에 물은 ${num(qs.length)}개 업종 질문의 답이에요. 업종마다 AI가 부른 가게와, 가게가 있는데도 AI 답에 하나도 안 나온 동네를 보여 드려요.</p>
<nav class="chips ljump" aria-label="업종">${qs.map(([k]) => `<a class="chip" href="#l-${esc(k)}">${esc(G[k].word)}</a>`).join('')}</nav>
${qs.map(([k, q]) => { const g = G[k]; return `<section class="lq" id="l-${esc(k)}"><h2>${esc(g.word)}</h2>
<p class="rq">"${esc(q.text)}" ${ext(gQuestion(q.slug), 'GenRank.com 원본', 'gl')}</p>
<p class="lsay">최근 4주 AI ${num(q.models)}곳이 가게 <b>${num(q.n)}곳</b>을 불렀어요. 그중 동네 가게 ${num(q.local)}곳. 위치를 찾은 ${num(q.m)}곳 중 가장 많은 동은 ${q.top[0] ? `<b>${esc(q.top[0][1])}</b>(${num(q.top[0][2])}곳)` : '없음'}.</p>
<ol class="hub">${q.shops.slice(0, 8).map((s, i) => shopRow(s, i)).join('')}</ol>
${q.dongs ? `<p class="lnone"><b>${esc(josa(g.word, '이', '가'))} 3곳 이상인데 AI 답에 하나도 안 나온 동네 ${num(q.none)}곳 / ${num(q.dongs)}곳</b>${q.noneTop.map((x) => `<a href="${esc(href('check', '', `d=${x[0]}&g=${k}`))}">${esc(x[1])} <small>${num(x[2])}곳</small></a>`).join('')}</p>` : ''}
</section>`; }).join('')}
<p class="note">출처: GenRank.com 지역 지수 · 공공데이터포털 소상공인시장진흥공단 상가(상권)정보. 위치는 상호가 한 곳으로 정해질 때만 붙였어요.</p>
</main>`;
}

// ───── 새 첫 화면: 여기에 가게를 내면, AI가 손님을 몇 명 보내 줄까?
const sggLabel = (d, code) => { const s2 = d.sgg.find((y) => y.code === code); return s2 ? `${sidoShort(s2.sido)} ${s2.name}` : ''; };
const topBrands = (g, top) => g.brands.filter((b) => b.rank <= top);
const bestBrand = (g, top) => [...topBrands(g, top)].sort((a, b) => (b.inc ?? 0) - (a.inc ?? 0))[0];
export function toolPage(d, href) {
  const G = d.groups, g = G.find((x) => x.key === 'gym') ?? G[0], sp = g.spots?.[0], b = bestBrand(g, d.top);
  const exp = sp && b ? Math.round(sp.pop * (b.inc ?? 0)) : 0, place = sp ? `${sggLabel(d, sp.sgg)} ${sp.name}` : '';
  return `<main class="tool2">
${stale(d)}
<section class="t-hero"><p class="tagline"><b>AI 추천 사막 지도</b> · 창업 준비자, 동네 가게 사장님, 브랜드 담당자를 위한 계산기</p>
<h1>여기에 가게를 내면,<br>AI가 손님을 <em>몇 명</em> 보내 줄까요?</h1>
<p class="lead">손님은 이제 AI에게 "근처 ${esc(g.word)} 추천해 줘"라고 묻고, AI가 이름을 부른 가게로 가요. 자리와 간판을 고르면 AI가 이 가게로 보내 줄 주민 수를 계산해요.</p></section>
<section class="t-app" data-g="${esc(g.key)}" data-lon="${sp?.lon ?? ''}" data-lat="${sp?.lat ?? ''}" data-b="${esc(b?.slug ?? '')}" data-n="${esc(place)}">
<div class="t-ctl">
<div class="t-step"><span class="n" aria-hidden="true">1</span><label for="tg">업종</label><select id="tg">${G.map((x) => `<option value="${esc(x.key)}"${x === g ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
<div class="t-step"><span class="n" aria-hidden="true">2</span><label for="tq">자리</label><div class="t-q"><input id="tq" autocomplete="off" placeholder="동 이름 (예: 역삼1동, 거창읍)" value="${esc(sp?.name ?? '')}"><button type="button" class="pill locate">내 위치</button></div><ul class="hits" hidden></ul><p class="hint">지도를 눌러도 자리를 옮길 수 있어요.</p></div>
<div class="t-step"><span class="n" aria-hidden="true">3</span><span class="lab" id="tbl">간판</span><div class="t-brands" role="group" aria-labelledby="tbl">${topBrands(g, d.top).map((x) => `<button type="button" class="chip${x === b ? ' on' : ''}" data-b="${esc(x.slug)}">${esc(x.name)} <small>AI ${x.rank}위</small></button>`).join('')}<button type="button" class="chip" data-b="">내 이름(개인 가게)</button></div></div>
</div>
<figure class="t-map"><canvas width="720" height="560" role="img" aria-label="자리 주변 동네에서 AI가 손님을 보내는 길"></canvas>
<figcaption class="t-leg"><span><i class="k ln"></i>지금 AI가 보내는 길</span><span><i class="k me"></i>이 가게로 바뀌는 길</span><span><i class="k st"></i>AI 추천 매장</span></figcaption></figure>
<div class="t-out" aria-live="polite">${sp && b ? `<p class="t-q2">${esc(place)}에 <b>${esc(b.name)}</b> 간판을 달면</p>
<p class="t-big">AI가 이 가게로 보내 줄 주민 <b>약 ${num(exp)}명</b></p>
<p class="t-sub">반경 3km 동네 ${num(sp.dongs)}곳(주민 ${num(sp.pop)}명)은 지금 AI가 평균 ${sp.before}km 떨어진 매장으로 보내요. 이 자리가 더 가까워지고, AI 답에 ${esc(b.name)}가 나오는 비율 ${pct(b.inc ?? 0, 0)}를 곱했어요.</p>` : ''}</div>
</section>
<section class="t-cmp" aria-labelledby="tch"><h2 id="tch">간판마다 비교하면</h2><p class="sub">같은 자리라도 AI가 이름을 부르는 간판이어야 손님이 와요.</p><ol class="t-bars">${sp ? [...topBrands(g, d.top)].sort((a, c) => (c.inc ?? 0) - (a.inc ?? 0)).map((x) => `<li><span class="bn">${esc(x.name)} <small>AI ${x.rank}위 · 답에 나오는 비율 ${pct(x.inc ?? 0, 0)}</small></span><span class="bv">${num(Math.round(sp.pop * (x.inc ?? 0)))}명</span><span class="bb" aria-hidden="true"><i style="width:${((x.inc ?? 0) / (b?.inc || 1) * 100).toFixed(0)}%"></i></span></li>`).join('') + `<li class="me0"><span class="bn">내 이름(개인 가게) <small>AI 1~${d.top}위 밖</small></span><span class="bv">0명</span><span class="bb" aria-hidden="true"><i style="width:0"></i></span></li>` : ''}</ol></section>
<section class="t-next" aria-labelledby="tnh" hidden><h2 id="tnh">내 이름으로 내려면</h2><div class="t-nx"></div></section>
<section class="t-best" aria-labelledby="tbh"><h2 id="tbh">${esc(g.word)}: AI가 손님을 가장 많이 보내 줄 자리</h2><p class="sub">전국 동네마다 계산해 본 순위예요. 숫자는 AI가 보내는 곳이 이 자리로 바뀌는 반경 3km 주민이에요. 누르면 위 계산기로 옮겨요.</p>
${spotList(d, g, href, 5)}
<p class="ctas"><a class="cta ghost" href="${esc(href('g', g.key))}">${esc(g.word)} 좋은 자리 10곳</a><a class="cta ghost" href="${esc(href('gi'))}">다른 업종</a></p></section>
<section class="t-how" aria-labelledby="thh"><h2 id="thh">이렇게 계산해요</h2>
<ol class="how3"><li><b>AI가 부르는 간판</b><span>GenRank.com이 매주 AI 6곳에 "${esc(g.ask)}" 같은 질문을 던져 업종마다 1~${d.top}위 브랜드와 답에 나오는 비율을 매겨요.</span></li><li><b>지금 AI가 보내는 길</b><span>상가정보 ${num(G.reduce((a, x) => a + x.total, 0))}곳에서 그 브랜드 매장을 찾고, 동네 ${num(d.dong.length)}곳마다 가장 가까운 AI 추천 매장까지 길을 그어요.</span></li><li><b>내 가게가 생기면</b><span>반경 3km 안에서 내 자리가 더 가까워지는 동의 주민등록 인구를 더하고, 간판이 AI 답에 나오는 비율을 곱해요.</span></li></ol>
<p class="note"><a href="${esc(href('about'))}">계산 방법 자세히</a> · 직선거리 기준이고 실제 이동·AI 답과는 다를 수 있어요.</p></section>
${grAll(d)}</main>`;
}
export const spotList = (d, g, href, n = 10) => `<ol class="spots">${(g.spots ?? []).slice(0, n).map((s, i) => `<li><a href="${esc(href('home', '', `g=${g.key}&at=${s.lon},${s.lat}`))}" data-lon="${s.lon}" data-lat="${s.lat}"><span class="sk">${i + 1}</span><span class="sn"><b>${esc(s.name)}</b>${esc(sggLabel(d, s.sgg))} · ${esc(g.word)} ${num(s.total)}곳</span><span class="sv"><b>${man(s.pop)}명</b>길이 바뀌는 주민 · 동네 ${num(s.dongs)}곳 · 지금 평균 ${s.before}km</span></a></li>`).join('')}</ol>`;
export function groupIndex(d, href) {
  return `<main class="gidx"><p class="eye">업종별 좋은 자리 · ${esc(weekText(d.week))}</p><h1>AI가 손님을 가장 많이<br>보내 줄 <em>자리</em></h1>
<p class="lead">업종마다 AI 추천 간판으로 가게를 냈을 때, 반경 3km에서 AI가 보내는 곳이 이 가게로 바뀌는 주민이 가장 많은 동네예요.</p>
<ol class="spots">${d.groups.filter((g) => g.spots?.length).map((g, i) => { const s = g.spots[0]; return `<li><a href="${esc(href('g', g.key))}"><span class="sk">${i + 1}</span><span class="sn"><b>${esc(g.name)}</b>1위 자리 ${esc(sggLabel(d, s.sgg))} ${esc(s.name)}</span><span class="sv"><b>${man(s.pop)}명</b>지금 평균 ${s.before}km</span></a></li>`; }).join('')}</ol>
${grAll(d)}</main>`;
}
export function spotPage(d, g, href) {
  const b = bestBrand(g, d.top);
  return `<main class="spotpg"><p class="eye"><a href="${esc(href('gi'))}">업종별 좋은 자리</a> · ${esc(weekText(d.week))}</p>
<h1>${esc(g.word)}, AI가 손님을<br>가장 많이 보내 줄 <em>자리</em></h1>
<p class="lead">AI에게 "${esc(g.ask)}"라고 물으면 AI는 1~${d.top}위 브랜드만 불러요. 그 간판으로 가게를 냈을 때 AI가 보내는 곳이 이 가게로 바뀌는 주민이 많은 동네 순서예요. 누르면 계산기로 옮겨요.</p>
${spotList(d, g, href, 10)}
<section><h2>AI가 부르는 ${esc(g.word)} 간판</h2><p class="sub">${g.question ? `AI에게 실제로 던진 질문: ${ext(gQuestion(g.question.slug), `"${esc(g.question.text)}"`)} · ` : ''}${ext(gCategory(g.cat), `GenRank.com ${esc(g.catName)} 순위 전체`)}</p>
<ol class="t-bars">${topBrands(g, d.top).map((x) => `<li><span class="bn">${x.stores ? `<a href="${esc(href('b', x.slug))}">${esc(x.name)}</a>` : esc(x.name)} <small>AI ${x.rank}위 · 전국 매장 ${num(x.stores)}곳 ${ext(gEntity(x.slug), 'GenRank', 'gl')}</small></span><span class="bv">${pct(x.inc ?? 0, 0)}</span><span class="bb" aria-hidden="true"><i style="width:${((x.inc ?? 0) / (b?.inc || 1) * 100).toFixed(0)}%"></i></span></li>`).join('')}</ol><p class="note">오른쪽 숫자 = AI 답에 그 간판이 나오는 비율(최근 4주).</p></section>
<section class="funnel gfun"><h2>지금 AI가 손님을 보내는 길</h2><p class="sub">${num(g.routed)}개 동의 손님이 매장 ${num(g.hubN)}곳으로 가고, 주민 절반은 ${num(g.half)}곳으로 모여요.</p>${flowFig(g, href)}${hubList(d, g, 5)}</section>
${grOne(d, g)}</main>`;
}

export function home(d, href) {
  const G = d.groups, gym = G.find((g) => g.key === 'gym') ?? G[0], wes = [...G].sort((a, b) => (a.half ?? 1e9) - (b.half ?? 1e9))[0];
  const L = d.local?.total;
  return `<main class="home">
${stale(d)}
<section class="hero tool"><div class="htxt">
<p class="tagline"><b>AI 추천 사막 지도</b> · 동네 가게 사장님·창업 준비자·브랜드 담당자를 위한 서비스</p>
<h1>AI가 우리 동네 손님을<br><em>어디로</em> 보내는지 알려 드려요</h1>
<p class="lead">손님은 이제 검색 대신 AI에게 가게를 묻고, AI가 이름을 부른 가게로 가요. 업종과 위치만 넣으면 세 가지를 바로 보여 드려요.</p>
<ol class="how3"><li><b>AI가 보내는 가게</b><span>우리 동네 손님을 AI가 어느 가게로, 몇 km 보내는지</span></li><li><b>간판을 바꾸면</b><span>여기에 어떤 간판을 달아야 AI가 손님을 보내 주는지</span></li><li><b>내 이름이 불리게</b><span>AI가 알아듣는 가게 소개 글을 만들어 바로 복사</span></li></ol>
<p class="was hwas" hidden></p>
${ckForm(d, true)}
</div>
<div class="flows">${[gym, ...G.filter((g) => g !== gym)].map((g) => flowFig(g, href, g === gym)).join('')}</div>
</section>
<div class="out ckout home-out" aria-live="polite"></div>
<section class="poster2" aria-labelledby="p2h"><p class="eye">예를 들어, AI에게 "${esc(gym.ask)}"라고 물으면</p>
<p class="mega">${pct(gym.outPop / (gym.livePop || 1), 0)}</p>
<h2 id="p2h">의 주민을 AI는<br><em>동네 밖</em> ${esc(gym.word)}으로 보내요</h2>
<p class="lead">동네에 ${esc(gym.word)}이 있어도 AI가 꼽는 1~${d.top}위 브랜드 매장이 없으면, AI는 손님을 평균 <b>${gym.avgKm}km</b> 밖으로 보내요. 가장 먼 곳은 이래요.</p>
${farList(d, gym, href, 3)}
${grOne(d, gym)}</section>
<section class="more" aria-labelledby="moreh"><h2 id="moreh">더 알아보기</h2>
<ul class="mlist">
<li><a href="${esc(href('local'))}"><b>도시 이름을 넣어 물으면</b><span>${L ? `"진주 미용실 추천해 줘"에 AI가 부른 가게의 ${pct(L.local / (L.named || 1), 0)}는 동네 가게. 그런데 동네 ${pct(L.none / (L.dongs || 1), 0)}는 0곳` : 'AI가 부르는 동네 가게'}</span></a></li>
<li><a href="${esc(href('g', wes.key))}"><b>AI가 손님을 몰아주는 매장</b><span>${esc(josa(wes.word, '을', '를'))} 물으면 ${num(wes.routed)}개 동의 손님이 ${num(wes.hubN)}곳으로</span></a></li>
<li><a href="${esc(href('open'))}"><b>창업 빈자리</b><span>가게는 많은데 AI 추천 매장이 먼 동네</span></a></li>
<li><a href="${esc(href('about'))}"><b>계산 방법</b><span>GenRank.com AI 순위 × 상가정보 ${num(G.reduce((a, g) => a + g.total, 0))}곳 × 주민등록 인구</span></a></li>
</ul>
<p class="sub">업종별로 보기</p><ul class="chips">${G.map((g) => `<li><a class="chip" href="${esc(href('g', g.key))}">${esc(g.word)}</a></li>`).join('')}</ul>
</section>
${grAll(d)}</main>`;
}

const rankMove = (b) => (b.prev == null ? '<span class="mv new">새로</span>' : b.prev > b.gRank ? `<span class="mv up">${b.prev - b.gRank}계단 오름</span>` : b.prev < b.gRank ? `<span class="mv dn">${b.gRank - b.prev}계단 내림</span>` : '');

export function groupPage(d, g, href) {
  const top = g.brands.slice(0, d.top), ghost = g.ghost ?? [];
  const most = (b) => Object.entries(b.sido).sort((a, c) => c[1] - a[1])[0];
  return `<main class="group">
${stale(d)}
<section class="hero"><div class="htxt"><p class="eye">${esc(g.name)} · ${esc(weekText(d.week))}</p>
<h1>AI가 추천하는 ${esc(josa(g.word, '은', '는'))}<br>전국 ${esc(g.word)}의 <em>${pct(g.share)}</em></h1>
<p class="lead">AI 1~${d.top}위 브랜드 매장은 ${num(g.total)}곳 중 ${num(g.ai)}곳, <b>${oneIn(g.share)}</b>. 동네 ${num(g.dongs)}곳 중 ${num(g.deserts)}곳엔 하나도 없어요.</p>
${tiles([[num(g.total), `전국 ${esc(g.word)}`], [pct(g.share), `AI 추천 (${num(g.ai)}곳)`], g.allPop ? [`${man(g.desertPop)}명`, `사막 동네 주민 (${pct(g.desertPop / g.allPop, 0)})`] : [pct(g.dongs ? g.deserts / g.dongs : 0, 0), 'AI 추천 사막 동네']])}
${split(g.share, `${num(g.ai)}곳`, 'AI 추천 브랜드 매장', `${num(g.total - g.ai)}곳`, `AI 답변에 안 나오는 ${esc(g.word)}`)}
<p class="ctas"><a class="cta" href="${esc(href('open', g.key))}">${esc(g.word)} 창업 빈자리</a><a class="cta ghost" href="${esc(href('check', '', `g=${g.key}`))}">우리 동네 진단</a></p></div>
${mapFig(g, href, true)}</section>
<section><h2>AI가 꼽는 ${esc(g.word)} 1~${d.top}위와 실제 매장 수</h2>
<p class="sub">${g.question ? `AI에게 실제로 던진 질문 예: ${ext(gQuestion(g.question.slug), `"${esc(g.question.text)}"`)} · ` : ''}${ext(gCategory(g.cat), `GenRank.com ${esc(g.catName)} 순위 전체`)}</p>
<ol class="brands">${top.map((b) => { const m = most(b); return `<li><span class="rk">${b.rank}</span><div><p class="nm">${b.stores ? `<a href="${esc(href('b', b.slug))}">${esc(b.name)}</a>` : esc(b.name)} ${rankMove(b)} ${ext(gEntity(b.slug), 'GenRank', 'gl')}</p>${b.stores ? `<span class="sb" aria-hidden="true"><i style="width:${Math.max(1, b.stores / Math.max(...top.map((x) => x.stores)) * 100)}%"></i></span>` : ''}<p class="st">${b.stores ? `전국 매장 <b>${num(b.stores)}곳</b>${m ? ` · 가장 많은 곳 ${esc(m[0])} ${num(m[1])}곳` : ''}` : '<b>상가정보에서 찾은 매장 없음</b>'}</p></div></li>`; }).join('')}</ol>
${ghost.length ? `<p class="ghost"><b>AI 말로는 유명, 현실엔 드문 곳</b> ${ghost.map((b) => `${esc(b.name)}(${b.rank}위, 매장 ${num(b.stores)}곳)`).join(', ')}. AI가 이 브랜드를 추천해도 대부분의 동네에서는 갈 수 없어요.</p>` : ''}
</section>
${g.crowd?.length ? `<section><h2>사람은 많은데 AI 추천 ${esc(g.word)}가 없는 동네</h2><p class="sub">주민등록 인구가 많은 순서예요. 1만 명당 AI 추천 ${esc(g.word)}는 전국 평균 ${g.per10k}곳이에요.</p>
<ol class="lb">${g.crowd.map((c) => { const s2 = d.sgg.find((x) => x.code === c.sgg); return `<li><span class="nm"><a href="${esc(href('check', '', `d=${c.code}&g=${g.key}`))}">${esc(s2 ? `${s2.name} ` : '')}${esc(c.name)}</a><small>${esc(g.word)} ${num(c.total)}곳 · AI 추천 0곳${c.near != null ? ` · 가장 가까운 AI 추천 ${c.near}km` : ''}</small></span><span class="n">${man(c.pop)}명</span></li>`; }).join('')}</ol></section>` : ''}
<section class="two"><div><h2>AI 추천이 가장 드문 시·군·구</h2><ol class="rows">${g.low.map((s) => `<li><a href="${esc(href('r', s.code))}">${esc(s.name)}</a><span><b class="${s.share < g.share ? 'lo' : 'hi'}">${pct(s.share)}</b> · ${num(s.total)}곳 중 ${num(s.ai)}곳</span>${bar(s.share)}</li>`).join('')}</ol></div>
<div><h2>AI 추천이 가장 많은 곳</h2><ol class="rows">${g.high.map((s) => `<li><a href="${esc(href('r', s.code))}">${esc(s.name)}</a><span><b class="${s.share < g.share ? 'lo' : 'hi'}">${pct(s.share)}</b> · ${num(s.total)}곳 중 ${num(s.ai)}곳</span>${bar(s.share)}</li>`).join('')}</ol></div></section>
<p class="next"><a class="cta" href="${esc(href('check', '', `g=${g.key}`))}">우리 동네 ${esc(g.word)} 확인하기</a> <a class="cta ghost" href="${esc(href('list'))}">다른 지역 보기</a></p>
${g.hubs?.length ? `<section class="funnel gfun"><h2>AI가 손님을 몰아주는 ${esc(g.word)}</h2><p class="sub">동네마다 AI가 보내는 가장 가까운 추천 매장을 이었어요. ${num(g.routed)}개 동의 손님이 ${num(g.hubN)}곳으로 가고, 주민 절반은 ${num(g.half)}곳으로 모여요.</p>${flowFig(g, href)}${hubList(d, g, 5)}</section>` : ''}
${g.far?.length ? `<section class="farsec"><h2>AI가 손님을 가장 멀리 보내는 동네</h2><p class="sub">${esc(josa(g.word, '이', '가'))} 있는 동네인데, AI에게 물으면 가장 가까운 AI 추천 매장까지 이만큼 가야 해요. 이런 동네 주민의 ${pct(g.outPop / (g.livePop || 1), 0)}를 AI는 동네 밖으로 보내고, 평균 ${g.avgKm}km예요.</p>${farList(d, g, href)}</section>` : ''}</main>`;
}

export function regionPage(d, s, href) {
  const rows = d.groups.filter((g) => s.g[g.key]?.total);
  const dongs = d.dong.filter((x) => x.sgg === s.code);
  return `<main class="region">
${stale(d)}
<p class="eye">${esc(s.sido)} · ${esc(weekText(d.week))}</p>
<h1>${esc(s.name)}에서 AI가 추천하는 가게</h1>
${(() => { const T = rows.reduce((a, g) => a + s.g[g.key].total, 0), A = rows.reduce((a, g) => a + s.g[g.key].ai, 0), D = rows.reduce((a, g) => a + dongs.filter((x) => x.g[g.key]?.desert).length, 0); return tiles([[num(T), `${rows.length}개 업종 가게`], [pct(A / T), `AI 추천 (${num(A)}곳)`], [num(D), '업종별 사막 동네']]); })()}
<table class="cmp"><caption>업종별: ${esc(s.name)} 대 전국</caption><thead><tr><th scope="col">업종</th><th scope="col">가게</th><th scope="col">AI 추천</th><th scope="col">${esc(s.name)}</th><th scope="col">전국</th></tr></thead><tbody>
${rows.map((g) => { const c = s.g[g.key], sh = c.ai / c.total; return `<tr><th scope="row"><a href="${esc(href('g', g.key))}">${esc(g.name)}</a></th><td>${num(c.total)}</td><td>${num(c.ai)}</td><td class="${sh < g.share ? 'lo' : 'hi'}">${pct(sh)}<span class="tb" aria-hidden="true"><i style="width:${Math.min(100, sh * 100)}%"></i><u style="left:${Math.min(100, g.share * 100)}%"></u></span></td><td>${pct(g.share)}</td></tr>`; }).join('')}
</tbody></table>
${rows.map((g) => { const des = dongs.filter((x) => x.g[g.key]?.desert).sort((a, b) => b.g[g.key].total - a.g[g.key].total), brands = Object.entries(s.g[g.key].b).sort((a, b) => b[1] - a[1]).slice(0, 6), names = Object.fromEntries(g.brands.map((b) => [b.slug, b]));
  return `<details class="rg" id="${esc(g.key)}"${des.length ? ' open' : ''}><summary><h2>${esc(g.name)}</h2><span class="tag${des.length ? '' : ' ok'}">${des.length ? `사막 동네 ${des.length}곳` : '사막 없음'}</span></summary>
<p>${des.length ? `<b>AI 추천 사막 동네 ${des.length}곳</b></p><p class="chips">${des.slice(0, 12).map((x) => `<a class="chip" href="${esc(href('check', '', `d=${x.code}&g=${g.key}`))}">${esc(x.name)} <small>${x.g[g.key].total}곳</small></a>`).join('')}${des.length > 12 ? `<span class="chip more">외 ${des.length - 12}곳</span>` : ''}` : dongs.some((x) => (x.g[g.key]?.total ?? 0) >= d.min) ? `${esc(josa(g.word, '이', '가'))} ${d.min}곳 이상인 동네는 모두 AI 추천 매장이 한 곳 이상 있어요.` : `${esc(josa(g.word, '이', '가'))} ${d.min}곳 이상 모인 동네가 없어 사막을 따지지 않았어요. 이 지역 전체 ${num(s.g[g.key].total)}곳 중 AI 추천 ${num(s.g[g.key].ai)}곳이에요.`}</p>
${brands.length ? `<p class="sm">이 지역 AI 순위 브랜드 매장: ${brands.map(([slug, n]) => `${names[slug] ? ext(gEntity(slug), esc(names[slug].name)) : esc(slug)} ${n}곳${names[slug] && names[slug].rank > d.top ? `(${names[slug].rank}위)` : ''}`).join(' · ')}</p>` : `<p class="sm">AI 순위에 오른 ${esc(g.word)} 브랜드 매장이 이 지역엔 없어요.</p>`}</details>`; }).join('')}
<p class="next"><a class="cta" href="${esc(href('check', '', `r=${s.code}`))}">${esc(s.name)} 동네별로 확인하기</a></p>
</main>`;
}

// 진단 예시: AI 추천 매장이 가장 많은 동(헬스장), 빈자리 1위(미용실·헬스장)
const tryList = (d) => {
  const by = Object.fromEntries(d.groups.map((g) => [g.key, g])), out = [];
  const gym = by.gym, hair = by.hair, cafe = by.cafe;
  if (gym) { const best = d.dong.filter((x) => x.g.gym).sort((a, b) => b.g.gym.ai - a.g.gym.ai)[0]; if (best) out.push({ code: best.code, name: best.name, g: gym }); }
  for (const g of [hair, gym, cafe]) if (g?.open?.[0]) out.push({ code: g.open[0].code, name: g.open[0].name, g });
  return out.slice(0, 4);
};
// 동네·업종 입력 (첫 화면과 AI 진단 화면 공용). 첫 화면은 "내 위치로 바로"가 먼저
export const ckForm = (d, home = false) => `<form class="ck${home ? ' hk' : ''}" novalidate>
<label for="cg">업종</label><select id="cg" name="g">${d.groups.map((g) => `<option value="${esc(g.key)}"${g.key === (home ? 'gym' : '') ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
${home ? '<button type="button" class="cta locate">내 위치로 바로 보기 →</button><p class="or">또는 동네 이름으로</p>' : ''}
<label for="cq">동네 (시·군·구나 동 이름)</label><input id="cq" name="q" type="search" autocomplete="off" placeholder="예: 역삼1동, 거창읍" required>
<ul class="hits" hidden></ul>
<label for="cn">찾고 싶은 가게 이름 적기 (선택)</label><input id="cn" name="n" autocomplete="off" placeholder="예: 바른헬스, 스타벅스">
<button type="submit" class="cta${home ? ' ghost' : ''}">확인하기</button>
${home ? '' : '<button type="button" class="cta ghost locate">내 위치로 동네 찾기</button>'}
</form>`;

export function checkPage(d, href) {
  return `<main class="check">
${stale(d)}
<p class="eye">AI 진단 · ${esc(weekText(d.week))}</p>
<h1>손님이 AI에게 물으면<br>우리 동네 손님은 <em>어디로</em> 갈까요</h1>
<p class="lead">AI가 이 동네 손님을 보내는 가게와 거리, 간판을 바꾸면 그 길이 어떻게 바뀌는지, AI가 알아듣는 가게 소개까지 한 화면에서.</p>
<div class="ckwrap">${ckForm(d)}
${(() => { const t = tryList(d)[0]; if (!t) return ''; const x = d.dong.find((y) => y.code === t.code), c = x?.g?.[t.g.key]; if (!c) return ''; const sh = c.total ? c.ai / c.total : 0, s2 = d.sgg.find((y) => y.code === x.sgg); const grade = c.total >= d.min && !c.ai ? 'AI 추천 사막' : sh < t.g.share * 0.75 ? '전국보다 낮음' : sh > t.g.share * 1.25 ? '전국보다 높음' : '전국과 비슷'; return `<aside class="sample" aria-label="진단서 예시"><p class="sk">이런 진단서를 받아요 · 예시</p><div class="sc"><p class="eye">AI 진단서</p><p class="sp">${esc(s2 ? `${s2.name} ` : '')}${esc(x.name)} ${esc(t.g.word)}</p><p class="sg">${grade}</p><p class="rsum">${esc(t.g.word)} <b>${num(c.total)}곳</b> 중 AI 추천 <b>${num(c.ai)}곳(${pct(sh)})</b> · 전국 ${pct(t.g.share)}</p>${split(sh, `${num(c.ai)}곳`, 'AI가 추천', `${num(c.total - c.ai)}곳`, 'AI 답변에 안 나옴')}<ul class="sl"><li>AI가 대신 추천하는 경쟁 매장</li><li>가장 가까운 AI 추천 매장까지 거리</li><li>AI에 보이려면 할 일 4가지</li><li>다음 주에 열면 지난 진단과 비교</li></ul><a class="cta" href="${esc(href('check', '', `d=${t.code}&g=${t.g.key}`))}">예시 진단서 열기 →</a></div></aside>`; })()}</div>
<p class="try"><span>예시로 보기</span>${tryList(d).map((t, i) => `<a class="chip${i ? '' : ' ai'}" href="${esc(href('check', '', `d=${t.code}&g=${t.g.key}`))}">${esc(t.name)} ${esc(t.g.word)}</a>`).join('')}</p>
<div class="out ckout" aria-live="polite"><noscript><p class="note">자바스크립트가 꺼져 있어요. <a href="${esc(href('list'))}">시·군·구 표</a>에서 동네별 결과를 볼 수 있어요.</p></noscript></div>
${grAll(d)}</main>`;
}

// 사장님 확인 결과 (브라우저에서 그림). x: 동 데이터, g: 업종, mine: 가게 이름 검사 결과
// AI가 이 동네 손님을 보내는 길: 동네 → 가장 가까운 AI 추천 매장
const norm2 = (t) => String(t).replace(/\s+/g, '').toLowerCase();
export const kakaoTo = (to) => `https://map.kakao.com/link/to/${encodeURIComponent(to[0])},${to[4]},${to[3]}`;
const ro2 = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0), j = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; return j && j !== 8 ? '으로' : '로'; };
function routeBox(place, x, g, c, toPlace, top) {
  const to = c.to, dn = place.split(' ').at(-1);
  if (!to) return `<section class="route"><h3>AI가 이 동네 손님을 보내는 곳</h3><p class="rsay">근처에 AI 추천 ${esc(g.word)} 매장이 없어요.</p></section>`;
  const b = g.brands.find((y) => y.slug === to[1]), here = to[2] === x.code;
  return `<section class="route" aria-labelledby="rth"><h3 id="rth">지도로 보면</h3>
<div class="rline${here ? ' in' : ''}"><p class="rme"><b>${esc(dn)}</b>${esc(g.word)} ${num(c.total)}곳</p><p class="rln" aria-hidden="true"><i></i></p><p class="rkm"><b>${c.near}km</b>${here ? '동네 안' : '동네 밖으로'}</p><p class="rto"><b>${esc(to[0])}</b>${b && norm2(to[0]).startsWith(norm2(b.name)) ? '' : `${esc(b?.name ?? to[1])} · `}${b ? `AI ${b.rank}위` : ''}${toPlace ? ` · ${esc(toPlace)}` : ''}</p></div>
<p class="rsay">${here ? `AI가 꼽는 ${esc(g.word)}가 동네 안에 있어요. 손님은 동네에 남지만, 그 손님을 받는 건 AI 1~${top}위 간판이에요.` : `이 동네 ${esc(g.word)} ${num(c.total)}곳을 두고, AI는 손님을 <b>${c.near}km 밖</b> ${esc(toPlace || '다른 동네')}로 보내요.`} <a href="${esc(kakaoTo(to))}" rel="noopener">카카오맵에서 그 길 보기</a></p></section>`;
}

export function checkResult({ place, x, g, mine, top, week, toPlace = '' }) {
  const c = x?.g?.[g.key];
  if (!c || !c.total) return `<div class="res"><h2>${esc(place)}</h2><p>상가정보에 등록된 ${esc(josa(g.word, '이', '가'))} 이 동네엔 없어요. 다른 업종이나 이웃 동네를 골라 보세요.</p></div>`;
  const brands = Object.entries(c.b).sort((a, b) => b[1] - a[1]);
  const names = Object.fromEntries(g.brands.map((b) => [b.slug, b]));
  const aiList = brands.filter(([s]) => names[s] && names[s].rank <= top);
  const sh = c.ai / c.total, nat = g.share ?? 0;
  const grade = c.ai === 0 ? ['AI 추천 사막', `AI에게 "${esc(g.ask)}"라고 물으면 이 동네 밖의 가게를 알려 줘요.`]
    : sh < nat * 0.75 ? ['전국보다 낮음', 'AI 답변에 이 동네 가게가 드물게 나와요.']
    : sh > nat * 1.25 ? ['전국보다 높음', 'AI가 이 동네에서 추천하는 경쟁 매장이 많아요.']
    : ['전국과 비슷', 'AI가 꼽는 매장이 전국 평균만큼 있어요.'];
  const maxN = Math.max(1, ...aiList.map(([, n]) => n));
  return `<div class="res">
<div class="rtop"><p class="eye">AI 진단 · ${esc(weekText(week))}</p>
<p class="rq2">${esc(place)}에서 AI에게<br>"${esc(g.ask)}"라고 물으면</p>
<h2>${!c.to ? `근처에 AI가 꼽는 ${esc(g.word)}가 없어요` : c.to[2] === x.code ? `AI는 동네 안 <em>${esc(c.to[0])}</em>${esc(ro2(c.to[0]))} 보내요` : `AI는 동네 ${esc(g.word)} ${num(c.total)}곳 대신<br><em>${c.near}km 밖</em> ${esc(c.to[0])}${esc(ro2(c.to[0]))} 보내요`}</h2>
<p class="rsum2">이 동네 ${esc(g.word)} ${num(c.total)}곳 중 AI가 이름을 부르는 곳은 <b>${num(c.ai)}곳</b>이에요. <span class="grade${c.ai === 0 ? ' zero' : ''}"><b>${grade[0]}</b></span></p></div>
${routeBox(place, x, g, c, toPlace, top)}
${c.ai === 0 ? '' : `<h3>AI가 이 동네에서 추천하는 곳</h3><ol class="comp">${aiList.map(([s2, n]) => `<li><span class="rk">${names[s2].rank}위</span><span class="nm">${ext(gEntity(s2), esc(names[s2].name))}</span><span class="n">${n}곳</span><span class="sb" aria-hidden="true"><i style="width:${n / maxN * 100}%"></i></span></li>`).join('')}</ol>`}
${mine ? (mine.b ? `<p class="mine yes"><b>${esc(mine.name)}</b>: GenRank.com ${esc(g.catName)} 순위 <b>${mine.b.gRank}위</b> ${esc(mine.b.name)}와 이름이 맞아요. ${mine.b.rank <= top ? 'AI가 먼저 추천하는 브랜드예요.' : `1~${top}위 밖이라 AI 답변 앞쪽엔 잘 안 나와요.`} ${ext(gEntity(mine.b.slug), 'GenRank.com에서 AI 답변 보기')}</p>` : `<p class="mine no"><b>${esc(mine.name)}</b>: GenRank.com ${esc(g.catName)} 순위 100위 안에 없어요. AI에게 "${esc(g.ask)}"라고 물으면 이 이름은 나오지 않을 가능성이 커요. ${ext(gCategory(g.cat), `AI가 대신 꼽는 ${esc(g.word)} 순위 보기`)}</p>`) : ''}
<section class="sim" aria-labelledby="simh"><h3 id="simh">여기에 이 간판을 단다면</h3><p class="sub">간판(브랜드)을 고르면, 이 동네에 가게를 냈을 때 AI가 보내는 길이 어떻게 바뀌는지 계산해요.</p>
<div class="simb" role="group" aria-label="간판 고르기">${g.brands.filter((b) => b.rank <= top).slice(0, 6).map((b) => `<button type="button" class="chip" data-b="${esc(b.slug)}">${esc(b.name)} <small>AI ${b.rank}위</small></button>`).join('')}<button type="button" class="chip" data-b="">내 이름(AI 순위 밖)</button></div>
<div class="simout" aria-live="polite"><p class="note">간판을 하나 골라 보세요.</p></div></section>
<section class="local" aria-live="polite" hidden></section>
<div class="kwrap" hidden><div class="kmap" role="img" aria-label="${esc(place)} ${esc(g.word)} 위치 지도"></div><p class="klg"><span class="lg"><span class="k ai"></span>AI 추천 브랜드 매장</span><span class="lg"><span class="k ds"></span>그 밖의 ${esc(g.word)}</span></p><p class="kmsg" role="status"></p></div>
<p class="was" hidden></p>
<section class="maker" aria-labelledby="mkh"><h3 id="mkh">AI가 알아듣는 가게 소개 만들기</h3>
<p class="sub">AI는 <b>가게 이름 · 동네 · 업종</b>이 한 문장에 같이 있는 글을 읽고 가게를 기억해요. 칸을 채우면 지도 앱 소개, SNS 첫 줄, 리뷰 답글에 그대로 붙일 글이 만들어져요.</p>
<div class="mkf"><label>가게 이름<input name="mn" autocomplete="off" value="${esc(mine?.name ?? '')}" placeholder="예: 바른${esc(g.word)}"></label><label>대표 메뉴·서비스<input name="ms" autocomplete="off" placeholder="예: ${esc(g.key === 'cafe' ? '드립커피, 소금빵' : g.key === 'gym' ? 'PT, 24시간 운영' : '대표 서비스')}"></label><label>자랑 한 가지 (선택)<input name="mp" autocomplete="off" placeholder="예: 주차 가능"></label></div>
<div class="mko" aria-live="polite"></div>
<p class="act"><button type="button" class="pill mkc">소개 글 복사</button> <button type="button" class="pill ics">다음 측정 날 다시 보기 (달력에 넣기)</button></p></section>
<section class="todo"><h3>지도 앱 점검표</h3><ul>
${(() => { const dn = place.split(' ').at(-1), who = mine?.name || `${dn} ${g.word}`, line = `${dn} ${g.word} ${mine?.name ?? ''}`.trim(); return [
  ['이름을 한결같이', `지도 앱·간판·SNS에 같은 이름("○○${esc(g.word)}")`, ext(`https://map.kakao.com/?q=${encodeURIComponent(who)}`, '카카오맵에서 확인', 'go')],
  ['지도 앱 정보 채우기', '주소·영업시간·사진·대표 서비스를 빠짐없이', `${ext('https://business.kakao.com/', '카카오맵 장소 관리', 'go')}${ext('https://new.smartplace.naver.com/', '네이버 스마트플레이스', 'go')}`],
  ['동네 이름과 함께', `리뷰·소개 글에 "${esc(dn)} ${esc(g.word)}"`, `<button type="button" class="go" data-copy="${esc(`${line} | ${dn}에서 찾으시면 들러 주세요.`)}">소개 문장 복사</button>`],
  ['매주 다시 확인', '이 진단을 다음 주에 다시 열면 바뀐 점을 알려 줘요', ext(gCategory(g.cat), 'GenRank.com 순위', 'go')],
].map(([t, d2, a], k) => `<li><label><input type="checkbox" data-k="${k}"><span><b>${t}</b>${d2}</span></label><p class="gos">${a}</p></li>`).join(''); })()}
</ul></section>
<p class="act"><button type="button" class="pill share">이 결과 보내기</button> <button type="button" class="pill card">이 길을 이미지로 공유</button> <a class="pill" href="#" data-r>이 지역 전체 보기</a></p>
<p class="src">상호가 브랜드 이름으로 시작하는 가게만 브랜드 매장으로 셉니다. 나머지 ${num(c.total - c.ai)}곳은 AI 1~${top}위에 없는 가게예요.</p>
</div>`;
}

const popOf = (d, code) => d.dong.find((x) => x.code === code)?.pop ?? null;
const dongLabel = (d, o) => { const s = d.sgg.find((x) => x.code === o.sgg); return `${s ? `${s.sido} ${s.name} ` : ''}${o.name}`; };
// 창업 빈자리: "가게(손님)는 있는데 AI가 추천할 가게는 멀다"를 그림처럼 보여 준다
const openHow = (word = '가게') => `<ol class="ohow" aria-label="빈자리란">
<li><b>1</b><p><strong>${esc(josa(word, '이', '가'))} 많아요</strong><span>이 동네엔 이미 같은 업종 가게가 많아요. 찾는 손님이 있다는 뜻이에요.</span></p></li>
<li><b>2</b><p><strong>그런데 AI 추천 매장은 멀어요</strong><span>손님이 AI에게 물으면 AI는 2km 넘게 먼 가게를 알려 줘요.</span></p></li>
<li><b>3</b><p><strong>그래서 빈자리예요</strong><span>AI가 꼽는 브랜드나 AI에 잘 보이는 가게가 이곳에 생기면, 이 동네 손님을 받을 수 있어요.</span></p></li></ol>`;
const kmLine = (km) => `<span class="kml" aria-hidden="true"><i class="me"></i><span class="ln"></span><i class="ai"></i></span><span class="kmt"><span><b>${km ?? '?'}km</b> 떨어진 AI 추천 매장</span></span>`;
export function openIndex(d, href) {
  const G = d.groups.filter((g) => g.open.length).sort((p, q) => (q.open[0].near ?? 0) - (p.open[0].near ?? 0));
  const all = d.groups.flatMap((g) => g.open);
  return `<main class="open">
${stale(d)}
<p class="eye">창업 빈자리 · ${esc(weekText(d.week))}</p>
<h1>손님은 있는데<br>AI가 추천할 가게는 <em>없는</em> 동네</h1>
<p class="lead">창업할 동네를 고를 때 보세요. 업종마다 이런 "빈자리" 동네를 찾아 놨어요.</p>
${openHow()}
${tiles([[`${num(all.length)}곳`, '업종별 빈자리 동네'], [`${num(all.reduce((a, o) => a + o.total, 0))}곳`, '그 동네들에 있는 같은 업종 가게'], [`${num(G.length)}개`, '빈자리가 있는 업종']])}
<h2>업종을 골라 보세요</h2>
<p class="sub">카드마다 그 업종의 첫 번째 빈자리 동네예요. 누르면 빈자리 동네 전체가 나와요.</p>
<ul class="ocards">${G.map((g) => { const o = g.open[0]; return `<li><a href="${esc(href('open', g.key))}"><p class="og">${esc(g.name)}<small>빈자리 ${g.open.length >= 60 ? '60곳 이상' : `${g.open.length}곳`}</small></p><p class="odn">${esc(dongLabel(d, o))}</p><p class="ost"><span><b>${num(o.total)}곳</b>${esc(g.word)}</span><span><b>0곳</b>AI 추천 매장</span></p><p class="okm">${kmLine(o.near)}</p><p class="ogo">${esc(g.word)} 빈자리 보기 →</p></a></li>`; }).join('')}</ul>
${grAll(d)}</main>`;
}
export function openPage(d, g, href) {
  return `<main class="open">
${stale(d)}
<p class="eye">창업 빈자리 · ${esc(g.name)} · ${esc(weekText(d.week))}</p>
<h1>${esc(g.word)} 손님은 있는데<br>AI 추천 ${esc(g.word)}는 <em>먼</em> 동네</h1>
<p class="lead">${esc(g.word)}가 많은 순서예요. 모두 동네 안에 AI 1~${d.top}위 ${esc(g.word)}가 0곳이고, 가장 가까운 곳도 2km 넘게 떨어져 있어요.</p>
${openHow(g.word)}
<ol class="ocards olist2">${g.open.slice(0, 40).map((o, i) => `<li><div class="oin"><p class="og"><span class="orank">${i + 1}</span>${popOf(d, o.code) ? `<small>주민 ${man(popOf(d, o.code))}명</small>` : ''}</p><p class="odn"><a href="${esc(href('r', o.sgg, `d=${o.code}`))}">${esc(dongLabel(d, o))}</a></p><p class="ost"><span><b>${num(o.total)}곳</b>${esc(g.word)}</span><span><b>0곳</b>AI 추천 매장</span></p><p class="okm">${kmLine(o.near)}</p><p class="oact"><a class="pill" href="${esc(href('check', '', `d=${o.code}&g=${g.key}`))}">이 동네 AI 진단</a></p></div></li>`).join('')}</ol>
<p class="sub">AI가 꼽는 ${esc(g.word)} 브랜드: ${g.brands.slice(0, d.top).filter((b) => b.stores > 0).map((b) => `<a href="${esc(href('b', b.slug))}">${esc(b.name)}</a>`).join(' · ')}</p>
<p class="next"><a class="cta ghost" href="${esc(href('open'))}">다른 업종 빈자리</a> <a class="cta ghost" href="${esc(href('g', g.key))}">${esc(g.name)} 전국 지도</a></p>
${grOne(d, g)}</main>`;
}
export function brandPage(d, g, b, href) {
  const sido = Object.entries(b.sido).sort((a, c) => c[1] - a[1]);
  return `<main class="brand">
${stale(d)}
<p class="eye">브랜드 · ${esc(g.name)} · ${esc(weekText(d.week))}</p>
<h1>${esc(b.name)}: AI가 꼽는 ${esc(g.word)} <em>${b.rank}위</em></h1>
<p class="lead">AI가 ${esc(g.word)} ${b.rank}위로 꼽아요(GenRank.com ${esc(g.catName)} ${b.gRank}위). 전국 매장 <b>${num(b.stores)}곳</b>, ${esc(g.word)} 많은 시·군·구 ${num(b.bigN)}곳 중 <b>${num(b.bigN - b.bigHas)}곳엔 없어요</b>.</p>
${split(b.bigHas / (b.bigN || 1), `${num(b.bigHas)}곳`, '매장이 있는 시·군·구', `${num(b.bigN - b.bigHas)}곳`, 'AI가 추천해도 매장이 없는 곳')}
<p class="ctas">${ext(gEntity(b.slug), `GenRank.com에서 ${esc(b.name)} AI 답변 보기`, 'cta ghost')}</p>
<div class="two"><section><h2>AI가 추천하지만 매장이 없는 지역</h2><p class="sub">${esc(g.word)}가 많은 순서 (놓치는 손님이 많은 곳)</p><p class="sub">누르면 그 지역에 ${esc(b.name)} 간판을 단다고 보고 계산기로 옮겨요.</p><ol class="rows">${b.miss.map((m) => `<li><a href="${esc(href('home', '', `g=${g.key}&sgg=${m.code}&b=${encodeURIComponent(b.slug)}`))}">${esc(m.name)}</a><span>${esc(g.word)} ${num(m.total)}곳 · ${esc(b.name)} 0곳</span></li>`).join('')}</ol></section>
<section><h2>매장이 있는 곳</h2><ol class="rows">${sido.slice(0, 12).map(([k, n]) => `<li>${esc(k)}<span>${num(n)}곳</span></li>`).join('')}</ol></section></div>
<p class="next"><a class="cta ghost" href="${esc(href('g', g.key))}">${esc(g.word)} AI 순위 전체</a> <a class="cta ghost" href="${esc(href('open', g.key))}">${esc(g.word)} 좋은 자리</a></p>
</main>`;
}

// ===== 더 읽을거리: 이번 주 변동, AI가 모르는 큰 브랜드, AI가 받은 질문, 두 동네 비교 =====
const MODEL = (id) => (/claude/.test(id) ? 'Claude' : /gemini/.test(id) ? 'Gemini' : /gpt/.test(id) ? 'ChatGPT' : /google-ai/.test(id) ? '구글 AI 개요' : /naver-ai-mode/.test(id) ? '네이버 AI 모드' : /naver/.test(id) ? '네이버 AI 브리핑' : id);
// 목차: 모든 화면을 쓰임새별로 묶는다 (첫 화면과 각 화면 아래)
const TOC = [
  ['내 가게·우리 동네', [['list', '시·군·구 표로 고르기', '시·도·업종별로 줄 세우기'], ['check', 'AI 진단', '우리 동네에서 AI가 꼽는 가게'], ['compare', '두 동네 비교', '창업·이사 전에 나란히'], ['open', '창업 빈자리', 'AI 추천 매장이 먼 동네'], ['local', '지역으로 물으면', 'AI가 부르는 동네 가게']]],
  ['이번 주 AI', [['week', '이번 주 AI 순위 변동', '새로 생긴 사막 동네'], ['trend', '주간 기록', '사막 동네 수의 변화'], ['q', 'AI가 실제로 받은 질문', '질문마다 나온 브랜드'], ['quiz', 'AI 추천 퀴즈', 'AI 1위 맞히기']]],
  ['브랜드', [['gap', 'AI가 모르는 큰 브랜드', '매장은 많은데 AI엔 없음'], ['vs', '브랜드 대결', 'AI 순위와 매장 지역']]],
  ['지역·사람', [['age', '나이대별 사막', '청년 동네와 어르신 동네'], ['sido', '우리 시·도 순위', '1만 명당 AI 추천 매장'], ['about', '계산 방법', '데이터와 기준']]],
];
export const moreLinks = (href, here = '') => { let n = 0; return `<div class="toc" role="navigation" aria-label="목차">${TOC.map(([h, xs]) => `<div class="tg"><h3>${h}</h3><ol>${xs.map(([k, t, sub]) => { n++; const u = k === 'find' || k === 'all' ? `${href('home')}#${k}` : href(k); return `<li${k === here ? ' aria-current="page"' : ''}><a href="${esc(u)}"><span class="tn">${String(n).padStart(2, '0')}</span><b>${t}</b><small>${sub}</small></a></li>`; }).join('')}</ol></div>`).join('')}</div>`; };

export function weekPage(d, href) {
  const G = d.groups, big = [...G].sort((a, b) => b.change.newDesert - a.change.newDesert)[0];
  const ins = G.reduce((a, g) => a + g.change.in.length, 0), news = G.reduce((a, g) => a + g.change.newDesert, 0), gone = G.reduce((a, g) => a + g.change.goneDesert, 0);
  const row = (b, g, t) => `<li><a href="${esc(b.stores ? href('b', b.slug) : gEntity(b.slug))}">${esc(b.name)}</a><span>${esc(g.word)} · ${t} · 매장 ${num(b.stores)}곳</span></li>`;
  return `<main class="week">
${stale(d)}
<p class="eye">이번 주 AI 순위 변동 · ${esc(weekText(d.week))} (지난주 ${esc(weekText(G[0].prevWeek))})</p>
<h1>AI 순위가 바뀌면<br>사막 지도도 <em>바뀌어요</em></h1>
<p class="lead">같은 가게라도 AI가 꼽는 1~${d.top}위가 바뀌면 "AI 추천 매장이 있는 동네"가 달라져요.</p>
${tiles([[num(ins), '1~10위에 새로 든 브랜드'], [num(news), '새로 생긴 사막 동네'], [num(gone), '사라진 사막 동네']])}
${big && big.change.newDesert ? `<p class="callout"><b>${esc(big.name)}</b>: ${big.change.out.length ? `${big.change.out.slice(0, -1).map((b) => `${esc(b.name)}, `).join('')}${esc(josa(big.change.out.at(-1).name, '이', '가'))} 1~${d.top}위에서 빠지면서` : '순위가 바뀌면서'} AI 추천 매장이 하나도 없는 동네가 <b>${num(big.change.newDesert)}곳</b> 새로 생겼어요.</p>` : ''}
<div class="wkgrid">${G.map((g) => { const c = g.change; if (!c.in.length && !c.out.length && !c.up.length && !c.down.length) return ''; return `<section class="wk"><h2>${esc(g.name)}</h2>
${c.newDesert || c.goneDesert ? `<p class="tag-row">${c.newDesert ? `<span class="tag">사막 +${num(c.newDesert)}동</span>` : ''}${c.goneDesert ? `<span class="tag ok">사막 −${num(c.goneDesert)}동</span>` : ''}</p>` : ''}
<ul class="rows plain">${c.in.map((b) => row(b, g, `<b>새로 1~${d.top}위</b> (${b.prev}위 → ${b.gRank}위)`)).join('')}${c.out.map((b) => row(b, g, `<b>1~${d.top}위에서 빠짐</b> (${b.prev}위 → ${b.gRank}위)`)).join('')}${c.up.map((b) => row(b, g, `${b.prev}위 → ${b.gRank}위 ▲${b.prev - b.gRank}`)).join('')}${c.down.map((b) => row(b, g, `${b.prev}위 → ${b.gRank}위 ▼${b.gRank - b.prev}`)).join('')}</ul></section>`; }).join('')}</div>
</main>`;
}

export function gapPage(d, href) {
  const quiet = d.groups.flatMap((g) => g.quiet.map((b) => ({ ...b, g }))).sort((a, b) => b.stores - a.stores).slice(0, 15);
  const unknown = d.groups.flatMap((g) => g.unknown.map((u) => ({ ...u, g }))).sort((a, b) => b.stores - a.stores).slice(0, 15);
  const ghost = d.groups.flatMap((g) => g.brands.slice(0, d.top).filter((b) => b.stores < 10).map((b) => ({ ...b, g }))).sort((a, b) => a.rank - b.rank).slice(0, 15);
  const max = Math.max(1, ...quiet.map((b) => b.stores), ...unknown.map((u) => u.stores));
  const sb = (n) => `<span class="sb" aria-hidden="true"><i style="width:${n / max * 100}%"></i></span>`;
  return `<main class="gap">
${stale(d)}
<p class="eye">AI가 모르는 큰 브랜드 · ${esc(weekText(d.week))}</p>
<h1>매장은 많은데<br>AI 답변엔 <em>없는</em> 곳</h1>
<p class="lead">AI가 꼽는 순위와 실제 간판 수를 맞대 봤어요. 손님이 AI에게 물으면 동네에 가장 흔한 가게가 빠질 수 있어요.</p>
${quiet[0] ? tiles([[num(quiet[0].stores), `${esc(quiet[0].name)} 매장`], [`${quiet[0].gRank}위`, `AI ${esc(quiet[0].g.word)} 순위`], [num(unknown.length ? unknown[0].stores : 0), `${esc(unknown[0]?.word ?? '')} 간판 (AI 100위 밖)`]]) : ''}
<section><h2>1. 매장은 많은데 AI 1~${d.top}위 밖</h2><p class="sub">GenRank.com 순위엔 있지만 AI 답변 앞쪽엔 잘 안 나와요.</p>
<ol class="lb">${quiet.map((b) => `<li><span class="nm"><a href="${esc(gEntity(b.slug))}" rel="noopener">${esc(b.name)}</a><small>${esc(b.g.word)} · AI ${b.gRank}위</small></span><span class="n">${num(b.stores)}곳</span>${sb(b.stores)}</li>`).join('')}</ol></section>
<section><h2>2. 간판은 많은데 AI 순위 100위 안에 없는 이름</h2><p class="sub">상가정보에서 같은 이름으로 시작하는 가게 수예요. 체인이거나 흔한 상호예요.</p>
<ol class="lb">${unknown.map((u) => `<li><span class="nm">${esc(u.word)}<small>${esc(u.g.word)}</small></span><span class="n">${num(u.stores)}곳</span>${sb(u.stores)}</li>`).join('')}</ol></section>
<section><h2>3. 반대로, AI는 꼽는데 매장이 거의 없는 곳</h2><p class="sub">AI 1~${d.top}위인데 상가정보 매장이 10곳 미만이에요. AI가 추천해도 대부분의 동네에선 갈 수 없어요.</p>
<ul class="chips">${ghost.map((b) => `<li class="chip"><a href="${esc(gEntity(b.slug))}" rel="noopener">${esc(b.name)}</a> <small>${esc(b.g.word)} ${b.rank}위 · ${num(b.stores)}곳</small></li>`).join('')}</ul></section>
<p class="note">이름이 다르게 등록된 매장(예: 영문·지점명만)은 빠질 수 있어요. <a href="${esc(href('about'))}">계산 방법</a></p>
</main>`;
}

export function qIndex(d, href) {
  const G = d.groups.filter((g) => g.questions?.length);
  return `<main class="qs">
${stale(d)}
<p class="eye">AI가 실제로 받은 질문 · ${esc(weekText(d.week))}</p>
<h1>손님이 이렇게 물으면<br>AI는 <em>누구</em>를 말할까요</h1>
<p class="lead">GenRank.com이 AI 6곳(ChatGPT·Claude·Gemini·구글·네이버 등)에 매주 던지는 실제 질문과, 4주 동안 브랜드가 답에 나온 비율이에요.</p>
<ol class="olist">${G.map((g) => `<li><a href="${esc(href('q', g.key))}"><span class="on"><b>${esc(g.name)}</b><span>"${esc(g.questions[0].text)}" 외 ${g.questions.length - 1}개</span></span><span class="km"><b>${g.questions.length}</b>질문</span></a></li>`).join('')}</ol>
${grAll(d, d.groups, true)}</main>`;
}
export function qPage(d, g, href) {
  return `<main class="qs">
${stale(d)}
<p class="eye">AI가 받은 질문 · ${esc(g.name)} · ${esc(weekText(d.week))}</p>
<h1>${esc(g.word)}를 물으면<br>AI가 <em>먼저</em> 말하는 곳</h1>
<p class="lead">막대 = 최근 4주 그 질문의 AI 답변에 이름이 나온 비율. 동네 가게 이름은 거의 나오지 않아요.</p>
${g.questions.map((Q) => { const top = Q.brands[0]; return `<section class="qcard"><h2>"${esc(Q.text)}"</h2>
<ol class="lb">${Q.brands.map((b) => `<li><span class="nm">${esc(b.name)}<small>AI ${esc(g.word)} ${b.rank}위</small></span><span class="n">${pct(b.rate, 0)}</span><span class="sb" aria-hidden="true"><i style="width:${b.rate * 100}%"></i></span></li>`).join('')}</ol>
${top?.models?.length ? `<p class="models"><b>${esc(top.name)}</b>를 말한 AI: ${top.models.map(([m, t, n]) => `<span class="${n ? 'on' : 'off'}">${esc(MODEL(m))} ${n}/${t}</span>`).join('')}</p>` : ''}
<p class="sm">${ext(gQuestion(Q.slug), 'GenRank.com에서 이 질문의 AI 답변 보기')}</p></section>`; }).join('')}
<p class="next"><a class="cta" href="${esc(href('check', '', `g=${g.key}`))}">우리 동네 ${esc(g.word)} 진단</a><a class="cta ghost" href="${esc(href('q'))}">다른 업종 질문</a></p>
</main>`;
}

export function comparePage(d, href) {
  return `<main class="compare">
<p class="eye">두 동네 비교 · ${esc(weekText(d.week))}</p>
<h1>두 동네를<br><em>나란히</em> 보기</h1>
<p class="lead">창업할 곳, 이사 갈 곳을 고를 때. 업종마다 가게 수, AI 추천 매장, 사막 여부를 나란히 보여 드려요.</p>
<form class="cmpf" novalidate>
<div class="pick"><label for="ca">동네 A</label><input id="ca" name="a" type="search" autocomplete="off" placeholder="예: 역삼1동" data-side="a"><ul class="hits" hidden></ul></div>
<div class="pick"><label for="cb">동네 B</label><input id="cb" name="b" type="search" autocomplete="off" placeholder="예: 송도1동" data-side="b"><ul class="hits" hidden></ul></div>
</form>
<section class="cpick" aria-labelledby="cph"><h2 id="cph">표에서 고르기</h2><p class="sub">시·도와 시·군·구를 고르면 그 안의 동이 표로 나와요. <b>동네 A</b>나 <b>동네 B</b> 칸을 누른 뒤 표에서 동 이름을 누르면 그 칸에 들어가요.</p>
<div class="psel"><label for="ps">시·도</label><select id="ps">${[...new Set([...d.sgg].sort((x, y) => x.code.localeCompare(y.code)).map((x) => x.sido))].map((x) => `<option${x === '서울특별시' ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
<label for="pg">시·군·구</label><select id="pg">${d.sgg.filter((x) => x.sido === '서울특별시').map((x) => `<option value="${x.code}"${x.code === '11680' ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
<label for="pk">업종</label><select id="pk"><option value="">12개 업종 모두</option>${d.groups.map((g) => `<option value="${esc(g.key)}">${esc(g.name)}</option>`).join('')}</select></div>
<p class="pcount" role="status"></p>
<div class="tw ptw"><table class="ptab"><thead><tr><th scope="col">동</th><th scope="col">가게</th><th scope="col">AI 추천 비율</th></tr></thead><tbody></tbody></table></div>
</section>
<p class="try"><span>예시로 보기</span>${(() => { const ds = d.dong; const f = (n) => ds.find((x) => x.name === n); const pairs = [['역삼1동', '송도1동'], ['서교동', '청담동']].map(([a, b]) => [f(a), f(b)]).filter(([a, b]) => a && b); return pairs.map(([a, b]) => `<a class="chip" href="${esc(href('compare', '', `a=${a.code}&b=${b.code}`))}">${esc(a.name)} vs ${esc(b.name)}</a>`).join(''); })()}</p>
<div class="out ckout" aria-live="polite"><noscript><p class="note">자바스크립트가 꺼져 있어요. <a href="${esc(href('list'))}">시·군·구 표</a>에서 동네별 결과를 볼 수 있어요.</p></noscript></div>
${grAll(d)}</main>`;
}
export function compareResult(A, B, groups, top) {
  const side = (x) => `${esc(x.label)}`;
  const rows = groups.filter((g) => A.x.g[g.key]?.total || B.x.g[g.key]?.total).map((g) => {
    const a = A.x.g[g.key] ?? { total: 0, ai: 0 }, b = B.x.g[g.key] ?? { total: 0, ai: 0 };
    const cell = (c) => c.total ? `<td><b>${num(c.ai)}</b><small>/${num(c.total)}</small>${c.total >= 3 && c.ai === 0 ? '<span class="dz">사막</span>' : ''}<span class="sb" aria-hidden="true"><i style="width:${c.ai / c.total * 100}%"></i></span></td>` : '<td class="none">없음</td>';
    return `<tr><th scope="row">${esc(g.name)}</th>${cell(a)}${cell(b)}</tr>`;
  });
  const sum = (X) => groups.reduce((s, g) => [s[0] + (X.x.g[g.key]?.ai ?? 0), s[1] + (X.x.g[g.key]?.total ?? 0), s[2] + ((X.x.g[g.key]?.total ?? 0) >= 3 && !(X.x.g[g.key]?.ai) ? 1 : 0)], [0, 0, 0]);
  const sa = sum(A), sb2 = sum(B);
  return `<div class="res cmpres"><div class="rtop"><p class="eye">두 동네 비교</p><h2>${side(A)} <span>vs</span> ${side(B)}</h2>
<div class="nums two"><p><b>${num(sa[0])}<small>/${num(sa[1])}곳</small></b>A · AI 추천 · 사막 ${sa[2]}업종</p><p><b>${num(sb2[0])}<small>/${num(sb2[1])}곳</small></b>B · AI 추천 · 사막 ${sb2[2]}업종</p></div></div>
<table class="vs"><caption>업종별 AI 추천 매장 / 전체 가게 (AI 1~${top}위)</caption><thead><tr><th scope="col">업종</th><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>${A.x.pop || B.x.pop ? `<tr><th scope="row">주민</th><td><b>${A.x.pop ? num(A.x.pop) : '-'}</b><small>명</small></td><td><b>${B.x.pop ? num(B.x.pop) : '-'}</b><small>명</small></td></tr>` : ''}${rows.join('')}</tbody></table>
<p class="act"><a class="pill" href="#" data-ca>A 진단</a> <a class="pill" href="#" data-cb>B 진단</a></p></div>`;
}

export function agePanel(A, bi, gk, link) {
  const r = (x) => (x[1] ? x[0] / x[1] : 0), L = A.labels[bi], g = A.groups.find((x) => x.key === gk) ?? A.groups[0], me = g.b[bi];
  const rows = [...A.groups].sort((x, y) => r(y.b[bi]) - r(x.b[bi]));
  const wa = (w) => /[가-힣]$/.test(w) && (w.charCodeAt(w.length - 1) - 0xac00) % 28 ? `${w}이` : `${w}가`;
  return `<div class="apan"><p class="abig"><b>${pct(r(me), 0)}</b><span>${esc(L)} ${num(Math.round(me[1] / 1e4))}만 명 중 ${num(Math.round(me[0] / 1e4))}만 명이<br>AI 추천 ${esc(wa(g.word))} 없는 동네에 살아요</span></p>
<div class="acols"><div><h3>${esc(L)} · 업종별 사막 비율</h3><ol class="abars">${rows.map((x) => `<li${x.key === g.key ? ' class="on"' : ''}><span>${esc(x.name)}</span><b>${pct(r(x.b[bi]), 0)}</b><span class="sb" aria-hidden="true"><i style="width:${r(x.b[bi]) * 100}%"></i></span></li>`).join('')}</ol></div>
<div><h3>${esc(wa(L))} 많은데 AI 추천 ${esc(g.word)} 없는 동네</h3><ol class="lb">${me[2].map(([w, code, n, t]) => `<li><span class="nm"><a href="${esc(link(code, g.key))}">${esc(w)}</a><small>${esc(g.word)} ${num(t)}곳 · AI 추천 0곳</small></span><span class="n">${num(n)}명</span></li>`).join('')}</ol></div></div></div>`;
}
export function agePage(d, href) {
  const G = d.groups.filter((g) => g.age && g.bands);
  const r = (x) => (x[1] ? x[0] / x[1] : 0);
  const gym = G.find((g) => g.key === 'gym') ?? G[0];
  const nm = (c) => { const s2 = d.sgg.find((x) => x.code === c.sgg); return `${s2 ? `${s2.name} ` : ''}${c.name}`; };
  const A = { labels: gym.bands.map((b) => b.label), groups: G.map((g) => ({ key: g.key, name: g.name, word: g.word, b: g.bands.map((b) => [b.n[0], b.n[1], b.top.map((c) => [nm(c), c.code, c.n, c.total])]) })) };
  const bi0 = A.labels.indexOf('20대') < 0 ? 0 : A.labels.indexOf('20대');
  const link = (code, k) => href('check', '', `d=${code}&g=${k}`);
  return `<main class="agep">
${stale(d)}
<p class="eye">나이대별 사막 · 주민등록 인구 ${esc(d.pop?.month ?? '')}</p>
<h1>청년 ${pct(r(gym.age.young), 0)}가<br>AI 추천 ${esc(gym.word)} <em>없는</em> 동네에</h1>
<p class="lead">나이대마다 "AI 추천 사막" 동네에 사는 사람의 비율이에요. 아래에서 나이대와 업종을 골라 보세요.</p>
${tiles([[pct(r(gym.age.young), 0), `20~39세 · ${esc(gym.word)} 사막`], [pct(r(gym.age.old), 0), `65세 이상 · ${esc(gym.word)} 사막`], [`${man(gym.age.young[0])}명`, '사막에 사는 청년']])}
<section class="apick" aria-labelledby="aph"><h2 id="aph">나이대 골라 보기</h2>
<div class="lsido" role="group" aria-label="나이대">${A.labels.map((l, i) => `<button type="button" class="chip${i === bi0 ? ' on' : ''}" data-b="${i}" aria-pressed="${i === bi0}">${esc(l)}</button>`).join('')}</div>
<label for="ak">업종</label><select id="ak">${G.map((g) => `<option value="${esc(g.key)}"${g === gym ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
<div class="aout" aria-live="polite">${agePanel(A, bi0, gym.key, link)}</div>
<script type="application/json" id="agedata">${JSON.stringify(A).replace(/</g, '\\u003c')}</script>
</section>
<div class="tw"><table class="vs agt"><caption>업종 × 나이대: 그 나이대 중 AI 추천 사막 동네에 사는 비율</caption><thead><tr><th scope="col">업종</th>${A.labels.map((l) => `<th scope="col">${esc(l)}</th>`).join('')}</tr></thead><tbody>
${G.map((g) => `<tr><th scope="row"><a href="${esc(href('g', g.key))}">${esc(g.name)}</a></th>${g.bands.map((b) => `<td>${pct(r(b.n), 0)}</td>`).join('')}</tr>`).join('')}
</tbody></table></div>
<p class="note">나이별 인구: ${ext(d.pop?.url ?? '#', '행정안전부 행정동 성별·연령별 주민등록 인구')}. 사막 = 그 업종 가게가 ${d.min}곳 이상인데 AI 1~${d.top}위 매장은 0곳인 동네.</p>
${grAll(d)}</main>`;
}

// ===== 시·도 순위 =====
// 시·군·구 표: 시·도·업종으로 거르고, 이름으로 찾고, 칸을 눌러 줄 세우기 (자바스크립트 없으면 전체 표 그대로)
export function listPage(d, href) {
  const short = (n) => n.replace(/특별자치시|특별자치도|특별시|광역시|통합특별시/, '').replace(/^(경상|전라|충청)(남|북)도$/, (m, a, b) => ({ 경상: '경', 전라: '전', 충청: '충' }[a] + b)).replace(/도$/, '');
  const sidos = [...new Set([...d.sgg].sort((a, b) => a.code.localeCompare(b.code)).map((x) => x.sido))];
  const G = d.groups, des = {};
  for (const x of d.dong) for (const g of G) if (x.g?.[g.key]?.desert) { const k = `${x.sgg}|${g.key}`; des[k] = (des[k] ?? 0) + 1; }
  const sum = (s) => G.reduce((a, g) => { const c = s.g[g.key]; if (c) { a[0] += c.total; a[1] += c.ai; a[2] += des[`${s.code}|${g.key}`] ?? 0; } return a; }, [0, 0, 0]);
  const row = (s) => { const [t, a, z] = sum(s), by = Object.fromEntries(G.map((g) => { const c = s.g[g.key]; return [g.key, [c?.total ?? 0, c?.ai ?? 0, des[`${s.code}|${g.key}`] ?? 0]]; })); const sh = t ? a / t : 0;
    return `<tr data-sido="${esc(s.sido)}" data-name="${esc(s.name)}" data-g='${esc(JSON.stringify(by))}'><th scope="row"><a href="${esc(href('r', s.code))}">${esc(s.name)}</a><small>${esc(short(s.sido))}</small></th><td class="c-t">${num(t)}</td><td class="c-p"><b>${pct(sh)}</b><small>${num(a)}곳</small><span class="mb" aria-hidden="true"><i style="width:${Math.min(100, sh * 400)}%"></i></span></td><td class="c-z">${num(z)}</td></tr>`; };
  return `<main class="listp">
${stale(d)}
<p class="eye">시·군·구 표 · ${esc(weekText(d.week))}</p>
<h1>우리 지역,<br>표에서 <em>골라</em> 보세요</h1>
<p class="lead">전국 ${num(d.sgg.length)}개 시·군·구를 한 표에 모았어요. 시·도와 업종을 고르고, 칸 제목을 누르면 순서가 바뀌어요. 이름을 누르면 그 지역 화면이 열려요.</p>
<form class="lf" onsubmit="return false">
<label for="lq">이름으로 찾기</label><input id="lq" type="search" autocomplete="off" placeholder="예: 강남, 청송">
<label for="lg">업종</label><select id="lg"><option value="">12개 업종 모두</option>${G.map((g) => `<option value="${esc(g.key)}">${esc(g.name)}</option>`).join('')}</select>
</form>
<div class="lsido" role="group" aria-label="시·도 고르기"><button type="button" class="chip on" data-s="" aria-pressed="true">전체</button>${sidos.map((s) => `<button type="button" class="chip" data-s="${esc(s)}" aria-pressed="false">${esc(short(s))}</button>`).join('')}</div>
<p class="lcount" role="status">${num(d.sgg.length)}곳</p>
<div class="tw"><table class="ltab"><thead><tr><th scope="col"><button type="button" data-k="name">시·군·구</button></th><th scope="col"><button type="button" data-k="t">가게</button></th><th scope="col"><button type="button" data-k="p">AI 추천 비율</button></th><th scope="col"><button type="button" data-k="z">사막 동네</button></th></tr></thead>
<tbody>${d.sgg.map(row).join('')}</tbody></table></div>
<p class="note">가게 = 상가정보에 그 업종으로 등록된 곳. AI 추천 비율 = 그중 AI 1~${d.top}위 브랜드 매장. 사막 동네 = 그 업종 가게가 ${d.min}곳 이상인데 AI 추천 매장이 0곳인 동(업종마다 셈).</p>
${grAll(d)}</main>`;
}

export function sidoPage(d, href) {
  const S = d.sido ?? [], max = Math.max(...S.map((s2) => s2.per10k), 1), nat = S.reduce((a, s2) => a + s2.ai, 0) / S.reduce((a, s2) => a + s2.pop, 0) * 1e4;
  const short = (n) => n.replace(/특별자치시|특별자치도|특별시|광역시|통합특별시/, '').replace(/^(경상|전라|충청)(남|북)도$/, (m, a, b) => ({ 경상: '경', 전라: '전', 충청: '충' }[a] + b)).replace(/도$/, '') || n;
  return `<main class="sidop">
${stale(d)}
<p class="eye">우리 시·도 순위 · ${esc(weekText(d.week))}</p>
<h1>주민 1만 명당<br>AI 추천 매장, <em>우리 지역</em>은?</h1>
<p class="lead">12개 업종의 AI 1~${d.top}위 브랜드 매장 수를 주민등록 인구로 나눴어요. 숫자가 작을수록 AI가 추천해도 가까이 갈 곳이 적어요.</p>
${S.length ? tiles([[esc(short(S[0].name)), `1위 · 1만 명당 ${S[0].per10k}곳`], [esc(short(S.at(-1).name)), `${S.length}위 · ${S.at(-1).per10k}곳`], [nat.toFixed(2), '전국 평균']]) : ''}
<ol class="lb sido">${S.map((s2) => `<li><span class="nm">${esc(s2.name)}<small>주민 ${man(s2.pop)}명 · AI 추천 매장 ${num(s2.ai)}곳</small></span><span class="n">${s2.per10k}곳</span><span class="sb" aria-hidden="true"><i style="width:${s2.per10k / max * 100}%"></i></span></li>`).join('')}</ol>
<div class="tw"><table class="vs sg"><caption>업종별 1만 명당 AI 추천 매장(곳)<span class="swipe"> · 옆으로 밀어 보기</span></caption><thead><tr><th scope="col">시·도</th>${d.groups.map((g) => `<th scope="col">${esc(g.word)}</th>`).join('')}</tr></thead><tbody>
${S.map((s2) => `<tr><th scope="row">${esc(short(s2.name))}</th>${d.groups.map((g) => `<td>${s2.g[g.key] ? (s2.g[g.key].ai / s2.pop * 1e4).toFixed(2) : '-'}</td>`).join('')}</tr>`).join('')}
</tbody></table></div>
${grAll(d)}</main>`;
}

// ===== 주간 기록 =====
export function trendPage(d, href) {
  const H = d.history ?? [];
  const W = 280, Hh = 120, P = 28;
  const chart = (g) => {
    const ys = H.map((h) => h.g[g.key]?.deserts ?? null), ok = ys.filter((y) => y != null);
    if (!ok.length) return '';
    const lo = Math.min(...ok) * 0.95, hi = Math.max(...ok) * 1.05 || 1;
    const X = (i) => (H.length < 2 ? W / 2 : P + (i * (W - 2 * P)) / (H.length - 1)), Y = (y) => Hh - 24 - ((y - lo) / (hi - lo || 1)) * (Hh - 48);
    const pts = ys.map((y, i) => (y == null ? null : [X(i), Y(y), y, H[i].week])).filter(Boolean);
    const last = pts.at(-1), first = pts[0], diff = last[2] - first[2];
    return `<figure class="tr"><figcaption><b>${esc(g.name)}</b><span>${diff ? `${diff > 0 ? '+' : '−'}${num(Math.abs(diff))}동` : '변화 없음'}</span></figcaption>
<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(g.name)} 사막 동네 수: ${pts.map((p) => `${p[3]} ${p[2]}곳`).join(', ')}"><line x1="0" x2="${W}" y1="${Hh - 12}" y2="${Hh - 12}" stroke="#dfe2e6"/>
<polyline points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="#111418" stroke-width="2" stroke-linejoin="round"/>
${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5" fill="#111418" stroke="#fff" stroke-width="2"><title>${esc(p[3])} 주: 사막 ${num(p[2])}동</title></circle>${i === 0 || i === pts.length - 1 ? `<text x="${p[0].toFixed(1)}" y="${(p[1] - 10).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#111418">${num(p[2])}</text>` : ''}`).join('')}
<text x="${first[0]}" y="${Hh - 0}" text-anchor="middle" font-size="11" fill="#5b6068">${esc(first[3].slice(5).replace('-', '/'))}</text>${pts.length > 1 ? `<text x="${last[0]}" y="${Hh}" text-anchor="middle" font-size="11" fill="#5b6068">${esc(last[3].slice(5).replace('-', '/'))}</text>` : ''}</svg></figure>`;
  };
  return `<main class="trend">
${stale(d)}
<p class="eye">주간 기록 · ${H.length}주</p>
<h1>AI 추천 사막은<br>매주 <em>움직여요</em></h1>
<p class="lead">GenRank.com이 매주 AI 답변을 다시 재면 1~${d.top}위가 바뀌고, 그만큼 사막 동네 수도 바뀌어요. 매주 월요일 자동으로 한 점씩 늘어나요.</p>
<div class="trs">${d.groups.map(chart).join('')}</div>
<div class="tw"><table class="vs"><caption>업종별 사막 동네 수 (주 시작일)</caption><thead><tr><th scope="col">업종</th>${H.map((h) => `<th scope="col">${esc(h.week.slice(5).replace('-', '/'))}</th>`).join('')}</tr></thead><tbody>${d.groups.map((g) => `<tr><th scope="row">${esc(g.name)}</th>${H.map((h) => `<td>${h.g[g.key] ? num(h.g[g.key].deserts) : '-'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="note">첫 주는 이번 주 상가 자료에 지난주 GenRank 순위를 대어 다시 센 값이에요.</p>
${grAll(d)}</main>`;
}

// ===== 브랜드 대결 (화면에서 고름) =====
export function vsPage(d, href) {
  const bs = d.groups.flatMap((g) => g.brands.filter((b) => b.stores > 0).map((b) => ({ ...b, g }))).filter((b, i, a) => a.findIndex((x) => x.slug === b.slug) === i);
  const opt = bs.sort((a, b) => a.g.name.localeCompare(b.g.name) || a.rank - b.rank);
  const sel = (id, v) => `<select id="${id}" name="${id}">${d.groups.map((g) => `<optgroup label="${esc(g.name)}">${opt.filter((b) => b.g.key === g.key).map((b) => `<option value="${esc(b.slug)}"${b.slug === v ? ' selected' : ''}>${esc(b.name)} (AI ${b.rank}위)</option>`).join('')}</optgroup>`).join('')}</select>`;
  return `<main class="vsp">
${stale(d)}
<p class="eye">브랜드 대결 · ${esc(weekText(d.week))}</p>
<h1>AI 순위와 매장,<br>두 브랜드를 <em>맞대기</em></h1>
<p class="lead">AI가 몇 위로 꼽는지, 매장은 몇 곳이고 어느 시·군·구에 겹치는지 나란히 봐요.</p>
<form class="vsf"><div class="pick"><label for="va">브랜드 A</label>${sel('va', '스포애니')}</div><div class="pick"><label for="vb">브랜드 B</label>${sel('vb', '애니타임-피트니스')}</div></form>
<div class="out ckout" aria-live="polite"><noscript><p class="note">자바스크립트가 꺼져 있어요. 브랜드마다 <a href="${esc(href('open'))}">브랜드 화면</a>을 볼 수 있어요.</p></noscript></div>
${grAll(d)}</main>`;
}
export function vsResult(A, B, sggName, top) {
  const codes = new Set([...Object.keys(A.sgg), ...Object.keys(B.sgg)]);
  const both = [...codes].filter((c) => A.sgg[c] && B.sgg[c]), onlyA = [...codes].filter((c) => A.sgg[c] && !B.sgg[c]), onlyB = [...codes].filter((c) => !A.sgg[c] && B.sgg[c]);
  const max = Math.max(A.stores, B.stores, 1);
  const row = (k, a, b) => `<tr><th scope="row">${k}</th><td>${a}</td><td>${b}</td></tr>`;
  const sb = (n) => `<span class="sb" aria-hidden="true"><i style="width:${n / max * 100}%"></i></span>`;
  const list = (cs, X) => cs.sort((a, b) => (X.sgg[b] ?? 0) - (X.sgg[a] ?? 0)).slice(0, 8).map((c) => `<li class="chip">${esc(sggName[c] ?? c)} <small>${num(X.sgg[c])}</small></li>`).join('');
  return `<div class="res cmpres"><div class="rtop"><p class="eye">브랜드 대결</p><h2>${esc(A.name)} <span>vs</span> ${esc(B.name)}</h2>
<div class="nums two"><p><b>${A.rank}위</b>A · AI ${esc(A.word)} 순위${A.rank <= top ? '' : ` (1~${top}위 밖)`}</p><p><b>${B.rank}위</b>B · AI ${esc(B.word)} 순위${B.rank <= top ? '' : ` (1~${top}위 밖)`}</p></div></div>
<table class="vs"><thead><tr><th scope="col"></th><th scope="col">A ${esc(A.name)}</th><th scope="col">B ${esc(B.name)}</th></tr></thead><tbody>
${row('매장', `<b>${num(A.stores)}</b><small>곳</small>${sb(A.stores)}`, `<b>${num(B.stores)}</b><small>곳</small>${sb(B.stores)}`)}
${row('시·군·구', `<b>${num(Object.keys(A.sgg).length)}</b><small>곳</small>`, `<b>${num(Object.keys(B.sgg).length)}</b><small>곳</small>`)}
${row('AI 답변 언급률', A.inc != null ? `<b>${pct(A.inc, 0)}</b>` : '-', B.inc != null ? `<b>${pct(B.inc, 0)}</b>` : '-')}
</tbody></table>
<div class="vsx"><p><b>둘 다 있는 시·군·구 ${num(both.length)}곳</b> · A만 ${num(onlyA.length)}곳 · B만 ${num(onlyB.length)}곳</p>
${both.length ? `<h3>둘 다 있는 곳 (매장 많은 순)</h3><ul class="chips">${both.sort((a, b) => (A.sgg[b] + B.sgg[b]) - (A.sgg[a] + B.sgg[a])).slice(0, 8).map((c) => `<li class="chip">${esc(sggName[c] ?? c)} <small>A ${num(A.sgg[c])} · B ${num(B.sgg[c])}</small></li>`).join('')}</ul>` : ''}
${onlyA.length ? `<h3>A만 있는 곳 (매장 많은 순)</h3><ul class="chips">${list(onlyA, A)}</ul>` : ''}
${onlyB.length ? `<h3>B만 있는 곳 (매장 많은 순)</h3><ul class="chips">${list(onlyB, B)}</ul>` : ''}</div>
<p class="act"><a class="pill" href="#" data-ba>A 브랜드 화면</a> <a class="pill" href="#" data-bb>B 브랜드 화면</a></p></div>`;
}

// ===== AI 추천 퀴즈: 이번 주 데이터로 문제를 만든다 =====
export function quizData(d) {
  let seed = [...d.week].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const shuf = (a) => a.map((x) => [rnd(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const Q = [];
  for (const g of shuf(d.groups.filter((g) => g.brands.length >= 4)).slice(0, 4)) {
    const a = g.brands[0], wrong = shuf(g.brands.slice(1).filter((b) => b.stores > 0 || b.rank <= 10)).slice(0, 3);
    Q.push({ q: `손님이 AI에게 "${g.ask}"라고 물으면, AI가 가장 먼저 꼽는 ${g.word}는?`, opts: shuf([a, ...wrong]).map((b) => b.name), a: a.name, why: `${a.name}: AI ${g.word} 1위 · 전국 매장 ${a.stores.toLocaleString('ko-KR')}곳` });
  }
  for (const g of shuf(d.groups.filter((g) => g.quiet?.length && g.brands[0].stores)).slice(0, 2)) {
    const a = g.brands[0], b = g.quiet[0], more = a.stores >= b.stores ? a : b;
    Q.push({ q: `매장이 더 많은 곳은? (AI ${g.word} 순위 ${a.gRank}위 vs ${b.gRank}위)`, opts: shuf([a.name, b.name]), a: more.name, why: `${a.name} ${a.stores.toLocaleString('ko-KR')}곳, ${b.name} ${b.stores.toLocaleString('ko-KR')}곳. AI 순위와 매장 수는 따로 놀아요.` });
  }
  const gym = d.groups.find((g) => g.key === 'gym');
  if (gym?.allPop) { const v = Math.round(gym.desertPop / gym.allPop * 10) * 10; Q.push({ q: `국민 중 AI 추천 ${gym.word}가 없는 "사막" 동네에 사는 사람은 몇 %쯤일까요?`, opts: [20, 40, 60, 80].map((x) => `${x}%`), a: `${[20, 40, 60, 80].reduce((p, x) => (Math.abs(x - v) < Math.abs(p - v) ? x : p))}%`, why: `${Math.round(gym.desertPop / 1e4).toLocaleString('ko-KR')}만 명, 약 ${Math.round(gym.desertPop / gym.allPop * 100)}%예요.` }); }
  if (d.sido?.length > 2) { const [a, b] = [d.sido[0], d.sido.at(-1)]; const o = shuf([a, b]); Q.push({ q: `주민 1만 명당 AI 추천 매장이 더 많은 곳은?`, opts: o.map((x) => x.name), a: a.name, why: `${a.name} ${a.per10k}곳, ${b.name} ${b.per10k}곳 (12개 업종)` }); }
  return Q;
}
export function quizPage(d, href) {
  const Q = quizData(d);
  return `<main class="quiz">
<p class="eye">AI 추천 퀴즈 · ${esc(weekText(d.week))} 문제</p>
<h1>AI가 1위로 꼽는 곳,<br><em>맞혀</em> 보세요</h1>
<p class="lead">이번 주 GenRank.com AI 순위와 상가정보로 만든 ${Q.length}문제예요. 문제는 매주 바뀌어요.</p>
<ol class="qz">${Q.map((x, i) => `<li class="qi" data-a="${esc(x.a)}"><fieldset><legend><b>${i + 1}.</b> ${esc(x.q)}</legend><div class="qo">${x.opts.map((o) => `<button type="button" class="qb">${esc(o)}</button>`).join('')}</div><p class="why" hidden>${esc(x.why)}</p></fieldset></li>`).join('')}</ol>
<div class="qend" aria-live="polite"></div>
<noscript><p class="note">자바스크립트가 꺼져 있어 정답을 확인할 수 없어요.</p></noscript>
${grAll(d)}</main>`;
}

export function aboutPage(d, href) {
  return `<main class="about">
<p class="eye">계산 방법 · ${esc(weekText(d.week))}</p>
<h1>숫자는 이렇게<br><em>셌어요</em></h1>
<p class="lead">AI 순위(GenRank.com)와 공공데이터 두 가지(상가정보·주민등록 인구)를 동네 단위로 맞대서, "여기에 이 간판으로 가게를 내면 AI가 손님을 몇 명 보내 줄까"를 계산해요.</p>
<ol class="how steps2"><li><b>AI가 추천하는 브랜드</b>${ext(`${GEN}/ko-kr`, 'GenRank.com')}은 매주 AI 6곳(ChatGPT, Claude, Gemini 등)에 "${esc(d.groups[0].ask)}" 같은 질문을 여러 번 던지고, 답에 나온 브랜드로 분야 순위를 매겨요. 그 순위 1~${d.top}위를 "AI 추천 브랜드"로 봐요. 앱·예약 서비스·운동기구 회사처럼 동네 매장이 아닌 이름은 뺐어요.</li>
<li><b>동네 가게</b>공공데이터포털 소상공인시장진흥공단 상가(상권)정보(${esc(monthText(d.stores.month))})에서 ${d.groups.length}개 업종 ${num(d.groups.reduce((a, g) => a + g.total, 0))}곳을 골랐어요.</li>
<li><b>맞추기</b>띄어쓰기와 기호를 빼고 상호명이 브랜드 이름이나 GenRank.com 별칭(예: "작심 스터디카페")으로 시작하면 그 브랜드 매장으로 셉니다.</li>
<li><b>주민 수</b>공공데이터포털 행정안전부 행정동별 주민등록 인구(${d.pop ? esc(d.pop.month) : ''})를 행정동 코드로 이어 "사막 동네에 사는 사람"과 1만 명당 AI 추천 매장을 셌어요.</li>
<li><b>AI 추천 사막</b>그 업종 가게가 ${d.min}곳 이상 있는데 AI 추천 브랜드 매장은 0곳인 행정동이에요.</li><li><b>AI가 손님을 보내는 길</b>동 중심점(그 동 가게 좌표의 평균)에서 가장 가까운 AI 1~${d.top}위 브랜드 매장을 찾아 직선거리를 재요. 그 매장이 다른 동이면 AI가 손님을 동네 밖으로 보낸다고 보고, 주민등록 인구로 몇 명인지 세요. 간판 계산기는 고른 동네에 AI 추천 간판 매장이 하나 생긴다고 보고, 반경 2km 안에서 AI가 보내는 곳이 더 가까워지는 동의 주민을 더해요. 실제 이동 거리와 AI 답은 다를 수 있어요.</li><li><b>가게 자리 계산기</b>고른 자리에 AI 1~${d.top}위 간판 매장이 하나 생긴다고 보고, 반경 3km 안 동 중 그 자리가 지금 AI가 보내는 매장보다 가까워지는 동의 주민등록 인구를 더해요. 거기에 GenRank.com이 잰 "AI 답에 그 간판이 나오는 비율(최근 4주)"을 곱한 값이 "AI가 이 가게로 보내 줄 주민"이에요. AI 순위 밖 이름은 지역 없이 물을 때 AI 답에 나오지 않으므로 0명. 업종별 좋은 자리는 전국 동 중심점마다 같은 계산을 해 큰 순서로, 서로 3km 넘게 떨어진 곳만 골랐어요.</li></ol>
<h2>한계</h2><ul><li>상호명이 브랜드와 다르게 등록된 매장은 빠질 수 있어요.</li><li>AI 순위는 전국 질문 기준이라, 지역을 붙여 물으면 답이 달라질 수 있어요.</li><li>상가정보는 분기마다, AI 순위는 매주 바뀌어요.</li></ul>
<p class="src">${source(d)}</p>${grAll(d)}</main>`;
}

export function meta(kind, d, x) {
  const gym = d.groups.find((g) => g.key === 'gym') ?? d.groups[0];
  switch (kind) {
    case 'tool': { const g = d.groups.find((x) => x.key === 'gym') ?? d.groups[0], sp = g.spots?.[0]; return { title: '여기에 가게를 내면, AI가 손님을 몇 명 보내 줄까? | AI 추천 사막 지도', desc: `자리와 간판을 고르면 AI가 이 가게로 보내 줄 주민 수를 계산해요. 예: ${g.word}은 ${sp ? sp.name : ''}에 AI 추천 간판을 달면 반경 3km 주민 ${sp ? Math.round(sp.pop / 1e4) : 0}만 명의 길이 바뀌어요. GenRank.com AI 순위 × 상가정보 × 주민등록 인구.` }; }
    case 'gi': return { title: '업종별 좋은 자리: AI가 손님을 가장 많이 보내 줄 동네 | AI 추천 사막 지도', desc: '12개 업종마다 AI 추천 간판으로 가게를 냈을 때 AI가 보내는 곳이 바뀌는 주민이 가장 많은 동네.' };
    case 'spot': return { title: `${x.name} 가게 내기 좋은 자리: AI가 손님을 가장 많이 보내 줄 동네 | AI 추천 사막 지도`, desc: `${x.word} 1위 자리 ${x.spots?.[0]?.name ?? ''}: 반경 3km 주민 ${x.spots?.[0]?.pop ?? 0}명. AI가 부르는 ${x.word} 간판 1~10위와 답에 나오는 비율, 지금 AI가 손님을 보내는 길.` };
    case 'home': return { title: 'AI 추천 사막 지도: 손님이 AI에게 물으면 우리 동네 손님은 어디로 갈까', desc: `업종과 위치만 고르면 AI가 이 동네 손님을 보내는 가게와 거리, 간판을 바꾸면 달라지는 길을 계산해요. ${josa(gym.word, '이', '가')} 있는 동네 주민 ${pct(gym.outPop / (gym.livePop || 1), 0)}를 AI는 동네 밖으로 보내요. 카페·헬스장·미용실 등 ${d.groups.length}개 업종, 동네 ${num(d.dong.length)}곳을 GenRank.com AI 순위와 공공 상가정보로 비교한 지도.` };
    case 'g': return { title: `${x.name}: AI가 추천하는 곳은 전국의 ${pct(x.share)} | AI 추천 사막 지도`, desc: `AI에게 "${x.ask}"라고 물으면 나오는 1~${d.top}위 매장은 ${num(x.total)}곳 중 ${num(x.ai)}곳. ${x.word}가 있는 동네 ${num(x.dongs)}곳 중 ${num(x.deserts)}곳은 AI 추천 사막.` };
    case 'r': { const t = d.groups.filter((g) => x.g[g.key]?.total), ai = t.reduce((a, g) => a + x.g[g.key].ai, 0), tot = t.reduce((a, g) => a + x.g[g.key].total, 0); return { title: `${x.sido} ${x.name} AI 추천 사막: 가게 ${num(tot)}곳 중 AI 추천 ${num(ai)}곳 | AI 추천 사막 지도`, desc: `${x.sido} ${x.name}의 카페·헬스장·미용실 등 ${t.length}개 업종 ${num(tot)}곳을 동네별로: AI 추천 브랜드 매장 ${num(ai)}곳(${pct(tot ? ai / tot : 0)})과 AI 추천이 없는 동네.` }; }
    case 'open': return x ? { title: `${x.name} 창업 빈자리: 수요는 많은데 AI 추천 매장이 먼 동네 | AI 추천 사막 지도`, desc: `${x.word}는 많은데 AI가 꼽는 1~${d.top}위 매장은 2km 넘게 떨어진 동네 순위. 1위 ${x.open[0]?.name ?? ''}: ${x.word} ${x.open[0]?.total ?? 0}곳, 가장 가까운 AI 추천 매장 ${x.open[0]?.near ?? '?'}km.` } : { title: '창업 빈자리: AI가 손님을 보낼 곳이 없는 동네 | AI 추천 사막 지도', desc: '업종마다 가게 수요는 많은데 AI 추천 브랜드 매장은 멀리 있는 동네. GenRank.com AI 순위와 공공 상가정보로 계산.' };
    case 'b': return { title: `${x.b.name}: AI ${x.g.word} ${x.b.rank}위, 매장 없는 지역 ${x.b.bigN - x.b.bigHas}곳 | AI 추천 사막 지도`, desc: `AI가 ${x.g.word} ${x.b.rank}위로 꼽는 ${x.b.name}의 전국 매장 ${num(x.b.stores)}곳과, ${x.g.word}가 많은데 매장이 없는 시·군·구(놓치는 손님).` };
    case 'age': return { title: '나이대별 AI 추천 사막: 청년 동네와 어르신 동네 | AI 추천 사막 지도', desc: '행정안전부 연령별 주민등록 인구로 본, 20~39세와 65세 이상 중 AI 추천 매장이 없는 동네에 사는 비율.' };
    case 'sido': return { title: '시·도 순위: 주민 1만 명당 AI 추천 매장 | AI 추천 사막 지도', desc: '17개 시·도를 주민 1만 명당 AI 1~10위 브랜드 매장 수로 줄 세웠어요. 업종별 표 포함.' };
    case 'trend': return { title: '주간 기록: AI 추천 사막 동네 수의 변화 | AI 추천 사막 지도', desc: '매주 GenRank.com AI 순위가 바뀔 때마다 업종별 AI 추천 사막 동네 수가 어떻게 변하는지.' };
    case 'local': { const T = d.local?.total ?? { none: 0, dongs: 1, named: 0, local: 0 }; return { title: '지역으로 물으면 AI가 부르는 동네 가게 | AI 추천 사막 지도', desc: `"진주 미용실 추천해 줘"처럼 도시를 넣어 물은 GenRank.com 지역 답변 ${T.named}곳을 상가정보와 맞췄어요. 가게가 있어도 AI 답에 하나도 안 나오는 동네 ${Math.round(T.none / (T.dongs || 1) * 100)}%.` }; }
    case 'localr': return { title: `${x.level === 'sido' ? sidoShort(x.name) : `${sidoShort(x.sido)} ${x.name}`}에서 AI에게 물으면 부르는 가게 | AI 추천 사막 지도`, desc: `${sidoShort(x.sido)} ${x.level === 'sido' ? '전체' : x.name} ${Object.keys(x.q).length}개 업종: AI 6곳이 이름을 부른 가게와 위치, AI 답에 가게가 하나도 안 나온 동네. 출처 GenRank.com 지역 지수.` };
    case 'vs': return { title: '브랜드 대결: AI 순위와 매장 지역 비교 | AI 추천 사막 지도', desc: '두 브랜드의 AI 순위, 매장 수, 겹치는 시·군·구와 한쪽에만 있는 시·군·구.' };
    case 'list': return { title: '시·군·구 표: 우리 지역 AI 추천 가게와 사막 동네 | AI 추천 사막 지도', desc: `전국 ${d.sgg.length}개 시·군·구를 시·도·업종별로 골라 보는 표. 가게 수, AI 추천 비율, AI 추천 사막 동네 수를 줄 세워 볼 수 있어요.` };
    case 'quiz': return { title: 'AI 추천 퀴즈: AI가 1위로 꼽는 곳 맞히기 | AI 추천 사막 지도', desc: '이번 주 GenRank.com AI 순위와 상가정보로 만든 퀴즈. 매주 문제가 바뀌어요.' };
    case 'week': return { title: `이번 주 AI 순위 변동과 새로 생긴 사막 동네 | AI 추천 사막 지도`, desc: `${weekText(d.week)} GenRank.com AI 순위에서 1~${d.top}위에 새로 들고 빠진 브랜드, 그 때문에 새로 생기거나 사라진 AI 추천 사막 동네.` };
    case 'gap': return { title: 'AI가 모르는 큰 브랜드: 매장은 많은데 AI 답변엔 없는 곳 | AI 추천 사막 지도', desc: '상가정보 간판 수와 GenRank.com AI 순위를 맞대 본 결과. 매장은 많은데 AI 1~10위 밖인 브랜드와, AI는 꼽는데 매장이 거의 없는 브랜드.' };
    case 'q': return x ? { title: `${x.name}: AI가 실제로 받은 질문과 답에 나온 브랜드 | AI 추천 사막 지도`, desc: `"${x.questions[0]?.text ?? ''}" 등 ${x.questions.length}개 질문에서 최근 4주 AI 답변에 이름이 나온 비율.` } : { title: 'AI가 실제로 받은 질문: 업종별로 AI가 먼저 말하는 브랜드 | AI 추천 사막 지도', desc: 'GenRank.com이 AI 6곳에 매주 던지는 실제 질문과, 브랜드가 답에 나온 비율.' };
    case 'compare': return { title: '두 동네 비교: 업종별 AI 추천 매장과 사막 | AI 추천 사막 지도', desc: '동네 두 곳을 골라 업종마다 가게 수, AI 추천 매장, AI 추천 사막 여부를 나란히 봅니다.' };
    case 'check': return { title: 'AI 진단: 손님이 AI에게 물으면 우리 동네 손님은 어디로 갈까 | AI 추천 사막 지도', desc: '동네와 업종을 고르면 AI가 손님을 보내는 가게와 거리, 간판을 바꾸면 달라지는 길, AI가 알아듣는 가게 소개 글을 만들어 줍니다.' };
    default: return { title: '계산 방법 | AI 추천 사막 지도', desc: 'GenRank.com AI 순위와 공공데이터포털 상가정보를 맞춰 AI 추천 사막을 계산하는 방법과 한계.' };
  }
}
