// 브라우저: 동네 찾기, 사장님 확인, 결과 보내기. 데이터는 /data/ 아래 작은 JSON을 필요할 때만 받는다.
import { checkResult, esc } from './render.mjs';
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
  form.addEventListener('submit', (e) => { e.preventDefault(); show().then(() => ul.querySelector('a')?.click()); });
}

// 지역 화면에서 ?d=동코드 로 들어오면 그 동이 있는 업종 문단을 강조
function mountRegion() {
  const d = new URLSearchParams(location.search).get('d'); if (!d || !document.querySelector('main.region')) return;
  get(`r/${location.pathname.split('/').filter(Boolean).at(-1)}.json`).then((r) => {
    const x = r.dong.find((y) => y.code === d); if (!x) return;
    const h = document.querySelector('main.region h1'), p = document.createElement('p');
    p.className = 'pin'; p.innerHTML = `<b>${esc(x.name)}</b>: ${Object.entries(x.g).map(([k, c]) => `${esc(document.querySelector(`#${k} h2`)?.textContent ?? k)} ${c.total}곳 중 AI 추천 ${c.ai}곳`).join(' · ')} <a href="${base}check/?d=${d}">자세히 확인</a>`;
    h.after(p);
  }).catch(() => {});
}

function mountCheck() {
  const form = document.querySelector('form.ck'); if (!form) return;
  const out = document.querySelector('.check .out'), q = form.q, ul = form.querySelector('.hits'), sel = form.g, mine = form.n;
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
    const n = mine.value.trim(), k = norm(n);
    const b = n ? g.brands.find((y) => y.tags.some((t) => k.startsWith(t))) : null;
    out.innerHTML = checkResult({ place: `${picked[1]} ${picked[0]}`, x, g, mine: n ? { name: n, b } : null, top: groups.top, week: groups.week });
    out.querySelector('[data-r]').href = `${base}r/${picked[2]}/?d=${picked[3]}#${g.key}`;
    const url = `${location.origin}${location.pathname}?d=${picked[3]}&g=${g.key}${n ? `&n=${encodeURIComponent(n)}` : ''}`;
    history.replaceState(null, '', url);
    out.querySelector('.share').addEventListener('click', async () => {
      const text = out.querySelector('h2').textContent.replace(/\s+/g, ' ') + ' (AI 추천 사막 지도, 출처: GenRank.com·공공데이터포털)';
      if (navigator.share) { try { await navigator.share({ title: 'AI 추천 사막 지도', text, url }); } catch { /* 닫음 */ } return; }
      try { await navigator.clipboard.writeText(`${text}\n${url}`); out.querySelector('.share').textContent = '주소를 복사했어요'; } catch { out.querySelector('.share').textContent = url; }
    });
    out.querySelector('.res h2').setAttribute('tabindex', '-1'); out.querySelector('.res h2').focus();
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  if (p.get('d') || p.get('r')) run();
  else if (p.get('q')) { q.value = p.get('q'); q.dispatchEvent(new Event('input')); }
}

mountFind(); mountRegion(); mountCheck();
