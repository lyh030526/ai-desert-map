// GenRank.com 지역 지수: "진주 미용실 추천해 줘"처럼 지역마다 AI에게 물은 질문의 답을 받는다.
//   GENRANK_API_KEY=... node scripts/fetch.mjs [--budget 600]
// /regions                 : 지역과 그 지역에서 측정하는 업종 (질문 주소 = {업종}--{지역})
// /questions/results?slugs : 질문 50개씩 한 번에. AI 6곳이 이름을 부른 가게, 최근 4주 언급 횟수
// /questions/{질문}/history : 그 질문의 가게를 지난 열 주 동안 어느 AI가 불렀는지 (다시 온 사람에게 바뀐 것을 알려 줄 때 쓴다)
// 호출 아끼기: 질문 하나만 먼저 받아 새 주가 나왔는지 보고, 이미 그 주 답을 가진 질문은 부르지 않는다
// 답변 원문은 길어서 저장하지 않고, 가게 이름·순위·언급 횟수만 data/raw/region/에 둔다.
import fs from 'node:fs';
import { SECTORS } from './sectors.mjs';

const KEY = (process.env.GENRANK_API_KEY || '').trim();
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. 저장된 답변으로 만듭니다.'); process.exit(0); }
const RAW = 'data/raw', DIR = `${RAW}/region`;
const budget = Number(process.argv[process.argv.indexOf('--budget') + 1]) || 600; // 질문 하나 = 호출 1번으로 셈
fs.mkdirSync(DIR, { recursive: true });
let used = 0;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function api(path, cost = 1) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`https://www.genrank.com/api/v2${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
    await sleep(Number(process.env.GENRANK_GAP_MS || 7000));
    if (r.status === 429) { const w = Number(r.headers.get('retry-after') || 30); if (w > 90) throw new Error('quota'); await sleep(w * 1000); continue; }
    if (!r.ok) throw new Error(`${r.status} ${path.slice(0, 80)}`);
    used += cost; return r.json();
  }
  throw new Error('429');
}
const slim = (x) => ({
  question: { slug: x.question.slug, text: x.question.text, region_id: x.question.region_id, categories: x.question.categories },
  week_start: x.week_start,
  models: (x.models ?? []).map((m) => ({ model_id: m.model_id, name: m.name })),
  responses: (x.responses ?? []).map((r) => ({ model_id: r.model_id, status: r.status, entities: (r.entities ?? []).map((e) => [e.id, e.name, e.rank]) })),
  cells: (x.cells_4w?.cells ?? []).filter((c) => c.mentions).map((c) => [c.entity_id, c.model_id, c.mentions, c.trials, c.mean_rank]),
  entities: (x.entities ?? []).map((e) => [e.id, e.name]),
});
try {
  const cats = new Set(SECTORS.map((g) => g.cat)), read = (f) => { try { return JSON.parse(fs.readFileSync(f)); } catch { return null; } };
  const wanted = (r) => r.regions.flatMap((x) => x.leaves.filter((l) => cats.has(l.key)).map((l) => `${l.key}--${x.slug}`));
  const age = (s) => read(`${DIR}/${s}.json`)?.week_start ?? '';
  const regs = await api('/regions?language=ko');
  fs.writeFileSync(`${RAW}/regions.json`, JSON.stringify(regs));
  const want = wanted(regs).map((s) => [s, age(s)]).sort((a, b) => a[1].localeCompare(b[1])); // 오래된 것부터
  // 가장 새 답을 가진 질문 하나만 물어 새 주가 나왔는지 본다. 그 주보다 오래된 질문만 받는다
  const [probe, had] = want.at(-1);
  let latest = had;
  if (had) {
    const x = (await api(`/questions/results?language=ko&slugs=${encodeURIComponent(probe)}`)).results?.[0];
    if (x && x.week_start > had) { latest = x.week_start; fs.writeFileSync(`${DIR}/${probe}.json`, JSON.stringify(slim(x))); }
  }
  const todo = want.filter(([s, w]) => !w || (w < latest && s !== probe)).map((x) => x[0]);
  if (!todo.length) console.log(`아직 ${latest} 주가 최신`);
  let got = 0;
  for (let i = 0; i < todo.length; i += 50) {
    const part = todo.slice(i, i + 50).slice(0, Math.max(0, budget - used));
    if (!part.length) break;
    const res = await api(`/questions/results?language=ko&slugs=${part.map(encodeURIComponent).join(',')}`, part.length);
    for (const x of res.results ?? []) { fs.writeFileSync(`${DIR}/${x.question.slug}.json`, JSON.stringify(slim(x))); got++; }
    console.log(`지역 질문 ${got}/${want.length}`);
  }
  // 수도권 약속 동네의 밥집과 카페는 지난 열 주 동안 어느 AI가 불렀는지도 받는다. 이미 이번 주까지 있으면 부르지 않는다
  const meet = /^places-(cafes|dining-\w+)--(seoul|gg|incheon)-/, PAST = `${RAW}/history`;
  fs.mkdirSync(PAST, { recursive: true });
  let past = 0;
  for (const s of wanted(regs).filter((s) => meet.test(s) && age(s)).sort()) {
    if (used >= budget) break;
    if ((read(`${PAST}/${s}.json`)?.week_start ?? '') >= age(s)) continue;
    let h;
    try { h = await api(`/questions/${encodeURIComponent(s)}/history?language=ko`); } catch (e) { if (/^404/.test(e.message)) continue; throw e; }
    const weeks = [...new Set(h.points.map((p) => p.week_start))].sort(), models = [...new Set(h.points.map((p) => p.model_id))];
    // 가게마다 주별로, 그 주에 부른 AI의 번호만 적는다
    fs.writeFileSync(`${PAST}/${s}.json`, JSON.stringify({ week_start: h.meta.week_start, weeks, models, shops: h.entities.map((e) => [e.name, weeks.map((w) => h.points.filter((p) => p.entity_id === e.id && p.week_start === w && p.mentioned).map((p) => models.indexOf(p.model_id)))]) }));
    past++;
  }
  if (past) console.log(`지난 열 주 기록 ${past}개`);
} catch (e) { console.log(`지역 답변 받기 멈춤: ${e.message}. 저장된 것으로 계속합니다.`); }
console.log(`GenRank 지역 질문 ${used}개 읽음`);
