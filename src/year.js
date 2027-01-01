// 시간 연말정산: 한 해 동안 만난 동네를 누르면, 둘 사이에 쌓인 시간 빚을 한 장으로 셈한다
import { choose, debt, esc, josa, km, minText, seal, worth, EVEN, USUAL } from './meet.mjs';
import { rails, mins } from './rail.mjs';
import { picture, send } from './card.mjs';

const $ = (s) => document.querySelector(s), root = $('#settle');
const base = document.documentElement.dataset.base, year = +root.dataset.year;
const get = (file) => fetch(`${base}/data/${file}`, { signal: AbortSignal.timeout?.(15000) }).then((r) => { if (!r.ok) throw Error(file); return r.json(); });
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 */ } } };
const say = (t) => { $('#msg').textContent = t; };

let dataP;
const load = () => (dataP ??= Promise.all([get('meet.json'), get('rail.json')]).then(([d, net]) => { rails(net); return d; }).catch((e) => { dataP = null; throw e; }));

let two = [null, null], went = {}, mine = 0; // 두 사람, 동네마다 만난 횟수, 둘 중 나
const times = () => Object.values(went).reduce((a, b) => a + b, 0);

function draw(areas) {
  document.querySelectorAll('[data-spot]').forEach((b) => { const n = went[b.dataset.spot] ?? 0; b.setAttribute('aria-pressed', String(n > 0)); b.querySelector('b').textContent = n ? `${n}번` : ''; });
  $('#wipe').hidden = !times();
  if (!two[0]?.at || !two[1]?.at || !times()) return;
  const hist = Object.entries(went).filter(([k, n]) => n && areas[k]).map(([k, n]) => ({ n: areas[k].n, times: n, far: two.map((p) => mins(p.at, areas[k].at) * n) }));
  const sum = [0, 1].map((i) => hist.reduce((x, h) => x + h.far[i], 0)), top = Math.max(...sum, 1);
  const owe = debt(two.map((p) => p.n), sum), even = owe.gap <= EVEN, me = two[mine].n;
  const next = choose(areas, two.map((p) => p.at), USUAL, sum), cafe = next?.shops.at(-1)?.[0];
  // 받는 쪽 화면은 첫 번째 사람을 친구로 읽는다
  const left = next && Math.abs(sum[0] + next.far[0] - sum[1] - next.far[1]), order = [1 - mine, mine], q = new URLSearchParams(order.map((i) => ['p', `${two[i].n}~${two[i].at.join('~')}`]));
  q.append('b', [...order.map((i) => sum[i].toFixed(1)), 1, hist.at(-1).n].join('~'));
  $('#bill').innerHTML = `<div class="iou"><p class="no">${year} 시간 연말정산</p><h2>${even ? '올해 우리<br>빚이 없어' : `${owe.from === me ? '내가 너한테' : '너 나한테'}<br><em>${minText(owe.gap)}</em> 빚졌어`}</h2>
<p>${even ? `${times()}번 만나는 동안 걸린 시간이 거의 같아요.` : `${esc(owe.from)}${josa(owe.from, '은', '는')} ${esc(owe.to)}에게. 커피로는 <b>${worth(owe.gap)}어치</b>예요.`}</p>${seal(even)}</div>
<div class="tally"><ul>${two.map((p, i) => `<li><p><b>${esc(p.n)}</b><span>${times()}번에 ${minText(sum[i])}</span></p><div class="bar" aria-hidden="true">${hist.map((h) => { const w = (h.far[i] / top) * 100; return `<i class="old" style="width:${w.toFixed(1)}%">${w > 24 ? `${esc(h.n)} ${Math.round(h.far[i])}` : w > 11 ? Math.round(h.far[i]) : ''}</i>`; }).join('')}</div></li>`).join('')}</ul></div>
<p class="road">둘이 길에서 보낸 시간은 합쳐서 <b>${minText(sum[0] + sum[1])}</b>이에요. 가는 길만 셌어요.</p>
${next ? `<p class="road">다음에 <b>${esc(next.name)}</b>에서 만나면 ${even ? '계속 공평해요.' : left <= EVEN ? '다 갚아요.' : `빚이 ${minText(left)}으로 줄어요.`} ${cafe ? `커피는 AI ${[1, 2, 4, 8, 16, 32].filter((b) => cafe.bits & b).length}곳이 추천한 ${esc(cafe.name)}. <a href="https://www.genrank.com/ko-kr/q/places-cafes--${next.slug}" target="_blank" rel="noopener">GenRank.com 근거</a>` : ''}</p>` : ''}
<div class="two"><button type="button" class="main" id="share">친구에게 보내기</button><button type="button" id="shot">그림으로 받기</button></div>
<a class="paynow" href="${base}/?${esc(q)}">${even ? '다음 약속 잡기' : '이 빚 갚을 약속 잡기'}</a><div class="shot"></div>`;
  root.classList.add('mine');
  $('#share').onclick = async (e) => {
    const s = new URLSearchParams([...[mine, 1 - mine].map((i) => ['p', `${two[i].n}~${two[i].at.join('~')}`]), ...Object.entries(went).filter(([, n]) => n).map(([k, n]) => ['m', `${k}~${n}`])]);
    const done = await send(`${location.origin}${base}/year/?${s}`, even ? `${year}년 시간 연말정산: 우리 빚 없음` : `${year}년 시간 연말정산: ${owe.from}, ${owe.to}에게 ${minText(owe.gap)} 빚졌어`);
    if (done === 'copy') e.target.textContent = '주소를 복사했어요';
  };
  $('#shot').onclick = () => picture(`${year}년 ${times()}번 만남`, two, hist, $('#bill .shot'), `${year} 시간 연말정산`);
}
const redraw = async () => {
  const d = await load().catch(() => null);
  if (!d) return say('자료를 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
  if (times() > 60) return say('예순 번까지만 셈해요.');
  say(''); store.set('year', { year, two, went, mine }); draw(d.areas);
};

// ---- 출발지 적기: 전국 역과 동 이름에서 찾는다 ----
const sq = (s) => s.replace(/\s/g, '').toLowerCase();
const find = (places, text) => {
  const q = sq(text), bare = q.replace(/역$/, ''), out = [];
  if (q.length < 2) return out;
  for (const test of [(n) => n === q || n === bare, (n) => n.startsWith(bare), (n, sub) => (sub + n).includes(bare)])
    for (const [n, sub, x, y] of places) if (out.length < 5 && test(sq(n), sq(sub)) && !out.some((o) => o.n === n && km(o.at, [x, y]) < 8)) out.push({ n, sub, at: [x, y] });
  return out;
};
document.querySelectorAll('[data-y]').forEach((input) => {
  const i = +input.dataset.y, list = $(`#ys${i}`);
  const take = (o) => { two[i] = { n: o.n, at: o.at }; input.value = o.n; list.hidden = true; if (i === mine) store.set('start', two[i]); redraw(); if (!two[1 - i]?.at) $(`#y${1 - i}`).focus(); };
  input.oninput = async () => {
    two[i] = null;
    const text = input.value, { places } = await load().catch(() => ({ places: [] }));
    if (text !== input.value) return;
    const hits = find(places, text);
    list.hidden = !hits.length;
    list.innerHTML = hits.map((o, k) => `<li><button type="button" data-k="${k}"><b>${esc(o.n)}</b> <small>${esc(o.sub)}</small></button></li>`).join('');
    list.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) take(hits[b.dataset.k]); };
    input.hits = hits;
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden && input.hits?.[0]) take(input.hits[0]); else if (!two[i]) say('역이나 동 이름으로 적어 주세요.'); } if (e.key === 'Escape') list.hidden = true; };
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.row')) document.querySelectorAll('.sug').forEach((l) => { l.hidden = true; });
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.spot) {
    if (!root.classList.contains('mine') && !root.dataset.touched) { root.dataset.touched = 1; went = {}; }
    went[b.dataset.spot] = (went[b.dataset.spot] ?? 0) + 1;
    const empty = two.findIndex((p) => !p?.at);
    const ask = () => { if (empty >= 0 && !$('#msg').textContent) say(`${empty === mine ? '내' : '친구'} 출발지를 넣으면 바로 셈해요.`); };
    say(''); ask(); redraw().then(ask); // 자료가 늦게 와도 안내가 지워지지 않게
  }
  if (b.id === 'wipe') { went = {}; store.set('year', null); draw({}); $('#bill').innerHTML = ''; say('만난 곳을 누르면 다시 셈해요.'); }
  if (b.id === 'wide') { root.classList.toggle('all'); b.textContent = root.classList.contains('all') ? '접기' : '다른 동네'; b.setAttribute('aria-expanded', String(root.classList.contains('all'))); }
});

// ---- 시작: 받은 주소, 적던 것, 시간 장부 순서로 채운다 ----
(async () => {
  const q = new URLSearchParams(location.search), spots = new Set([...document.querySelectorAll('[data-spot]')].map((b) => b.dataset.spot));
  const from = q.getAll('p').slice(0, 2).map((t) => { const [n, x, y] = t.split('~'); return n && +x > 124 && +x < 132 && +y > 33 && +y < 39 ? { n: n.slice(0, 30), at: [+x, +y] } : null; });
  const saved = store.get('year');
  if (from.length === 2 && !from.includes(null)) {
    two = from; mine = 1; // 보낸 사람이 앞에 있으니 나는 뒤
    for (const m of q.getAll('m')) { const [k, n] = m.split('~'); if (spots.has(k) && +n > 0 && +n < 61) went[k] = Math.floor(+n); }
  } else if (saved?.year === year && saved.two?.length === 2) ({ two, went, mine = 0 } = saved);
  else {
    const met = (store.get('met') ?? []).filter((m) => m.people?.length === 2 && new Date(m.t).getFullYear() === year), me = store.get('start');
    if (me?.at) two[0] = me;
    if (met.length) {
      const key = (m) => m.people.map((p) => p.n).sort().join(), same = met.filter((m) => key(m) === key(met[0])), names = Object.fromEntries([...document.querySelectorAll('[data-spot]')].map((b) => [b.dataset.name, b.dataset.spot]));
      two = [...met[0].people].sort((a, b) => (b.n === me?.n) - (a.n === me?.n));
      for (const m of same) if (names[m.area]) went[names[m.area]] = (went[names[m.area]] ?? 0) + 1;
      say(`시간 장부에서 ${same.length}번을 가져왔어요. 빠진 곳을 눌러 더하세요.`);
    }
  }
  [0, 1].forEach((i) => { $(`#y${i}`).value = two[i]?.n ?? ''; $(`label[for=y${i}]`).textContent = i === mine ? '내 출발지' : '친구 출발지'; });
  if (times()) { const t = $('#msg').textContent; await redraw(); if (t) say(t); }
})();
