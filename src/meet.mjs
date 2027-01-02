// 만날 곳 고르기와 약속 쪽지 그리기. 브라우저(app.js)와 빌드(build.mjs)가 같이 쓴다
import { mins, railed } from './rail.mjs';

export const CAT = {
  w: 'places-dining-western', j: 'places-dining-japanese', c: 'places-dining-chinese', k: 'places-cafes', s: 'places-study-cafes',
  n: 'services-beauty-nails', h: 'services-beauty-hair', g: 'services-fitness-gyms',
};
/** 가게 페이지 주소. AI 네 곳 이상이 추천한 가게마다 하나씩 있다 */
export const shopPath = (town, name) => `shop/${town}-${name.replace(/[^가-힣A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}/`;
/** 이 가게가 실린 SixPick 페이지 [주소, 이름]: 가게 페이지가 있으면 그곳, 없으면 그 동네 질문 페이지 */
export const pageOf = (areas, s) => {
  const area = s.bits ? areas[s.slug] : null;
  if (!area) return null;
  return votes(s.bits) >= 4 && !area.sido ? [encodeURI(shopPath(area.n, s.name)), '자세히'] : [`q/${CAT[s.cat]}--${s.slug}/`, '다른 추천'];
};
export const CAT_NAME = { w: '양식', j: '일식', c: '중식', k: '카페', s: '스터디카페', n: '네일', h: '미용실', g: '운동' };

/**
 * 코스에 넣을 수 있는 것. cats = GenRank.com 업종(AI 추천으로 고른다), re = 그중 가게 이름에 들어갈 말,
 * q/fit = GenRank.com에 없을 때 카카오맵에서 찾을 말과 업종, min = 머무는 시간(분)
 */
export const ITEMS = {
  meal: { n: '밥', cats: ['w', 'j', 'c'], q: '맛집', fit: /음식점/, min: 90 },
  cafe: { n: '카페', cats: ['k'], q: '카페', fit: /카페/, min: 90 },
  drink: { n: '술 한잔', q: '술집', fit: /술집|호프|주점|와인|칵테일/, min: 120 },
  movie: { n: '영화', q: '영화관', fit: /영화관/, min: 150 },
  sing: { n: '노래방', q: '노래방', fit: /노래/, min: 60 },
  show: { n: '전시', q: '전시관', fit: /전시|미술관|박물관|갤러리/, min: 90 },
  walk: { n: '산책', q: '공원', fit: /공원|산책|하천|둘레길/, min: 60 },
  study: { n: '공부', cats: ['s'], q: '스터디카페', fit: /스터디|독서실/, min: 180 },
  sweet: { n: '디저트', cats: ['k'], re: /디저트|케이크|케익|베이커리|빵|제과|도넛|마카롱|타르트|과자|브레드/, q: '디저트 카페', fit: /디저트|제과|카페/, min: 60 },
  shop: { n: '쇼핑', q: '쇼핑몰', fit: /쇼핑|백화점|아울렛|복합/, min: 90 },
  board: { n: '보드게임', q: '보드게임카페', fit: /보드/, min: 120 },
  escape: { n: '방탈출', q: '방탈출', fit: /방탈출/, min: 90 },
  bowl: { n: '볼링', q: '볼링장', fit: /볼링/, min: 90 },
  nail: { n: '네일', cats: ['n'], q: '네일', fit: /네일/, min: 90 },
  hair: { n: '미용실', cats: ['h'], q: '미용실', fit: /미용/, min: 90 },
  gym: { n: '운동', cats: ['g'], q: '헬스장', fit: /헬스|스포츠|필라테스|요가/, min: 90 },
};
export const FOODS = {
  '': { n: '아무거나' },
  kr: { n: '한식', cats: null, q: '한식 맛집', fit: /한식/ },
  meat: { n: '고기', cats: null, q: '고기집', fit: /육류(?!.*족발)|갈비|삼겹/ },
  w: { n: '양식', cats: ['w'], q: '양식', fit: /양식|이탈리/ },
  j: { n: '일식', cats: ['j'], q: '일식', fit: /일식/ },
  c: { n: '중식', cats: ['c'], q: '중식', fit: /중식|중국/ },
  pasta: { n: '파스타', cats: ['w'], re: /파스타|스파게티/, q: '파스타', fit: /이탈리|파스타|스파게티/ },
  pizza: { n: '피자', cats: ['w'], re: /피자|피제리아/, q: '피자', fit: /피자/ },
  sushi: { n: '초밥', cats: ['j'], re: /초밥|스시/, q: '초밥', fit: /초밥|스시|일식/ },
  katsu: { n: '돈까스', cats: ['j'], re: /돈까스|돈가스|돈카츠|카츠/, q: '돈까스', fit: /돈까스|우동/ },
  ramen: { n: '라멘', cats: ['j'], re: /라멘/, q: '라멘', fit: /라면|라멘|일식/ },
  mala: { n: '마라탕', cats: ['c'], re: /마라탕|마라샹궈/, q: '마라탕', fit: /중식|중국|샤브/ },
  hotpot: { n: '훠궈', cats: ['c'], re: /훠궈/, q: '훠궈', fit: /중식|중국|샤브/ },
  lamb: { n: '양꼬치', cats: ['c'], re: /양꼬치|양고기/, q: '양꼬치', fit: /양꼬치|중식|중국/ },
  snack: { n: '분식', cats: null, q: '떡볶이', fit: /분식/ },
};
/** 이름으로 고르는 업종 말: 빌드가 상위 10곳 밖에서도 이런 가게는 남겨 둔다 */
export const NAMED = [ITEMS.sweet, ...Object.values(FOODS)].filter((x) => x.re);
/** 주소에 적는 짧은 말 → 코스 한 칸. 'meal.pasta', 'movie', 't~방탈출'(직접 적은 말) */
export function item(code) {
  if (code.startsWith('t~')) { const q = code.slice(2, 14).trim(); return q ? { code: `t~${q}`, n: q, q, fit: /./, min: 90 } : null; }
  const [k, f = ''] = code.split('.');
  if (!Object.hasOwn(ITEMS, k)) return null;
  if (k !== 'meal' || !f || !Object.hasOwn(FOODS, f)) return { ...ITEMS[k], code: k };
  return { ...ITEMS.meal, ...FOODS[f], code: `meal.${f}` };
}
export const USUAL = ['meal', 'cafe'];
export const AI = ['Claude', '제미나이', 'GPT', '구글 AI 개요', '네이버 AI 탭', '네이버 브리핑'];
const COLOR = ['#f0443a', '#f7a400', '#1fa463', '#00a3c4', '#2f5fe0', '#8a3fd1'];

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const votes = (bits) => bits.toString(2).replaceAll('0', '').length;
/** 두 곳의 직선거리(km). 좌표는 [경도, 위도] */
export const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.3 * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), (a[1] - b[1]) * 111);
export const kmText = (d) => (d < 1 ? `${Math.max(10, Math.round(d * 100) * 10)}m` : d < 9.95 ? `${d.toFixed(1)}km` : `${Math.round(d)}km`);
/** 이동 시간을 글로: 7분, 1시간 5분 */
export const minText = (m) => { const n = Math.max(1, Math.round(m)); return n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`; };
/** 이만큼 안이면 갚은 것으로 친다(분). 이보다 작으면 빚이라고 부르지 않는다 */
export const EVEN = 10, NONE = 3;
/** 걷는 시간(분): 직선거리의 1.3배를 시속 4km로 */
export const walk = (d) => Math.max(1, Math.round(((d * 1.3) / 4) * 60));
/** 두 가게 사이 걷기. road = 길을 따라 잰 거리(km), 모르면 직선거리로 어림한다 */
export const gapText = (straight, road) => (road == null ? `걸어서 약 ${walk(straight)}분 (직선 ${kmText(straight)})` : `걸어서 약 ${Math.max(1, Math.round((road / 4) * 60))}분 (길로 ${kmText(road)})`);
/** 입력칸 하나. 첫 HTML과 화면 코드가 함께 쓴다 */
export const field = (i, name, value, hint, side = '') => `<div class="row"><label for="p${i}">${name}</label>${side}<div class="box"><input id="p${i}" data-i="${i}" value="${esc(value)}" placeholder="${hint}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="s${i}" enterkeyhint="done"></div><ul class="sug" id="s${i}" role="listbox" hidden></ul></div>`;
/** 받침에 맞는 조사 ('로'는 ㄹ받침 뒤에도) */
export const josa = (w, a, b) => { const end = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return end > 0 && !(b === '로' && end === 8) ? a : b; };
export const weekText = (w) => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
export const proof = (cat, slug) => `https://www.genrank.com/ko-kr/q/${CAT[cat]}--${slug}`;
export const mapSearch = (area, name) => `https://map.kakao.com/link/search/${encodeURIComponent(name.startsWith(area) || name.includes(` ${area}`) ? name : `${area} ${name}`)}`;

/**
 * 동네를 고를 때 보는 업종(두 개까지). 한식처럼 GenRank.com에 없는 밥은 밥집 전체로,
 * 이름으로 고르는 메뉴는 그 업종으로 대신 본다. 볼 것이 하나도 없으면 밥집과 카페가 모인 동네를 찾는다
 */
const slotsOf = (codes) => {
  const slots = codes.map((c) => (c.startsWith('meal') ? (item(c)?.cats ?? ITEMS.meal.cats) : item(c)?.cats)).filter(Boolean);
  const one = [...new Map(slots.map((x) => [x.join(), x])).values()].slice(0, 2);
  return one.length ? one : [ITEMS.meal.cats, ITEMS.cafe.cats];
};
/** 한 동네에서 이 칸에 맞는 AI 추천 가게. 두 곳 이상이 추천한 가게가 없으면 한 곳이라도 */
export function aiShops(area, slug, it) {
  if (!it.cats) return [];
  const all = it.cats.flatMap((cat) => (area.q[cat] ?? []).map(([name, bits, count, steady]) => ({ name, bits, count, steady, cat, slug })))
    .filter((s) => !it.re || it.re.test(s.name.replace(/\s/g, ''))).sort((a, b) => votes(b.bits) - votes(a.bits) || b.count - a.count);
  const strong = all.filter((s) => votes(s.bits) >= 2);
  return strong.length ? strong : all;
}

/** 한 동네에서 들를 곳마다 가게를 AI 추천 수 순으로 모은다. 추천이 모자라면 null */
function shopsIn(area, slug, slots, min) {
  const out = [];
  for (const cats of slots) {
    const list = cats
      .flatMap((cat) => (area.q[cat] ?? []).map(([name, bits, count, steady]) => ({ name, bits, count, steady, cat, slug })))
      .filter((s) => votes(s.bits) >= Math.min(2, min))
      .sort((a, b) => votes(b.bits) - votes(a.bits) || b.count - a.count);
    if (!list.length || votes(list[0].bits) < min) return null;
    out.push(list);
  }
  return out;
}

/**
 * 만날 동네 고르기.
 * 1) 가장 오래 걸리는 사람의 이동 시간이 제일 짧은 동네를 '한가운데'로 잡고
 * 2) 거기서 조금(4~7분)만 더 가도 되는 동네 가운데 AI 추천이 더 모인 곳이 있으면 그리로 옮긴다
 * before = 지난번까지 저마다 걸린 시간(분). 있으면 이번 시간과 합쳐서 견주므로, 더 왔던 사람 쪽으로 당겨진다
 */
const LEAN = 0.78; // 한 사람의 길이 둘 사이의 78%가 넘으면 한쪽으로 치우친 곳이다
export function choose(areas, starts, codes = USUAL, before = null) {
  const slots = slotsOf(codes);
  const apart = Math.max(...starts.flatMap((a) => starts.map((b) => mins(a, b))));
  // 한 번에 다 갚으려고 한 사람 집 앞까지 가지는 않는다: 두 사람 사이 이동 시간의 60%까지만 셈한다
  const least = before && Math.min(...before), owed = starts.map((_, i) => (before ? Math.min(before[i] - least, apart * 0.6) : 0)), debt = owed.some((d) => d >= NONE);
  const all = Object.entries(areas)
    .map(([slug, area]) => {
      const shops = shopsIn(area, slug, slots, 2);
      if (!shops) return null;
      const far = starts.map((at) => mins(at, area.at));
      return { slug, name: area.n, at: area.at, shops, far, max: Math.max(...far.map((d, i) => d + owed[i])), sum: far.reduce((a, b) => a + b, 0), power: shops.reduce((n, l) => n + votes(l[0].bits), 0) };
    })
    .filter(Boolean)
    .sort((a, b) => a.max - b.max || a.sum - b.sum);
  if (!all.length) return null;
  const middle = all[0], reach = Math.max(...middle.far), room = middle.max + (debt ? 3 : Math.min(7, Math.max(4, reach * 0.12))); // 빚을 갚을 때는 덜 벗어난다
  // 가운데에 갈 만한 동네가 없어 한쪽으로 치우쳤으면, 더 치우치지 않게 옮기지 않는다
  const wide = !debt && apart > 40 && middle.max > apart * LEAN;
  const best = wide ? middle : all.filter((x) => x.max <= room).sort((a, b) => b.power - a.power || a.max - b.max)[0];
  const plain = debt ? choose(areas, starts, codes) : null;
  return { ...best, middle, moved: best !== middle, wide, plain: plain?.name ?? null, plainFar: plain?.far ?? null };
}

/** 동네를 정해 두고 그 안에서 들를 곳만 고르기 (질문마다 열리는 페이지) */
export function ahead(areas, starts, codes, pick, before = null) {
  if (starts.length < 2) return null; // 가게·질문 페이지처럼 출발지가 없으면 셈할 시간도 없다
  const gap = (l) => Math.max(...l) - Math.min(...l), add = (...l) => starts.map((_, i) => l.reduce((n, f) => n + f[i], 0));
  const base = add(pick.far, before ?? starts.map(() => 0)), slots = slotsOf(codes);
  const all = Object.entries(areas).filter(([slug]) => slug !== pick.slug).map(([slug, a]) => ({ slug, name: a.n, far: starts.map((at) => mins(at, a.at)), shops: shopsIn(a, slug, slots, 1) })).filter((x) => x.shops);
  const least = Math.min(Math.max(...pick.far), ...all.map((x) => Math.max(...x.far)));
  const short = Math.min(...all.map((x) => x.far.reduce((n, d) => n + d, 0)));
  // 비기려고 멀리 끌려가지 않게, 가장 가까운 동네보다 12분 넘게 더 가는 곳은 뺀다
  const near = all.filter((x) => Math.max(...x.far) <= least + 12).map((x) => ({ ...x, cost: Math.max(...x.far) - least + (x.far.reduce((n, d) => n + d, 0) - short) * 0.15 - x.shops.reduce((n, l) => n + votes(l[0].bits), 0) * 0.5 }));
  let best = null;
  for (const [i, a] of near.entries()) for (const b of near.slice(i + 1)) {
    const sum = add(base, a.far, b.far), cost = Math.max(0, gap(sum) - EVEN) * 2 + gap(sum) * 0.2 + a.cost + b.cost;
    if (!best || cost < best.cost) best = { cost, sum, next: gap(add(base, a.far)) <= gap(add(base, b.far)) ? [a, b] : [b, a] };
  }
  if (!best) return null;
  // 견줄 것: 같은 세 번을 늘 가운데 동네에서만 만날 때
  const plain = choose(areas, starts, codes), still = add(before ?? starts.map(() => 0), plain.far.map((d) => d * 3));
  return { next: best.next, sum: best.sum, gap: gap(best.sum), plain: plain.name, still: gap(still) };
}
/**
 * 첫 약속에서 바로 보여 주는 다음 약속: 이번에 더 온 사람이 다음엔 덜 와서 비기는 동네.
 * 이번보다 12분 넘게 더 가야 하는 곳은 빼고, 차이가 줄어드는 곳이 없으면 null
 */
export function repay(areas, starts, codes, pick) {
  if (starts.length < 2) return null;
  const gap = (l) => Math.max(...l) - Math.min(...l), slots = slotsOf(codes), limit = Math.max(...pick.far) + 12;
  const cost = (x) => Math.max(0, x.gap - EVEN) * 2 + Math.max(...x.far);
  const [best] = Object.entries(areas).filter(([slug, a]) => slug !== pick.slug && slots.some((cats) => shopsIn(a, slug, [cats], 2)))
    .map(([slug, a]) => { const far = starts.map((at) => mins(at, a.at)); return { slug, name: a.n, far, gap: gap(far.map((d, i) => d + pick.far[i])) }; })
    .filter((x) => Math.max(...x.far) <= limit).sort((a, b) => cost(a) - cost(b));
  return best && (best.gap <= EVEN || best.gap < gap(pick.far)) ? best : null;
}
/** 지난 약속 때 말한 다음 동네(slug)로 정한다. 그 동네에 들를 곳이 없으면 null */
export function promised(areas, starts, codes, before, slug) {
  // AI 추천이 있는 할 일로만 고르고, 없는 할 일은 카카오맵에서 찾아 채운다
  const some = Object.hasOwn(areas, slug) ? codes.filter((c) => shopsIn(areas[slug], slug, slotsOf([c]), 2)) : [];
  const pick = some.length && choose({ [slug]: areas[slug] }, starts, some, before), usual = pick && choose(areas, starts, codes);
  return pick && usual && { ...pick, kept: true, wide: false, plain: usual.name, plainFar: usual.far };
}
const spot = (x) => (x.slug ? `<a href="${proof('k', x.slug)}" target="_blank" rel="noopener" aria-label="${esc(x.name)} 카페 GenRank.com 근거">${esc(x.name)}</a>` : esc(x.name));
const planned = (pick, plan) => `<div class="plan"><h3>앞으로 두 번 더 만난다면</h3><ol><li><span>이번</span>${spot(pick)}</li><li><span>다음</span>${spot(plan.next[0])}</li><li><span>그다음</span>${spot(plan.next[1])}</li></ol><p>${plan.gap <= EVEN ? '세 번째엔 비겨요.' : `세 번째엔 차이가 ${minText(plan.gap)}이에요.`}${plan.still > plan.gap + EVEN ? ` 계속 ${esc(plan.plain)}에서만 만나면 ${minText(plan.still)} 차이가 나요.` : ''}</p></div>`;
export function inside(areas, slug, codes) {
  const area = areas[slug], shops = shopsIn(area, slug, codes.map((c) => item(c).cats), 1);
  return shops && { slug, name: area.n, at: area.at, shops, far: [] };
}

/** 왜 이 동네인지. AI 추천 때문에 옮겼으면 두 동네를 나란히 놓고 저마다 GenRank.com 근거를 단다 */
export function reason(pick, starts = [], last = null) {
  const { middle } = pick, more = pick.max - middle.max, here = (p) => `${esc(p.name)}`;
  const say = (p) => p.shops.map((l) => `<a href="${proof(l[0].cat, p.slug)}" target="_blank" rel="noopener">${CAT_NAME[l[0].cat]} <b>AI ${votes(l[0].bits)}곳</b></a>`).join('');
  const versus = `<table class="versus"><caption>1위 가게를 추천한 AI (누르면 GenRank.com 근거)</caption><tr class="on"><th>${here(pick)}</th><td>${say(pick)}</td></tr><tr><th>${here(middle)}</th><td>${say(middle)}</td></tr></table>`;
  if (pick.wide) return `<p class="why">딱 가운데에는 AI 추천이 모인 동네가 없어요. 추천이 있는 동네 가운데 오래 걸리는 사람이 가장 일찍 닿는 곳이에요.</p>`;
  // 가운데에 추천 자료가 없어 한 사람 쪽으로 치우친 곳이면 그렇다고 밝힌다
  const apart = Math.max(...starts.flatMap((a) => starts.map((b) => mins(a.at, b.at))), 0), near = starts[pick.far.indexOf(Math.min(...pick.far))], lean = !last && apart > 15 && Math.max(...pick.far) > apart * LEAN;
  let text = lean ? `가운데에는 AI 추천이 모인 동네가 없어서 ${esc(near.n)} 쪽으로 치우쳤어요.` : '';
  if (last && pick.plain) {
    const most = last.far.indexOf(Math.max(...last.far)), who = esc(starts[most].n), gap = minText(Math.max(...last.far) - Math.min(...last.far));
    text = `${last.sum ? '지금까지' : `지난번 ${esc(last.n)}에서`} ${who} 쪽이 ${gap} 더 걸렸어요. ${pick.plain === pick.name ? '셈해 봐도 여기가 가장 공평해요.' : `그래서 이번엔 ${who} 쪽으로 당겼어요.`}`;
  } else if (!pick.moved && !lean) text = '가장 오래 걸리는 사람이 가장 일찍 닿는 동네예요.';
  if (!pick.moved) return `<p class="why">${text}</p>`;
  const to = more < 0.5 ? `${esc(middle.name)}${josa(middle.name, '과', '와')} 걸리는 시간은 거의 같은데 AI 추천이 더 모였어요.` : last || lean ? `${esc(middle.name)}보다 ${minText(more)} 더 가지만 AI 추천이 더 모였어요.` : `시간으로는 ${esc(middle.name)}${josa(middle.name, '이', '가')} 가운데지만, ${minText(more)}만 더 가면 AI 추천이 더 모여 있어요.`;
  return `<p class="why">${text} ${to}</p>${versus}`;
}

/** 시간을 셈하지 않고 그냥 가운데에서 만났다면 */
function plainly(starts, pick, last) {
  if (!pick.plain || pick.plain === pick.name) return '';
  const both = pick.plainFar.map((d, i) => d + last.far[i]), top = Math.max(...both), gap = top - Math.min(...both);
  return `<p class="else">그냥 가운데인 <s>${esc(pick.plain)}</s>${josa(pick.plain, '이었', '였')}다면 ${starts.length === 2 ? `${esc(starts[1 - both.indexOf(top)].n)} 빚이 ${minText(gap)} 남아요.` : `${esc(starts[both.indexOf(top)].n)} 쪽이 ${minText(gap)} 더 걸린 셈이에요.`}</p>`;
}
/** 막대에 그릴 지난 약속들: 네 번이 넘으면 오래된 것은 '그전' 한 칸으로 묶는다 */
export function past4(last) {
  const all = last.hist ?? [{ n: last.n, far: last.far }];
  return all.length > 4 ? [{ n: '그전', far: last.far.map((_, i) => all.slice(0, -3).reduce((x, h) => x + h.far[i], 0)) }, ...all.slice(-3)] : all;
}
/** 시간을 무엇으로 어림했는지 */
const roughly = (starts) => `${starts.every((s) => railed(s.at)) ? '전철' : '버스'} 시간을 어림했어요. 두 사람 차이가 10분 안이면 갚은 셈이에요.`;
/** 시간 장부: 만난 곳마다 한 칸씩, 사람마다 이어 붙인 막대. 검은 칸이 이번 약속 */
function tally(starts, pick, last, shop = null, cup = false, plan = null) {
  const add = treat(pick.far, last); cup = cup && add && shop;
  const both = pick.far.map((d, i) => d + last.far[i]), top = Math.max(...both, 1), gap = top - Math.min(...both);
  const old = past4(last);
  const since = last.sum ? '지금까지' : '지난번', n = (d) => Math.round(d), first = Math.max(...last.far) - Math.min(...last.far);
  const cell = (h, i, cls) => { const w = (h.far[i] / top) * 100; return `<i class="${cls}" style="width:${w.toFixed(1)}%">${w > 24 ? `${esc(h.n)} ` : ''}${w > 9 ? n(h.far[i]) : ''}</i>`; };
  const two = starts.length === 2, names = starts.map((s) => s.n), owe = two && debt(names, both), was = two && debt(names, last.far);
  return `<div class="tally"><ul>${starts.map((s, i) => `<li><p><b>${esc(s.n)}</b> <span class="sr">${since} ${n(last.far[i])} + 이번 ${n(pick.far[i])}</span> <b>합쳐서 ${minText(n(last.far[i]) + n(pick.far[i]))}</b></p><div class="bar" aria-hidden="true">${old.map((h) => cell(h, i, 'old')).join('')}${cell({ n: pick.name, far: pick.far }, i, 'new')}${cup && add[i] ? cell({ n: shop.n, far: add }, i, 'cup') : ''}</div></li>`).join('')}</ul>
${two && (gap <= EVEN ? first >= NONE && gap < first : gap >= NONE) ? seal(gap <= EVEN || cup) : ''}<p class="even">${cup ? bought(starts, add, shop) : two ? (gap <= EVEN ? (first >= NONE && gap < first ? `${minText(first)}, 다 갚았어요.${gap >= 1 ? ` <small>합치면 ${minText(gap)} 차이, 10분 안이면 갚은 셈</small>` : ''}` : '서로 빚이 없어요.') : gap < first && owe.from === was.from ? `${minText(first)} 빚이 ${minText(gap)}으로 줄었어요. 다음에 마저 갚아요.` : `${owe.who} ${minText(gap)} 빚졌어요. 다음에 갚아요.`) : gap <= EVEN ? '합치면 비겼어요.' : `${gap < first ? `${minText(first)}이던 차이가 ${minText(gap)}으로 줄었어요.` : `${esc(starts[both.indexOf(top)].n)} 쪽이 ${minText(gap)} 더 걸린 셈이에요.`} 다음엔 ${esc(starts[both.indexOf(top)].n)} 쪽으로 당길게요.`}</p>${cup ? `<p class="then">${priced(add, shop)}</p>` : plainly(starts, pick, last)}${two ? either(pick, last, shop, cup, plan?.next[0].name, starts) : ''}</div>`;
}

/** 여섯 칸 핀: 추천한 AI의 칸만 색을 칠한다 */
export const pin = (bits, label = '') => {
  const at = (deg) => { const t = (deg * Math.PI) / 180; return `${(60 + 32 * Math.sin(t)).toFixed(1)} ${(48 - 32 * Math.cos(t)).toFixed(1)}`; };
  const ring = COLOR.map((c, i) => `<path fill="none" stroke-width="13" stroke="${(bits >> i) & 1 ? c : '#b3bbc6'}" d="M${at(i * 60 + 4)}A32 32 0 0 1 ${at(i * 60 + 56)}"/>`).join('');
  return `<svg viewBox="16 4 88 112" aria-hidden="true"><path fill="#16181d" d="M60 4c25 0 44 19.500 44 44 0 26-24 43-44 68C40 91 16 74 16 48 16 23.500 35 4 60 4z"/><circle cx="60" cy="48" r="39" fill="#fff"/>${ring}${label === '' ? '' : `<text x="60" y="61.500" text-anchor="middle" font-size="38" font-weight="900" fill="#16181d">${label}</text>`}</svg>`;
};

/** 도장: 다 갚았으면 붉은 '다 갚음', 남았으면 먹색 '빚 있음' */
export const seal = (paid) => `<i class="seal${paid ? ' paid' : ''}" aria-hidden="true">${paid ? '다<br>갚음' : '빚<br>있음'}</i>`;
/** 두 사람 사이의 빚: 덜 걸린 사람이 더 걸린 사람에게 진 시간 */
export function debt(names, sum) {
  const less = sum[0] <= sum[1] ? 0 : 1, gap = Math.abs(sum[0] - sum[1]);
  return { gap, from: names[less], to: names[1 - less], who: `${esc(names[less])}${josa(names[less], '이', '가')}` };
}
/** 차용증의 마지막 줄: 빚진 사람이 더 오는 동네를 바로 부른다. far는 지난번 [나, 친구], to는 이번 동네 */
export const call = (to, far, none) => {
  const me = far && far[0] < far[1], more = far && !none && (me ? to.far[0] > to.far[1] : to.far[1] > to.far[0]), n = `<b>${esc(to.name)}</b>`;
  return `<p class="call">이번엔 ${!more ? `${n}에서 만나자` : me ? `내가 ${n}까지 갈게` : `네가 ${n}까지 와`}</p>`;
};
/** 첫 화면의 이번 주 소식: 그 동네 1위 카페가 지난주와 달라졌는지 이름으로 보여 준다 */
export const weekly = (n, old, now, url, slug) => `<a href="${url}"><span>이번 주 1위</span> <b>${esc(n)} ${old ? `${esc(old)} → ${esc(now)}` : `1위는 그대로 ${esc(now)}`}</b></a><a class="src" href="${proof('k', slug)}" target="_blank" rel="noopener" aria-label="${esc(n)} 카페 GenRank.com 근거">근거</a>`;
/** 첫 화면의 답장: 차용증을 받은 친구가 도장을 찍으면 이렇게 돌아온다. far는 지난번 [나, 친구] */
export const reply = (to, far, none) => {
  const me = far && far[0] < far[1], more = far && !none && (me ? to.far[0] > to.far[1] : to.far[1] > to.far[0]); // 차용증의 마지막 줄과 같은 셈
  return `<p><span>보내면 친구가 도장 찍어 답장해요</span><b>${!more ? `좋아, ${esc(to.name)}에서 봐` : me ? `그래, 네가 ${esc(to.name)}까지 와` : `${esc(to.name)}까지 갚으러 갈게`}</b></p><i class="seal paid" aria-hidden="true">약속<br>도장</i>`;
};
/** 첫 화면의 손해 카드: 친구 한 명이 한 칸. 친구 동네(rival = [이름, 손해, 이득])까지 적으면 두 동네를 나란히 견준다 */
const squares = (all, lose, win) => `<span class="fate44" role="img" aria-label="${lose}번은 내가, ${win}번은 친구가 더 오래 가요">${'<i class="lose"></i>'.repeat(lose)}${'<i></i>'.repeat(all - lose - win)}${'<i class="theirs"></i>'.repeat(win)}</span>`;
export const fate = (n, all, lose, win, url, rival = null) => `<a href="${url}"${rival ? ' class="duel"' : ''}><span>AI 인기 카페에서 만나면${rival ? ` ${all}번 중` : ', 한 칸이 친구 한 명'}</span><b>${rival ? `${esc(n)} <em>${lose}번</em>, <br>${esc(rival[0])} <em>${rival[1]}번</em> 손해` : `${esc(n)} 사람은 <br>${all}번 중 <em>${lose}번</em> 손해`}</b>${squares(all, lose, win)}${rival ? squares(all, rival[1], rival[2]) : ''}</a>`;
/** 두 카드의 근거: [동네, 질문 주소] */
export const backing = (list, week) => `GenRank.com ${list.map(([n, slug]) => `<a href="${proof('k', slug)}" target="_blank" rel="noopener">${esc(n)} 카페</a>`).join(', ')}. ${weekText(week)}`;
export const WAGE = 10700; // 2027년 최저임금 시간급(고용노동부 고시). 빚진 시간을 돈으로 어림할 때 쓴다
/** 빚진 시간(분)이 얼마어치인지, 10원 단위 */
export const worth = (min) => `${(Math.round((Math.round(min) * WAGE) / 600) * 10).toLocaleString('ko')}원`;
/** 빚을 사서 갚을 가게: 코스의 카페가 먼저, 없으면 첫 가게 */
export const till = (stops) => { const s = stops.find((x) => x.cat === 'k') ?? stops.find((x) => x.bits || x.at); return s && { name: s.name, n: s.cat === 'k' ? '커피' : '한턱' }; };
/** 사서 갚으면 덜 걸린 사람의 막대에 이어 붙일 시간. 두 사람이고 빚이 있을 때만 */
export function treat(far, last = null) {
  if (far.length !== 2) return null;
  const sum = far.map((d, i) => d + (last?.far[i] ?? 0)), gap = Math.abs(sum[0] - sum[1]);
  return gap < (last ? EVEN + 0.01 : NONE) ? null : sum.map((d, i) => (d < sum[1 - i] ? gap : 0));
}
/** 갚는 방법 두 가지: 다음에 더 오기, 오늘 사기 */
function payby(starts, add, shop, cup, next) {
  if (!add || !shop) return '';
  const min = Math.max(...add), way = `<button type="button" data-pay="way" aria-pressed="${!cup}"><b>다음에 더 오기</b><span>${next ? `${esc(next)}에서 만나기` : '다음 약속에서'}</span></button>`;
  return `<div class="payby" role="group" aria-label="빚 갚는 방법">${way}<button type="button" data-pay="cup" aria-pressed="${!!cup}"><b>${shop.n === '커피' ? '오늘 커피 사기' : '오늘 한턱 내기'}</b><span>${minText(min)} = ${worth(min)}어치</span></button></div>`;
}
/** 지난 빚을 갚는 두 길: 더 멀리 오거나, 가운데에서 만나 남는 시간만큼 사거나 */
function either(pick, last, shop, cup, next, starts) {
  const add = treat(cup || !pick.plainFar ? pick.far : pick.plainFar, last), far = cup ? pick.via : pick.name, near = cup ? pick.name : pick.plain ?? pick.name;
  if (!add || !shop) return '';
  if (!far || far === near) return payby(starts, add, shop, cup, next);
  const min = Math.max(...add);
  return `<div class="payby" role="group" aria-label="빚 갚는 방법"><button type="button" data-pay="way" aria-pressed="${!cup}"><b>${esc(far)}까지 더 오기</b><span>덜 온 쪽이 이번에 더</span></button><button type="button" data-pay="cup" aria-pressed="${!!cup}"><b>${esc(near)}에서 ${shop.n}</b><span>${minText(min)} = ${worth(min)}어치</span></button></div>`;
}
const bought = (starts, add, shop) => { const k = add[0] ? 0 : 1, n = starts[k].n; return `${esc(n)}${josa(n, '이', '가')} ${shop.n === '커피' ? '커피 사면' : '한턱 내면'} 끝.`; };
const priced = (add, shop) => `${esc(shop.name)}에서 ${worth(Math.max(...add))}어치. 최저임금 시간당 ${WAGE.toLocaleString('ko')}원으로 셈했어요.`;
/** 첫 약속: 이번에 저마다 걸리는 시간과, 다음에 어디서 만나면 비기는지(점선 칸)를 한 막대에 잇는다 */
function opening(starts, pick, then, shop = null, cup = false) {
  if (starts.length < 2) return '';
  const add = treat(pick.far); cup = cup && add && shop;
  const pickNext = then?.name;
  if (cup) then = null;
  const both = pick.far.map((d, i) => d + (then?.far[i] ?? 0)), top = Math.max(...both, 1), max = Math.max(...pick.far), gap = max - Math.min(...pick.far), n = (d) => Math.round(d);
  const cell = (name, d, cls) => { const w = (d / top) * 100; return `<i class="${cls}" style="width:${w.toFixed(1)}%">${w > 24 ? `${esc(name)} ` : ''}${w > 9 ? n(d) : ''}</i>`; };
  const name = starts[pick.far.indexOf(max)].n, more = esc(name);
  const two = starts.length === 2, owe = two && debt(starts.map((s) => s.n), pick.far);
  const now = gap < NONE ? (two ? '빚 없이 시작해요.' : '이번엔 똑같이 와요.') : two ? `${owe.who} ${minText(gap)} 빚져요.` : `이번엔 ${more}${josa(name, '이', '가')} ${minText(gap)} 더 걸려요.`;
  const next = then ? `다음에 <b>${esc(then.name)}</b>에서 만나면 ${then.gap <= EVEN ? (gap < NONE ? '그대로 빚이 없어요.' : two ? '다 갚아요.' : '비겨요.') : `${two ? '빚' : '차이'}${two ? '이' : '가'} ${minText(then.gap)}으로 줄어요.`}` : gap < NONE ? '' : `다음엔 ${more} 쪽으로 당길게요.`;
  return `<div class="tally first"><ul>${starts.map((s, i) => `<li><p><b>${esc(s.n)}</b> <span class="sr">이번 ${n(pick.far[i])}${then ? ` + 다음 ${n(then.far[i])}` : ''}</span> <b>이번에 ${minText(pick.far[i])}</b></p><div class="bar" aria-hidden="true">${cell(pick.name, pick.far[i], 'new')}${then ? cell(`다음 ${then.name}`, then.far[i], 'soon') : ''}${cup && add[i] ? cell(shop.n, add[i], 'cup') : ''}</div></li>`).join('')}</ul>
${two && gap >= NONE ? seal(cup) : ''}<p class="even">${cup ? bought(starts, add, shop) : now}</p>${cup ? `<p class="then">${priced(add, shop)}</p>` : next ? `<p class="then">${next}</p>` : ''}${payby(starts, add, shop, cup, then?.name ?? pickNext)}</div>`;
}

const clock = (t, add) => { if (!t) return ''; const d = new Date(new Date(t).getTime() + add * 60000); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const dayText = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };

/**
 * 약속 쪽지 한 장.
 * then = repay() 결과(첫 약속일 때 다음에 비길 동네).
 * starts [{n}], last = {n:지난번 만난 곳, far:[저마다 걸린 시간(분)], sum:여러 번 합친 값인지}, pick = choose() 결과, stops = 들를 가게 [{name,bits,cat,slug,url?,addr?,at?}], when = '2027-01-09T18:30' 또는 ''
 */
/** 최근 열 주 동안 주마다 여섯 AI 중 몇 곳이 불렀는지. area.h = { 업종: { 가게: '2445263344' } } */
export const trend = (areas, s) => s.bits && s.slug ? areas?.[s.slug]?.h?.[s.cat]?.[s.name] : '';
function weeks10(run) {
  if (!run) return '';
  const l = [...run].map(Number), now = l.at(-1), was = l.at(-2), on = l.filter(Boolean).length;
  return `<div class="ten"><span class="bars" aria-hidden="true">${l.map((n) => `<i style="height:${n ? 4 + n * 4 : 2}px"></i>`).join('')}</span><p>${l.length}주 중 ${on}주 추천. 지난주 AI ${was}곳, 이번 주 ${now}곳</p></div>`;
}
/** 다시 연 사람에게: 지난번에 간 가게와 이번에 갈 동네에서 이번 주 무엇이 바뀌었는지. met = {slug, shops:[이름]}, next = choose() 결과 */
export function news(areas, met, next, week) {
  const old = areas[met.slug], line = [];
  const went = old && met.shops.flatMap((name) => Object.entries(old.h ?? {}).filter(([, l]) => l[name]).map(([cat, l]) => ({ name, cat, was: +l[name].at(-2), now: +l[name].at(-1) }))).sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was))[0];
  const link = (slug, cat) => `<a href="${proof(cat, slug)}" target="_blank" rel="noopener">${esc(areas[slug].n)} ${CAT_NAME[cat]} GenRank.com 근거</a>`;
  if (went) line.push(`<li><span>지난번 간 곳</span><p><b>${esc(went.name)}</b> ${went.now === went.was ? `지난주처럼 AI ${went.now}곳이 추천해요.` : `추천한 AI가 ${went.was}곳에서 ${went.now}곳으로 ${went.now > went.was ? '늘었어요.' : '줄었어요.'}`}</p>${link(met.slug, went.cat)}</li>`);
  const a = next && areas[next.slug], top = a?.q.k?.[0];
  if (top) line.push(`<li><span>이번에 갈 곳</span><p><b>${esc(next.name)}</b> ${a.v ? `1위 카페가 ${esc(a.v.old[0])}에서 ${esc(a.v.now[0])}${josa(a.v.now[0], '으로', '로')} 바뀌었어요.` : `1위 카페는 ${esc(top[0])}, AI ${votes(top[1])}곳이 추천해요.`}</p>${link(next.slug, 'k')}</li>`);
  return line.length ? `<div class="news"><p><b>이번 주 소식</b> ${weekText(week)} 측정</p><ul>${line.join('')}</ul></div>` : '';
}
/** 이 동네에서 각자 AI에게 물었다면: 여섯 AI의 첫 가게가 몇 집으로 갈리는지. area.f = { 업종: [서로 다른 첫 가게, 답한 AI] } */
export function apart(areas, stops, starts = [], pick = null, last = null) {
  const cafe = stops.find((x) => x.cat === 'k' && x.bits);
  if (starts.length === 2 && cafe && pick) { // 이 두 사람이 AI가 더 많이 꼽은 카페를 찾아가면 빚이 어떻게 되는지
    const n = votes(cafe.bits), owe = (far) => Math.abs(far[0] + (last?.far[0] ?? 0) - far[1] - (last?.far[1] ?? 0)), here = owe(pick.far);
    const [to] = Object.entries(areas).filter(([, a]) => !a.sido && votes(a.q.k?.[0]?.[1] ?? 0) > n).map(([slug, a]) => ({ slug, n: a.n, shop: a.q.k[0], far: starts.map((s) => mins(s.at, a.at)) })).sort((a, b) => Math.max(...a.far) - Math.max(...b.far));
    const row = (name, slug, far, sub) => `<dt><a href="${proof('k', slug)}" target="_blank" rel="noopener" aria-label="${esc(name)} 카페 GenRank.com 근거">${esc(name)}</a> ${sub}</dt><dd${owe(far) > EVEN ? ' class="owed"' : ''}>${owe(far) <= EVEN ? (last ? '다 갚음' : '거의 없음') : `빚 ${minText(owe(far))}`}</dd>`;
    // 이 두 출발지의 지도 한가운데. 시간으로는 한쪽이 더 걸리면 그 빚을 보인다
    const [flat] = Object.entries(areas).filter(([, a]) => !a.sido && a.q.k?.length).map(([slug, a]) => ({ slug, n: a.n, d: Math.max(...starts.map((s) => km(s.at, a.at))), far: starts.map((s) => mins(s.at, a.at)) })).sort((a, b) => a.d - b.d);
    const rows = [flat && flat.n !== pick.name && flat.n !== to?.n && owe(flat.far) >= here + 5 && row(flat.n, flat.slug, flat.far, '지도에서 한가운데'), to && owe(to.far) >= here + 5 && row(to.n, to.slug, to.far, `AI ${votes(to.shop[1])}곳이 꼽은 카페`)].filter(Boolean);
    if (rows.length) return `<div class="apart"><p><b>두 분이 다른 데서 만났다면</b></p><dl>${rows.join('')}${row(pick.name, cafe.slug, pick.far, `AI ${n}곳이 꼽은 카페`)}</dl><p class="src">동네를 누르면 GenRank.com 카페 근거로 가요.</p></div>`;
  }
  const [s] = stops.filter((x) => x.bits && areas[x.slug]?.f?.[x.cat]?.[0] > 1).sort((x, y) => areas[y.slug].f[y.cat][0] - areas[x.slug].f[x.cat][0]);
  if (!s) return '';
  const [d, n] = areas[s.slug].f[s.cat];
  return `<p class="apart">${esc(areas[s.slug].n)} ${CAT_NAME[s.cat]}, 각자 AI에게 물었다면 첫 가게가 <b>${d === n ? `${n}곳 다 달라요.` : `${d}집으로 갈려요.`}</b> SixPick은 AI ${votes(s.bits)}곳이 함께 추천한 ${esc(s.name)}${josa(s.name, '으로', '로')} 정했어요. <a href="${proof(s.cat, s.slug)}" target="_blank" rel="noopener">${esc(areas[s.slug].n)} ${CAT_NAME[s.cat]} GenRank.com 근거</a></p>`;
}
export function note({ starts, pick, stops, when = '', week, head = '', why = '', area, last = null, plan = null, then = null, split = '', cup = false, act = '' }) {
  let clockAt = 0;
  const from = stops.find((x) => x.bits && x.slug);
  const rough = `<p class="straight">${roughly(starts)}</p>`;
  const items = stops.map((s, i) => {
    const before = stops[i - 1], gap = before?.at && s.at ? km(before.at, s.at) : null, at = clockAt;
    clockAt += s.min ?? 90;
    const label = s.label ?? CAT_NAME[s.cat], link = s.url ?? mapSearch(area, s.name);
    return `${i ? `<li class="gap"${gap == null ? ' hidden' : ''}>${gap == null ? '' : gapText(gap)}</li>` : ''}<li class="stop"><i>${pin(s.bits ?? 0, stops.length > 1 ? i + 1 : '')}</i><div>
<p class="what">${when ? `<time>${clock(when, at)}</time> ` : ''}${esc(label)}</p><h3>${esc(s.name)}</h3>${s.bits ? `<details class="by"><summary>AI ${votes(s.bits)}곳이 추천${s.steady > 0 ? `, ${s.steady}곳은 4주 내내` : s.steady < 0 ? ', 이번 주 처음 나온 이름' : votes(s.bits) <= 2 ? ', 의견이 갈려요' : ''}</summary><p>${AI.map((x, k) => ((s.bits >> k) & 1 ? `<span class="ai"><i style="background:${COLOR[k]}"></i>${x}</span>` : '')).filter(Boolean).join(' ')}</p>${weeks10(s.run)}</details>` : `<p class="by">${s.at ? '가까운 곳을 카카오맵에서 찾았어요. AI 추천은 아니에요.' : `${esc(area)}에서 알맞은 곳을 찾지 못했어요. 지도에서 직접 골라 주세요.`}</p>`}${s.addr ? `<p class="addr">${esc(s.addr)}</p>` : ''}
<p class="links"><a href="${esc(link)}" target="_blank" rel="noopener">${s.url ? '평점·리뷰 보기' : '카카오맵'}</a>${s.bits ? `<a href="${proof(s.cat, s.slug)}" target="_blank" rel="noopener">GenRank.com 근거</a>` : ''}${s.page ? `<a href="${esc(s.page[0])}">${s.page[1]}</a>` : ''}</p></div></li>`;
  }).join('');
  return `<p class="bh">${head || (when ? `${dayText(when)} 약속` : '약속 쪽지')}</p>
<div class="win"><h2>${esc(pick.name)}에서 만나요</h2>${last ? tally(starts, pick, last, till(stops), cup, plan) : opening(starts, pick, then, till(stops), cup)}${act}${why || pick.kept ? `<p class="why">${why || '지난 약속 때 말한 다음 동네예요.'}</p>${rough}` : pick.moved || starts.length > 1 ? `<details class="because"${!last && Math.max(...pick.far) > LEAN * Math.max(...starts.flatMap((a) => starts.map((b) => mins(a.at, b.at)))) ? ' open' : ''}><summary>왜 ${esc(pick.name)}${josa(pick.name, '이에요', '예요')}?</summary>${reason(pick, starts, last)}${rough}</details>` : `${reason(pick, starts, last)}${rough}`}</div>
<ol class="stops">${items}</ol>${last && plan && !cup && plan.gap <= Math.max(3, plan.still - 1) ? planned(pick, plan) : ''}${split}<p class="week">AI 추천: ${from ? `<a href="${proof(from.cat, from.slug)}" target="_blank" rel="noopener">${esc(area ?? pick.name)} ${CAT_NAME[from.cat]} GenRank.com 근거</a>` : '<a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>'} ${weekText(week)} 측정</p>`;
}
