// GenRank.com API v2에서 업종마다 "AI가 추천하는 브랜드"를 받는다.
//   GENRANK_API_KEY=... node scripts/fetch.mjs [--budget 120]
// 1) /categories/{key}/rankings : 분야 순위 (매주 바뀜)
// 2) /entities/{id}            : 브랜드 별칭·종류·설명·AI에게 물은 질문 (상호명과 맞추는 데 씀, 한 번 받으면 재사용)
import fs from 'node:fs';
import { GROUPS } from '../src/groups.mjs';

const KEY = (process.env.GENRANK_API_KEY || '').trim();
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. 저장된 data/raw 로만 계산합니다.'); process.exit(0); }
const RAW = 'data/raw', DETAIL = 30;
const budget = Number(process.argv[process.argv.indexOf('--budget') + 1]) || 120;
const GAP = Number(process.env.GENRANK_GAP_MS || 6500); // 분당 10회 한도를 넘지 않게
fs.mkdirSync(RAW, { recursive: true });
let calls = 0;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function api(path) {
  if (calls >= budget) throw new Error('budget');
  for (let i = 0; i < 4; i++) {
    calls++;
    const r = await fetch(`https://www.genrank.com/api/v2${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
    await sleep(GAP);
    if (r.status === 429) {
      const w = Number(r.headers.get('retry-after') || 30);
      if (w > 90) { console.log(`하루·달 한도: ${w}초 뒤에야 가능해 이번엔 멈춥니다`); throw new Error('budget'); } // 저장된 데이터로 계속
      console.log(`잠시 기다림 ${w}초`); await sleep(w * 1000); continue;
    }
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return r.json();
  }
  throw new Error(`429 ${path}`);
}
const save = (name, d) => fs.writeFileSync(`${RAW}/${name}.json`, JSON.stringify(d));
const has = (name) => fs.existsSync(`${RAW}/${name}.json`);

try {
  // 새 측정 주인지 먼저 한 번만 확인
  const first = await api(`/categories/${GROUPS[0].cat}/rankings?language=ko&limit=100`);
  const old = has(`rank-${GROUPS[0].cat}`) ? JSON.parse(fs.readFileSync(`${RAW}/rank-${GROUPS[0].cat}.json`)).week_start : null;
  save(`rank-${GROUPS[0].cat}`, first);
  for (const g of GROUPS.slice(1)) {
    if (old === first.week_start && has(`rank-${g.cat}`)) continue;
    save(`rank-${g.cat}`, await api(`/categories/${g.cat}/rankings?language=ko&limit=100`));
  }
  fs.rmSync(`${RAW}/last-error.txt`, { force: true }); // 받기에 성공했으니 지난 실패 표시는 지운다
  console.log(`측정 주 ${first.week_start}${old && old !== first.week_start ? ` (지난 ${old})` : ''}`);
  // 상위 브랜드 상세: 별칭은 거의 안 바뀌므로 없는 것만 받는다
  // 모든 업종의 1~10위부터, 그다음 11~30위 (호출 한도가 모자라도 중요한 것부터 채워진다)
  const lists = GROUPS.map((g) => JSON.parse(fs.readFileSync(`${RAW}/rank-${g.cat}.json`)).rankings ?? []);
  for (const [a, b] of [[0, 10], [10, DETAIL]]) for (const r of lists) for (const x of r.slice(a, b)) if (!has(`ent-${x.id}`)) save(`ent-${x.id}`, await api(`/entities/${x.id}?language=ko`));
} catch (e) {
  if (e.message !== 'budget') { console.error(`GenRank 받기 실패: ${e.message}. 저장된 데이터로 계속합니다.`); fs.writeFileSync(`${RAW}/last-error.txt`, `${new Date().toISOString()} ${e.message}\n`); }
  else console.log('이번 실행 호출 한도에 닿음: 나머지는 다음 실행에서 받습니다.');
}
console.log(`GenRank 호출 ${calls}번`);
