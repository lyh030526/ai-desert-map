// 공공데이터포털 "행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수" CSV → data/pop.json
//   node scripts/pop.mjs <CSV 파일>   (월마다 갱신, 손으로 돌린다)
// 원본: https://www.data.go.kr/data/15097972/fileData.do (EUC-KR, 행정기관코드 10자리 → 상가정보 행정동코드 8자리)
import fs from 'node:fs';
const f = process.argv[2];
if (!f) { console.error('사용법: node scripts/pop.mjs <인구 CSV>'); process.exit(1); }
const text = new TextDecoder('euc-kr').decode(fs.readFileSync(f));
const rows = text.split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(','));
const dong = {}; let month = '';
for (const r of rows) { if (!r[4]) continue; month ||= r[1]; dong[r[0].slice(0, 8)] = Number(r[5]); }
fs.writeFileSync('data/pop.json', JSON.stringify({ month, source: '행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수', url: 'https://www.data.go.kr/data/15097972/fileData.do', dong }));
console.log(`data/pop.json 행정동 ${Object.keys(dong).length}곳 (${month})`);
