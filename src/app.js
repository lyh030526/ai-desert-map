// 화면 조작: 출발지 고르기, 카카오 지도, 친구에게 보내기, 달력, 지난 약속
import { pageOf, call, fate, weekly, reply, backing, past4, dayText, ITEMS, FOODS, USUAL, item, aiShops, ahead, repay, promised, field, debt, choose, note, km, minText, EVEN, NONE, gapText, votes, proof, CAT_NAME, pin, esc, josa, apart, news, trend, seal, treat, till, worth } from './meet.mjs';
import { rails, mins } from './rail.mjs';
import { picture, send } from './card.mjs';

const $ = (s) => document.querySelector(s);
const base = document.documentElement.dataset.base;
const get = (file) => fetch(`${base}/data/${file}`, { signal: AbortSignal.timeout?.(15000) }).then((r) => { if (!r.ok) throw Error(file); return r.json(); });
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = (t) => { $('#msg').textContent = t; };
/** 찾는 중(busy)·느림(slow)·결과 없음(none)·자료 오류(down)·지도 오류(map) 안내. 문구는 page.html의 #says에 있다 */
const tell = (state) => say($(`#says [data-state=${state}]`).textContent);

// ---- 자료: 처음 필요할 때 한 번만 받는다 ----
let dataP;
const load = () => (dataP ??= Promise.all([get('meet.json'), get('rail.json')]).then(([d, net]) => { rails(net); return d; }).catch((e) => { dataP = null; throw e; }));

// ---- 카카오 지도 (안 열리면 지도와 역 이름 찾기만 빠진다) ----
let kakaoP;
const kakao = () => (kakaoP ??= get('map.json').then(({ kakao: key }) => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`;
  s.onload = () => window.kakao.maps.load(() => ok(window.kakao.maps));
  s.onerror = () => no(Error('map'));
  document.head.append(s);
})));
const limit = (p, ms, other) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(other), ms))]);
const search = async (text, opt = {}) => {
  const K = await kakao();
  return limit(new Promise((ok) => new K.services.Places().keywordSearch(text, (d, st) => ok(st === 'OK' ? d : []), opt)), 5000, []);
};

// ---- 출발지 칸 ----
const WHO = ['내', '친구', '친구 2', '친구 3'];
let people = [{ n: '' }, { n: '' }], asked = false, course = [...USUAL];
const label = (i) => (asked ? ['친구', '내', '친구 2', '친구 3'][i] : WHO[i]);
const mine = () => (asked ? 1 : 0);

let kept = ''; // 이 화면에서 이미 보내거나 달력에 넣은 약속의 날짜
let earlier = []; // 지난번보다 더 전에 만난 곳들 [{n, at}], 오래된 순서
let goal = null; // 지난 약속 때 말한 다음 동네. 지난번이나 사람을 고치면 잊는다
let openL = false; // 지난번 칸은 부르면 편다
let last = null, noLast = false; // 지난번: {n, at} 또는 지금까지 합친 시간 {n, far, sum}
const spotOf = (i) => (i === 'L' ? last : people[i]);
function rows() {
  $('#people').innerHTML = people.map((p, i) => field(i, `<i>${label(i)} 출발지</i><u aria-hidden="true">${i === mine() ? '나' : '친구'}</u>`, p.n, i === mine() ? '예: 노원역' : '예: 부천역',
    i === mine() ? '<button type="button" class="side" data-here>내 위치</button>' : i > 1 ? `<button type="button" class="side" data-drop="${i}">빼기</button>` : asked ? '' : '<button type="button" class="side" id="invite" aria-label="친구에게 출발지 물어보기">물어보기</button>')).join('');
  lastRow();
}
function lastRow() {
  const trio = people.length === 2 && !earlier.length && (!last?.at || living()); // 둘이면 나, 친구, 지난번을 한 줄에
  $('#f').classList.toggle('trio', trio);
  $('#last').classList.toggle('shut', !trio && !openL && !last && !earlier.length);
  $('#last').innerHTML = '<button type="button" class="add-last" data-last>+ 지난번에 만난 곳</button>' + field('L', `지난번<em> 만난 곳</em> <span>${earlier.length ? `그전에 ${earlier.map((e) => esc(e.n)).join(', ')}` : '처음이면 비워 두세요'}</span>`, last?.n ?? '', '예: 영등포',
    last?.at && earlier.length < 9 ? '<button type="button" class="side" data-before>+ 한 번 더</button>' : earlier.length ? '<button type="button" class="side" data-clear>지우기</button>' : '');
}
const sq = (s) => s.replace(/\s/g, '').toLowerCase();
/** 자세한 주소 찾기. 집 주소가 링크로 퍼지지 않게 이름과 좌표는 동까지만 남긴다 */
const address = async (text) => {
  const K = await kakao();
  const list = await limit(new Promise((ok) => new K.services.Geocoder().addressSearch(text, (d, st) => ok(st === 'OK' ? d : []))), 5000, []);
  const { places } = await load();
  return list.slice(0, 3).map((d) => {
    const at = [+d.x, +d.y], [n, , x, y] = nearest(places, at);
    return { n: d.address?.region_3depth_name || n, sub: `${d.road_address?.address_name ?? d.address_name} (친구에게는 동 이름만 보여요)`, at: [x, y] };
  });
};
const nearest = (places, at) => places.filter((q) => /[동읍면가]$/.test(q[0])).reduce((a, b) => (km(at, [b[2], b[3]]) < km(at, [a[2], a[3]]) ? b : a));
/** 적은 말로 출발지 찾기: 주소면 주소로, 아니면 역 → 동네 이름 → 장소 순서 */
async function suggest(text) {
  const q = sq(text), bare = q.replace(/역$/, ''), out = [];
  if (q.length < 2) return out;
  const add = (o) => { if (out.length < 6 && !out.some((x) => x.n === o.n && km(x.at, o.at) < 8)) out.push(o); };
  if (/(로|길|동|리|가)\s*(산\s*)?\d/.test(text)) (await limit(address(text).catch(() => []), 2500, [])).forEach(add);
  const spots = (await limit(search(text, { size: 12 }).catch(() => []), 1500, [])).map((d) => ({ n: d.place_name.replace(/역 .*$/, '역'), sub: d.address_name.split(' ').slice(0, 3).join(' '), at: [+d.x, +d.y], station: d.category_group_code === 'SW8' }));
  spots.filter((o) => o.station && sq(o.n).startsWith(bare)).forEach(add);
  const { places } = await load();
  for (const test of [(n) => n === q || n === bare, (n) => n.startsWith(bare), (n, sub) => (sub + n).includes(bare)])
    for (const [n, sub, x, y] of places) if (out.length < 5 && test(sq(n), sq(sub))) add({ n, sub, at: [x, y] });
  spots.filter((o) => !o.station).forEach(add);
  return out;
}
let typing = 0;
// ---- 첫 화면의 채우는 차용증: 한 칸만 바꿔도 빚이 그 자리에서 바뀐다. 비운 칸은 예시로 셈한다 ----
const peek = {}; // 적는 동안 가장 그럴듯한 곳 {칸: {n, at}}
let towns = null; // 동네 자료가 오면 차용증이 갚을 동네까지 부른다
let trial = false; // 빈칸 그대로 눌러 예시로 해 보는 중
const living = () => demoPage.home && !asked && !books.length && people.length === 2;
function live() {
  if (!living()) return;
  lotOf();
  const spot = (i) => { const v = spotOf(i); return v?.at ? v : v?.n && peek[i]?.q === v.n ? peek[i] : null; };
  const mineAt = [0, 1, 'L'].map(spot), box = $('.iou');
  if (!mineAt.some(Boolean)) { if (box.dataset.live) { delete box.dataset.live; box.innerHTML = was.iou; $('#reply').innerHTML = was0; } return; }
  const [x, y] = [0, 1].map((i) => mineAt[i] ?? demoPage.starts[i]), at = mineAt[2] ?? was.last, far = at && [x, y].map((s) => mins(s.at, at.at)), gap = at ? Math.abs(Math.round(far[0]) - Math.round(far[1])) : 0, none = gap < NONE, all = mineAt.every(Boolean);
  const to = towns && choose(towns, [x.at, y.at], course, far);
  if (!towns) load().then((d) => { towns = d.areas; live(); }).catch(() => {});
  box.dataset.live = '1';
  if (to) $('#reply').innerHTML = reply(to, far, none);
  box.innerHTML = `<p class="no">${all ? '우리 시간 차용증' : '남은 빈칸은 예시예요'}</p><h1>${none ? '아직 서로<br>빚이 없어' : `${far[0] > far[1] ? '너 나한테' : '내가 너한테'}<br><em>${minText(gap)}</em> 빚졌어`}</h1><p class="owes">${at ? `${esc(at.n)}까지 ${esc(x.n)} ${Math.round(far[0])}분, ${esc(y.n)} ${Math.round(far[1])}분.${none ? '' : ' 차이가 빚이야.'}` : '지난번에 만난 곳을 적으면 빚이 나와요.'}</p>${to ? call(to, far, none) : '<p class="call">갚을 동네를 찾는 중</p>'}${none ? '' : seal(false)}`;
}
/** 내 출발지를 적으면, 우리 동네가 친구들보다 더 오래 가는 동네인지 알려 준다 */
function lotOf() {
  const box = $('#lotsay'), all = demoPage.lot, seen = (i) => people[i]?.at ?? (people[i]?.n && peek[i]?.q === people[i].n ? peek[i].at : null);
  if (!box) return;
  const town = (at) => at && ((t) => (km(at, [t[1], t[2]]) > 12 ? 0 : t))(all.reduce((a, b) => (km(at, [b[1], b[2]]) < km(at, [a[1], a[2]]) ? b : a)));
  const mine = town(seen(0)), friend = town(seen(1)), [n, , , lose, slug, win, old, now] = mine || all[0];
  $('#weeksay').innerHTML = weekly(...(mine ? [n, old, now] : demoPage.star), `${base}/week/`, mine ? slug : demoPage.cites[1] ?? demoPage.cites[0]);
  if (mine !== 0) $('#town').value = slug;
  $('#cite').innerHTML = backing([...new Set(mine ? [slug, ...(friend ? [friend[4]] : [])] : demoPage.cites)].map((k) => [all.find((t) => t[4] === k)[0], k]), demoPage.week);
  box.innerHTML = mine === 0 ? `우리 동네는 아직 수도권 ${all.length}곳에 없어요` : fate(n, all.length - 1, lose, win, `${base}/lot/${slug}/`, mine && friend && friend !== mine ? [friend[0], friend[3], friend[5]] : null);
}
const was0 = $('#reply')?.innerHTML; // 적기 전의 예시 답장
const early = $('#town')?.selectedOptions[0]; // 스크립트가 열리기 전에 먼저 고른 동네
// 적지 않고 동네만 골라도 카드와 차용증이 함께 바뀐다
$('#town')?.addEventListener('change', (e) => {
  const t = demoPage.lot.find((x) => x[4] === e.target.value);
  people[0] = { n: t[0], at: [t[1], t[2]] }; $('#p0').value = t[0]; goal = null; trial = false; forget(); live();
});
$('#telltown')?.addEventListener('click', async () => {
  const t = demoPage.lot.find((x) => x[4] === $('#town').value);
  if (await send(`${location.origin}${base}/lot/${t[4]}/`, `${t[0]} 사람은 ${demoPage.lot.length - 1}번 중 ${t[3]}번 손해래. 너희 동네는?`) === 'copy') $('#msg').textContent = '복사했어요. 카톡에 붙여 넣으세요.';
});
/** 지난번에 만난 곳까지 적었으면 보내지 않아도 장부에 남긴다. 다음에 열면 그 빚부터 보인다 */
function jot(who, back) {
  const met = store.get('met') ?? [], key = who.map((p) => p.n).sort().join(), ours = (m) => m.people?.map((p) => p.n).sort().join() === key;
  if (asked || trial || who.length !== 2 || met.some((m) => ours(m) && !m.jot) || (!last?.at && !noLast)) return;
  const rest = met.filter((m) => !ours(m));
  store.set('met', last?.at && back ? [{ area: last.n, shops: [], t: '', url: link(), people: who.map(({ n, at }) => ({ n, at })), far: back.far.map((d) => +d.toFixed(1)), base: null, u: 'm', jot: 1 }, ...rest].slice(0, 30) : rest);
  past();
}
async function onType(input) {
  const i = input.dataset.i, my = ++typing, list = $(`#s${i}`);
  goal = null; trial = false;
  if (i === 'L') { last = input.value.trim() ? { n: input.value } : null; noLast = !last; } else { people[i] = { n: input.value }; forget(); }
  live();
  await new Promise((ok) => setTimeout(ok, 180));
  if (my !== typing) return;
  const found = await suggest(input.value).catch(() => []);
  if (found[0]) { peek[i] = { n: found[0].n, at: found[0].at, q: input.value }; live(); }
  if (my !== typing || document.activeElement !== input) return;
  list.hidden = !found.length;
  input.setAttribute('aria-expanded', String(!!found.length));
  list.innerHTML = found.map((o, k) => `<li role="option"><button type="button" data-k="${k}"><b>${esc(o.n)}</b> <small>${esc(o.sub)}</small></button></li>`).join('');
  list.found = found;
}
/** 가게마다 그 가게가 실린 SixPick 페이지를 붙인다 */
const paged = (s) => { const to = pageOf(now.areas, s); return to && !location.pathname.endsWith(`/${to[0]}`) ? { ...s, page: [`${base}/${to[0]}`, to[1]] } : s; };
const shut = () => document.querySelectorAll('.sug').forEach((l) => { l.hidden = true; });
/** 사람이 바뀌면, 그 사람들끼리 합쳐 둔 시간은 더 쓰지 않는다 */
function forget() { goal = null; noLast = false; if (last?.far) { last = null; if ($('#pL')) $('#pL').value = ''; } }
function take(i, o) {
  typing++;
  const spot = { n: o.n, at: o.at.map((v) => +v.toFixed(3)) };
  goal = null; cup = false;
  if (i === 'L') { last = spot; lastRow(); } else { people[i] = spot; forget(); }
  if (+i === mine()) store.set('start', spot);
  $(`#p${i}`).value = o.n;
  shut();
  say('');
  live();
  const next = people.findIndex((p) => !p.at);
  if (next < 0 && living()) return $(last || noLast ? '#go' : '#pL').focus(); // 첫 화면에서는 바뀐 빚을 먼저 보고 단추로
  if (next < 0) go(); else if (i !== 'L') $(`#p${next}`).focus();
}
const PER = 2; // 옛 장부의 1km를 몇 분으로 볼지. 수도권 990쌍에서 거리 차이와 시간 차이를 견준 값
/** 거리(km)로 적던 옛 장부를 시간(분)으로 바꾼다 */
function renew() {
  const met = store.get('met') ?? [], turn = (l) => l.map((d) => +(d * PER).toFixed(1));
  if (met.some((m) => m.u !== 'm')) store.set('met', met.map((m) => (m.u === 'm' || !m.far ? m : { ...m, u: 'm', far: turn(m.far), base: m.base && { ...m.base, far: turn(m.base.far) } })));
}
/** 시간 장부 읽기: 같은 사람들과 만난 약속을 오래된 순서로 모은다. base는 손으로 적거나 링크로 받은 그 이전 시간 */
function ledger(who, skip = null) {
  const hist = [], met = [];
  for (const m of store.get('met') ?? []) {
    if (!m.far || m.people?.length !== who.length || m.t === skip) continue;
    const at = who.map((p) => m.people.findIndex((q) => q.n === p.n && km(q.at, p.at) < 1.5));
    if (new Set(at).size < who.length || at.includes(-1)) continue;
    const mine = (f) => at.map((k) => f[k]);
    if (m.cup) hist.unshift({ n: '커피', far: mine(m.cup), cup: true }); // 사서 갚은 만큼은 덜 걸린 사람의 시간에 더한다
    hist.unshift({ n: m.area, far: mine(m.far) }); met.push({ ...m, far: mine(m.far) });
    if (m.base) { hist.unshift({ n: m.base.n, far: mine(m.base.far) }); break; }
  }
  return hist.length ? { times: hist.filter((h) => !h.cup).length, n: hist.findLast((h) => !h.cup).n, far: who.map((_, i) => hist.reduce((x, h) => x + h.far[i], 0)), hist, sum: hist.length > 1, auto: true, met } : null;
}
const recall = (who) => ledger(who, when());
/** 지난번 칸을 저마다 걸린 시간으로 바꾼다 */
function travelled(l, who) {
  const spots = l?.at ? [...earlier, l] : l ? [] : earlier;
  if (!spots.length) return l && { ...l, far: l.far };
  const hist = spots.map((s) => ({ n: s.n, far: who.map((p) => mins(p.at, s.at)) }));
  return { n: hist.at(-1).n, hist, sum: hist.length > 1, far: who.map((_, i) => hist.reduce((x, h) => x + h.far[i], 0)) };
}
async function here() {
  say('내 위치를 확인하고 있어요');
  try {
    const p = await new Promise((ok, no) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, { timeout: 10000, maximumAge: 120000 }) : no()));
    const at = [p.coords.longitude, p.coords.latitude], { places } = await load();
    // 정확한 위치 대신 가장 가까운 동 이름과 그 가운데 좌표만 쓴다
    const [n, , x, y] = nearest(places, at);
    take(mine(), { n, at: [x, y] });
  } catch (e) {
    say(e?.code === 1 ? '위치 사용이 꺼져 있어요. 브라우저에서 허용하거나, 역이나 동 이름을 적어 주세요.' : '위치를 찾지 못했어요. 역이나 동 이름을 적어 주세요.');
  }
}

// ---- 약속 짜기 ----
const FIT = { k: /카페|제과|디저트|커피|브런치/, w: /음식점/, j: /음식점/, c: /음식점/, s: /스터디|독서실|카페/, n: /네일|미용/, h: /미용|헤어/, g: /스포츠|헬스|필라테스|요가|운동/ };
const pairs = (t) => { const s = new Set(); for (let i = 0; i < t.length - 1; i++) s.add(t.slice(i, i + 2)); return s; };
const alike = (a, b) => { const x = pairs(sq(a.replace(/[()&·,.]/g, ''))), y = pairs(sq(b.replace(/[()&·,.]/g, ''))); let n = 0; for (const t of x) if (y.has(t)) n++; return n / Math.min(x.size || 1, y.size || 1); };
const found = new Map();
/** 가게 이름으로 실제 위치 찾기. 이름·업종·거리가 모두 맞을 때만 그 가게로 본다 */
function locate(shop, area) {
  const key = `${shop.slug}|${shop.cat}|${shop.name}`;
  if (!found.has(key)) found.set(key, (async () => {
    const bare = shop.name.replace(/\([^)]*\)/g, ' ').trim();
    for (const text of [`${area.n} ${bare}`, bare]) {
      const hit = (await search(text, { size: 8 })).map((d) => ({ d, s: alike(shop.name, d.place_name), far: km([+d.x, +d.y], area.at) }))
        .filter((x) => x.s >= 0.6 && x.far < 20 && FIT[shop.cat].test(x.d.category_name)).sort((a, b) => b.s - a.s || a.far - b.far)[0];
      if (hit) return { at: [+hit.d.x, +hit.d.y], url: hit.d.place_url.replace(/^http:/, 'https:'), addr: hit.d.road_address_name || hit.d.address_name };
    }
    return null;
  })().catch(() => null));
  return found.get(key);
}
/** 다른 날 약속에서 이미 간 가게 */
const been = () => new Set((store.get('met') ?? []).filter((m) => m.t !== when()).flatMap((m) => m.shops));
/** 코스 조합 만들기: AI 추천이 많고 서로 걸어갈 만한 가게부터. AI 추천이 없는 칸은 비워 두고 build에서 채운다 */
async function courses(slug, area, items) {
  const gone = been(), many = items.length > 2 ? 5 : 7;
  const lists = await Promise.all(items.map(async (it) => {
    const top = aiShops(area, slug, it).slice(0, many), spot = await limit(Promise.all(top.map((s) => locate(s, area))), 7000, []);
    return top.map((s, i) => ({ ...s, ...(spot[i] ?? {}), min: it.min, label: it.re ? it.n : undefined }));
  }));
  let rows = [{ c: [], p: 0, last: null }];
  for (const list of lists) {
    if (!list.length) { rows = rows.map((r) => ({ ...r, c: [...r.c, null] })); continue; }
    // 비워 두는 쪽(-1.5점)이 나으면 = 추천 가게가 1~2km 넘게 떨어져 있으면, 가까운 곳을 카카오맵에서 찾는다
    rows = rows.flatMap((r) => [...(r.last ? [{ ...r, c: [...r.c, null], p: r.p - 1.5 }] : []), ...list.filter((s) => !r.c.some((x) => x?.name === s.name)).map((s) => ({
      c: [...r.c, s], last: s.at ?? r.last,
      p: r.p + votes(s.bits) - (s.at ? 0 : 1.5) - (gone.has(s.name) ? 6 : 0) - (s.at && r.last ? km(s.at, r.last) * 3 : 0),
    }))]).sort((x, y) => y.p - x.p).slice(0, 40);
  }
  return rows.map((r) => r.c);
}
/** AI 추천이 없는 칸을 바로 앞(없으면 뒤) 가게 가까이에서 카카오맵으로 채운다. turn = '다른 가게로'를 누른 횟수 */
async function fill(row, items, pick, turn, wish) {
  // 코스에 자리가 잡힌 가게가 하나도 없으면, 그 동네에서 AI 추천이 가장 많은 가게 둘레를 본다
  let heart = pick.at;
  if (!row.some((s) => s?.at)) for (const s of pick.shops.map((l) => l[0])) { const spot = await limit(locate(s, { n: pick.name, at: pick.at }), 3000, null); if (spot) { heart = spot.at; break; } }
  const gone = been(), stops = [...row];
  for (const [i, it] of items.entries()) {
    if (stops[i]) continue;
    const at = stops.slice(0, i).reverse().find((s) => s?.at)?.at ?? stops.slice(i).find((s) => s?.at)?.at ?? heart;
    let list = [];
    for (const radius of [700, 2000]) {
      if (list.length) break;
      const K = await kakao().catch(() => null);
      if (!K) break;
      list = (await search(it.q, { location: new K.LatLng(at[1], at[0]), radius, size: 15 }).catch(() => [])).filter((d) => it.fit.test(d.category_name) && !stops.some((s) => s?.name === d.place_name));
    }
    const fresh = list.filter((d) => !gone.has(d.place_name)), use = fresh.length ? fresh : list;
    const d = use.find((x) => x.place_name === wish?.[i]) ?? use[turn % Math.min(use.length, 6)];
    stops[i] = d ? { name: d.place_name, at: [+d.x, +d.y], url: d.place_url.replace(/^http:/, 'https:'), addr: d.road_address_name || d.address_name, label: it.n, min: it.min } : { name: it.n, label: '직접 고르기', min: it.min, open: true };
  }
  return stops;
}

/** 약속이 나오면 입력칸을 한 줄로 접고, 할 일·날짜·사람 추가는 그때 보여 준다. 시간 장부는 쪽지 끝으로 옮긴다 */
function fold(done) {
  $('.ask').classList.toggle('done', done);
  $('#trip').hidden = !done;
  document.body.classList.toggle('met', done); // 약속이 나오면 데이터 이야기는 치운다
  $('#tune').hidden = !now || now.quiet === 'demo';
  if (done) {
    const { people: who, back } = now, many = back && (back.sum || back.hist?.length > 1);
    $('#trip').innerHTML = `<p><b>${who.map((p) => esc(p.n)).join(' · ')}</b> <span>${back ? (many ? `지난번 ${esc(back.n)}까지 합쳐서` : `지난번 ${esc(back.n)}`) : '첫 약속'}</span></p><button type="button" data-edit>고치기</button>`;
    $('#out').append($('#past'));
  } else $('#f').before($('#past'));
}
let cup = false; // 이번 약속의 빚을 커피로 갚기로 했는지
let now = null, run = 0; // now = {pick, list, k, area, week}
let slow = 0;
async function go(wish, quiet, who = people, prev = null) {
  if (quiet) return decide(wish, quiet, who, prev);
  clearTimeout(slow);
  tell('busy');
  const timer = slow = setTimeout(() => tell('slow'), 4000);
  try { return await decide(wish, quiet, who, prev); } finally { clearTimeout(timer); }
}
async function decide(wish, quiet, who, prev) {
  const my = ++run;
  try { await load(); } catch { return tell('down'); }
  // 고르지 않고 적기만 한 출발지도 버튼 한 번에 모두 찾는다
  for (const [i, p] of who.entries()) {
    if (p.at) continue;
    const typed = p.n.trim(), [o] = typed.length > 1 ? await suggest(typed).catch(() => []) : [];
    if (my !== run) return;
    if (!o) { say(typed.length > 1 ? `"${typed}"${josa(typed, '을', '를')} 찾지 못했어요. 역, 동 이름이나 주소로 적어 주세요.` : `${label(i)} 출발지를 적어 주세요.`); fold(false); return $(`#p${i}`).focus(); }
    typing++;
    const spot = { n: o.n, at: o.at.map((v) => +v.toFixed(3)) };
    who[i] = spot;
    if (who === people) { forget(); $(`#p${i}`).value = o.n; if (i === mine()) store.set('start', spot); shut(); }
  }
  const ready = who.map((p) => ({ ...p }));
  if (!quiet) {
    // 약속을 보낸 뒤 날짜를 바꾸면 다음 약속이다: 방금 약속까지 합친 시간에서 이어 간다
    if (kept && kept !== when()) { last = null; noLast = false; earlier = []; }
    kept = '';
    if (last && !last.at && !last.far) {
      const [o] = await suggest(last.n).catch(() => []);
      if (!o) { say(`지난번에 만난 "${last.n}"${josa(last.n, '을', '를')} 찾지 못했어요. 동네나 역 이름으로 적거나 비워 주세요.`); openL = true; fold(false); $('#last').classList.remove('shut'); return $('#pL').focus(); }
      last = { n: o.n, at: o.at.map((v) => +v.toFixed(3)) };
      lastRow();
    }
    if (!last && !noLast && !earlier.length) { last = recall(ready); goal = last?.met[0].then ?? null; lastRow(); }
  }
  const back = travelled(quiet ? prev : last, ready);
  if (!quiet) $('#go').setAttribute('aria-busy', 'true');
  try {
    const { areas, week } = await load(), way = (!quiet && goal && back && promised(areas, ready.map((p) => p.at), course, back.far, goal)) || choose(areas, ready.map((p) => p.at), quiet ? USUAL : course, back?.far);
    // 사서 갚기로 하면 멀리 갈 까닭이 없다: 가운데에서 만나고 남는 시간만 산다
    const near = cup && back && way && choose(areas, ready.map((p) => p.at), quiet ? USUAL : course), pick = near && treat(near.far, back) ? { ...near, via: way.name } : way;
    if (back && pick === way && !treat(way.far, back)) cup = false;
    if (!pick) return tell('none');
    const area = areas[pick.slug], items = (quiet ? USUAL : course).map(item), list = await courses(pick.slug, area, items);
    if (my !== run) return;
    if (wish?.length) { const w = list.findIndex((c) => c.every((s, i) => !s || s.name === wish[i])); if (w > 0) list.unshift(...list.splice(w, 1)); }
    const stops = await fill(list[0], items, pick, 0, wish);
    if (my !== run) return;
    now = { areas, pick, plan: back ? ahead(areas, ready.map((p) => p.at), quiet ? USUAL : course, pick, back.far) : null, then: back ? null : repay(areas, ready.map((p) => p.at), quiet ? USUAL : course, pick), list, items, k: 0, stops, area, week, people: ready, quiet, back };
    if (!quiet) { say(''); jot(ready, back); }
    draw();
    if (!quiet && innerWidth < 900) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  } catch {
    tell('down');
  } finally { if (my === run) $('#go').removeAttribute('aria-busy'); }
}
const when = () => $('#when').value;
// 도장: 받은 친구가 답장에 찍는다. 동네나 때가 바뀌면 지워진다
let stamp = '', stampBy = '';
const deal = () => `${now.pick.slug}|${when()}|${cup}`;
/** same: 주소창에 남길 때는 받은 순서를 그대로 둔다 */
const link = (invite, same) => {
  const q = new URLSearchParams(), all = now?.people ?? people, flip = asked && !same && all.length > 1, order = flip ? [all[1], all[0], ...all.slice(2)] : all;
  for (const p of invite ? [people[mine()]] : order) q.append('p', `${p.n}~${p.at.join('~')}`);
  const back = last?.far ? now?.back : null;
  if (!invite && back) q.set('b', [...(flip ? [back.far[1], back.far[0], ...back.far.slice(2)] : back.far).map((d) => d.toFixed(1)), back.sum ? 1 : 0, back.n].join('~'));
  else for (const s of last?.at ? [...earlier, last] : earlier) q.append('l', `${s.n}~${s.at.join('~')}`);
  if (!invite && now?.pick.kept) q.set('g', now.pick.slug);
  if (!invite && cup && owing()) q.set('c', '1');
  q.set('k', (now && !invite ? now.items.map((x) => x.code) : course).join(','));
  if (when()) q.set('t', when());
  if (!invite && now && stamp === deal() && (stampBy === 'me') !== !!same) q.set('y', '1');
  if (!invite && now) q.set('s', now.stops.map((s) => s.name).join('~'));
  return `${location.origin}${base}/?${q}`;
};
/** 이번 약속까지의 빚을 사서 갚는다면 막대에 더할 시간 */
const owing = () => (now && till(now.stops) ? treat(now.pick.far, now.back) : null);
function draw() {
  document.body.classList.remove('back');
  const { pick, stops, area, week } = now;
  for (const s of stops) s.run = trend(now.areas, s);
  fold(false);
  $('#out').innerHTML = `${note({ starts: now.people, pick, stops: stops.map(paged), when: now.quiet === 'demo' ? '' : when(), head: now.quiet === 'demo' ? $('#out .bh').textContent : '', week, area: area.n, last: now.back, plan: now.plan, then: now.then, cup, act: now.quiet === 'demo' ? $('#out .goto')?.outerHTML ?? '' : '', split: (cup && owing() ? '' : apart(now.areas, stops, now.people, pick, now.back)) })}${now.quiet === 'demo' ? $('#try')?.outerHTML ?? '' : `<div class="sendbar"><p class="done" id="done" role="status"></p><button type="button" class="main" data-act="send">친구에게 보내기</button></div><div class="acts"><button type="button" data-act="pic">${cup && owing() ? '시간 완납증' : '시간 차용증'}</button><button type="button" data-act="cal">달력에 넣기</button>${turns() > 1 ? '<button type="button" data-act="next">다른 가게로</button>' : ''}</div><div class="snap" id="snap"></div>`}`;
  if (now.quiet !== 'demo' && !now.back && now.people.length > 1) $('#out .win').insertAdjacentHTML('afterend', prior());
  const from = stops.filter((s) => s.bits && s.slug); // 맨 아래 출처도 지금 보이는 가게의 질문으로
  if (from.length) $('#srcs').innerHTML = ` (${from.map((s) => `<a href="${proof(s.cat, s.slug)}" target="_blank" rel="noopener">${esc(now.areas[s.slug].n)} ${CAT_NAME[s.cat]}</a>`).join(', ')})`;
  if (!now.quiet) fold(true);
  letter();
  if (!now.quiet) history.replaceState(null, '', link(false, true));
  if (!calm && !now.quiet) $('#out').animate([{ transform: 'translateY(14px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
  paint(stops);
  if (!now.quiet && stops.length > 1 && stops.every((s) => s.at)) road(stops.map((s) => s.at)).then((way) => measured(stops, way));
}
/** 보내는 글의 첫마디: 아직 답장 전이면 차용증부터 */
function iou() {
  const far = now.back?.far, gap = far?.length === 2 ? Math.abs(far[0] - far[1]) : 0;
  return gap < NONE || (now.back.sum && gap <= EVEN) ? '' : `${far[0] > far[1] ? '너 나한테' : '내가 너한테'} ${minText(gap)} 빚졌어. 열어서 도장 찍어 줘! `;
}
/** 받은 쪽 화면: 친구가 보낸 차용증, 또는 친구가 도장을 찍어 돌려보낸 답장 */
function letter() {
  if (!asked || now.quiet || now.people.length !== 2 || store.get('start')?.n === now.people[0].n) return;
  if (stamp === 'new') { stamp = deal(); stampBy = 'mate'; }
  const [mate, me] = now.people, { back, pick } = now, far = back?.far, gap = far ? Math.abs(far[0] - far[1]) : 0, none = gap < NONE || (back.sum && gap <= EVEN), iOwe = !none && far[1] < far[0];
  const signed = stamp === deal() && stampBy, place = `<b>${esc(pick.name)}</b>`, b = $('#out [data-act=send]');
  if (signed !== 'mate') b.textContent = signed ? '답장 다시 보내기' : '도장 찍고 답장하기';
  if (signed === 'mate') {
    b.textContent = '달력에 넣기'; b.dataset.act = 'cal'; // 답장까지 왔으니 남은 일은 달력뿐
    const pay = cup && owing() ? (owing()[0] ? 0 : 1) : none ? -1 : iOwe ? 1 : 0;
    $('#out').insertAdjacentHTML('afterbegin', `<div class="iou letter"><p class="no">${esc(mate.n)} 친구의 답장</p><h1>${pay < 0 ? `좋아,<br>${esc(pick.name)}에서 봐` : cup ? `커피는<br>${pay ? '네가' : '내가'} 사` : pay ? `그래, 네가<br>${esc(pick.name)}까지 와` : `${esc(pick.name)}까지<br>갚으러 갈게`}</h1><p class="owes">${none ? '' : `빚 ${minText(gap)}. `}${dayText(when())}, 도장까지 찍었어요.</p><i class="seal paid" aria-hidden="true">약속<br>도장</i></div>`);
    return;
  }
  if (none) return;
  $('#out').insertAdjacentHTML('afterbegin', `<div class="iou letter"><p class="no">${esc(mate.n)} 친구가 보낸 차용증</p><h1>${iOwe ? '내가 너한테' : '너 나한테'}<br><em>${minText(gap)}</em> 빚졌어</h1><p class="owes">${back.sum ? '지금까지' : `${esc(back.n)}까지`} ${esc(mate.n)} ${Math.round(far[0])}분, ${esc(me.n)} ${Math.round(far[1])}분.</p>${cup ? `<p class="call">이번엔 ${iOwe ? '내가' : '네가'} 커피로 갚기</p>` : call({ name: pick.name, far: [pick.far[1], pick.far[0]] }, [far[1], far[0]], false)}<i class="seal${signed ? ' paid slam' : ' blank'}" aria-hidden="true">${signed ? '약속<br>도장' : '여기에<br>도장'}</i></div>`);
}
/** 첫 약속이면 지난번에 만난 곳을 한 번 눌러 고르게 한다: 가깝지만 한쪽이 더 걸리는 동네 세 곳 */
function prior() {
  const near = Object.entries(now.areas).filter(([k, a]) => k !== now.pick.slug && !a.sido).map(([k, a]) => { const far = now.people.map((p) => mins(p.at, a.at)); return { k, n: a.n, top: Math.max(...far), gap: Math.max(...far) - Math.min(...far) }; })
    .filter((x) => x.gap > EVEN).sort((a, b) => a.top - b.top).slice(0, 3);
  return `<div class="prior"><p><b>지난번엔 어디서 만났어요?</b> 누르면 그 빚부터 갚아요</p><div class="chips small" role="group" aria-label="지난번에 만난 곳">${near.map((x) => `<button type="button" data-prior="${x.k}">${esc(x.n)}</button>`).join('')}<button type="button" data-prior="">다른 곳</button></div></div>`;
}
/** '다른 가게로'를 몇 번까지 바꿀 수 있는지 */
const turns = () => Math.max(Math.min(now.list.length, 12), now.stops.some((s) => !s.bits && !s.open) ? 6 : 1);
/** 이번 약속을 기억한다: 간 가게, 그리고 이번까지 저마다 걸린 시간(분) */
const keep = (again) => {
  const { stops, people: who, pick, back } = now, same = (m) => m.t === when() && m.people?.map((p) => p.n).sort().join() === who.map((p) => p.n).sort().join();
  const met = (store.get('met') ?? []).filter((m) => m.url !== link() && !same(m) && !(m.jot && m.people.map((p) => p.n).sort().join() === who.map((p) => p.n).sort().join())); // 적어만 둔 지난번은 이 약속의 base에 합쳐진다
  const before = again && (store.get('met') ?? []).find((m) => same(m) && m.cup); // 받은 약속을 다시 열어도, 커피로 갚아 둔 것은 지우지 않는다
  const paid = cup && owing() ? owing().map((d) => +d.toFixed(1)) : before ? who.map((p) => before.cup[before.people.findIndex((q) => q.n === p.n)] ?? 0) : null;
  kept = when();
  const base = back && !back.auto ? { n: back.n, far: back.far.map((d) => +d.toFixed(1)) } : null;
  store.set('met', [{ area: pick.name, shops: stops.map((s) => s.name), t: when(), url: link(), people: who.map(({ n, at }) => ({ n, at })), far: pick.far.map((d) => +d.toFixed(1)), base, then: paid ? undefined : now.then?.slug, u: 'm', ...(paid ? { cup: paid } : {}) }, ...met].slice(0, 30));
  past();
};
/** 장부가 있으면 맨 위 예시 차용증을 내 진짜 차용증으로 바꾼다 */
let sample = '';
const demoPage = JSON.parse($('#page').textContent);
let was = demoPage.was?.['seoul-yeongdeungpo']; // 첫 화면 예시에서 고른 지난번
function mine1() {
  const box = $('.iou'), b = books.find((x) => x.who.length === 2);
  $('.ask').classList.toggle('live', !!box && !b && !asked);
  if (!box) return;
  sample ||= box.innerHTML;
  if (!b) { box.innerHTML = sample; return live(); }
  const me = store.get('start')?.n, owe = debt(b.who.map((p) => p.n), b.far), even = owe.gap < NONE || (owe.gap <= EVEN && b.hist.length > 1);
  box.innerHTML = `<p class="no">${even ? '시간 완납증' : '시간 차용증'}</p><h1>${even ? '지금 서로<br>빚이 없어' : `${owe.from === me ? '내가 너한테' : '너 나한테'}<br><em>${minText(owe.gap)}</em> 빚졌어`}</h1><p class="owes">${even ? `${b.who.map((p) => esc(p.n)).join(' · ')} ${b.times}번 만났어요.` : `${esc(owe.from)}${josa(owe.from, '은', '는')} ${esc(owe.to)}에게. ${b.times}번 만났고, 커피로는 ${worth(owe.gap)}어치예요.`}</p><div class="pays"><button type="button" class="pay" data-next="${books.indexOf(b)}">${even ? '다음 약속 잡기' : '빚 갚을 곳 정하기'}</button>${even ? '' : `<button type="button" class="pay" data-settle="${esc(b.met[0].url)}">커피로 갚았어요</button>`}</div>${seal(even)}<div id="news"></div>`;
  fresh(b);
}
/** 다시 열었을 때: 지난번에 간 가게와 빚을 갚을 동네에서 이번 주 바뀐 것 */
async function fresh(b) {
  try {
    const { areas, week } = await load(), m = b.met[0], slug = Object.keys(areas).find((k) => areas[k].n === m.area && !areas[k].sido);
    const html = news(areas, { slug, shops: m.shops }, choose(areas, b.who.map((p) => p.at), USUAL, b.far), week);
    if ($('#news')) $('#news').innerHTML = html;
  } catch { /* 자료를 못 받아도 차용증은 그대로 쓴다 */ }
}
/** 시간 장부 보여 주기: 함께 만난 사람들마다 누가 얼마나 더 왔는지, 다음 약속 잡기, 안 만난 약속 빼기 */
let books = [];
function past() {
  books = [];
  for (const m of store.get('met') ?? []) if (m.far && !books.some((b) => b.key === m.people.map((p) => p.n).sort().join())) books.push({ key: m.people.map((p) => p.n).sort().join(), who: m.people, ...ledger(m.people) });
  $('#past').hidden = !books.length;
  document.body.classList.toggle('back', !!books.length && (!now || now.quiet === 'demo')); // 장부가 있는 사람에게는 예시를 숨긴다
  mine1();
  $('#past').innerHTML = `<details class="ledger"${now ? ' open' : ''}><summary><b>시간 장부</b> ${books.length === 1 ? `${books[0].times}번 만남` : `친구 ${books.length}팀`}</summary>${books.slice(0, 3).map((b, k) => {
    const top = Math.max(...b.far), gap = top - Math.min(...b.far), day = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
    return `<div class="book"><p><b>${b.who.map((p) => esc(p.n)).join(' · ')}</b> ${b.times}번. ${gap < NONE || (gap <= EVEN && b.hist.length > 1) ? '지금 서로 빚이 없어요.' : b.who.length === 2 ? `${debt(b.who.map((p) => p.n), b.far).who} <b>${minText(gap)}</b> 빚졌어요.` : `${esc(b.who[b.far.indexOf(top)].n)} 쪽이 <b>${minText(gap)}</b> 더 걸렸어요.`}</p><div class="two"><button type="button" class="main" data-next="${k}">다음 약속 잡기</button><button type="button" data-pic="${k}">차용증 보내기</button></div><div class="shot"></div><details><summary>만난 곳 ${b.met.length}번 보기</summary><ul>${b.met.map((m) => `<li><a href="${esc(m.url)}">${m.t ? day(m.t) : ''} ${esc(m.area)} <span>${m.far.map((d) => Math.round(d)).join(' · ')}분${m.cup ? ', 커피로 갚음' : ''}</span></a>${m.cup ? `<button type="button" data-unsettle="${esc(m.url)}">커피 취소</button>` : ''}<button type="button" data-undo="${esc(m.url)}">안 만났어요</button></li>`).join('')}</ul></details></div>`;
  }).join('')}<button type="button" class="move" data-move>다른 휴대폰으로 장부 옮기기</button></details>`;
}
/** 장부를 다른 휴대폰으로: 주소의 # 뒤에 담아서 서버로는 가지 않는다 */
async function move(b) {
  const url = `${location.origin}${base}/#book=${encodeURIComponent(JSON.stringify(store.get('met') ?? []))}`;
  const done = await send(url, '내 시간 장부예요. 옮길 휴대폰에서 열어 주세요.');
  if (done) b.textContent = done === 'copy' ? '주소를 복사했어요' : '보냈어요';
}
/** 옮겨 온 장부를 이 휴대폰의 장부에 더한다. 같은 약속은 한 번만 */
function arrive() {
  if (!location.hash.startsWith('#book=')) return;
  try {
    const nums = (l, n) => Array.isArray(l) && l.length === n && l.every(Number.isFinite);
    const good = (m) => (m?.base == null || (typeof m.base.n === 'string' && nums(m.base.far, m.far?.length))) && (m?.cup == null || nums(m.cup, m.far?.length)) && Array.isArray(m?.shops) && m.shops.every((s) => typeof s === 'string') && typeof m?.url === 'string' && m.url.startsWith(`${location.origin}${base}/`) && typeof m.area === 'string' && Array.isArray(m.people) && Array.isArray(m.far) && m.far.length === m.people.length && m.far.every(Number.isFinite) && m.people.every((p) => typeof p?.n === 'string' && Array.isArray(p.at) && p.at.every(Number.isFinite));
    const mine = store.get('met') ?? [], more = JSON.parse(decodeURIComponent(location.hash.slice(6))).filter((m) => good(m) && !mine.some((x) => x.url === m.url));
    if (more.length) store.set('met', [...mine, ...more].sort((x, y) => String(y.t).localeCompare(String(x.t))).slice(0, 30));
  } catch { /* 잘린 주소면 그대로 둔다 */ }
  history.replaceState(null, '', location.pathname + location.search);
}
function calendar() {
  const stops = now.stops, t = new Date(when()), z = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ''), safe = (s) => s.replace(/[\\;,]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SixPick//KO', 'BEGIN:VEVENT', `UID:${Date.now()}@sixpick`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(t)}`, `DTEND:${z(new Date(+t + stops.reduce((n, s) => n + (s.min ?? 90), 0) * 60000))}`, `SUMMARY:${safe(`${now.pick.name} 약속: ${stops.map((s) => s.name).join(' → ')}`)}`, `LOCATION:${safe(stops[0].addr ?? `${now.pick.name} ${stops[0].name}`)}`, `URL:${link()}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'sixpick.ics' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- 두 가게 사이 걷는 길 (오픈스트리트맵 공개 길 찾기). 가게 위치만 보내고 출발지는 보내지 않는다 ----
const roads = new Map();
/** 받은 길은 큰길까지만 온다. 가장 가까운 자리에서 가게까지 이어 준다 */
function touch(path, spots) {
  const out = [spots[0], ...path, spots.at(-1)];
  for (const s of spots.slice(1, -1)) { let k = 0; out.forEach((p, i) => { if (km(p, s) < km(out[k], s)) k = i; }); out.splice(k + 1, 0, s, out[k]); }
  return out;
}
function road(spots) {
  const key = spots.map((p) => p.map((v) => v.toFixed(5)).join()).join(';');
  if (!roads.has(key)) roads.set(key, (async () => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
    try {
      const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${key}?overview=full&geometries=geojson`, { signal: stop.signal, referrerPolicy: 'origin' });
      const way = r.ok && (await r.json()).routes?.[0], legs = way?.legs.map((l) => l.distance / 1000);
      // 지도에 없는 골목 때문에 터무니없이 도는 길은 쓰지 않는다
      return legs?.length === spots.length - 1 && legs.every((d, i) => d <= km(spots[i], spots[i + 1]) * 3 + 0.4) ? { legs, path: touch(way.geometry.coordinates, spots) } : null;
    } catch { roads.delete(key); return null; } finally { clearTimeout(t); }
  })());
  return roads.get(key);
}

// ---- 지도 ----
let theMap, on = [], view = 'way';
/** 이름표를 핀 둘레에서 가장 덜 겹치는 쪽에 붙인다 */
function tuck() {
  const M = $('#map').getBoundingClientRect(), P = [...document.querySelectorAll('.pin')].map((e) => ({ s: e.lastChild, r: e.firstChild.getBoundingClientRect() })), S = P.map((p) => p.r);
  for (const { s, r } of P) {
    const w = s.offsetWidth, h = s.offsetHeight, x = (r.width - w) / 2, y = (r.height - h) / 2;
    let best;
    [[x, r.height + 3], [r.width + 3, y], [-w - 3, y], [x, -h - 3], [r.width - 6, r.height + 3], [6 - w, r.height + 3], [r.width - 6, -h - 3], [6 - w, -h - 3]].forEach(([a, b], k) => {
      const l = r.left + a, t = r.top + b;
      let n = k + (l < M.left + 2 || l + w > M.right - 2 || t < M.top + 2 || t + h > M.bottom - 2 ? 1e5 : 0);
      for (const q of S) n += Math.max(0, Math.min(l + w, q.right) - Math.max(l, q.left)) * Math.max(0, Math.min(t + h, q.bottom) - Math.max(t, q.top));
      if (!best || n < best[0]) best = [n, a, b, l, t];
    });
    s.style.transform = `translate(${best[1]}px,${best[2]}px)`;
    S.push({ left: best[3], top: best[4], right: best[3] + w, bottom: best[4] + h });
  }
}
/** 가게 둘레 지도에 걷는 길 긋기. 길을 못 받으면 곧은 점선 */
async function walkway(K, stops) {
  const spots = stops.filter((s) => s.at).map((s) => s.at);
  const line = (path, dash) => { const l = new K.Polyline({ path: path.map((p) => new K.LatLng(p[1], p[0])), strokeWeight: 6, strokeColor: '#1b62d8', strokeOpacity: 0.9, strokeStyle: dash ? 'shortdash' : 'solid' }); l.setMap(theMap); on.push(l); return l; };
  const wait = line(spots, true), way = stops.every((s) => s.at) ? await road(spots) : null;
  if (!way || view !== 'near' || now.stops !== stops || !on.includes(wait)) return;
  wait.setMap(null);
  line(way.path);
  const B = new K.LatLngBounds();
  way.path.forEach((p) => B.extend(new K.LatLng(p[1], p[0])));
  theMap.setBounds(B, 56, 70, 48, 70);
  measured(stops, way);
  $('#mapnote').insertAdjacentHTML('beforeend', '<span id="osm">걷는 길: © <a class="mini" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap 기여자</a></span>');
}
/** 쪽지의 걷는 시간을 실제 길 거리로 바꾼다 */
const measured = (stops, way) => { if (way && now.stops === stops) document.querySelectorAll('#out .gap').forEach((g, i) => { g.textContent = gapText(0, way.legs[i]); }); };
async function paint(stops) {
  let K;
  try { K = await kakao(); } catch { if (!now.quiet && !$('#msg').textContent) tell('map'); return; }
  if (!stops.some((s) => s.at)) view = 'way';
  $('#where').hidden = false;
  const LL = (p) => new K.LatLng(p[1], p[0]), B = new K.LatLngBounds();
  if (!theMap) { theMap = new K.Map($('#map'), { center: LL(now.pick.at), level: 8 }); K.event.addListener(theMap, 'idle', tuck); }
  theMap.relayout();
  on.forEach((o) => o.setMap(null));
  on = [];
  const add = (at, cls, icon, text, url, z) => {
    const e = document.createElement(url ? 'a' : 'div');
    e.className = `pin ${cls}`;
    if (url) Object.assign(e, { href: url, target: '_blank', rel: 'noopener' });
    e.innerHTML = `<i>${icon}</i><span>${esc(text)}</span>`;
    const o = new K.CustomOverlay({ position: LL(at), content: e, zIndex: z, clickable: true, yAnchor: 1 });
    o.setMap(theMap); on.push(o); B.extend(LL(at));
  };
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  if (view === 'way') {
    const goal = stops.find((s) => s.at)?.at ?? now.pick.at;
    now.people.forEach((p) => { const l = new K.Polyline({ path: [LL(p.at), LL(goal)], strokeWeight: 5, strokeColor: '#16181d', strokeOpacity: 0.85, strokeStyle: 'solid' }); l.setMap(theMap); on.push(l); });
    add(goal, 'top', pin(63), `${now.pick.name}에서 만나요`, '', 30);
    now.people.forEach((p, i) => add(p.at, 'start', '', `${p.n} ${minText(now.pick.far[i])}`, '', 20 - i));
  } else {
    if (stops.filter((s) => s.at).length > 1) walkway(K, stops);
    stops.forEach((s, i) => s.at && add(s.at, i ? 'num' : 'top', pin(s.bits ?? 0, stops.length > 1 ? i + 1 : ''), s.name, s.url, 30 - i));
  }
  if (on.length > 1) theMap.setBounds(B, 56, 70, 48, 70); else { theMap.setCenter(LL(stops.find((s) => s.at)?.at ?? now.pick.at)); theMap.setLevel(4); }
  const goal = stops.find((s) => s.at);
  $('#mapnote').innerHTML = (goal ? now.people.map((p) => `<a href="https://map.kakao.com/link/from/${encodeURIComponent(p.n.replace(/[,/]/g, ' '))},${p.at[1]},${p.at[0]}/to/${encodeURIComponent(goal.name.replace(/[,/]/g, ' '))},${goal.at[1]},${goal.at[0]}" target="_blank" rel="noopener">${esc(p.n)}에서 가는 길</a>`).join('') : '') + '<span>지도와 가게 위치: 카카오맵</span>';
  tuck();
}

// ---- 시작 ----
let wideKind = false, wideFood = false;
const unfold = { todo: false, when: false };
/** 코스 고르기: 누른 순서가 들르는 순서. 할 일과 날짜는 누를 때만 펼친다 */
function chips() {
  const at = (k) => course.findIndex((c) => c.split('.')[0] === k), meal = at('meal') >= 0;
  const food = course.find((c) => c.startsWith('meal'))?.split('.')[1] ?? '';
  const more = (id, open) => `<button type="button" class="else" data-wide="${id}" aria-expanded="${open}">${open ? '접기' : '더 보기'}</button>`;
  const chip = (attr, name, i) => `<button type="button" ${attr} aria-pressed="${i >= 0}">${i >= 0 ? `<b>${i + 1}</b>` : ''}${esc(name)}</button>`;
  $('#kind').innerHTML = Object.entries(ITEMS).filter(([k], i) => i < 7 || wideKind || at(k) >= 0).map(([k, x]) => chip(`data-kind="${k}"`, x.n, at(k))).join('')
    + course.map((c, i) => (c.startsWith('t~') ? chip(`data-own="${i}"`, item(c).n, i) : '')).join('')
    + more('kind', wideKind);
  const t = when() ? new Date(when()) : null;
  const day = t ? `${t.getMonth() + 1}/${t.getDate()} ${'일월화수목금토'[t.getDay()]} ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}` : '정하기';
  $('#folds').innerHTML = `<button type="button" data-fold="todo" aria-expanded="${unfold.todo}">할 일 <b>${course.length > 2 ? `${esc(item(course[0]).n)} 등 ${course.length}곳` : course.map((c) => esc(item(c).n)).join(' → ')}</b></button><button type="button" data-fold="when" aria-expanded="${unfold.when}">언제 <b>${day}</b></button><button type="button" id="more" aria-label="한 사람 더 넣기">+ 한 명</button>`;
  $('#todo').hidden = !unfold.todo;
  $('#when-row').hidden = !unfold.when;
  $('#food').hidden = !meal;
  $('#food').innerHTML = `${Object.entries(FOODS).filter(([k], i) => i < 6 || wideFood || k === food).map(([k, x]) => `<button type="button" data-food="${k}" aria-pressed="${k === food}">${x.n}</button>`).join('')}${more('food', wideFood)}`;
}
/** 장부에서 다음 약속 잡기: 같은 사람들을 채우고, 지난 약속보다 뒤인 토요일로 */
function again(book) {
  const me = store.get('start')?.n, who = book.who.map((p) => ({ ...p }));
  asked = false; cup = false; kept = ''; last = null; noLast = false; earlier = [];
  people = who.sort((a, b) => (b.n === me) - (a.n === me));
  const late = Math.max(...book.met.map((m) => +new Date(m.t) || 0));
  let d = new Date(saturday());
  while (+d <= late) d = new Date(+d + 7 * 864e5);
  const two = (v) => String(v).padStart(2, '0');
  $('#when').value = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T18:30`;
  $('#hi').hidden = true;
  chips(); rows(); go();
}
/** 코스를 바꾸면, 이미 나온 약속도 새로 짠다 */
function recourse(next) {
  if (!next.length) return say('적어도 한 곳은 골라 주세요.');
  if (next.length > 4) return say('네 곳까지 넣을 수 있어요. 하나를 빼고 골라 주세요.');
  course = next; say(''); chips();
  if (now && now.quiet !== 'demo') go();
}
function addOwn() {
  const input = $('#own'), it = item(`t~${input.value.replace(/[~,.<>]/g, ' ')}`);
  if (!it) { say('하고 싶은 것을 적어 주세요. 예: 만화카페, 곱창'); return input.focus(); }
  if (!course.includes(it.code)) recourse([...course, it.code]);
  if (course.includes(it.code)) input.value = '';
}
function saturday() { const d = new Date(); d.setDate(d.getDate() + (((6 - d.getDay() + 7) % 7) || 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T18:30`; }
function open() {
  const q = new URLSearchParams(location.search), num = (v, a, b) => { const n = Number(v); return n > a && n < b ? n : null; };
  const from = q.getAll('p').slice(0, 4).map((t) => { const [n, x, y] = t.split('~'), at = [num(x, 124, 132), num(y, 33, 39)]; return n && at[0] && at[1] ? { n: n.slice(0, 30), at } : null; }).filter(Boolean);
  const codes = [...new Set((q.get('k') ?? '').split(',').map((c) => item(c)?.code).filter(Boolean))].slice(0, 4);
  if (codes.length) course = codes;
  $('#when').value = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(q.get('t') ?? '') ? q.get('t') : saturday();
  const olds = q.getAll('l');
  earlier = olds.slice(0, -1).slice(-9).map((s) => s.split('~')).map(([n, x, y]) => ({ n: String(n).slice(0, 20), at: [num(x, 124, 132), num(y, 33, 39)] })).filter((s) => s.n && s.at.every((v) => v != null && !Number.isNaN(v)));
  const [ln, lx, ly] = (olds.at(-1) ?? '').split('~'), lat = [num(lx, 124, 132), num(ly, 33, 39)];
  if (ln && lat[0] && lat[1]) last = { n: ln.slice(0, 30), at: lat };
  const o = (q.get('b') ?? q.get('o') ?? '').split('~'), far = o.slice(0, from.length).map((v) => num(v, -0.01, 50000)).map((v) => (v == null || q.has('b') ? v : v * PER)); // o = 거리로 적던 옛 링크
  if (from.length > 1 && o.length === from.length + 2 && !far.includes(null) && o.at(-1)) last = { n: o.at(-1).slice(0, 30), far, sum: o.at(-2) === '1' };
  goal = q.get('g');
  cup = q.get('c') === '1';
  if (q.get('y') === '1') stamp = 'new';
  if (from.length) {
    asked = true;
    people = from.length > 1 ? from : [from[0], { n: '' }];
    if (from.length === 1) {
      $('#hi').hidden = false;
      $('#hi').innerHTML = `<b>${esc(from[0].n)}</b>에서 출발하는 친구가 만나자고 했어요. <b>내 출발지</b>만 넣으면 약속이 정해져요.`;
      const saved = store.get('start');
      if (saved?.at) people[1] = saved;
    }
  } else { const saved = store.get('start'); if (saved?.at) people[0] = saved; }
  arrive(); renew(); chips(); rows(); past();
  if (early && !early.defaultSelected && !from.length) { $('#town').value = early.value; $('#town').dispatchEvent(new Event('change')); }
  // 받은 약속은 친구 쪽에서도 기억해야 다음번에 시간을 이어서 셈한다
  if (from.length > 1) return go(q.get('s')?.split('~')).then(() => { if (q.get('s') && now && !now.quiet) keep(true); });
  // 짝 페이지는 그 두 곳으로 채우고, 첫 화면은 예시 약속에 지도만 붙인다
  const page = JSON.parse($('#page').textContent);
  if (!page.starts || asked) return;
  if (page.home) return books.length ? undefined : go(null, 'demo', page.starts, page.last);
  people = page.starts;
  rows();
  go(null, 'page');
}

document.addEventListener('input', (e) => { if (e.target.matches('[data-i]')) onType(e.target); });
$('#when').onchange = () => { chips(); if (kept && kept !== when()) return go(); if (now && now.quiet !== 'demo') { now.quiet = ''; draw(); } };
document.addEventListener('keydown', (e) => {
  if (!e.target.matches('[data-i]')) { if (e.key === 'Escape') shut(); return; }
  const list = $(`#s${e.target.dataset.i}`);
  if (e.key === 'ArrowDown' && !list.hidden) { e.preventDefault(); list.querySelector('button').focus(); }
  if (e.key === 'Escape') shut();
});
$('#f').onsubmit = (e) => { e.preventDefault(); const a = document.activeElement; if (a?.id === 'own' && a.value.trim()) return addOwn(); if (a?.matches('[data-i]') && !$(`#s${a.dataset.i}`).hidden && !spotOf(a.dataset.i)?.at) { take(a.dataset.i, $(`#s${a.dataset.i}`).found[0]); const gap = people.findIndex((p) => !p.at); return gap < 0 ? undefined : say(`${label(gap)} 출발지를 적어 주세요.`); } cup = false; if (living() && !people.some((p) => p.n.trim()) && !last) { trial = true; people = demoPage.starts.map((p) => ({ ...p })); last = was.last && { ...was.last }; noLast = !last; rows(); } go(); };
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-was]')) { // 같은 두 사람도 지난번에 만난 곳이 다르면 빚과 이번 동네가 달라진다
    const on = e.target.closest('[data-was]');
    document.querySelectorAll('[data-was]').forEach((x) => x.setAttribute('aria-pressed', String(x === on)));
    was = demoPage.was[on.dataset.was];
    $('.iou').style.minHeight = '';
    $('.iou').innerHTML = was.iou;
    $('#pL').placeholder = was.last ? `예: ${was.last.n}` : '처음이면 비움';
    live();
    $('#out').innerHTML = was.out;
    $('#where').hidden = true; // 새 동네의 지도가 그려질 때까지
    return go(null, 'demo', demoPage.starts, was.last);
  }
  if (e.target.closest('[data-press]')) { // 첫 화면 차용증의 도장을 누르면 그 자리에서 갚아 본다
    const box = $('.iou'), pay = !$('.press').classList.contains('paid');
    box.style.minHeight = pay ? `${box.getBoundingClientRect().height}px` : ''; // 글이 짧아져도 아래 칸이 밀리지 않게
    box.innerHTML = pay ? was.paid : was.iou;
    $('.press').classList.add('slam');
    $('.press').focus({ preventScroll: true });
    return;
  }
  const b = e.target.closest('button');
  if (!b) { if (!e.target.closest('.row')) shut(); return; }
  if (b.dataset.k) return take(b.closest('.sug').id.slice(1), b.closest('.sug').found[+b.dataset.k]);
  if ('here' in b.dataset) return here();
  if (b.dataset.drop) { people.splice(+b.dataset.drop, 1); forget(); return rows(); }
  if ('edit' in b.dataset) { fold(false); scrollTo(0, 0); return $(`#p${mine()}`).focus({ preventScroll: true }); }
  if (b.id === 'more') { if (people.length > 3) return say('네 명까지 넣을 수 있어요.'); fold(false); people.push({ n: '' }); forget(); rows(); return $(`#p${people.length - 1}`).focus(); }
  if (b.id === 'invite') {
    const me = people[mine()];
    if (!me.at) { const [o] = await suggest(me.n).catch(() => []); if (!o) { say('내 출발지를 먼저 적어 주세요.'); return $(`#p${mine()}`).focus(); } people[mine()] = { n: o.n, at: o.at.map((v) => +v.toFixed(3)) }; rows(); }
    const r = await send(link(true), `우리 어디서 만날까? 나는 ${people[mine()].n}에서 출발해. 네 출발지만 넣어 줘!`);
    return say(r === 'copy' ? '초대 주소를 복사했어요. 카톡에 붙여 넣으면 친구가 자기 출발지를 넣을 수 있어요.' : r ? '친구가 출발지를 넣으면 약속이 정해져요.' : '');
  }
  if (b.dataset.fold) { const f = b.dataset.fold; unfold[f] = !unfold[f]; chips(); return $(`[data-fold=${f}]`).focus(); }
  if (b.dataset.undo) { store.set('met', (store.get('met') ?? []).filter((m) => m.url !== b.dataset.undo)); kept = ''; if (last?.auto) last = null; return past(); }
  if (b.dataset.move != null) return move(b);
  if (b.dataset.next) return again(books[+b.dataset.next]);
  if (b.dataset.wide) { if (b.dataset.wide === 'kind') wideKind = !wideKind; else wideFood = !wideFood; chips(); return $(`[data-wide=${b.dataset.wide}]`).focus(); }
  if (b.id === 'add') return addOwn();
  if (b.dataset.own) return recourse(course.filter((_, i) => i !== +b.dataset.own));
  if (b.dataset.kind) { const k = b.dataset.kind, has = course.some((c) => c.split('.')[0] === k); return recourse(has ? course.filter((c) => c.split('.')[0] !== k) : [...course, k]); }
  if ('food' in b.dataset) return recourse(course.map((c) => (c.startsWith('meal') ? `meal${b.dataset.food && `.${b.dataset.food}`}` : c)));
  if (b.dataset.view) { view = b.dataset.view; return paint(now.stops); }
  if (b.dataset.act === 'next') { const at = now; at.k = (at.k + 1) % turns(); const stops = await fill(at.list[at.k % at.list.length], at.items, at.pick, at.k); if (now === at) { at.stops = stops; draw(); } return; }
  if ('before' in b.dataset) { earlier.push({ n: last.n, at: last.at }); last = null; noLast = true; lastRow(); return $('#pL').focus(); }
  if ('last' in b.dataset) { openL = true; lastRow(); return $('#pL').focus(); }
  if (b.dataset.pay) {
    const was = kept, demo = now?.quiet === 'demo';
    if (!now) return;
    cup = b.dataset.pay === 'cup';
    if (now.back) await go(null, demo ? 'demo' : '', demo ? now.people : people, demo ? now.back : null); else draw();
    if (was && !demo) keep();
    return $(`[data-pay=${b.dataset.pay}]`)?.focus({ preventScroll: true });
  }
  if (b.dataset.settle || b.dataset.unsettle) {
    const url = b.dataset.settle ?? b.dataset.unsettle, met = store.get('met') ?? [], m = met.find((x) => x.url === url), k = books.find((x) => x.met.some((y) => y.url === url));
    if (!m || !k) return;
    if (b.dataset.unsettle) delete m.cup;
    else { const owe = debt(k.who.map((p) => p.n), k.far); m.cup = m.people.map((p, i) => +((m.cup?.[i] ?? 0) + (p.n === owe.from ? owe.gap : 0)).toFixed(1)); }
    store.set('met', met); if (last?.auto) last = null;
    return past();
  }
  if ('prior' in b.dataset) {
    const a = now.areas[b.dataset.prior];
    if (!a) { openL = true; fold(false); lastRow(); return $('#pL').focus(); }
    last = { n: a.n, at: a.at.map((v) => +v.toFixed(3)) }; noLast = false; cup = false; lastRow();
    return go();
  }
  if ('clear' in b.dataset) { earlier = []; lastRow(); return go(); }
  if (b.dataset.pic) { const k = books[+b.dataset.pic]; return picture(`시간 장부, 지금까지 ${k.hist.length}번`, k.who, past4(k), b.closest('.book').querySelector('.shot')); }
  if (b.dataset.act === 'pic') return picture(`${dayText(when())} ${now.pick.name}`, now.people, [...(now.back ? past4(now.back) : []), { n: now.pick.name, far: now.pick.far }, ...(cup && owing() ? [{ n: till(now.stops).n, far: owing(), cup: true }] : [])], $('#snap'));
  if (b.dataset.act === 'cal') { calendar(); keep(); $('#done').textContent = '달력 파일을 만들었어요. 장부에 적었어요.'; }
  if (b.dataset.act === 'send') {
    const reply = asked && now.people.length === 2;
    if (reply) { stamp = deal(); stampBy = 'me'; if (!store.get('start')) store.set('start', people[1]); }
    const stops = now.stops, r = await send(link(), `${reply ? '도장 찍었어! ' : iou()}${now.pick.name}에서 만나자! ${cup && owing() ? `${now.people[owing()[0] ? 0 : 1].n}${josa(now.people[owing()[0] ? 0 : 1].n, '이', '가')} ${till(now.stops).n} 살 차례(${minText(Math.max(...owing()))} 빚). ` : ''}${now.back ? `지난번까지 합치면 ${now.people.map((p, i) => `${p.n} ${minText(now.pick.far[i] + now.back.far[i])}`).join(', ')}. ` : ''}${stops.map((s) => s.name).join(' → ')}`);
    if (reply) { if (r) { const d = $('#out .letter .seal'); if (d) { d.className = 'seal paid slam'; d.innerHTML = '약속<br>도장'; keep(); $('#out .letter').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } b.textContent = '답장 다시 보내기'; } else stamp = ''; }
    if (r) { keep(); $('#done').textContent = `${r === 'copy' ? '약속을 복사했어요. 카톡에 붙여 넣으세요. ' : ''}장부에 적었어요.`; }
  }
});
open();
load().catch(() => {});
kakao().catch(() => {});
