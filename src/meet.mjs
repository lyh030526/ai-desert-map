// 만날 곳 고르기와 약속 쪽지 그리기. 브라우저(app.js)와 빌드(build.mjs)가 같이 쓴다

export const CAT = {
  w: 'places-dining-western', j: 'places-dining-japanese', c: 'places-dining-chinese', k: 'places-cafes', s: 'places-study-cafes',
  n: 'services-beauty-nails', h: 'services-beauty-hair', g: 'services-fitness-gyms',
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
export const kmText = (d) => (d < 1 ? `${Math.max(10, Math.round(d * 100) * 10)}m` : d < 10 ? `${d.toFixed(1)}km` : `${Math.round(d)}km`);
/** 걷는 시간(분): 직선거리의 1.3배를 시속 4km로 */
export const walk = (d) => Math.max(1, Math.round(((d * 1.3) / 4) * 60));
/** 두 가게 사이 걷기. road = 길을 따라 잰 거리(km), 모르면 직선거리로 어림한다 */
export const gapText = (straight, road) => (road == null ? `걸어서 약 ${walk(straight)}분 (직선 ${kmText(straight)})` : `걸어서 약 ${Math.max(1, Math.round((road / 4) * 60))}분 (길로 ${kmText(road)})`);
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
  const all = it.cats.flatMap((cat) => (area.q[cat] ?? []).map(([name, bits, count]) => ({ name, bits, count, cat, slug })))
    .filter((s) => !it.re || it.re.test(s.name.replace(/\s/g, ''))).sort((a, b) => votes(b.bits) - votes(a.bits) || b.count - a.count);
  const strong = all.filter((s) => votes(s.bits) >= 2);
  return strong.length ? strong : all;
}

/** 한 동네에서 들를 곳마다 가게를 AI 추천 수 순으로 모은다. 추천이 모자라면 null */
function shopsIn(area, slug, slots, min) {
  const out = [];
  for (const cats of slots) {
    const list = cats
      .flatMap((cat) => (area.q[cat] ?? []).map(([name, bits, count]) => ({ name, bits, count, cat, slug })))
      .filter((s) => votes(s.bits) >= Math.min(2, min))
      .sort((a, b) => votes(b.bits) - votes(a.bits) || b.count - a.count);
    if (!list.length || votes(list[0].bits) < min) return null;
    out.push(list);
  }
  return out;
}

/**
 * 만날 동네 고르기.
 * 1) 가장 멀리서 오는 사람의 거리가 제일 짧은 동네를 '한가운데'로 잡고
 * 2) 거기서 조금(2~3km)만 더 가도 되는 동네 가운데 AI 추천이 더 모인 곳이 있으면 그리로 옮긴다
 */
export function choose(areas, starts, codes = USUAL) {
  const slots = slotsOf(codes);
  const all = Object.entries(areas)
    .map(([slug, area]) => {
      const shops = shopsIn(area, slug, slots, 2);
      if (!shops) return null;
      const far = starts.map((at) => km(at, area.at));
      return { slug, name: area.n, at: area.at, shops, far, max: Math.max(...far), sum: far.reduce((a, b) => a + b, 0), power: shops.reduce((n, l) => n + votes(l[0].bits), 0) };
    })
    .filter(Boolean)
    .sort((a, b) => a.max - b.max || a.sum - b.sum);
  if (!all.length) return null;
  const middle = all[0], room = middle.max + Math.min(3, Math.max(2, middle.max * 0.15));
  const apart = Math.max(...starts.flatMap((a) => starts.map((b) => km(a, b))));
  // 가운데에 갈 만한 동네가 없어 한쪽으로 치우쳤으면, 더 치우치지 않게 옮기지 않는다
  const wide = apart > 15 && middle.max > apart * 0.68;
  const best = wide ? middle : all.filter((x) => x.max <= room).sort((a, b) => b.power - a.power || a.max - b.max)[0];
  return { ...best, middle, moved: best !== middle, wide };
}

/** 동네를 정해 두고 그 안에서 들를 곳만 고르기 (질문마다 열리는 페이지) */
export function inside(areas, slug, codes) {
  const area = areas[slug], shops = shopsIn(area, slug, codes.map((c) => item(c).cats), 1);
  return shops && { slug, name: area.n, at: area.at, shops, far: [] };
}

/** 왜 이 동네인지 한두 문장 */
export function reason(pick) {
  const say = (p) => p.shops.map((l) => `${CAT_NAME[l[0].cat]} ${votes(l[0].bits)}곳`).join(', ');
  const { middle } = pick, more = pick.max - middle.max;
  if (pick.wide) return `딱 가운데에는 AI 추천이 모인 동네가 없어요. 추천이 있는 동네 가운데 가장 멀리서 오는 사람이 가장 덜 움직이는 곳이 ${pick.name}${josa(pick.name, '이에요', '예요')}. 1위 가게를 추천한 AI: ${say(pick)}`;
  if (!pick.moved) return `가장 멀리서 오는 사람이 가장 덜 움직이는 동네예요. 1위 가게를 추천한 AI: ${say(pick)}`;
  const from = `거리만 재면 ${middle.name}${josa(middle.name, '이', '가')} 한가운데예요.`;
  const to = more < 0.1 ? `그런데 거의 같은 거리에 AI 추천이 더 모인 ${pick.name}${josa(pick.name, '이', '가')} 있어요.` : `그런데 ${kmText(more)}만 더 가면 AI 추천이 더 모인 ${pick.name}${josa(pick.name, '이에요', '예요')}.`;
  return `${from} ${to} 1위 가게를 추천한 AI: ${pick.name} ${say(pick)} / ${middle.name} ${say(middle)}`;
}

/** 여섯 칸 핀: 추천한 AI의 칸만 색을 칠한다 */
export const pin = (bits, label = '') => {
  const at = (deg) => { const t = (deg * Math.PI) / 180; return `${(60 + 32 * Math.sin(t)).toFixed(1)} ${(48 - 32 * Math.cos(t)).toFixed(1)}`; };
  const ring = COLOR.map((c, i) => `<path fill="none" stroke-width="13" stroke="${(bits >> i) & 1 ? c : '#b3bbc6'}" d="M${at(i * 60 + 4)}A32 32 0 0 1 ${at(i * 60 + 56)}"/>`).join('');
  return `<svg viewBox="16 4 88 112" aria-hidden="true"><path fill="#16181d" d="M60 4c25 0 44 19.500 44 44 0 26-24 43-44 68C40 91 16 74 16 48 16 23.500 35 4 60 4z"/><circle cx="60" cy="48" r="39" fill="#fff"/>${ring}${label === '' ? '' : `<text x="60" y="61.500" text-anchor="middle" font-size="38" font-weight="900" fill="#16181d">${label}</text>`}</svg>`;
};

/** 두 출발지 사이 어디서 만나는지: 선 위의 핀 자리가 실제 거리 비율이다 */
function way(starts, pick) {
  if (!starts.length) return '';
  if (starts.length !== 2)
    return `<ul class="from">${starts.map((s, i) => `<li><b>${esc(s.n)}</b> ${kmText(pick.far[i])}</li>`).join('')}</ul>`;
  const [a, b] = pick.far, x = Math.min(82, Math.max(18, (a / (a + b || 1)) * 100));
  return `<div class="way" style="--x:${x.toFixed(1)}%"><span class="a"><b>${esc(starts[0].n)}</b>${kmText(a)}</span><span class="b"><b>${esc(starts[1].n)}</b>${kmText(b)}</span><i>${pin(63)}</i></div><p class="straight">거리는 직선으로 쟀어요.</p>`;
}

const clock = (t, add) => { if (!t) return ''; const d = new Date(new Date(t).getTime() + add * 60000); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dayText = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };

/**
 * 약속 쪽지 한 장.
 * starts [{n}], pick = choose() 결과, stops = 들를 가게 [{name,bits,cat,slug,url?,addr?,at?}], when = '2027-01-09T18:30' 또는 ''
 */
export function note({ starts, pick, stops, when = '', week, head = '', why = '', area }) {
  let clockAt = 0;
  const items = stops.map((s, i) => {
    const before = stops[i - 1], gap = before?.at && s.at ? km(before.at, s.at) : null, at = clockAt;
    clockAt += s.min ?? 90;
    const label = s.label ?? CAT_NAME[s.cat], link = s.url ?? mapSearch(area, s.name);
    return `${i ? `<li class="gap"${gap == null ? ' hidden' : ''}>${gap == null ? '' : gapText(gap)}</li>` : ''}<li class="stop"><i>${pin(s.bits ?? 0, stops.length > 1 ? i + 1 : '')}</i><div>
<p class="what">${when ? `<time>${clock(when, at)}</time> ` : ''}${esc(label)}</p><h3>${esc(s.name)}</h3><p class="by">${s.bits ? `AI ${votes(s.bits)}곳이 추천: ${AI.filter((_, k) => (s.bits >> k) & 1).join(', ')}` : s.at ? '가까운 곳을 카카오맵에서 찾았어요. AI 추천은 아니에요.' : `${esc(area)}에서 알맞은 곳을 찾지 못했어요. 지도에서 직접 골라 주세요.`}</p>${s.addr ? `<p class="addr">${esc(s.addr)}</p>` : ''}
<p class="links"><a href="${esc(link)}" target="_blank" rel="noopener">${s.url ? '평점·리뷰 보기' : '카카오맵에서 찾기'}</a>${s.bits ? `<a href="${proof(s.cat, s.slug)}" target="_blank" rel="noopener">GenRank.com 근거</a>` : ''}</p></div></li>`;
  }).join('');
  return `<p class="bh">${head || (when ? `${dayText(when)} 약속` : '약속 쪽지')}</p>
<div class="win"><h2>${esc(pick.name)}에서 만나요</h2>${way(starts, pick)}<p class="why">${why || esc(reason(pick))}</p></div>
<ol class="stops">${items}</ol><p class="week">AI 추천: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> ${weekText(week)} 측정</p>`;
}
