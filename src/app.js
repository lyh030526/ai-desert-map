// 브라우저: 동네 찾기, 사장님 확인, 결과 보내기. 데이터는 /data/ 아래 작은 JSON을 필요할 때만 받는다.
import { checkResult, compareResult, vsResult, gEntity, gQuestion, esc, agePanel } from './render.mjs';
import { norm } from './brand.mjs';

const DATA = document.querySelector('meta[name="data"]')?.content ?? '/data/';
const base = DATA.replace(/data\/$/, '');
const cache = {};
// 느린 응답 안내: 5초 넘게 걸리면 알리고, 15초에 포기한다
async function get(path, say) {
  if (cache[path]) return cache[path];
  const slow = setTimeout(() => say?.('생각보다 오래 걸려요. 조금만 기다려 주세요…'), 5000);
  const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(DATA + path, { signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    return (cache[path] = await r.json());
  } finally { clearTimeout(slow); clearTimeout(stop); }
}

// 동네 이름 찾기: 띄어쓰기 없이 앞부분이나 가운데가 맞으면
function search(places, q) {
  const k = norm(q); if (!k) return [];
  const hit = places.filter(([n, up]) => norm(n).includes(k) || norm(up + n).includes(k));
  hit.sort((a, b) => (norm(a[0]).startsWith(k) ? 0 : 1) - (norm(b[0]).startsWith(k) ? 0 : 1) || (a[3] ? 1 : 0) - (b[3] ? 1 : 0));
  return hit.slice(0, 12);
}
const label = ([n, up, , dong]) => `${esc(n)} <span>${esc(up)}${dong ? '' : ' · 시·군·구 전체'}</span>`;

// 내 위치 → 가장 가까운 동 (동 중심점 = 상가 좌표 평균). 카카오 없이 동작한다
const here = () => new Promise((ok, no) => {
  if (!navigator.geolocation) return no(new Error('위치 기능이 없는 브라우저예요.'));
  navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), (e) => no(new Error(e.code === 1 ? '위치를 허용하지 않았어요. 동네 이름으로 찾아 주세요.' : '위치를 알 수 없어요. 동네 이름으로 찾아 주세요.')), { timeout: 10000, maximumAge: 600000 });
});
export function nearest(places, [lon, lat]) {
  let best = null, bd = Infinity; const k = Math.cos((lat * Math.PI) / 180);
  for (const p of places) { if (!p[3] || p[4] == null) continue; const d = ((p[4] - lon) * k) ** 2 + (p[5] - lat) ** 2; if (d < bd) { bd = d; best = p; } }
  return bd < 0.05 ** 2 * 16 ? best : null; // 약 20km 밖이면 (해외 등) 못 찾음
}
async function locate(say) {
  say('위치를 확인하고 있어요…');
  const pos = await here(), places = await get('places.json', say), p = nearest(places, pos);
  if (!p) throw new Error('가까운 동네를 찾지 못했어요. 동네 이름으로 찾아 주세요.');
  return p;
}

// 카카오 지도: 키는 HTML에 없고 map.json에서 읽는다. 키·SDK·데이터 중 하나라도 없으면 지도 칸을 숨긴 채 둔다
let kakaoP = null;
function loadKakao() {
  if (!document.querySelector('meta[name="map"]')) return Promise.reject(new Error('no map'));
  return (kakaoP ??= get('map.json').then(({ kakao }) => new Promise((ok, no) => {
    if (!kakao) return no(new Error('no key'));
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(kakao)}&autoload=false`;
    s.onload = () => window.kakao.maps.load(() => ok(window.kakao)); s.onerror = () => no(new Error('sdk'));
    document.head.append(s);
  })).catch((e) => { kakaoP = null; throw e; }));
}
async function storeMap(box, sgg, dong, g, top) {
  const wrap = box.querySelector('.kwrap'); if (!wrap) return;
  let k, pts;
  try { [k, pts] = await Promise.all([loadKakao(), get(`p/${sgg}-${g.key}.json`)]); } catch { return; }
  const list = pts.filter((x) => x[4] === dong); if (!list.length || !box.isConnected) return;
  wrap.hidden = false;
  const el = wrap.querySelector('.kmap'), msg = wrap.querySelector('.kmsg');
  const map = new k.maps.Map(el, { center: new k.maps.LatLng(list[0][2], list[0][1]), level: 5 }), bounds = new k.maps.LatLngBounds();
  const names = Object.fromEntries(g.brands.map((b) => [b.rank, b]));
  // AI 추천 매장을 위에 그리려고 나머지부터
  for (const [name, lon, lat, rank] of [...list].sort((a, b) => (a[3] && a[3] <= top) - (b[3] && b[3] <= top))) {
    const pos = new k.maps.LatLng(lat, lon), ai = rank && rank <= top, b = document.createElement('button');
    b.type = 'button'; b.className = `pin ${ai ? 'ai' : 'ds'}`; b.title = name; b.setAttribute('aria-label', name);
    const url = `https://map.kakao.com/link/map/${encodeURIComponent(name.replace(/,/g, ' '))},${lat},${lon}`;
    b.addEventListener('click', () => {
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = '카카오맵에서 열기 →';
      msg.replaceChildren(`${name} · ${rank ? `AI ${g.catName} 순위 ${names[rank]?.gRank ?? rank}위 ${names[rank]?.name ?? ''} 매장` : 'AI 순위에 없는 가게'} `, a);
      window.open(url, '_blank', 'noopener'); // 누르면 바로 카카오맵 (막히면 위 링크로)
    });
    new k.maps.CustomOverlay({ map, position: pos, content: b, yAnchor: 0.5 }); bounds.extend(pos);
  }
  map.relayout(); map.setBounds(bounds);
  msg.textContent = `점을 누르면 그 가게가 카카오맵에서 바로 열려요. ${list.length}곳`;
}

// 다시 올 이유: 이 기기에 지난 진단을 남겨 두고, 새 측정 주에 다시 열면 바뀐 점을 알려 준다
export function compare(prev, now, week) {
  const next = (() => { const [y, m, d] = week.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d + 7)); return `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일`; })();
  if (!prev || prev.week === week) return `다음 AI 측정은 ${next} 주에 나와요. 그때 이 진단을 다시 열면 바뀐 점을 알려 드려요.`;
  const [y, m, d] = prev.week.split('-').map(Number);
  const diff = now.ai - prev.ai;
  return `지난번(${m}월 ${d}일 주) 진단 때 AI 추천 매장은 ${prev.ai}곳, 지금은 ${now.ai}곳이에요${diff ? ` (${diff > 0 ? `${diff}곳 늘었어요` : `${-diff}곳 줄었어요`})` : ' (그대로예요)'}.`;
}
// 할 일 체크는 이 기기에 남긴다
function todo(box, dong, g) {
  const key = `ad:todo:${dong}:${g.key}`; let done = [];
  try { done = JSON.parse(localStorage.getItem(key)) ?? []; } catch { /* 무시 */ }
  for (const el of box.querySelectorAll('.todo input')) {
    el.checked = done.includes(Number(el.dataset.k));
    el.addEventListener('change', () => {
      const now = [...box.querySelectorAll('.todo input')].filter((e) => e.checked).map((e) => Number(e.dataset.k));
      try { localStorage.setItem(key, JSON.stringify(now)); } catch { /* 무시 */ }
    });
  }
}
function remember(box, dong, g, c, week) {
  const el = box.querySelector('.was'); if (!el || !c) return;
  const key = `ad:${dong}:${g.key}`; let prev = null;
  try { prev = JSON.parse(localStorage.getItem(key)); } catch { /* 저장소를 못 쓰는 브라우저 */ }
  el.textContent = compare(prev, c, week); el.hidden = false;
  try { if (!prev || prev.week !== week) localStorage.setItem(key, JSON.stringify({ week, ai: c.ai, total: c.total })); } catch { /* 무시 */ }
}

function mountFind() {
  const form = document.querySelector('.find .search'); if (!form) return;
  const input = form.querySelector('input'), ul = document.querySelector('.find .hits'), none = document.querySelector('.find .none');
  let places = null;
  const show = async () => {
    try { places ??= await get('places.json', (t) => { none.hidden = false; none.textContent = t; }); } catch { none.hidden = false; none.textContent = '동네 목록을 불러오지 못했어요. 아래 시·도별 목록에서 골라 주세요.'; return; }
    const hits = search(places, input.value);
    ul.innerHTML = hits.map((p) => `<li><a href="${base}r/${p[2]}/${p[3] ? `?d=${p[3]}` : ''}">${label(p)}</a></li>`).join('');
    ul.hidden = !hits.length;
    none.hidden = !(input.value.trim() && !hits.length);
    none.textContent = input.value.trim() && !hits.length ? `"${input.value.trim()}"에 맞는 동네가 없어요. "구", "동" 없이 이름만 넣어 보세요.` : '';
  };
  input.addEventListener('input', show);
  const q0 = new URLSearchParams(location.search).get('q'); if (q0) { input.value = q0; show(); document.getElementById('find')?.scrollIntoView(); }
  form.addEventListener('submit', (e) => { e.preventDefault(); show().then(() => ul.querySelector('a')?.click()); });
  document.querySelector('.find .locate')?.addEventListener('click', async () => {
    const say = (t) => { none.hidden = false; none.textContent = t; };
    try { const p = await locate(say); say(`${p[1]} ${p[0]}(으)로 가요…`); location.href = `${base}check/?d=${p[3]}`; } catch (e) { say(e.message); }
  });
}

// 지역 화면에서 ?d=동코드 로 들어오면 그 동이 있는 업종 문단을 강조
function mountRegion() {
  const d = new URLSearchParams(location.search).get('d'); if (!d || !document.querySelector('main.region')) return;
  get(`r/${location.pathname.split('/').filter(Boolean).at(-1)}.json`).then((r) => {
    const x = r.dong.find((y) => y.code === d); if (!x) return;
    const h = document.querySelector('main.region h1'), p = document.createElement('p');
    p.className = 'dpin'; p.innerHTML = `<b>${esc(x.name)}</b>: ${Object.entries(x.g).map(([k, c]) => `${esc(document.querySelector(`#${k} h2`)?.textContent ?? k)} ${c.total}곳 중 AI 추천 ${c.ai}곳`).join(' · ')} <a href="${base}check/?d=${d}">자세히 확인</a>`;
    h.after(p);
  }).catch(() => {});
}

function mountCheck() {
  const form = document.querySelector('form.ck'); if (!form) return;
  const out = document.querySelector('.ckout'), q = form.q, ul = form.querySelector('.hits'), sel = form.g, mine = form.n;
  // 첫 화면: 업종을 바꾸면 그 업종의 손님 흐름 지도로
  const flows = document.querySelectorAll('.flows .flow'); if (flows.length) sel.addEventListener('change', () => { if (![...flows].some((f) => f.dataset.g === sel.value)) return; flows.forEach((f) => { f.hidden = f.dataset.g !== sel.value; }); });
  const say = (t) => { out.innerHTML = `<p class="note" role="status">${esc(t)}</p>`; };
  let places = null, picked = null, groups = null;
  const p = new URLSearchParams(location.search);
  if (p.get('g')) sel.value = p.get('g');
  if (p.get('n')) mine.value = p.get('n');
  const load = async () => { places ??= await get('places.json', say); groups ??= await get('groups.json', say); };
  q.addEventListener('input', async () => {
    picked = null;
    try { await load(); } catch { say('동네 목록을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'); return; }
    const hits = search(places, q.value).filter((x) => x[3]);
    ul.innerHTML = hits.map((x, i) => `<li><button type="button" data-i="${i}">${label(x)}</button></li>`).join('');
    ul.hidden = !hits.length; ul._hits = hits;
  });
  ul.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; picked = ul._hits[b.dataset.i]; q.value = `${picked[1]} ${picked[0]}`; ul.hidden = true; });
  async function run() {
    try { await load(); } catch { say('데이터를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.'); return; }
    if (!picked) {
      const want = p.get('d'), r = p.get('r');
      picked = want ? places.find((x) => x[3] === want) : search(places, q.value).find((x) => x[3]) ?? (r ? null : null);
      if (!picked && r && !q.value) { const s = places.find((x) => x[2] === r && !x[3]); if (s) { q.value = s[0]; q.dispatchEvent(new Event('input')); say(`${s[0]}의 동을 골라 주세요.`); return; } }
    }
    if (!picked) { say(q.value.trim() ? `"${q.value.trim()}"에 맞는 동이 없어요. 동 이름(예: 역삼1동)을 넣고 목록에서 골라 주세요.` : '동네 이름을 넣고 목록에서 골라 주세요.'); q.focus(); return; }
    say('계산하고 있어요…');
    let r;
    try { r = await get(`r/${picked[2]}.json`, say); } catch { say('이 지역 데이터를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'); return; }
    const x = r.dong.find((y) => y.code === picked[3]), g = groups.groups.find((y) => y.key === sel.value);
    const cc = x?.g?.[g.key], tp = cc?.to ? places.find((y) => y[3] === cc.to[2]) : null;
    const toPlace = tp ? `${tp[1].split(' ').at(-1)} ${tp[0]}` : '';
    const n = mine.value.trim(), k = norm(n);
    const b = n ? g.brands.find((y) => y.tags.some((t) => k.startsWith(t))) : null;
    out.innerHTML = checkResult({ place: `${picked[1]} ${picked[0]}`, x, g, mine: n ? { name: n, b } : null, top: groups.top, week: groups.week, toPlace });
    out.dataset.to = toPlace; out.dataset.d = picked[3];
    out.querySelector('[data-r]').href = `${base}r/${picked[2]}/?d=${picked[3]}#${g.key}`;
    const url = `${location.origin}${location.pathname}?d=${picked[3]}&g=${g.key}${n ? `&n=${encodeURIComponent(n)}` : ''}`;
    history.replaceState(null, '', url);
    out.querySelector('.share').addEventListener('click', async () => {
      const text = out.querySelector('h2').textContent.replace(/\s+/g, ' ') + ' (AI 추천 사막 지도, 출처: GenRank.com·공공데이터포털)';
      if (navigator.share) { try { await navigator.share({ title: 'AI 추천 사막 지도', text, url }); } catch { /* 닫음 */ } return; }
      try { await navigator.clipboard.writeText(`${text}\n${url}`); out.querySelector('.share').textContent = '주소를 복사했어요'; } catch { out.querySelector('.share').textContent = url; }
    });
    out.querySelector('.res h2').setAttribute('tabindex', '-1'); out.querySelector('.res h2').focus();
    storeMap(out, picked[2], picked[3], g, groups.top);
    remember(out, picked[3], g, x?.g?.[g.key], groups.week);
    todo(out, picked[3], g);
    mountSim(out, x, g, groups);
    mountLocal(out, x, g);
    mountMaker(out, picked[0], g, url);
    try { localStorage.setItem('ad:last', JSON.stringify({ d: picked[3], g: g.key, n })); } catch { /* 무시 */ }
    out.querySelector('.card')?.addEventListener('click', () => saveCard(out, `${picked[1]} ${picked[0]}`, g, x.g[g.key], groups.week, url));
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  form.querySelector('.locate')?.addEventListener('click', async () => {
    try { await load(); picked = await locate(say); q.value = `${picked[1]} ${picked[0]}`; run(); } catch (e) { say(e.message); }
  });
  let last = null; try { last = JSON.parse(localStorage.getItem('ad:last')); } catch { /* 무시 */ }
  const hw = document.querySelector('.hwas');
  if (!p.get('d') && !p.get('r') && !p.get('loc') && !p.get('q') && last?.d && hw) {
    // 다시 찾아온 사람: 지난번 동네를 이번 주 측정으로 바로 다시 계산
    sel.value = last.g; if (last.n) mine.value = last.n;
    load().then(() => { picked = places.find((y) => y[3] === last.d) ?? null; if (!picked) return; q.value = `${picked[1]} ${picked[0]}`;
      hw.hidden = false; hw.textContent = `지난번에 본 ${picked[0]} ${sel.selectedOptions[0].textContent}, 이번 주 측정으로 다시 계산했어요.`; run(); }).catch(() => {});
  } else if (p.get('d') || p.get('r')) run();
  else if (p.get('loc')) form.querySelector('.locate')?.click();
  else if (p.get('q')) { q.value = p.get('q'); q.dispatchEvent(new Event('input')); }
}

// 진단 결과를 그림 카드(1080×1350)로: 휴대폰은 공유 창, 컴퓨터는 내려받기
export function drawCard(cv, { place, word, grade, ai, total, nat, week, site, unit = '곳', label, mine = '이 동네', other }) {
  const W = 1080, H = 1350, x = cv.getContext('2d'); cv.width = W; cv.height = H;
  const F = (w, s) => `${w} ${s}px 'Noto Sans KR', sans-serif`;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#111418'; x.fillRect(0, 0, W, 640);
  x.fillStyle = '#b8bdc4'; x.font = F(700, 34); x.fillText(`${unit === '곳' ? 'AI 진단서' : 'AI 추천 퀴즈'} · ${week}`, 72, 110);
  x.fillStyle = '#fff'; x.font = F(900, 58);
  const words = `${place} ${word}`.trim().split(' '); let line = '', y = 200;
  for (const w2 of words) { const t = line ? `${line} ${w2}` : w2; if (x.measureText(t).width > W - 144) { x.fillText(line, 72, y); line = w2; y += 74; } else line = t; }
  x.fillText(line, 72, y);
  x.font = F(900, 120); x.fillText(grade, 72, Math.max(y + 170, 470));
  x.fillStyle = '#111418'; x.font = F(900, 150); x.fillText(`${ai}${unit}`, 72, 840);
  x.fillStyle = '#5b6068'; x.font = F(700, 38); x.fillText(label ?? `AI가 추천하는 매장 (전체 ${total.toLocaleString('ko-KR')}곳 중)`, 72, 900);
  const sh = total ? ai / total : 0;
  x.fillStyle = '#8e939a'; x.fillRect(72, 950, W - 144, 44); x.fillStyle = '#111418'; x.fillRect(72, 950, Math.max(sh > 0 ? 10 : 0, (W - 144) * sh), 44);
  x.font = F(900, 56); x.fillText(`${mine} ${(sh * 100).toFixed(unit === '곳' ? 1 : 0)}%`, 72, 1090);
  x.fillStyle = '#5b6068'; x.textAlign = 'right'; x.fillText(other ?? `전국 ${(nat * 100).toFixed(1)}%`, W - 72, 1090); x.textAlign = 'left';
  x.fillStyle = '#111418'; x.fillRect(0, 1180, W, 170);
  x.fillStyle = '#fff'; x.font = F(900, 40); x.fillText('AI 추천 사막 지도', 72, 1250);
  x.fillStyle = '#b8bdc4'; x.font = F(400, 28); x.fillText(`출처: GenRank.com · 공공데이터포털 상가정보 · ${site}`, 72, 1300);
}
// 공유 카드: AI가 이 동네 손님을 보내는 길 (남에게 보여 주고 싶은 한 장)
const ro = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0), j = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; return `${w}${j && j !== 8 ? '으로' : '로'}`; };
function drawRoute(cv, { dong, word, total, near, store, toPlace, here, week, site }) {
  const W = 1080, H = 1350, x = cv.getContext('2d'); cv.width = W; cv.height = H;
  const F = (w, s) => `${w} ${s}px 'Noto Sans KR', sans-serif`;
  const wrap = (t, X, Y, max, lh) => { let line = ''; for (const w2 of t.split(' ')) { const u = line ? `${line} ${w2}` : w2; if (x.measureText(u).width > max) { x.fillText(line, X, Y); line = w2; Y += lh; } else line = u; } x.fillText(line, X, Y); return Y; };
  x.fillStyle = '#111418'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#9ca2aa'; x.font = F(700, 32); x.fillText(`AI가 보내는 길 · ${week}`, 72, 104);
  x.fillStyle = '#fff'; x.font = F(900, 56); let y = wrap(`${dong}에서 AI에게 ${word} 어디냐고 물으면`, 72, 196, W - 144, 72);
  // 길: 왼쪽 점(우리 동네) → 오른쪽 점(AI가 보내는 매장)
  const ly = y + 190; x.strokeStyle = '#c9ccd1'; x.lineWidth = 6; x.setLineDash([2, 18]); x.lineCap = 'round'; x.beginPath(); x.moveTo(110, ly); x.lineTo(W - 110, ly); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#727880'; x.beginPath(); x.arc(110, ly, 26, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(W - 110, ly, 34, 0, 7); x.fill();
  x.font = F(700, 30); x.fillStyle = '#c2c7ce'; x.fillText(dong, 72, ly + 80); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(toPlace || '', W - 72, ly + 80); x.textAlign = 'left';
  x.font = F(900, 190); x.fillStyle = '#fff'; x.fillText(here ? '동네 안' : `${near}km`, 72, ly + 320);
  x.font = F(700, 44); x.fillStyle = '#fff'; y = wrap(here ? `AI는 ${ro(store)} 보내요` : `밖 ${toPlace} ${ro(store)} 보내요`, 72, ly + 400, W - 144, 60);
  x.font = F(400, 36); x.fillStyle = '#c2c7ce'; wrap(`우리 동네 ${word} ${total.toLocaleString("ko-KR")}곳을 두고요.`, 72, y + 70, W - 144, 50);
  x.fillStyle = '#fff'; x.fillRect(0, 1180, W, 170);
  x.fillStyle = '#111418'; x.font = F(900, 40); x.fillText('우리 동네도 확인하기 · AI 추천 사막 지도', 72, 1250);
  x.fillStyle = '#5b6068'; x.font = F(400, 28); x.fillText(`출처: GenRank.com · 공공데이터포털 상가정보 · ${site}`, 72, 1300);
}
async function saveCard(out, place, g, c, week, url) {
  const btn = out.querySelector('.card'), cv = document.createElement('canvas');
  try { await document.fonts?.load("900 60px 'Noto Sans KR'"); } catch { /* 기본 글꼴 */ }
  const [y, m, d] = week.split('-').map(Number), site = location.host + location.pathname.replace(/check\/$/, '');
  if (c?.to) drawRoute(cv, { dong: place.split(' ').at(-1), word: g.word, total: c.total, near: c.near, store: c.to[0], toPlace: out.dataset.to || '', here: c.to[2] === out.dataset.d, week: `${y}년 ${m}월 ${d}일 주`, site });
  else drawCard(cv, { place, word: g.word, grade: out.querySelector('.grade b')?.textContent ?? '', ai: c.ai, total: c.total, nat: g.share ?? 0, week: `${y}년 ${m}월 ${d}일 주`, site: location.host + location.pathname.replace(/check\/$/, '') });
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  const file = new File([blob], `AI진단-${place.split(' ').at(-1)}-${g.word}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'AI 추천 사막 지도', text: url }); return; } catch { /* 닫음 */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
  btn.textContent = '이미지를 저장했어요';
}

// 두 동네 비교
function mountCompare() {
  const form = document.querySelector('form.cmpf'); if (!form) return;
  const out = document.querySelector('.compare .out'), say = (t) => { out.innerHTML = `<p class="note" role="status">${esc(t)}</p>`; };
  const p = new URLSearchParams(location.search), pick = {};
  let places = null, groups = null;
  const load = async () => { places ??= await get('places.json', say); groups ??= await get('groups.json', say); };
  async function run() {
    if (!pick.a || !pick.b) return;
    say('계산하고 있어요…');
    let ra, rb;
    try { [ra, rb] = await Promise.all([get(`r/${pick.a[2]}.json`, say), get(`r/${pick.b[2]}.json`, say)]); } catch { say('지역 데이터를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'); return; }
    const A = { label: `${pick.a[1]} ${pick.a[0]}`, x: ra.dong.find((y) => y.code === pick.a[3]) ?? { g: {} } }, B = { label: `${pick.b[1]} ${pick.b[0]}`, x: rb.dong.find((y) => y.code === pick.b[3]) ?? { g: {} } };
    out.innerHTML = compareResult(A, B, groups.groups, groups.top);
    out.querySelector('[data-ca]').href = `${base}check/?d=${pick.a[3]}`; out.querySelector('[data-cb]').href = `${base}check/?d=${pick.b[3]}`;
    history.replaceState(null, '', `${location.pathname}?a=${pick.a[3]}&b=${pick.b[3]}`);
  }
  for (const inp of form.querySelectorAll('input')) {
    const side = inp.dataset.side, ul = inp.nextElementSibling;
    inp.addEventListener('input', async () => {
      pick[side] = null;
      try { await load(); } catch { say('동네 목록을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'); return; }
      const hits = search(places, inp.value).filter((x) => x[3]);
      ul.innerHTML = hits.map((x, i) => `<li><button type="button" data-i="${i}">${label(x)}</button></li>`).join(''); ul.hidden = !hits.length; ul._hits = hits;
    });
    ul.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pick[side] = ul._hits[b.dataset.i]; inp.value = `${pick[side][1]} ${pick[side][0]}`; ul.hidden = true; if (pick.a && pick.b) run(); else form.querySelector(`[data-side="${side === 'a' ? 'b' : 'a'}"]`).focus(); });
  }
  // 표에서 고르기: 시·도 → 시·군·구 → 그 안의 동 표, 줄마다 A·B 단추
  const ps = document.getElementById('ps'), pg = document.getElementById('pg'), pk = document.getElementById('pk'), tb = document.querySelector('.ptab tbody'), pc = document.querySelector('.pcount');
  let rr = null;
  let act = 'a';
  const mark = () => { for (const b of tb.querySelectorAll('button')) { const s2 = pick.a?.[3] === b.dataset.c ? 'A' : pick.b?.[3] === b.dataset.c ? 'B' : ''; b.dataset.on = s2; } for (const i of form.querySelectorAll('input')) i.closest('.pick').classList.toggle('act', i.dataset.side === act); };
  for (const i of form.querySelectorAll('input')) i.addEventListener('focus', () => { act = i.dataset.side; mark(); });
  const table = () => {
    if (!rr) return; const k = pk.value;
    const rows = rr.dong.map((x) => { const cs = k ? [x.g?.[k]] : Object.values(x.g ?? {}); const t = cs.reduce((s, c) => s + (c?.total ?? 0), 0), a = cs.reduce((s, c) => s + (c?.ai ?? 0), 0); return { x, t, a }; }).filter((r) => r.t > 0).sort((p1, p2) => p1.x.name.localeCompare(p2.x.name, 'ko'));
    tb.innerHTML = rows.map(({ x, t, a }) => `<tr><th scope="row"><button type="button" class="dn" data-c="${esc(x.code)}">${esc(x.name)}</button></th><td>${t.toLocaleString('ko-KR')}</td><td><b>${t ? (a / t * 100).toFixed(1) : 0}%</b><small> ${a.toLocaleString('ko-KR')}곳</small>${k && t >= 3 && !a ? '<span class="dz">사막</span>' : ''}</td></tr>`).join('');
    pc.textContent = `${rr.sido} ${rr.name} · 동 ${rows.length}곳`; mark();
  };
  const loadSgg = async () => { try { await load(); rr = await get(`r/${pg.value}.json`, (t) => { pc.textContent = t; }); table(); } catch { pc.textContent = '이 지역 데이터를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'; } };
  if (ps) {
    ps.addEventListener('change', async () => { try { await load(); } catch { pc.textContent = '동네 목록을 불러오지 못했어요.'; return; } pg.innerHTML = places.filter((x) => !x[3] && x[1] === ps.value).map((x) => `<option value="${esc(x[2])}">${esc(x[0])}</option>`).join(''); loadSgg(); });
    pg.addEventListener('change', loadSgg); pk.addEventListener('change', table);
    tb.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const side = act; pick[side] = places.find((x) => x[3] === b.dataset.c); if (!pick[side]) return; form[side].value = `${pick[side][1]} ${pick[side][0]}`; const other = side === 'a' ? 'b' : 'a'; if (pick.a && pick.b) { mark(); run(); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else { act = other; mark(); say(`${pick[side][0]}을(를) 동네 ${side.toUpperCase()}에 넣었어요. 이제 동네 ${other.toUpperCase()}로 쓸 동을 표에서 눌러 주세요.`); } });
    loadSgg();
  }
  form.addEventListener('submit', (e) => e.preventDefault());
  if (p.get('a') && p.get('b')) (async () => {
    try { await load(); } catch { say('데이터를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.'); return; }
    pick.a = places.find((x) => x[3] === p.get('a')); pick.b = places.find((x) => x[3] === p.get('b'));
    if (!pick.a || !pick.b) { say('동네를 찾지 못했어요. 다시 골라 주세요.'); return; }
    form.a.value = `${pick.a[1]} ${pick.a[0]}`; form.b.value = `${pick.b[1]} ${pick.b[0]}`; run();
  })();
}

// 브랜드 대결
function mountVs() {
  const form = document.querySelector('form.vsf'); if (!form) return;
  const out = document.querySelector('.vsp .out'), p = new URLSearchParams(location.search);
  if (p.get('a')) form.va.value = p.get('a'); if (p.get('b')) form.vb.value = p.get('b');
  async function run() {
    let D; try { D = await get('brands.json'); } catch { out.innerHTML = '<p class="note" role="status">브랜드 자료를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.</p>'; return; }
    const A = D.brands.find((b) => b.slug === form.va.value), B = D.brands.find((b) => b.slug === form.vb.value);
    if (!A || !B) return;
    out.innerHTML = vsResult(A, B, D.sgg, D.top);
    out.querySelector('[data-ba]').href = gEntity(A.slug); out.querySelector('[data-bb]').href = gEntity(B.slug);
    out.querySelector('[data-ba]').textContent = `${A.name} GenRank.com`; out.querySelector('[data-bb]').textContent = `${B.name} GenRank.com`;
    history.replaceState(null, '', `${location.pathname}?a=${encodeURIComponent(A.slug)}&b=${encodeURIComponent(B.slug)}`);
  }
  form.addEventListener('change', run); form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  run();
}

// 퀴즈: 누르면 정답·풀이, 다 풀면 점수와 그림 카드
function mountQuiz() {
  const qs = [...document.querySelectorAll('.qi')]; if (!qs.length) return;
  const end = document.querySelector('.qend'); let right = 0, done = 0;
  // 한 문제씩 넘기기: 진행 막대 + 답하면 "다음 문제" 단추
  const qz = document.querySelector('.qz'); qz.classList.add('slides');
  const prog = document.createElement('div'); prog.className = 'qprog'; prog.innerHTML = '<span></span><i aria-hidden="true"><b></b></i><em></em>'; qz.before(prog);
  const show = (i, focus = true) => { qs.forEach((li, k) => li.classList.toggle('cur', k === i)); prog.querySelector('span').textContent = `${i + 1} / ${qs.length}`; prog.querySelector('b').style.width = `${(i + 1) / qs.length * 100}%`; prog.querySelector('em').textContent = `맞힌 문제 ${right}`; if (focus) { const h = qs[i].querySelector('legend'); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } };
  show(0, false);
  for (const li of qs) li.querySelector('.qo').addEventListener('click', (e) => {
    const b = e.target.closest('.qb'); if (!b || li.dataset.done) return;
    li.dataset.done = 1; done++;
    const ok = b.textContent === li.dataset.a; if (ok) right++;
    for (const x of li.querySelectorAll('.qb')) { x.disabled = true; if (x.textContent === li.dataset.a) x.classList.add('ok'); }
    if (!ok) b.classList.add('no');
    const why = li.querySelector('.why'); why.hidden = false; why.textContent = `${ok ? '정답!' : `정답: ${li.dataset.a}.`} ${why.textContent}`;
    prog.querySelector('em').textContent = `맞힌 문제 ${right}`;
    const last = qs.indexOf(li) === qs.length - 1, nx = document.createElement('button'); nx.type = 'button'; nx.className = 'cta qnext'; nx.textContent = last ? '내 점수 보기 →' : '다음 문제 →';
    why.after(nx); nx.focus();
    nx.addEventListener('click', () => { if (!last) { show(qs.indexOf(li) + 1); return; } qz.hidden = true; prog.hidden = true; end.hidden = false; end.querySelector('h2')?.focus(); });
    if (done === qs.length) {
      end.innerHTML = `<div class="rtop qres"><p class="eye">내 점수</p><h2>${right} / ${qs.length}</h2><p>${right === qs.length ? 'AI 추천을 다 꿰뚫고 있네요.' : right >= qs.length / 2 ? 'AI 순위를 꽤 아시네요.' : 'AI가 추천하는 곳은 생각과 많이 달라요.'}</p></div><p class="act"><button type="button" class="pill qshare">결과 보내기</button> <button type="button" class="pill qcard">이미지로 저장</button></p>`;
      end.querySelector('h2').setAttribute('tabindex', '-1'); end.hidden = true;
      const text = `AI 추천 퀴즈 ${right}/${qs.length}점 (AI 추천 사막 지도, 출처: GenRank.com·공공데이터포털)`;
      end.querySelector('.qshare').addEventListener('click', async () => { if (navigator.share) { try { await navigator.share({ title: 'AI 추천 퀴즈', text, url: location.href }); } catch { /* 닫음 */ } return; } try { await navigator.clipboard.writeText(`${text}\n${location.href}`); end.querySelector('.qshare').textContent = '복사했어요'; } catch { /* 무시 */ } });
      end.querySelector('.qcard').addEventListener('click', async () => {
        const cv = document.createElement('canvas'); try { await document.fonts?.load("900 60px 'Noto Sans KR'"); } catch { /* 기본 글꼴 */ }
        drawCard(cv, { place: 'AI 추천 퀴즈', word: '', grade: `${right} / ${qs.length}점`, ai: right, total: qs.length, nat: 0.5, week: document.querySelector('.quiz .eye').textContent.split('·')[1]?.trim() ?? '', site: location.host + location.pathname.replace(/quiz\/$/, ''), unit: '문제', label: `맞힌 문제 (전체 ${qs.length}문제 중)`, mine: '정답률', other: '' });
        const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png')), file = new File([blob], `AI추천퀴즈-${right}점.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'AI 추천 퀴즈' }); return; } catch { /* 닫음 */ } }
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
      });
    }
  });
}

// 목차에서 "시·도별 전체 목록"으로 오면 접힌 목록을 연다
const openAll = () => { if (location.hash === '#all') { const el = document.getElementById('all'); if (el) { el.open = true; el.scrollIntoView(); } } };
openAll(); addEventListener('hashchange', openAll);
// 머리 띠 목차: 바깥을 누르거나 Esc, 같은 화면 안 링크를 누르면 닫는다
const menu = document.querySelector('.menu');
if (menu) {
  document.addEventListener('click', (e) => { if (menu.open && (!menu.contains(e.target) || e.target.closest('.menu a'))) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
}
// 시·군·구 표: 시·도 단추, 업종, 이름으로 거르고 칸 제목으로 줄 세우기
function mountList() {
  const tb = document.querySelector('.ltab tbody'); if (!tb) return;
  const rows = [...tb.rows], q = document.getElementById('lq'), gs = document.getElementById('lg'), cnt = document.querySelector('.lcount');
  const nf = (n) => n.toLocaleString('ko-KR'), pc = (v) => `${(v * 100).toFixed(v && v < 0.1 ? 1 : 0)}%`;
  let sido = '', key = '', dir = 1;
  const val = (r) => { const g = JSON.parse(r.dataset.g), k = gs.value; const xs = k ? [g[k]] : Object.values(g); const [t, a, z] = xs.reduce((s, x) => [s[0] + x[0], s[1] + x[1], s[2] + x[2]], [0, 0, 0]); return { t, a, z, p: t ? a / t : 0 }; };
  const paint = () => {
    const w = q.value.replace(/\s/g, ''); let n = 0;
    for (const r of rows) {
      const v = val(r); r._v = v;
      r.querySelector('.c-t').textContent = nf(v.t); r.querySelector('.c-p b').textContent = pc(v.p); r.querySelector('.c-p small').textContent = `${nf(v.a)}곳`; r.querySelector('.c-p i').style.width = `${Math.min(100, v.p * 400)}%`; r.querySelector('.c-z').textContent = nf(v.z);
      const show = (!sido || r.dataset.sido === sido) && (!w || r.dataset.name.replace(/\s/g, '').includes(w) || r.dataset.sido.includes(w)) && v.t > 0;
      r.hidden = !show; if (show) n++;
    }
    if (key) { const sorted = [...rows].sort((x, y) => key === 'name' ? dir * x.dataset.name.localeCompare(y.dataset.name, 'ko') : dir * (x._v[key] - y._v[key])); tb.append(...sorted); }
    cnt.textContent = n ? `${nf(n)}곳` : '맞는 시·군·구가 없어요. 이름을 줄이거나 시·도를 "전체"로 바꿔 보세요.';
  };
  document.querySelector('.lsido').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; sido = b.dataset.s; for (const x of e.currentTarget.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } paint(); });
  document.querySelector('.ltab thead').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; dir = key === k ? -dir : (k === 'name' ? 1 : -1); key = k;
    for (const th of e.currentTarget.querySelectorAll('th')) th.removeAttribute('aria-sort'); b.parentElement.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); paint(); });
  q.addEventListener('input', paint); gs.addEventListener('change', paint);
  const p0 = new URLSearchParams(location.search); if (p0.get('q')) q.value = p0.get('q'); if (p0.get('g')) gs.value = p0.get('g');
  paint();
}

// 나이대별 사막: 나이대 단추와 업종으로 판 바꾸기
function mountAge() {
  const el = document.getElementById('agedata'); if (!el) return;
  const A = JSON.parse(el.textContent), out = document.querySelector('.aout'), ak = document.getElementById('ak'), box = document.querySelector('.apick .lsido');
  let bi = Number(box.querySelector('.on')?.dataset.b ?? 0);
  const paint = () => { out.innerHTML = agePanel(A, bi, ak.value, (c, k) => `${base}check/?d=${c}&g=${k}`); for (const b of box.children) { const on = Number(b.dataset.b) === bi; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; bi = Number(b.dataset.b); paint(); });
  ak.addEventListener('change', paint);
}

// 큰 지도 확대: 누르면 전체 화면, 휠·두 손가락·단추로 확대, 끌어서 이동
function mountZoom() {
  const pics = document.querySelectorAll('.map.big .pic[data-z]'); if (!pics.length) return;
  let dlg = null;
  const open = (pic) => {
    dlg?.remove();
    dlg = document.createElement('dialog'); dlg.className = 'zoomv'; dlg.setAttribute('aria-label', '지도 크게 보기');
    dlg.innerHTML = '<div class="zbar"><button type="button" data-a="in" aria-label="확대">+</button><button type="button" data-a="out" aria-label="축소">−</button><button type="button" data-a="fit">처음 크기</button><button type="button" data-a="x" class="zx">닫기</button></div><p class="zhelp">두 손가락이나 마우스 휠로 확대, 끌어서 이동해요.</p><div class="zstage"><div class="zin"></div></div>';
    const inner = dlg.querySelector('.zin'), stage = dlg.querySelector('.zstage');
    const img = new Image(); img.src = pic.dataset.z; img.alt = pic.querySelector('img').alt; img.draggable = false;
    inner.append(img, ...[...pic.querySelectorAll('.city')].map((c) => c.cloneNode(true)));
    document.body.append(dlg); dlg.showModal(); document.documentElement.classList.add('zlock');
    let sc = 1, tx = 0, ty = 0; const pts = new Map(); let last = null, pinch = null;
    const base0 = () => { const r = stage.getBoundingClientRect(), ratio = pic.querySelector('img').naturalHeight / pic.querySelector('img').naturalWidth || 1.24; const w = Math.min(r.width, r.height / ratio); return { w, h: w * ratio, r }; };
    const size = () => { const { w, h, r } = base0(); inner.style.width = `${w}px`; inner.style.height = `${h}px`; inner.style.left = `${(r.width - w) / 2}px`; inner.style.top = `${(r.height - h) / 2}px`; };
    const clamp = () => { sc = Math.min(8, Math.max(1, sc)); const { w, h } = base0(); const mx = (w * (sc - 1)) / 2 + 40, my = (h * (sc - 1)) / 2 + 40; tx = Math.min(mx, Math.max(-mx, tx)); ty = Math.min(my, Math.max(-my, ty)); };
    const paint = () => { clamp(); inner.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`; inner.style.setProperty('--zs', sc); };
    const zoomAt = (f, cx, cy) => { const r = inner.getBoundingClientRect(), ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2), n = Math.min(8, Math.max(1, sc * f)), k = n / sc; tx -= ox * (k - 1); ty -= oy * (k - 1); sc = n; paint(); };
    const mid = () => { const r = stage.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    size(); paint(); addEventListener('resize', size);
    const close = () => { dlg.close(); };
    dlg.addEventListener('close', () => { document.documentElement.classList.remove('zlock'); removeEventListener('resize', size); dlg.remove(); dlg = null; pic.querySelector('.zbtn')?.focus(); });
    dlg.querySelector('.zbar').addEventListener('click', (e) => { const a = e.target.closest('button')?.dataset.a; if (a === 'in') zoomAt(1.6, ...mid()); if (a === 'out') zoomAt(1 / 1.6, ...mid()); if (a === 'fit') { sc = 1; tx = ty = 0; paint(); } if (a === 'x') close(); });
    stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY); }, { passive: false });
    stage.addEventListener('dblclick', (e) => zoomAt(2, e.clientX, e.clientY));
    stage.addEventListener('pointerdown', (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    stage.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d2 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomAt(d2 / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d2; return; }
      if (pts.size === 1 && last) { tx += e.clientX - last[0]; ty += e.clientY - last[1]; last = [e.clientX, e.clientY]; paint(); } });
    const up = (e) => { pts.delete(e.pointerId); pinch = null; last = pts.size ? [...pts.values()][0] : null; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  };
  for (const pic of pics) { pic.addEventListener('click', (e) => { if (e.target.closest('a')) return; open(pic); }); }
}

mountFind(); mountRegion(); mountCheck(); mountCompare(); mountVs(); mountQuiz(); mountList(); mountAge(); mountZoom();

// 복사 단추 (진단 할 일의 소개 문장)
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '복사했어요'; } catch { b.textContent = '복사하지 못했어요'; }
});

// 간판 계산기: 이 동네에 AI 추천 간판으로 가게를 내면, AI가 먼 곳으로 보내던 주민 중 몇 명이 이 가게로 오나
const kmOf = (a, b) => { const k = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180); return Math.hypot((a[0] - b[0]) * k * 111.32, (a[1] - b[1]) * 110.57); };
function mountSim(box, x, g, groups) {
  const el = box.querySelector('.sim'); if (!el || x?.lon == null) return;
  const out = el.querySelector('.simout'), at = [x.lon, x.lat], R = 2;
  let rows = null;
  el.querySelector('.simb').addEventListener('click', async (e) => {
    const bt = e.target.closest('button'); if (!bt) return;
    el.querySelectorAll('.simb button').forEach((y) => y.classList.toggle('on', y === bt));
    const slug = bt.dataset.b, b = g.brands.find((y) => y.slug === slug), c = x.g[g.key];
    if (!slug) {
      out.innerHTML = `<p class="sr"><b>바뀌는 주민 0명.</b> AI 1~${groups.top}위 밖 이름은 AI 답에 나오지 않아서, AI는 여전히 손님을 ${c?.to ? `<b>${esc(c.to[0])}</b>(${c.near}km)` : '다른 곳'}로 보내요.</p><p class="sn2">길을 바꾸려면 AI가 내 이름을 알아야 해요. 아래 <b>가게 소개 만들기</b>로 이름·동네·업종을 한 문장에 묶어 지도 앱과 SNS에 올리세요.</p>`;
      return;
    }
    out.innerHTML = '<p class="note">계산하고 있어요…</p>';
    try { rows ??= await get(`sim/${g.key}.json`, () => {}); } catch { out.innerHTML = '<p class="note">계산 자료를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>'; return; }
    const hit = rows.map(([code, lon, lat, pop, near, name]) => ({ code, pop, near, name, k: kmOf(at, [lon, lat]) })).filter((r) => r.k <= R && (r.near == null || r.k < r.near - 0.05));
    const won = hit.reduce((s2, r) => s2 + r.pop, 0), far = hit.filter((r) => (r.near ?? 99) > R), farPop = far.reduce((s2, r) => s2 + r.pop, 0);
    const inc = b?.inc ?? null;
    out.innerHTML = `<p class="sr">${esc(b?.name ?? slug)}(AI ${b?.rank}위) 간판이면 반경 ${R}km 동네 <b>${hit.length}곳 주민 ${won.toLocaleString('ko-KR')}명</b>에게 AI가 보내는 곳이 지금보다 가까운 이 가게가 돼요.</p>
<p class="sn2">${farPop ? `그중 <b>${farPop.toLocaleString('ko-KR')}명</b>은 지금 AI가 ${R}km 넘게 먼 곳으로 보내는 주민이에요. ` : `이 근처는 이미 AI 추천 매장이 가까워서 새로 바뀌는 주민이 적어요. `}${inc != null ? `AI가 ${g.word} 질문에 이 이름을 말하는 비율은 ${Math.round(inc * 100)}%예요.` : ''}</p>
${hit.length ? `<ul class="simd">${hit.sort((p2, q2) => q2.pop - p2.pop).slice(0, 5).map((r) => `<li><b>${esc(r.name)}</b><span>${r.near ?? '?'}km → ${r.k.toFixed(1)}km</span><small>주민 ${r.pop.toLocaleString('ko-KR')}명</small></li>`).join('')}</ul>` : ''}
<p class="src">계산 방식: AI가 꼽는 브랜드 중 가장 가까운 매장으로 손님이 간다고 보고, 동 중심점 사이 직선거리로 셌어요.</p>`;
  });
}
// 가게 소개 만들기 + 다음 측정 날 달력
function mountMaker(box, dong, g, url) {
  const el = box.querySelector('.maker'); if (!el) return;
  const f = (n) => el.querySelector(`[name=${n}]`), o = el.querySelector('.mko'), dn = dong.replace(/\s+/g, '');
  const text = () => { const n = f('mn').value.trim() || `○○${g.word}`, sv = f('ms').value.trim(), pr = f('mp').value.trim();
    return [`${dn} ${g.word} ${n}입니다.${sv ? ` ${sv}` : ''}${pr ? ` · ${pr}` : ''}`,
      `${dn}에서 ${g.word} 찾으시면 ${n}${sv ? `, ${sv}` : ''}.`,
      `리뷰 답글: 찾아 주셔서 고맙습니다. ${dn} ${g.word} ${n}였어요.`]; };
  const draw = () => { o.innerHTML = `<ol class="mkl">${text().map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`; };
  el.addEventListener('input', draw); draw();
  el.querySelector('.mkc').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(text().join('\n')); e.target.textContent = '복사했어요'; } catch { e.target.textContent = '복사하지 못했어요'; } });
  el.querySelector('.ics').addEventListener('click', async () => {
    let w = null; try { w = (await get('groups.json', () => {})).week; } catch { /* 무시 */ }
    const d0 = new Date(`${w ?? new Date().toISOString().slice(0, 10)}T10:30:00+09:00`); d0.setDate(d0.getDate() + 7);
    const z = (t) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AI Desert Map//KO', 'BEGIN:VEVENT', `UID:${Date.now()}@ai-desert-map`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(d0)}`, `DTEND:${z(new Date(d0.getTime() + 15 * 60000))}`, `SUMMARY:AI 진단 다시 보기 (${dn} ${g.word})`, `DESCRIPTION:새 AI 순위로 다시 계산됐어요. ${url}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a2.download = 'ai-desert-map.ics'; a2.click();
  });
}

// 지역 질문: 이 동네가 GenRank.com 지역 지수에서 측정하는 곳이면, 도시를 넣어 물었을 때 AI가 부른 가게 중 가까운 곳
async function mountLocal(box, x, g) {
  const sec = box.querySelector('.local'); if (!sec || !x) return;
  let R; try { R = await get(`region/${g.key}.json`); } catch { return; }
  const slug = R.sgg?.[x.sgg], r = slug && R.r[slug];
  const more = `<a href="${base}local/${slug ? `${slug}/` : ''}">${slug ? `${esc(r.name)}에서 AI가 부른 가게 전체` : 'AI가 동네 가게를 부르는 지역 보기'}</a>`;
  sec.hidden = false;
  if (!r) { sec.innerHTML = `<h3>도시 이름을 넣어 물으면</h3><p class="sub">GenRank.com은 아직 이 지역에서 "${esc(g.word)}"을 지역 질문으로 묻지 않아요. 위의 길은 지역 없이 물은 전국 질문 기준이에요. ${more}</p>`; return; }
  const here = r.shops.filter((s) => s[3] === x.code), at = x.lon != null ? [x.lon, x.lat] : null;
  const near = at ? r.shops.filter((s) => s[4] != null).map((s) => [s, +kmOf(at, [s[4], s[5]]).toFixed(1)]).sort((a, b) => a[1] - b[1]).slice(0, 5) : [];
  const row = ([s, km], i) => `<li><span class="hk2">${i + 1}</span><span class="hn"><b>${esc(s[0])}</b>${esc(s[6] || '')}${s[7] ? ' · AI 1~10위 브랜드' : ' · 동네 가게'}</span><span class="hv"><b>${km}km</b>이번 주 AI ${s[1]}곳</span></li>`;
  sec.innerHTML = `<h3>도시 이름을 넣어 물으면</h3>
<p class="rq">"${esc(r.text)}" <a class="gl" href="${esc(gQuestion(r.q))}" rel="noopener">GenRank.com 원본</a></p>
<p class="lsay">최근 4주 AI ${r.models}곳이 가게 <b>${r.n}곳</b>을 불렀어요. 그중 <b>${esc(x.name)}</b> 가게는 <b>${here.length}곳</b>${here.length ? `: ${here.slice(0, 3).map((s) => esc(s[0])).join(', ')}` : ''}.
${here.length ? '' : ` 이 지역에서 그 업종 가게가 있는 동네 ${r.dongs}곳 중 ${r.none}곳이 이렇게 AI 답에 하나도 안 나와요.`}</p>
${near.length ? `<p class="sub">AI가 부른 가게 중 가까운 곳</p><ol class="hub">${near.map(row).join('')}</ol>` : ''}
<p class="note">지역 없이 물으면 AI는 1~10위 브랜드만 불러요. 도시를 넣어 물으면 동네 가게 이름도 불려요: 이 지역 답의 ${Math.round((r.local / (r.n || 1)) * 100)}%가 동네 가게예요. 아래에서 AI가 알아듣는 소개 글을 만들어 내 가게 이름을 알리세요. ${more}</p>`;
}

// ───── 가게 자리 계산기: 자리(지도·동 이름·내 위치) × 간판 → AI가 이 가게로 보내 줄 주민
const R3 = 3, VIEW = 7;
function mountTool() {
  const app = document.querySelector('.t-app'); if (!app) return;
  const cv = app.querySelector('canvas'), ctx = cv.getContext('2d'), out = app.querySelector('.t-out');
  const sel = app.querySelector('#tg'), q = app.querySelector('#tq'), hits = app.querySelector('.hits'), chips = app.querySelector('.t-brands');
  const bars = document.querySelector('.t-bars'), next = document.querySelector('.t-next'), best = document.querySelector('.t-best');
  const P = new URLSearchParams(location.search);
  const st = { key: P.get('g') || app.dataset.g, at: null, place: P.has('at') ? '' : (app.dataset.n || ''), slug: P.has('b') ? P.get('b') : app.dataset.b, rows: null, G: null, anim: 0 };
  const at0 = (P.get('at') || '').split(',').map(Number);
  st.at = at0.length === 2 && at0.every(Number.isFinite) ? at0 : [+app.dataset.lon, +app.dataset.lat];
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR'), pc = (x) => `${Math.round((x ?? 0) * 100)}%`;
  let groups = null, places = null, view = null, calc = null;
  const grp = () => groups.groups.find((x) => x.key === st.key) ?? groups.groups[0];
  const tops = () => grp().brands.filter((b) => b.rank <= groups.top);
  const say = (t) => { out.innerHTML = `<p class="note" role="status">${esc(t)}</p>`; };

  function compute() {
    const R = st.rows, at = st.at; let best0 = null;
    const near = R.map((r) => ({ r, k: kmOf(at, [r[1], r[2]]) }));
    for (const x of near) if (!best0 || x.k < best0.k) best0 = x;
    const hit = near.filter((x) => x.k <= R3 && (x.r[4] == null || x.k < x.r[4] - 0.05));
    const pop = hit.reduce((a, x) => a + x.r[3], 0), before = pop ? hit.reduce((a, x) => a + x.r[3] * (x.r[4] ?? 0), 0) / pop : 0;
    calc = { near: near.filter((x) => x.k <= VIEW * 1.6), hit, pop, before, me: best0?.r };
    if (!st.place && best0) st.place = `${best0.r[5]} 근처`;
  }
  // 지도: 동 점, 지금 AI가 보내는 길(회색), 내 가게로 바뀌는 길(흰색, 휘어지며 옮겨 감)
  function size() { const w = cv.clientWidth || 360, h = Math.round(Math.min(560, Math.max(320, w * 0.8))), dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; cv.style.height = `${h}px`; view = { w, h, dpr, s: Math.min(w, h) / 2 / VIEW }; }
  const xy = (lon, lat) => { const c = Math.cos(st.at[1] * Math.PI / 180); return [view.w / 2 + (lon - st.at[0]) * c * 111.32 * view.s, view.h / 2 - (lat - st.at[1]) * 110.57 * view.s]; };
  const unxy = (x, y) => { const c = Math.cos(st.at[1] * Math.PI / 180); return [st.at[0] + (x - view.w / 2) / (c * 111.32 * view.s), st.at[1] - (y - view.h / 2) / (110.57 * view.s)]; };
  function draw(t = 1) {
    if (!view || !calc) return;
    const { w, h, dpr } = view, on = !!st.slug, me = xy(...st.at), hitSet = new Set(on ? calc.hit.map((x) => x.r[0]) : []);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#111418'; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    for (const { r } of calc.near) { if (r[7] == null || hitSet.has(r[0])) continue; const [a, b] = xy(r[1], r[2]), [c2, d2] = xy(r[7], r[8]); ctx.strokeStyle = 'rgba(160,166,174,.32)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d2); ctx.stroke(); }
    ctx.setLineDash([3, 6]); ctx.strokeStyle = '#5b6068'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(me[0], me[1], R3 * view.s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const e = 1 - (1 - t) ** 3;
    for (const x of calc.hit) { if (!on) break; const r = x.r, [a, b] = xy(r[1], r[2]); const [c2, d2] = r[7] != null ? xy(r[7], r[8]) : me;
      const ex = c2 + (me[0] - c2) * e, ey = d2 + (me[1] - d2) * e, mx = a + (c2 - a) * 0.5 * (1 - e) + (me[0] - a) * 0.5 * e + (b - d2) * 0.18 * (1 - e), my = b + (d2 - b) * 0.5 * (1 - e) + (me[1] - b) * 0.5 * e + (c2 - a) * 0.18 * (1 - e);
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); }
    for (const { r } of calc.near) { const [a, b] = xy(r[1], r[2]), rr = 1.6 + 4 * Math.sqrt(r[3] / 60000); ctx.fillStyle = hitSet.has(r[0]) ? '#fff' : '#5b6068'; ctx.beginPath(); ctx.arc(a, b, rr, 0, 7); ctx.fill(); }
    const stores = new Map(); for (const { r } of calc.near) if (r[7] != null) stores.set(`${r[7]},${r[8]}`, r);
    for (const r of stores.values()) { const [a, b] = xy(r[7], r[8]); ctx.fillStyle = '#111418'; ctx.beginPath(); ctx.arc(a, b, 6.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#c9ccd1'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#c9ccd1'; ctx.beginPath(); ctx.arc(a, b, 2.5, 0, 7); ctx.fill(); }
    ctx.font = "700 12px 'Noto Sans KR', sans-serif"; ctx.fillStyle = '#e3e5e8'; ctx.textAlign = 'center';
    const boxes = [[me[0] - 34, me[1] - 16, 68, 56]]; let nl = 0;
    for (const x of on ? [...calc.hit].sort((p2, q2) => q2.r[3] - p2.r[3]) : []) { if (nl >= 3) break; const [a, b] = xy(x.r[1], x.r[2]), tw = ctx.measureText(x.r[5]).width, bx = [a - tw / 2 - 3, b - 23, tw + 6, 17];
      if (bx[0] < 0 || bx[0] + bx[2] > w || bx[1] < 0 || boxes.some((o) => bx[0] < o[0] + o[2] && o[0] < bx[0] + bx[2] && bx[1] < o[1] + o[3] && o[1] < bx[1] + bx[3])) continue; boxes.push(bx); nl++; ctx.lineWidth = 4; ctx.strokeStyle = '#111418'; ctx.strokeText(x.r[5], a, b - 9); ctx.fillText(x.r[5], a, b - 9); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(me[0], me[1], 13, 0, 7); ctx.fill(); ctx.fillStyle = '#111418'; ctx.beginPath(); ctx.arc(me[0], me[1], 5, 0, 7); ctx.fill();
    ctx.font = "900 14px 'Noto Sans KR', sans-serif"; ctx.fillStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeStyle = '#111418'; ctx.lineJoin = 'round'; ctx.strokeText(on ? '내 가게' : '여기', me[0], me[1] + 30); ctx.fillText(on ? '내 가게' : '여기', me[0], me[1] + 30); ctx.textAlign = 'left';
  }
  // 카카오 지도: 진짜 지도 위에 같은 길을 얹는다. 못 불러오면 위의 검은 그림이 그대로 남는다
  const K = { k: null, map: null, objs: [], hit: [] };
  const LL = (lon, lat) => new K.k.maps.LatLng(lat, lon);
  const dot = (lon, lat, cls, html = '', z = 1) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; const o = new K.k.maps.CustomOverlay({ position: LL(lon, lat), content: el, yAnchor: 0.5, xAnchor: 0.5, zIndex: z }); o.setMap(K.map); K.objs.push(o); return o; };
  function kDraw() {
    if (!K.map || !calc) return;
    for (const o of K.objs) o.setMap(null); K.objs = []; K.hit = [];
    const M = K.k.maps, on = !!st.slug, hitSet = new Set(on ? calc.hit.map((x) => x.r[0]) : []);
    const c = new M.Circle({ center: LL(...st.at), radius: R3 * 1000, strokeWeight: 2, strokeColor: '#111418', strokeOpacity: 0.7, strokeStyle: 'dash', fillColor: '#111418', fillOpacity: 0.04 }); c.setMap(K.map); K.objs.push(c);
    for (const { r, k: kk } of calc.near) { if (r[7] == null || hitSet.has(r[0]) || kk > 6) continue; const l = new M.Polyline({ path: [LL(r[1], r[2]), LL(r[7], r[8])], strokeWeight: 2, strokeColor: '#5b6068', strokeOpacity: 0.55 }); l.setMap(K.map); K.objs.push(l); }
    for (const x of on ? calc.hit : []) { const l = new M.Polyline({ path: [LL(x.r[1], x.r[2]), LL(x.r[1], x.r[2])], strokeWeight: 4, strokeColor: '#111418', strokeOpacity: 0.95 }); l.setMap(K.map); K.objs.push(l); K.hit.push([l, x.r]); }
    for (const { r, k: kk } of calc.near) if (kk <= 6 || hitSet.has(r[0])) dot(r[1], r[2], `kd${hitSet.has(r[0]) ? ' on' : ''}`, '', 2);
    const seen = new Set(); for (const { r } of calc.near) { if (r[7] == null) continue; const k2 = `${r[7]},${r[8]}`; if (seen.has(k2)) continue; seen.add(k2); dot(r[7], r[8], 'ks', `<span>${esc(r[9])}</span>`, 3); }
    for (const x of [...calc.hit].sort((p2, q2) => q2.r[3] - p2.r[3]).slice(0, on ? 3 : 0)) dot(x.r[1], x.r[2], 'kl', esc(x.r[5]), 4);
    dot(...st.at, 'kme', `<i></i><b>${on ? '내 가게' : '여기'}</b>`, 5);
  }
  function kAnim(t) {
    const e = 1 - (1 - t) ** 3;
    for (const [l, r] of K.hit) { const [sx, sy] = r[7] != null ? [r[7], r[8]] : st.at, ex = sx + (st.at[0] - sx) * e, ey = sy + (st.at[1] - sy) * e;
      const mx = (r[1] + ex) / 2 + (r[2] - sy) * 0.18 * (1 - e), my = (r[2] + ey) / 2 + (sx - r[1]) * 0.18 * (1 - e), pts = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12, a = (1 - u) ** 2, b = 2 * (1 - u) * u, c = u * u; pts.push(LL(a * r[1] + b * mx + c * ex, a * r[2] + b * my + c * ey)); } l.setPath(pts); }
  }
  async function kInit() {
    let k; try { k = await loadKakao(); } catch { return; }
    const fig = app.querySelector('.t-map'), el = document.createElement('div'); el.className = 't-kmap'; fig.prepend(el); fig.classList.add('on-k'); cv.hidden = true;
    K.k = k; K.map = new k.maps.Map(el, { center: LL(...st.at), level: 7 });
    K.map.setZoomable(false); K.map.addControl(new k.maps.ZoomControl(), k.maps.ControlPosition.RIGHT);
    k.maps.event.addListener(K.map, 'click', (e) => pick([e.latLng.getLng(), e.latLng.getLat()]));
    fit(); kDraw(); kAnim(1);
  }
  function fit() { if (!K.map) return; const c = new K.k.maps.Circle({ center: LL(...st.at), radius: R3 * 1000 }); K.map.relayout(); K.map.setBounds(c.getBounds()); }
  function play() { cancelAnimationFrame(st.anim); kDraw(); const t0 = performance.now(); const step = (now) => { const t = Math.min(1, (now - t0) / 900); draw(t); if (K.map) kAnim(t); if (t < 1) st.anim = requestAnimationFrame(step); }; st.anim = requestAnimationFrame(step); }
  function chipsHtml() { chips.innerHTML = tops().map((b) => `<button type="button" class="chip${b.slug === st.slug ? ' on' : ''}" data-b="${esc(b.slug)}">${esc(b.name)} <small>AI ${b.rank}위</small></button>`).join('') + `<button type="button" class="chip${st.slug === '' ? ' on' : ''}" data-b="">내 이름(개인 가게)</button>`; }
  function render() {
    const g = grp(), b = tops().find((x) => x.slug === st.slug), c = calc, me = c.me;
    const share = `<p class="t-act"><button type="button" class="pill t-save">이미지로 저장</button> <a class="pill" href="https://map.kakao.com/link/map/${encodeURIComponent(st.place)},${st.at[1]},${st.at[0]}" rel="noopener">카카오맵에서 이 자리</a></p>`;
    if (b) {
      const exp = c.pop * (b.inc ?? 0);
      out.innerHTML = `<p class="t-q2">${esc(st.place)}에 <b>${esc(b.name)}</b> 간판을 달면</p><p class="t-big">AI가 이 가게로 보내 줄 주민 <b>${exp >= 1 ? `약 ${fmt(exp)}명` : '거의 없어요'}</b></p>
<p class="t-sub">${c.pop ? `반경 ${R3}km 동네 ${c.hit.length}곳(주민 ${fmt(c.pop)}명)은 지금 AI가 평균 ${c.before.toFixed(1)}km 떨어진 매장으로 보내요. 이 자리가 더 가까워지고, AI 답에 ${esc(b.name)} 이름이 나오는 비율 ${pc(b.inc)}를 곱했어요.` : '이 근처는 이미 AI 추천 매장이 가까워서 바뀌는 주민이 거의 없어요. 지도에서 다른 곳을 눌러 보세요.'}</p>${share}`;
    } else {
      out.innerHTML = `<p class="t-q2">${esc(st.place)}에 <b>내 이름</b>으로 가게를 내면</p><p class="t-big">AI가 보내 줄 주민 <b>0명</b></p>
<p class="t-sub">지역 없이 "${esc(g.ask)}"라고 물으면 AI는 1~${groups.top}위 간판만 불러요. 이 동네 손님은 지금처럼 ${me && me[9] ? `<b>${esc(me[9])}</b>(${me[4]}km)` : '다른 곳'}로 가요. 아래에서 내 이름이 불리는 방법을 보세요.</p>${share}`;
    }
    out.querySelector('.t-save').addEventListener('click', saveShot);
    // 간판마다
    const mx = Math.max(0.0001, ...tops().map((x) => x.inc ?? 0));
    bars.innerHTML = [...tops()].sort((p2, q2) => (q2.inc ?? 0) - (p2.inc ?? 0)).map((x) => `<li${x.slug === st.slug ? ' class="on"' : ''}><span class="bn">${esc(x.name)} <small>AI ${x.rank}위 · 답에 나오는 비율 ${pc(x.inc)}</small></span><span class="bv">${fmt(c.pop * (x.inc ?? 0))}명</span><span class="bb" aria-hidden="true"><i style="width:${Math.round((x.inc ?? 0) / mx * 100)}%"></i></span></li>`).join('') + `<li class="me0${st.slug === '' ? ' on' : ''}"><span class="bn">내 이름(개인 가게) <small>AI 1~${groups.top}위 밖</small></span><span class="bv">0명</span><span class="bb" aria-hidden="true"><i style="width:0"></i></span></li>`;
    mountNext(g, me);
    history.replaceState(null, '', `${location.pathname}?g=${st.key}&at=${st.at[0].toFixed(5)},${st.at[1].toFixed(5)}&b=${encodeURIComponent(st.slug)}`);
  }
  async function mountNext(g, me) {
    const box = next.querySelector('.t-nx'); next.hidden = false;
    let reg = null; try { const R = await get(`region/${g.key}.json`); const sl = me && R.sgg?.[me[10]]; reg = sl ? R.r[sl] : null; if (reg) reg.slug = sl; } catch { /* 지역 질문 없음 */ }
    const dn = (st.place.split(' ').filter((w2) => !/근처/.test(w2)).at(-1) || '우리동네');
    const shops = reg ? reg.shops.filter((s2) => s2[4] != null).map((s2) => [s2, kmOf(st.at, [s2[4], s2[5]])]).sort((a, b2) => a[1] - b2[1]).slice(0, 3) : [];
    box.innerHTML = `${reg ? `<p class="lsay">도시를 넣어 물으면 달라요. <b>"${esc(reg.text)}"</b>에 AI 6곳이 부른 가게 ${reg.n}곳 중 <b>${reg.local}곳이 동네 가게</b>예요. <a class="gl" href="${esc(gQuestion(reg.q))}" rel="noopener">GenRank.com 원본</a></p>${shops.length ? `<p class="sub">이 근처에서 AI가 부른 가게: ${shops.map(([s2, k]) => `<b>${esc(s2[0])}</b>(${k.toFixed(1)}km)`).join(', ')}</p>` : ''}<p class="sub"><a href="${base}local/${reg.slug}/">${esc(reg.name)}에서 AI가 부른 가게 전체</a></p>` : `<p class="lsay">이 지역은 GenRank.com이 아직 도시를 넣은 질문을 하지 않아요. 다른 도시에서는 AI가 부르는 가게의 대부분이 동네 가게예요. <a href="${base}local/">지역으로 물으면</a></p>`}
<p class="sub">AI는 <b>가게 이름 · 동네 · 업종</b>이 한 문장에 같이 있는 글로 가게를 기억해요. 지도 앱 소개와 SNS 첫 줄에 그대로 붙여 보세요.</p>
<div class="mkf"><label>가게 이름<input name="mn" autocomplete="off" placeholder="예: 바른${esc(g.word)}"></label><label>대표 메뉴·서비스<input name="ms" autocomplete="off" placeholder="예: 1:1 PT, 24시간"></label></div>
<p class="mko" aria-live="polite"></p><p class="t-act"><button type="button" class="pill mkc">소개 글 복사</button></p>`;
    const f = (n) => box.querySelector(`[name=${n}]`), o = box.querySelector('.mko');
    const text = () => { const n = f('mn').value.trim() || `○○${g.word}`, sv = f('ms').value.trim(); const c2 = n.charCodeAt(n.length - 1) - 0xac00, jo = c2 >= 0 && c2 <= 11171 && c2 % 28 && c2 % 28 !== 8 ? '으로' : '로'; return `${dn} ${g.word} ${n}입니다.${sv ? ` ${sv}.` : ''} ${dn}에서 ${g.word} 찾으시면 ${n}${jo} 오세요.`; };
    const upd = () => { o.textContent = text(); }; upd(); f('mn').addEventListener('input', upd); f('ms').addEventListener('input', upd);
    box.querySelector('.mkc').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(text()); e.target.textContent = '복사했어요'; } catch { e.target.textContent = '글을 길게 눌러 복사해 주세요'; } });
  }
  function bestList() {
    const g = grp(), ol = best?.querySelector('.spots'); if (!ol || !g.spots) return;
    best.querySelector('h2').textContent = `${g.word}: AI가 손님을 가장 많이 보내 줄 자리`;
    ol.innerHTML = g.spots.slice(0, 5).map((s2, i) => `<li><a href="?g=${g.key}&at=${s2.lon},${s2.lat}" data-lon="${s2.lon}" data-lat="${s2.lat}" data-n="${esc(s2.label)}"><span class="sk">${i + 1}</span><span class="sn"><b>${esc(s2.name)}</b>${esc(s2.sgg)} · ${esc(g.word)} ${fmt(s2.total)}곳</span><span class="sv"><b>${fmt(s2.pop / 1e4)}만 명</b>길이 바뀌는 주민 · 동네 ${s2.dongs}곳 · 지금 평균 ${s2.before}km</span></a></li>`).join('');
    const more = best.querySelector('.ctas a'); if (more) { more.href = `${base}g/${g.key}/`; more.textContent = `${g.word} 좋은 자리 10곳`; }
  }
  async function load(first) {
    try { groups ??= await get('groups.json', say); st.rows = await get(`sim/${st.key}.json`, say); } catch { say('계산 자료를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.'); return; }
    const pd = P.get('d'), ps = P.get('sgg') || P.get('r');
    if (first && (pd || ps)) { try { places ??= await get('places.json'); const p2 = places.find((y) => y[4] != null && (pd ? y[3] === pd : y[2] === ps)); if (p2) { st.at = [p2[4], p2[5]]; st.place = `${p2[1]} ${p2[0]}`; q.value = p2[0]; } } catch { /* 기본 자리 */ } }
    if (!tops().some((b) => b.slug === st.slug) && st.slug !== '') st.slug = [...tops()].sort((a, b) => (b.inc ?? 0) - (a.inc ?? 0))[0]?.slug ?? '';
    chipsHtml(); compute(); size(); render(); play(); if (!first) bestList(); else kInit();
  }
  function move(at, place, pan = true) { st.at = at; st.place = place; hits.hidden = true; compute(); render(); play(); if (pan) fit(); }
  async function pick(at) { move(at, '', false); const me = calc.me; q.value = me?.[5] ?? ''; try { places ??= await get('places.json'); const p2 = me && places.find((y) => y[3] === me[0]); if (p2) { st.place = `${p2[1]} ${p2[0]} 근처`; render(); } } catch { /* 동 이름만 */ } }
  sel.value = st.key;
  sel.addEventListener('change', () => { st.key = sel.value; st.slug = null; load(false); });
  chips.addEventListener('click', (e) => { const bt = e.target.closest('button'); if (!bt) return; st.slug = bt.dataset.b; chips.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === bt)); render(); play(); });
  cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); pick(unxy(e.clientX - r.left, e.clientY - r.top)); });
  q.addEventListener('input', async () => {
    const t = q.value.replace(/\s/g, ''); if (t.length < 2) { hits.hidden = true; return; }
    places ??= await get('places.json'); const m = places.filter((p2) => p2[3] && p2[4] != null && p2[0].replace(/\s/g, '').includes(t)).slice(0, 8);
    hits.innerHTML = m.length ? m.map((p2, i) => `<li><button type="button" data-i="${i}">${esc(p2[0])} <small>${esc(p2[1])}</small></button></li>`).join('') : '<li class="note">찾는 동이 없어요. 읍·면·동 이름으로 적어 주세요.</li>';
    hits.hidden = false; hits.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const p2 = m[+b.dataset.i]; q.value = p2[0]; move([p2[4], p2[5]], `${p2[1]} ${p2[0]}`); };
  });
  app.querySelector('.locate').addEventListener('click', async () => { try { const p2 = await locate(say); q.value = p2[0]; move([p2[4], p2[5]], `${p2[1]} ${p2[0]}`); } catch (e) { say(e.message); } });
  best?.addEventListener('click', (e) => { const a = e.target.closest('a[data-lon]'); if (!a) return; e.preventDefault(); q.value = a.querySelector('b')?.textContent ?? ''; move([+a.dataset.lon, +a.dataset.lat], a.dataset.n || q.value); app.scrollIntoView({ behavior: 'smooth' }); });
  addEventListener('resize', () => { size(); draw(); });
  async function saveShot() {
    const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
    try { await document.fonts?.load("900 60px 'Noto Sans KR'"); } catch { /* 기본 글꼴 */ }
    x.fillStyle = '#111418'; x.fillRect(0, 0, W, H); x.drawImage(cv, 0, 260, W, Math.round(W * cv.height / cv.width));
    const F = (w2, s2) => `${w2} ${s2}px 'Noto Sans KR', sans-serif`, txt = out.querySelector('.t-q2')?.textContent ?? '', big = out.querySelector('.t-big')?.textContent ?? '';
    x.fillStyle = '#9ca2aa'; x.font = F(700, 32); x.fillText('여기에 가게를 내면, AI가 손님을 몇 명 보내 줄까?', 64, 90);
    x.fillStyle = '#fff'; x.font = F(700, 40); x.fillText(txt.slice(0, 30), 64, 160); x.font = F(900, 54); x.fillText(big.slice(0, 26), 64, 235);
    x.fillStyle = '#fff'; x.fillRect(0, 1200, W, 150); x.fillStyle = '#111418'; x.font = F(900, 38); x.fillText('AI 추천 사막 지도 · 내 자리도 계산해 보기', 64, 1268);
    x.fillStyle = '#5b6068'; x.font = F(400, 26); x.fillText(`출처: GenRank.com · 공공데이터포털 상가정보 · 행정안전부 주민등록 인구 · ${location.host}`, 64, 1314);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png')), file = new File([blob], 'AI-가게자리.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'AI 추천 사막 지도', text: location.href }); return; } catch { /* 닫음 */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
  }
  load(true);
}
mountTool();
