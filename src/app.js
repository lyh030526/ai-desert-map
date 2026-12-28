const D = JSON.parse(document.getElementById('d').textContent),
  $ = (s) => document.querySelector(s),
  AI = ['Claude', '제미나이', 'GPT', '구글 AI 개요', '네이버 AI 탭', '네이버 브리핑'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cnt = (b) => b.toString(2).replace(/0/g, '').length;
// 노선 색 하나 = AI 한 곳. 고른 AI의 노선만 색을 칠한다
const SHORT = ['Claude', '제미나이', 'GPT', '구글', '네이버 탭', '네이버 브리핑'];
const who = (b) =>
  `<span class="who">${SHORT.map((n, i) => ((b >> i) & 1 ? `<span><i class="d y" style="--c:var(--l${i})" aria-hidden="true"></i>${n}</span>` : '')).join('')}</span>`;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  draw = (els) => {
    if (!calm)
      els.forEach((f, i) => {
        f.setAttribute('pathLength', 1);
        f.animate(
          [
            { strokeDasharray: '1 1', strokeDashoffset: 1 },
            { strokeDasharray: '1 1', strokeDashoffset: 0 },
          ],
          { duration: 420, delay: i * 90, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' },
        ).onfinish = () => f.removeAttribute('pathLength');
      });
  };
const lines = (b) =>
  `<div class="metro" aria-hidden="true"><svg viewBox="0 0 600 92" preserveAspectRatio="none">${AI.map((_, i) => {
    const x = 50 + i * 100;
    return (b >> i) & 1
      ? `<path class="g" style="stroke:var(--l${i})" d="M${x} 92V62L300 14"/>`
      : `<path class="n" d="M${x} 92V66"/>`;
  }).join('')}</svg><b></b></div>`;
// 답이 바뀔 때마다 핀이 톡 꽂힌다
const hand = () => {
  if (!calm)
    $('#hand').animate(
      [
        { transform: 'translateY(-26px)', opacity: 0 },
        { transform: 'translateY(3px)', opacity: 1, offset: 0.7 },
        { transform: 'none' },
      ],
      { duration: 380, easing: 'ease-out' },
    );
};
// 지도 핀: 고른 AI의 칸만 색칠하고 나머지는 회색으로 비운다
const seal = (b, no) =>
  `<svg viewBox="16 4 88 112" aria-hidden="true"><path fill="#16181d" d="M60 4c25 0 44 19.500 44 44 0 26-24 43-44 68C40 91 16 74 16 48 16 23.500 35 4 60 4z"/><circle cx="60" cy="48" r="39" fill="#fff"/>${AI.map(
    (_, i) => {
      const q = (a) => {
        const t = (a * Math.PI) / 180;
        return `${(60 + 32 * Math.sin(t)).toFixed(1)} ${(48 - 32 * Math.cos(t)).toFixed(1)}`;
      };
      return `<path fill="none" stroke-width="13" style="stroke:${(b >> i) & 1 ? `var(--l${i})` : '#b3bbc6'}" d="M${q(i * 60 + 4)}A32 32 0 0 1 ${q(i * 60 + 56)}"/>`;
    },
  ).join('')}<text x="60" y="61.500" text-anchor="middle" font-size="38" font-weight="900" fill="#16181d">${no}</text></svg>`;
const map = (p, n) =>
  'https://map.kakao.com/link/search/' + encodeURIComponent(n.startsWith(p) || n.includes(' ' + p) ? n : p + ' ' + n);

// 업종을 부르는 여러 말
const SY = {
  'places-cafes': '카페,커피숍,커피집,커피',
  'places-dining-western': '양식맛집,양식,레스토랑,이탈리안,경양식',
  'places-dining-japanese': '일식맛집,일식,일본음식',
  'places-dining-chinese': '중식맛집,중식,중국집,중국음식,중화요리',
  'services-beauty-hair': '미용실,헤어샵,헤어,미용,머리,파마,펌,염색,커트',
  'services-beauty-nails': '네일샵,네일아트,네일,젤네일,패디큐어',
  'services-fitness-gyms': '헬스장,헬스클럽,헬스,피트니스,휘트니스,운동',
  'services-education-math': '수학학원,수학과외,수학',
  'places-study-cafes': '스터디카페,스카,독서실,공부',
  'services-auto-wash': '세차장,손세차,셀프세차,세차,디테일링',
  'services-home-laundry': '세탁소,빨래방,드라이클리닝,세탁,빨래',
};
const CN = {};
for (const r in D.Q) for (const c in D.Q[r]) CN[c] = D.Q[r][c][0];
const ORD = Object.keys(SY).filter((c) => CN[c]),
  DIN = ORD.filter((c) => c.includes('dining'));
// 찾는 말 사전: [낱말, 업종들, 메뉴 번호]. 긴 낱말부터, '맛집' 같은 넓은 말은 맨 나중에 본다
const W = [
  ...ORD.flatMap((c) => SY[c].split(',').map((w) => [w, [c], -1])),
  ...D.MENU.flatMap(([ws, c], i) => ws.split(',').map((w) => [w, [c], i])),
]
  .sort((a, b) => b[0].length - a[0].length)
  .concat('맛집,식당,밥집,음식점,점심,저녁,회식,외식,데이트,밥'.split(',').map((w) => [w, DIN, -1]));
// 뜻에 영향이 없는 말은 버린다
const STOP =
  /^(추천.*|알려.*|찾아.*|찾는.*|해|해줘|해주세요|주세요|줘|좀|어디.*|근처|주변|부근|쪽|있는|있나요?|있어요?|유명.*|맛있.*|맛난|인기.*|핫한|핫플.*|요즘|제일|가장|최고.*|진짜|정말|완전|아주|잘.*|괜찮.*|좋은|좋아.*|갈만한|갈|가볼.*|가고|먹을.*|먹고|싶어.*|싶은.*|하는|하기|할|할만한|데이트.*|곳|데|집|맛집.*|식당|가게|전문점|전문|샵|동네|현지인|로컬|베스트|순위|1위|오늘|내일|이번|주말|한|곳만|뭐|뭐가|무슨|나|내|우리|그|이|저|의|에서|에|및|랑|이랑|하고|추천좀|최애|소문난|숨은|이름난|알려진|대박|찐|여기|거기|먹으러|가려고.*)$/;
const TAIL = /(에서의|에서는|에서|에있는|에는|에|의|은|는|을|를|이나|쪽|근처|주변|부근)$/;
const sq = (s) => s.replace(/\s/g, ''),
  strip = (n) => (n.length > 2 ? n.replace(/\d*[·.,\d]*(동|읍|면)$|(특별자치시|시|군|구)$/, '') : n);
const PC = {};
for (const k in D.R) {
  const g = D.G.filter((x) => x[2].includes(k));
  PC[k] = [g.reduce((a, x) => a + x[3], 0) / g.length, g.reduce((a, x) => a + x[4], 0) / g.length];
}
// 이름 하나 → 후보 [{label, rs:물어본 지역들, at:좌표, self:그 지역 이름 그대로인지}]
const IX = new Map(),
  put = (k, o) => {
    if (k.length < 2) return;
    const l = IX.get(k) ?? [];
    if (!l.some((x) => x.label === o.label)) l.push(o);
    IX.set(k, l);
  };
const parents = (k) => {
  const g = D.G.find((x) => x[2][0] === k);
  return [k, ...(g ? g[2].filter((x) => x !== k && !D.R[x][2]) : [])];
};
for (const k in D.R) put(D.R[k][0], { label: D.R[k][0], rs: parents(k), at: PC[k], self: 1, sido: D.R[k][1], p: 9 });
for (const k in D.A)
  for (const a of D.A[k])
    if (a !== D.R[k][0])
      put(sq(a), {
        label: (D.T[a]?.length ?? 0) > 1 ? `${D.R[k][0]} ${a}` : a,
        rs: parents(k),
        at: PC[k],
        sido: D.R[k][1],
        p: (D.T[a]?.length ?? 0) > 1 ? 3 : 8,
      });
for (const g of D.G) {
  const o = { label: g[0].includes(' ') ? g[0] : `${g[1]} ${g[0]}`, rs: g[2], at: [g[3], g[4]], sido: g[1], p: 5 },
    n = sq(g[0]),
    c = n.replace(/^.*시(?=.+구$)/, '');
  for (const k of new Set([n, strip(n), c, strip(c)])) put(k, o);
  const m = g[0].match(/^(.+시) .+구$/);
  if (m)
    for (const k of [m[1], strip(m[1])])
      put(k, { ...o, label: m[1], rs: [...new Set(D.G.filter((x) => x[0].startsWith(m[1] + ' ')).flatMap((x) => x[2]))] });
}
const BIG = {};
for (const x of new Set(D.G.map((g) => g[1]))) BIG[x] = Object.keys(D.R).filter((k) => D.R[k][1] === x);
const SD = {
  제주도: '제주',
  강원도: '강원',
  경기도: '경기',
  충청도: '충남',
  서울시: '서울',
  충청북도: '충북',
  충청남도: '충남',
  전라북도: '전북',
  전라남도: '전남',
  경상북도: '경북',
  경상남도: '경남',
  부산시: '부산',
  대구시: '대구',
  인천시: '인천',
  광주시: '',
  대전시: '대전',
  울산시: '울산',
  세종시: '세종',
};
for (const t in D.T)
  for (const i of D.T[t]) {
    const g = D.G[i],
      o = { label: `${g[0]} ${t.replace(/제?\d+([·.,]\d+)*(?=동$)/, '')}`, rs: g[2], at: [g[3], g[4]], sido: g[1], p: 3 };
    put(t, o);
    put(strip(t), o);
    if (/동$/.test(t)) put(strip(t) + '동', o);
  }
const same = (L) => {
  const p = Math.max(...L.map((x) => x.p)),
    t = L.filter((x) => x.p === p),
    s = new Map();
  for (const x of t) {
    const k = x.rs[0] ?? x.label;
    if (!s.has(k)) s.set(k, x);
  }
  return [...s.values()];
};
function find(s) {
  s = sq(s);
  s = SD[s] || s;
  if (s.length < 2) return [];
  if (BIG[s] && !IX.get(s)?.some((x) => x.self)) return [{ label: s, big: BIG[s], rs: [] }];
  if (IX.has(s)) return same(IX.get(s));
  for (let i = 2; i <= s.length - 2; i++) {
    const a = s.slice(0, i),
      b = s.slice(i),
      B = (IX.get(b) ?? []).filter(
        (x) =>
          x.sido === a ||
          sq(x.label).startsWith(a) ||
          (sq(x.sido + x.label).startsWith(a) && a.length > x.sido.length) ||
          (IX.get(a) ?? []).some((y) => y.rs[0] && x.rs.includes(y.rs[0])),
      );
    if (B.length) return same(B);
  }
  return [];
}
function place(tok) {
  if (!tok.length) return null;
  for (let n = tok.length; n > 0; n--)
    for (let i = 0; i + n <= tok.length; i++) {
      const a = tok.slice(i, i + n).join('');
      for (const x of [a, a.replace(TAIL, '')]) {
        const f = find(x);
        if (f.length) return [f, [...tok.slice(0, i), ...tok.slice(i + n)]];
      }
    }
  return null;
}
// 문장에서 지역과 찾는 것만 뽑기
function read(text) {
  let t =
      ' ' +
      text
        .replace(/[^가-힣a-zA-Z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() +
      ' ',
    hit = null;
  find: for (const [w, cs, mi] of W)
    for (const m of t.matchAll(new RegExp([...w].join('\\s*'), 'g'))) {
      const a = t.lastIndexOf(' ', m.index) + 1,
        b = t.indexOf(' ', m.index + m[0].length),
        tk = t.slice(a, b).replace(TAIL, '');
      if (w.length < 3 && a < m.index && !tk.includes(' ') && tk.endsWith(w) && IX.has(tk)) continue; // '청운동'의 '운동' 같은 우연
      hit = { w, cs, mi };
      t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length).replace(/^\s*(맛집|전문점|집|가게|샵)/, ' ');
      break find;
    }
  const tok = t.trim().split(' ').filter(Boolean),
    p = place(tok.filter((x) => !STOP.test(x) || IX.has(x))),
    L = p ? p[0] : [],
    ex = (p ? p[1] : tok).map((x) => x.replace(TAIL, '')).filter((x) => x && !STOP.test(x));
  return { hit, L, extra: ex.join(' ') };
}
const far = (a, b) => Math.hypot((a[0] - b[0]) * 88.8, (a[1] - b[1]) * 111);
const near = (at, c, not = []) =>
  Object.keys(D.R)
    .filter((k) => !not.includes(k) && (!c || D.Q[k][c]))
    .map((k) => [k, far(at, PC[k])])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 4);
const btn = (q, t, on) => `<button type="button" class="chip${on ? ' on' : ''}" data-q="${esc(q)}">${esc(t ?? q)}</button>`;
const box = (h, p, o) => {
  hand();
  run++;
  $('#where').hidden = true;
  $('#out').innerHTML =
    `<div class="win" style="border:0"><h2>${h}</h2><p class="say">${p}</p>${o ? `<div class="opts">${o}</div>` : ''}</div>`;
  $('#src').innerHTML = '출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>.';
};
let run = 0,
  cur = null,
  me = null;
const EX = ['홍대 카페', '해운대 미용실', '전주 중국집', '판교 헬스장'];
function chips(k, at, cat) {
  $('#h').innerHTML = k
    ? ORD.filter((c) => D.Q[k][c])
        .map((c) => btn(`${at} ${CN[c]}`, CN[c], c === cat))
        .join('')
    : EX.map((x) => btn(x)).join('');
  const h = $('#h'),
    n = h.querySelector('.on');
  h.scrollLeft = n ? n.offsetLeft - h.offsetLeft - (h.clientWidth - n.offsetWidth) / 2 : 0;
}
const ALL = Object.keys(D.R),
  nm = (k) => D.R[k][0],
  kn = (n) => sq(n.replace(/\([^)]*\)/g, '')).toLowerCase();
// 여러 동네의 결과를 한데 모아 표 순으로: [이름, 표, 4주 언급, 동네, 업종, 답한 AI]
const rank = (l) => {
  const s = new Set();
  return l.sort((a, b) => cnt(b[1]) - cnt(a[1]) || b[2] - a[2]).filter((x) => !s.has(kn(x[0])) && s.add(kn(x[0])));
};
const pool = (ks, cs) =>
  rank(ks.flatMap((k) => cs.flatMap((c) => (D.Q[k][c] ? D.Q[k][c][3].map((x) => [...x, k, c, D.Q[k][c][1]]) : []))));
// 이번 주 답에 없으면 최근 4주 답에서(old)
const menu = (ks, i, old) => {
  const [, c, re] = D.MENU[i],
    x = new RegExp(re);
  return rank(D.K.filter((s) => !s[6] === !old && s[4] === c && ks.includes(s[3]) && x.test(sq(s[0]))));
};
const i가 = (w) => {
    const c = w.charCodeAt(w.length - 1) - 0xac00;
    return w + (c % 28 ? '이' : '가');
  },
  은는 = (w) => {
    const c = w.charCodeAt(w.length - 1) - 0xac00;
    return w + (c % 28 ? '은' : '는');
  };
const NEAR = /내\s*(주변|근처|위치)|현\s*위치|현재\s*위치|여기/;
function ask(text) {
  const { hit, L, extra } = read(text),
    N = [],
    w = hit?.w ?? '';
  $('#msg').textContent = '';
  if (hit) cur = hit;
  if (NEAR.test(text) || (!L.length && /근처|주변|가까운/.test(text))) return nearby(hit ?? cur);
  if (!text.trim() || (!hit && !L.length)) {
    chips();
    return box(
      extra ? '잘 못 알아들었어요' : '무엇을 찾으세요?',
      '지역과 찾는 것을 같이 적어 주세요.',
      EX.map((x) => btn(x)).join(''),
    );
  }
  if (L.length > 1) {
    chips();
    return box(
      '어느 곳이에요?',
      '같은 이름이 여러 곳이에요. 시·군·구까지 같이 적으면 바로 찾아요.',
      L.slice(0, 12)
        .map((x) => {
          const n = (x.label.startsWith(x.sido) ? '' : x.sido + ' ') + x.label;
          return btn(`${n} ${w}`.trim(), n);
        })
        .join(''),
    );
  }
  const o = L[0] ?? { label: '전국', big: ALL, rs: [] };
  if (!L.length && /(동|구|시|군|읍|면|리|역)$/.test(extra)) {
    chips();
    return box(
      '어디인지 모르겠어요',
      `<b>"${esc(extra)}"</b>${i가(extra).slice(-1)} 어디인지 찾지 못했어요. 시·군·구 이름으로 적어 주세요.`,
      EX.map((x) => btn(x)).join(''),
    );
  }
  let ks = o.big ?? (o.rs[0] ? [o.rs[0]] : []),
    wide = !!o.big;
  const kin = o.big ?? (D.R[o.rs[0]] ? BIG[D.R[o.rs[0]][1]] : []),
    self = o.self && D.R[ks[0]]?.[2] === 0;
  if (!hit) {
    chips();
    const own = ORD.filter((c) => (wide ? ks : o.rs).some((k) => D.Q[k][c]));
    if (!own.length)
      return box(
        '아직 못 물어본 곳이에요',
        `<b>${esc(o.label)}</b>에서 가까운 곳은 볼 수 있어요.`,
        near(o.at)
          .map(([k, d]) => btn(nm(k), `${nm(k)} (약 ${Math.round(d)}km)`))
          .join(''),
      );
    return box(
      extra ? `${esc(은는(extra))} 아직 못 물어봤어요` : '무엇을 찾으세요?',
      `<b>${esc(o.label)}</b>에서는 이런 것을 볼 수 있어요.`,
      own.map((c) => btn(`${o.label} ${CN[c]}`, CN[c])).join(''),
    );
  }
  if (!L.length)
    N.push(extra ? `"${esc(extra)}"에서 지역을 찾지 못해 전국에서 골랐어요.` : '지역을 적지 않아 전국에서 골랐어요.');
  else if (extra) N.push(`"${esc(extra)}" 조건은 반영하지 못했어요.`);
  const { cs, mi } = hit,
    what = cs.length > 1 ? '맛집' : CN[cs[0]];
  // 메뉴 말: 이름에 그 말이 들어간 가게부터
  if (mi >= 0) {
    let l = menu(self ? kin : ks, mi),
      from = o.label;
    const top = l[0] ? cnt(l[0][1]) : 0,
      easy = /^(카레|커리|필라테스|요가)/.test(w);
    if (!l.length && easy && kin.length > ks.length) {
      l = menu(kin, mi);
      from = D.R[ks[0]]?.[1];
      if (l.length) N.unshift(`${esc(o.label)}에는 없어 <b>${from}</b>에서 찾았어요.`);
    }
    if (!l.length && easy) {
      l = menu(kin, mi, 1);
      if (l.length) {
        if (!wide && !self && !l.some((x) => x[3] === ks[0])) from = D.R[ks[0]]?.[1];
        N.unshift(`이번 주 답에는 없어 <b>최근 4주</b> 답에서 찾았어요.`);
      }
    }
    if (l.length && (top >= 3 || easy)) {
      N.unshift(`AI가 부른 가게를 이름으로 걸러 <b>${esc(w)}</b>만 모았어요.`);
      wideChips(self || wide ? kin : [], w, o, cs[0], (k) => menu([k], mi).length && k !== l[0][3]);
      return showL(l, `${o.label} · ${w}`, N.join(' '), self || wide || from !== o.label);
    }
    N.push(`"${esc(w)}" 질문은 따로 없어 <b>${what}</b> 결과예요.`);
  }
  if (self && cs.length > 1) {
    wide = true;
    ks = kin;
  }
  if (wide || (cs.length > 1 && ks.length)) {
    const l = pool(ks, cs);
    if (l.length) {
      if (L.length && wide)
        N.unshift(`${esc(o.label)} 동네 ${ks.filter((k) => cs.some((c) => D.Q[k][c])).length}곳의 결과를 모아 골랐어요.`);
      wideChips(wide ? ks : [], w, o, cs[0], (k) => cs.some((c) => D.Q[k][c]));
      return showL(l, `${o.label} · ${what}`, N.join(' '), wide);
    }
  }
  if (wide) {
    chips();
    return box(
      `${esc(은는(what))} 아직 못 물어봤어요`,
      `<b>${esc(o.label)}</b>에서는 이런 것을 볼 수 있어요.`,
      ORD.filter((c) => ks.some((k) => D.Q[k][c]))
        .map((c) => btn(`${o.label} ${CN[c]}`, CN[c]))
        .join(''),
    );
  }
  const c = cs.find((c) => o.rs.some((k) => D.Q[k][c]));
  if (!c) {
    const n = near(o.at, null).length
        ? Object.keys(D.R)
            .filter((k) => cs.some((c) => D.Q[k][c]))
            .map((k) => [k, far(o.at, PC[k])])
            .sort((a, b) => a[1] - b[1])
        : [],
      [k, d] = n[0],
      km = Math.max(1, Math.round(d)),
      why = o.rs.length ? `${esc(o.label)}에는 ${what} 결과가 없어` : `${esc(은는(o.label))} 아직 못 물어봐서`;
    if (d <= 35) {
      N.unshift(`${why} 가까운 <b>${nm(k)}</b>(약 ${km}km)에서 골랐어요.`);
      chips(k, nm(k), cs[0]);
      const c1 = cs.filter((c) => D.Q[k][c]);
      return c1.length > 1 ? showL(pool([k], c1), `${nm(k)} · ${what}`, N.join(' ')) : show(k, c1[0], N.join(' '));
    }
    chips();
    return box(
      o.rs.length ? `가까이에 ${what} 결과가 없어요` : '아직 못 물어본 곳이에요',
      `<b>${esc(o.label)}</b>에서 가까운 순서예요.`,
      n
        .slice(0, 4)
        .map(([k, d]) => btn(`${nm(k)} ${w}`, `${nm(k)} (약 ${Math.round(d)}km)`))
        .join(''),
    );
  }
  const k = o.rs.find((r) => D.Q[r][c]);
  // 시도 전체로는 의견이 갈리면 그 안의 동네 결과에서
  if (D.R[k][2] === 0 && self && cnt(D.Q[k][c][3][0][1]) < 3) {
    const l = pool(kin, [c]);
    if (cnt(l[0][1]) >= 3) {
      N.unshift(`${nm(k)} 전체로 물으면 의견이 갈려서, 동네별 결과를 모아 골랐어요.`);
      wideChips(kin, w, o, c, (k) => D.Q[k][c]);
      return showL(l, `${nm(k)} · ${CN[c]}`, N.join(' '), 1);
    }
  }
  if (sq(o.label) !== nm(k) && strip(sq(o.label).replace(o.sido, '')) !== nm(k))
    N.unshift(`${esc(o.label)}만 따로 묻지 않아 <b>${nm(k)}</b> 결과예요.`);
  chips(k, o.label, c);
  show(k, c, N.join(' '));
}
// 넓게 물었을 때는 동네로 좁히는 버튼
function wideChips(ks, w, o, c, has) {
  const l = ks.filter((k) => D.R[k][2] && has(k));
  if (o.label === '전국') {
    const s = [...new Set(ks.filter(has).map((k) => D.R[k][1]))];
    $('#h').innerHTML = sido
      .filter((x) => s.includes(x))
      .map((x) => btn(`${x} ${w}`, x))
      .join('');
  } else if (l.length)
    $('#h').innerHTML = l
      .sort((a, b) => nm(a).localeCompare(nm(b), 'ko'))
      .map((k) => btn(`${nm(k)} ${w}`, nm(k)))
      .join('');
  else if (o.rs[0]) chips(o.rs[0], o.label, c);
  else chips();
  $('#h').scrollLeft = 0;
}
const sido = [
  '서울',
  '경기',
  '인천',
  '부산',
  '대구',
  '대전',
  '광주',
  '울산',
  '세종',
  '강원',
  '충북',
  '충남',
  '전북',
  '전남',
  '경북',
  '경남',
  '제주',
];
function showL(l, head, note, many) {
  const [r, c, ans] = l[0].slice(3);
  show(r, c, note, { head, ans, many, L: l.slice(0, 4), tie: l.filter((x) => cnt(x[1]) === cnt(l[0][1])).length - 1 });
}
function show(r, c, note, P) {
  const p = D.R[r][0],
    [what, a0, total, L0] = D.Q[r][c],
    L = P?.L ?? L0,
    ans = P?.ans ?? a0,
    [w, ...rest] = L,
    v = cnt(w[1]),
    ok = v >= 3 || !!P,
    tie = P?.tie ?? rest.filter((x) => cnt(x[1]) === v).length,
    near1 = P?.near,
    q0 = 6 - cnt(ans),
    pl = (x) => (x[3] ? D.R[x[3]][0] : p);
  const row = (x, i) =>
    `<li><a href="${map(pl(x), x[0])}" target="_blank" rel="noopener"><i class="no" aria-hidden="true">${i + (ok ? 2 : 1)}</i><span class="nm"><b>${esc(x[0])}</b>${near1 ? ` <small>${km(x.at)}</small>` : P?.many ? ` <small>${esc(pl(x))}</small>` : ''}${who(x[1])}</span><span class="cn">AI ${cnt(x[1])}곳</span></a></li>`;
  hand();
  $('#out').innerHTML =
    `<p class="bh">${P ? esc(P.head) : `"${esc(p)} ${esc(what)} 추천해 줘"`}</p>${note ? `<p class="note">${note}</p>` : ''}` +
    (ok
      ? `<div class="win"><h2>${esc(w[0])}</h2><p class="say">${near1 ? `내 위치에서 <b>${km(w.at)}</b>, ` : P?.many ? `${esc(p)}에서 물었을 때 ` : ''}AI 6곳 중 <b>${v}곳</b>이 골랐어요</p><p class="addr"></p>${v < 3 ? `<p class="why">표가 적으니 참고만 하세요.</p>` : ''}${tie && !near1 ? `<p class="why">${v}표가 ${P ? '여러 ' : tie + 1}곳이라, 최근 4주 동안 더 자주 불린 곳으로 정했어요.</p>` : ''}
${lines(w[1])}<ul class="stamps">${AI.map((n, i) => {
          const y = (w[1] >> i) & 1,
            a = (ans >> i) & 1;
          return `<li class="${y ? 'y' : ''}" style="--c:var(--l${i})"><i class="d${y ? ' y' : ''}"></i>${n}<span class="sr">${y ? ' 추천함' : a ? ' 다른 곳을 추천함' : ' 답 없음'}</span></li>`;
        }).join('')}</ul>
<a class="go" href="${map(p, w[0])}" target="_blank" rel="noopener">카카오맵에서 보기</a></div>`
      : `<div class="win"><h2>의견이 갈려요</h2><p class="say">AI들이 ${total}곳을 불렀지만, <b>3표 이상 받은 곳이 없어요</b></p><p class="why">억지로 한 곳을 고르지 않을게요. 그나마 표를 받은 곳과, 그곳을 고른 AI예요.</p></div>`) +
    `<ul class="next">${(ok ? rest.slice(0, 3) : L.slice(0, 4)).map(row).join('')}</ul>`;
  draw([...document.querySelectorAll('.metro .g')]);
  pins(ok ? L.slice(0, 4) : L.slice(0, 4), (x) => x[3] ?? r, c, ok, near1);
  const [y, m, d] = D.week.split('-');
  $('#src').innerHTML =
    `출처: <a href="https://www.genrank.com/ko-kr/q/${c}--${r}" target="_blank" rel="noopener">GenRank.com</a> ${y}년 ${+m}월 ${+d}일 주${q0 ? `, 이 질문에는 AI ${q0}곳이 가게를 답하지 않았어요` : ''}.`;
}

// ---- 카카오 지도: 가게 이름으로 위치를 찾아 찍는다. 안 되면 지도만 빠지고 나머지는 그대로 ----
// 이름표: 핀 아래, 오른쪽, 왼쪽, 위, 대각선 가운데 다른 핀과 이름표에 가장 덜 겹치는 쪽에 붙인다. 1등부터 자리를 고른다
const tuck = () => {
  const M = $('#map').getBoundingClientRect(),
    P = [...document.querySelectorAll('.pin')].map((e) => ({ e, s: e.lastChild, r: e.firstChild.getBoundingClientRect() })),
    S = P.map((p) => p.r),
    rank = (p) => (p.e.matches('.top') ? 0 : p.e.matches('.meat') ? 1 : 2);
  P.sort((a, b) => rank(a) - rank(b));
  for (const { e, s, r } of P) {
    const w = s.offsetWidth,
      h = s.offsetHeight,
      g = 3,
      W = r.width,
      H = r.height,
      x = (W - w) / 2,
      y = (H - h) / 2,
      me = e.matches('.meat');
    let best = null;
    const C = [
      [x, H + g],
      [W + g, y],
      [-w - g, y],
      [x, -h - g],
      [W - 6, H + g],
      [6 - w, H + g],
      [W - 6, -h - g],
      [6 - w, -h - g],
    ];
    if (me) C.unshift(C[3]);
    C.forEach(([a, b], k) => {
      const l = r.left + a,
        t = r.top + b;
      let n = k + (l < M.left + 2 || l + w > M.right - 2 || t < M.top + 2 || t + h > M.bottom - 2 ? 1e5 : 0);
      for (const q of S)
        n +=
          Math.max(0, Math.min(l + w, q.right) - Math.max(l, q.left)) *
          Math.max(0, Math.min(t + h, q.bottom) - Math.max(t, q.top));
      if (!best || n < best[0]) best = [n, a, b, l, t];
    });
    s.style.transform = `translate(${best[1]}px,${best[2]}px)`;
    S.push({ left: best[3], top: best[4], right: best[3] + w, bottom: best[4] + h });
  }
};
let kP = null,
  theMap = null,
  ov = [];
const seen = new Map();
const kakaoOn = () =>
  (kP ??= fetch('data/map.json')
    .then((r) => r.json())
    .then(
      ({ kakao }) =>
        new Promise((ok, no) => {
          const x = document.createElement('script');
          x.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(kakao)}&autoload=false&libraries=services`;
          x.onload = () => window.kakao.maps.load(() => ok(window.kakao));
          x.onerror = () => no(Error('sdk'));
          document.head.append(x);
        }),
    ));
const KC = {
  'places-cafes': /카페|제과|디저트|커피|브런치/,
  'places-dining-western': /음식점/,
  'places-dining-japanese': /음식점/,
  'places-dining-chinese': /음식점/,
  'services-beauty-hair': /미용/,
  'services-beauty-nails': /미용|네일/,
  'services-fitness-gyms': /스포츠|헬스|필라테스/,
  'services-education-math': /학원|교육/,
  'places-study-cafes': /스터디|독서실|카페/,
  'services-auto-wash': /세차|자동차/,
  'services-home-laundry': /세탁|빨래/,
};
const bi = (t) => {
    const a = new Set();
    for (let i = 0; i < t.length - 1; i++) a.add(t.slice(i, i + 2));
    return a;
  },
  alike = (a, b) => {
    const x = bi(sq(a.replace(/[()&·,.]/g, '')).toLowerCase()),
      y = bi(sq(b.replace(/[()&·,.]/g, '')).toLowerCase());
    let n = 0;
    for (const t of x) if (y.has(t)) n++;
    return n / Math.min(x.size || 1, y.size || 1);
  };
// 이름·업종·거리까지 맞을 때만 그 가게로 본다
function locate(K, name, k, c) {
  const id = k + '|' + c + '|' + name;
  if (!seen.has(id))
    seen.set(
      id,
      (async () => {
        const P = new K.maps.services.Places(),
          bare = name.replace(/\([^)]*\)/g, ' ').trim(),
          q = (t) =>
            new Promise((o) => {
              const z = setTimeout(() => o([]), 6000);
              P.keywordSearch(
                t,
                (d, st) => {
                  clearTimeout(z);
                  o(st === 'OK' ? d : []);
                },
                { size: 8 },
              );
            });
        for (const t of [`${nm(k)} ${bare}`, bare]) {
          const f = (await q(t))
            .map((d) => ({ d, s: alike(name, d.place_name), km: far([+d.x, +d.y], PC[k]) }))
            .filter((x) => x.s >= 0.6 && x.km < 40 && KC[c].test(x.d.category_name))
            .sort((a, b) => b.s - a.s || a.km - b.km)[0];
          if (f)
            return {
              at: [+f.d.x, +f.d.y],
              url: f.d.place_url.replace(/^http:/, 'https:'),
              addr: f.d.road_address_name || f.d.address_name,
            };
        }
        return null;
      })(),
    );
  return seen.get(id);
}
const km = (at) => {
  const d = far(at, me);
  return d < 1 ? `${Math.max(10, Math.round(d * 100) * 10)}m` : `${d.toFixed(1)}km`;
};
async function pins(L, area, c, ok, nearMode) {
  const my = ++run,
    W = $('#where');
  let K;
  try {
    K = await kakaoOn();
  } catch {
    W.hidden = true;
    return;
  }
  const F = await Promise.all(L.map((x) => locate(K, x[0], area(x), x[4] ?? c)));
  if (my !== run) return;
  const A = [...document.querySelectorAll('#out .next a')];
  F.forEach((f, i) => {
    if (!f) return;
    const a = ok ? (i ? A[i - 1] : $('.go')) : A[i];
    if (a) a.href = f.url;
    if (a?.matches('.go')) a.textContent = '카카오맵에서 평점·리뷰 보기';
  });
  if (ok && F[0]) $('.addr').textContent = F[0].addr;
  if (!F.some(Boolean)) {
    W.hidden = true;
    return;
  }
  W.hidden = false;
  const LL = (p) => new K.maps.LatLng(p[1], p[0]);
  if (!theMap) {
    theMap = new K.maps.Map($('#map'), { center: LL(F.find(Boolean).at), level: 5 });
    K.maps.event.addListener(theMap, 'idle', tuck);
  }
  theMap.relayout();
  ov.forEach((o) => o.setMap(null));
  ov = [];
  const B = new K.maps.LatLngBounds();
  const add = (at, cls, label, url, z, bits) => {
    const e = document.createElement(url ? 'a' : 'div');
    e.className = 'pin ' + cls;
    if (url) {
      e.href = url;
      e.target = '_blank';
      e.rel = 'noopener';
    }
    e.innerHTML =
      cls === 'meat'
        ? `<i></i><span>${esc(label)}</span>`
        : `<i>${seal(bits, cls === 'top' ? 1 : z)}</i><span><b>${cls === 'top' ? 1 : z}</b>${esc(label)}</span>`;
    e.title = label;
    const o = new K.maps.CustomOverlay({
      position: LL(at),
      content: e,
      zIndex: cls === 'num' ? 20 - z : z,
      clickable: true,
      yAnchor: 1,
    });
    o.setMap(theMap);
    ov.push(o);
    B.extend(LL(at));
  };
  F.forEach((f, i) => f && add(f.at, ok && !i ? 'top' : 'num', L[i][0], f.url, ok && !i ? 30 : i + 1, L[i][1]));
  if (nearMode) add(me, 'meat', '내 위치', '', 40);
  if (ov.length > 1) theMap.setBounds(B, 50, 80, 60, 80);
  else {
    theMap.setCenter(LL(F.find(Boolean).at));
    theMap.setLevel(4);
  }
  tuck();
  const miss = L.filter((_, i) => !F[i]).map((x) => x[0]);
  $('#mapnote').textContent =
    (miss.length ? `지도에서 찾지 못한 곳: ${miss.join(', ')}. ` : '') + '가게를 누르면 카카오맵이 열려요. 위치: 카카오맵';
}
// ---- 내 위치에서 가까운 곳 ----
const gps = () =>
  new Promise((ok, no) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), no, {
          timeout: 10000,
          maximumAge: 120000,
        })
      : no(Error('none')),
  );
async function nearby(hit) {
  hit ??= { w: '카페', cs: ['places-cafes'], mi: -1 };
  const my = ++run,
    B = $('#me'),
    say = (t) => {
      $('#msg').textContent = t;
    };
  B.setAttribute('aria-busy', 'true');
  say('내 위치를 확인하고 있어요');
  try {
    let K;
    try {
      me = await gps();
    } catch (e) {
      return say(
        e?.code === 1
          ? '위치 사용이 꺼져 있어요. 브라우저에서 위치를 허용하거나, 위에 지역 이름을 적어 주세요.'
          : '위치를 찾지 못했어요. 위에 지역 이름을 적어 주세요.',
      );
    }
    try {
      K = await kakaoOn();
    } catch {
      return say('지도를 불러오지 못했어요. 위에 지역 이름을 적어 주세요.');
    }
    if (my !== run) return;
    say('가까운 가게를 찾고 있어요');
    const { w, cs, mi } = hit,
      what = cs.length > 1 ? '맛집' : CN[cs[0]],
      by = ALL.filter((k) => cs.some((c) => D.Q[k][c]))
        .map((k) => [k, far(me, PC[k])])
        .sort((a, b) => a[1] - b[1]),
      ks = by
        .filter((x) => x[1] <= 35)
        .slice(0, 4)
        .map((x) => x[0]);
    if (!ks.length) {
      say('');
      chips();
      return box(
        '가까이에 결과가 없어요',
        `내 위치에서 가까운 순서예요.`,
        by
          .slice(0, 4)
          .map(([k, d]) => btn(`${nm(k)} ${w}`, `${nm(k)} (약 ${Math.round(d)}km)`))
          .join(''),
      );
    }
    let l = mi >= 0 ? menu(ks, mi) : [],
      note = '';
    const byName = l.some((x) => cnt(x[1]) >= 2);
    if (!byName) l = pool(ks, cs);
    if (mi >= 0)
      note = byName
        ? `AI가 부른 가게를 이름으로 걸러 <b>${esc(w)}</b>만 모았어요. `
        : `"${esc(w)}" 질문은 따로 없어 <b>${what}</b> 결과예요. `;
    l = l.filter((x) => cnt(x[1]) >= 2).slice(0, 24);
    const F = await Promise.all(l.map((x) => locate(K, x[0], x[3], x[4])));
    if (my !== run) return;
    const G = l
      .map((x, i) => F[i] && Object.assign([...x], { at: F[i].at, d: far(F[i].at, me), u: F[i].url }))
      .filter((x, i, a) => x && x.d <= 35 && a.findIndex((y) => y && y.u === x.u) === i)
      .sort((a, b) => a.d - b.d);
    say('');
    if (!G.length) {
      chips();
      return box('가까운 가게를 찾지 못했어요', '지역 이름으로 물어보세요.', ks.map((k) => btn(`${nm(k)} ${w}`)).join(''));
    }
    const t = G.find((x) => cnt(x[1]) >= 3) ?? G[0],
      out = [t, ...G.filter((x) => x !== t)];
    note +=
      cnt(t[1]) >= 3
        ? 'AI 3곳 이상이 고른 가게 중 가장 가까운 곳이에요.'
        : '가까이에 3표 이상 받은 곳이 없어 가장 가까운 곳을 골랐어요.';
    const own = ORD.filter((c) => ks.some((k) => D.Q[k][c]));
    $('#h').innerHTML = own.map((c) => btn(`내 주변 ${CN[c]}`, CN[c], cs.length < 2 && c === cs[0])).join('');
    show(t[3], t[4], note, { near: 1, head: `내 주변 · ${byName ? w : what}`, ans: t[5], L: out, tie: 0 });
  } finally {
    B.removeAttribute('aria-busy');
  }
}
kakaoOn().then(
  () => {
    $('#me').hidden = false;
  },
  () => {},
);
$('#me').onclick = () => {
  const w = cur?.w ?? '카페';
  $('#q').value = `내 주변 ${w}`;
  ask($('#q').value);
};
$('#f').onsubmit = (e) => {
  e.preventDefault();
  ask($('#q').value);
  $('#q').blur();
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-q]');
  if (b) {
    $('#q').value = b.dataset.q;
    ask(b.dataset.q);
  }
});
// 적는 동안 후보 띄우기
function hint() {
  const t = $('#q').value.trim(),
    { hit, L, extra } = read(t);
  if (!t) return chips();
  const o = L.length === 1 ? L[0] : null;
  let H = [];
  if (o && (o.big || o.rs[0])) {
    const e = sq(extra),
      ks = o.big ?? o.rs,
      own = ORD.filter((c) => ks.some((k) => D.Q[k][c]));
    H = (
      hit
        ? [hit.w]
        : [
            ...own.map((c) => CN[c]),
            ...(e ? D.MENU.filter((m) => own.includes(m[1])).flatMap((m) => m[0].split(',')) : []),
          ].filter((w) => sq(w).startsWith(e))
    ).map((w) => `${o.label} ${w}`);
  }
  if ((!hit && !extra) || !L.length) {
    const k = sq(t);
    H = [
      ...[...IX.entries()]
        .filter(([n, l]) => n.startsWith(k) && n !== k && l.some((x) => x.rs[0] && x.p >= 8))
        .sort((a, b) => b[1][0].p - a[1][0].p || a[0].length - b[0].length)
        .slice(0, o ? 3 : 8)
        .map(([n]) => n),
      ...H,
    ];
  }
  $('#h').innerHTML = [...new Set(H)]
    .slice(0, 12)
    .map((x) => btn(x))
    .join('');
  $('#h').scrollLeft = 0;
}
$('#q').oninput = hint;
$('#q').onfocus = (e) => e.target.select();
ask($('#q').value);
