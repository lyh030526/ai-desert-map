// 공공데이터포털 "행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수" CSV → data/pop.json
//   node scripts/pop.mjs <CSV 파일>   (월마다 갱신, 손으로 돌린다)
// 원본: https://www.data.go.kr/data/15097972/fileData.do (EUC-KR, 행정기관코드 10자리 → 상가정보 행정동코드 8자리)
import fs from 'node:fs';
const f = process.argv[2];
if (!f) { console.error('사용법: node scripts/pop.mjs <인구 CSV>'); process.exit(1); }
const text = new TextDecoder('euc-kr').decode(fs.readFileSync(f));
const [head, ...lines] = text.split(/\r?\n/).filter(Boolean);
const H = head.split(','), rows = lines.map((l) => l.split(','));
// 나이 칸: "0세남자" … "100세 이상여자"
const age = (c) => { const m = /^(\d+)세/.exec(c); return m ? Number(m[1]) : null; };
const pick = (lo, hi) => H.map((c, i) => (age(c) != null && age(c) >= lo && age(c) <= hi ? i : -1)).filter((i) => i >= 0);
const young = pick(20, 39), old = pick(65, 999);
// 10살 단위 나이대(0~9세 … 70세 이상)
const BANDS = [['10세 미만', 0, 9], ['10대', 10, 19], ['20대', 20, 29], ['30대', 30, 39], ['40대', 40, 49], ['50대', 50, 59], ['60대', 60, 69], ['70세 이상', 70, 999]], bix = BANDS.map(([, lo, hi]) => pick(lo, hi));
const sum = (r, ix) => ix.reduce((a, i) => a + (Number(r[i]) || 0), 0);
const dong = {}; let month = '';
for (const r of rows) { if (!r[4]) continue; month ||= r[1]; dong[r[0].slice(0, 8)] = [Number(r[5]), sum(r, young), sum(r, old), ...bix.map((ix) => sum(r, ix))]; } // [전체, 20~39세, 65세 이상, 10세 미만 … 70세 이상]
fs.writeFileSync('data/pop.json', JSON.stringify({ month, source: '행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수', url: 'https://www.data.go.kr/data/15097972/fileData.do', cols: ['전체', '20~39세', '65세 이상', ...BANDS.map((b) => b[0])], dong }));
console.log(`data/pop.json 행정동 ${Object.keys(dong).length}곳 (${month}), 나이 칸 ${young.length}+${old.length}`);
