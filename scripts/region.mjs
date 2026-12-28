// GenRank.com 지역 답변(data/raw/region) × 상가정보 → data/region.json
// "진주 미용실 추천해 줘"에 AI 6곳이 이름을 부른 가게를 그 지역 상가정보에서 찾아 좌표·행정동을 붙인다.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { GROUPS } from '../src/groups.mjs'; import { norm } from '../src/brand.mjs';

const DIR = 'data/raw/region';
if (!fs.existsSync('data/raw/regions.json') || !fs.existsSync(DIR)) { console.log('지역 답변 없음: 건너뜀'); process.exit(0); }
const regs = JSON.parse(fs.readFileSync('data/raw/regions.json')).regions, byId = Object.fromEntries(regs.map((r) => [r.id, r]));
const rows = zlib.gunzipSync(fs.readFileSync('data/stores.tsv.gz')).toString('utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'));
const sggs = {}; for (const r of rows) sggs[r[3]] = [r[2], r[4]];
// 2026년 광주광역시·전라남도가 합쳐진 이름으로 상가정보가 바뀌었다: 옛 광주 5개 구 코드
const GWANGJU = ['12210', '12240', '12270', '12300', '12330'];
const sidoOf = (n) => (n === '광주광역시' || n === '전라남도' ? '전남광주통합특별시' : n);
const catKey = Object.fromEntries(GROUPS.map((g) => [g.cat, g.key]));
function codesOf(rg) {
  if (rg.slug === 'gwangju') return GWANGJU;
  if (rg.slug === 'gwangju-sangmu') return ['12240'];
  const sido = sidoOf(rg.level === 'sido' ? rg.name_ko : byId[rg.parent_id]?.name_ko);
  if (rg.slug === 'jeonnam') return Object.keys(sggs).filter((c) => sggs[c][0] === sido && !GWANGJU.includes(c));
  return Object.keys(sggs).filter((c) => sggs[c][0] === sido && (rg.level === 'sido' || sggs[c][1] === rg.name_ko || sggs[c][1].startsWith(`${rg.name_ko} `)));
}
const GEN = /^(카페|cafe|커피|헤어|미용실|헬스|피트니스|네일|세차|스터디카페|마라탕)$/i;
const out = { week: null, regions: {} };
let named = 0, matched = 0;
for (const f of fs.readdirSync(DIR).sort()) {
  const q = JSON.parse(fs.readFileSync(`${DIR}/${f}`)), [cat, rs] = q.question.slug.split('--'), rg = regs.find((r) => r.slug === rs), key = catKey[cat];
  if (!rg || !key) continue;
  const codes = new Set(codesOf(rg)); if (!codes.size) continue;
  out.week = [out.week, q.week_start].filter(Boolean).sort().at(-1);
  const pool = rows.filter((r) => r[1] === key && codes.has(r[3])).map((r) => [norm(r[0]), r]);
  const words = [rg.name_ko, ...(rg.aliases ?? []), ...[...codes].map((c) => sggs[c][1])].map(norm).filter((w) => w.length >= 2).sort((a, b) => b.length - a.length);
  // 이번 주 몇 곳의 AI가 불렀나, 최근 4주 몇 번 불렸나
  const now = {}, m4 = {};
  for (const r of q.responses) for (const [id] of r.entities) now[id] = (now[id] ?? 0) + 1;
  for (const [id, , m] of q.cells) m4[id] = (m4[id] ?? 0) + m;
  const shops = [];
  for (const [id, name] of q.entities) {
    if (!now[id] && !m4[id]) continue;
    named++;
    const raw = name.replace(/\([^)]*\)/g, ' ').trim(), full = norm(raw), toks = raw.split(/\s+/).filter((t) => !GEN.test(t));
    let branch = toks.length > 1 && /점$/.test(toks.at(-1)) ? norm(toks.pop()).replace(/점$/, '') : '';
    for (const w of words) if (branch.startsWith(w) && branch.length - w.length >= 2) { branch = branch.slice(w.length); break; }
    let base = norm(toks.join(' ')); for (const w of words) if (base.startsWith(w) && base.length - w.length >= 2) { base = base.slice(w.length); break; }
    let c = pool.filter(([n]) => n === full);
    if (!c.length && base.length >= 2) c = pool.filter(([n]) => n.includes(base) && (!branch || n.includes(branch) || n.includes(branch.slice(-2))));
    if (!c.length && base.length >= 3 && branch) { const b = pool.filter(([n]) => n.includes(base)); if (b.length === 1) c = b; } // 지점 이름이 상가정보와 다르지만 그 지역에 하나뿐
    const s = c.length === 1 ? c[0][1] : null; // 하나로 정해질 때만 위치를 붙인다
    if (s) matched++;
    shops.push(s ? [name, now[id] ?? 0, m4[id] ?? 0, s[0], s[5], +(+s[7]).toFixed(5), +(+s[8]).toFixed(5)] : [name, now[id] ?? 0, m4[id] ?? 0]);
  }
  shops.sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const R = (out.regions[rs] ??= { slug: rs, name: rg.name_ko, level: rg.level, sido: sidoOf(rg.level === 'sido' ? rg.name_ko : byId[rg.parent_id]?.name_ko), codes: [...codes], q: {} });
  R.q[key] = { slug: q.question.slug, text: q.question.text, week: q.week_start, models: q.models.length, stores: pool.length, shops };
}
fs.writeFileSync('data/region.json', JSON.stringify(out));
console.log(`지역 ${Object.keys(out.regions).length}곳, AI가 부른 가게 ${named}곳 중 상가정보에서 찾은 곳 ${matched}곳 (${(matched / named * 100).toFixed(0)}%)`);
