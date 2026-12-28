// GenRank.com 지역 지수: "진주 미용실 추천해 줘"처럼 지역마다 AI에게 물은 질문의 답을 받는다.
//   GENRANK_API_KEY=... node scripts/fetch-region.mjs [--budget 600]
// /regions                 : 지역과 그 지역에서 측정하는 업종 (질문 주소 = {업종}--{지역})
// /questions/results?slugs : 질문 50개씩 한 번에. AI 6곳이 이름을 부른 가게, 최근 4주 언급 횟수
// 호출 아끼기: 이번 주 것을 이미 가진 질문은 부르지 않는다. 지난주 것뿐이면 질문 하나만 먼저 받아 새 주가 나왔는지 보고, 아니면 멈춘다
// 답변 원문은 길어서 저장하지 않고, 가게 이름·순위·언급 횟수만 data/raw/region/에 둔다.
import fs from 'node:fs';
import { GROUPS } from '../src/groups.mjs';

const KEY = (process.env.GENRANK_API_KEY || '').trim();
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. 저장된 지역 답변으로만 계산합니다.'); process.exit(0); }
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
  const cats = new Set(GROUPS.map((g) => g.cat)), read = (f) => { try { return JSON.parse(fs.readFileSync(f)); } catch { return null; } };
  const wanted = (r) => r.regions.flatMap((x) => x.leaves.filter((l) => cats.has(l.key)).map((l) => `${l.key}--${x.slug}`));
  const age = (s) => read(`${DIR}/${s}.json`)?.week_start ?? '';
  const latest = read(`${RAW}/rank-${GROUPS[0].cat}.json`)?.week_start ?? '9999'; // 전국 순위의 가장 새 주
  const stale = (r) => wanted(r).map((s) => [s, age(s)]).filter((x) => x[1] < latest).sort((a, b) => a[1].localeCompare(b[1]));
  const saved = read(`${RAW}/regions.json`);
  if (saved && !stale(saved).length) throw new Error(`이번 주(${latest}) 답을 이미 모두 가지고 있음`);
  const regs = await api('/regions?language=ko');
  fs.writeFileSync(`${RAW}/regions.json`, JSON.stringify(regs));
  const want = wanted(regs); let list = stale(regs);
  if (list.length && list[0][1]) { // 모두 받은 적 있고 지난주 것: 하나로 새 주인지 확인
    const [s, w] = list[0], x = (await api(`/questions/results?language=ko&slugs=${encodeURIComponent(s)}`)).results?.[0];
    if (!x || x.week_start <= w) throw new Error(`지역 답은 아직 ${w} 주가 최신`);
    fs.writeFileSync(`${DIR}/${s}.json`, JSON.stringify(slim(x))); list = list.slice(1);
  }
  const todo = list.map((x) => x[0]);
  let got = 0;
  for (let i = 0; i < todo.length; i += 50) {
    const part = todo.slice(i, i + 50).slice(0, Math.max(0, budget - used));
    if (!part.length) break;
    const res = await api(`/questions/results?language=ko&slugs=${part.map(encodeURIComponent).join(',')}`, part.length);
    for (const x of res.results ?? []) { fs.writeFileSync(`${DIR}/${x.question.slug}.json`, JSON.stringify(slim(x))); got++; }
    console.log(`지역 질문 ${got}/${want.length}`);
  }
} catch (e) { console.log(`지역 답변 받기 멈춤: ${e.message}. 저장된 것으로 계속합니다.`); }
console.log(`GenRank 지역 질문 ${used}개 읽음`);
