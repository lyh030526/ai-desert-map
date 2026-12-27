// 공공데이터포털 "소상공인시장진흥공단_상가(상권)정보" 전국 CSV에서 이 서비스가 보는 업종만 뽑아
// data/stores.tsv.gz 로 줄인다. 분기마다 한 번(원본이 분기 갱신) 손으로 돌린다.
//   node scripts/stores.mjs <CSV 폴더>
// 원본: https://www.data.go.kr/data/15083033/fileData.do (공공누리 제1유형, 출처 표시)
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline'; import zlib from 'node:zlib';
import { GROUPS } from '../src/groups.mjs';

const dir = process.argv[2];
if (!dir) { console.error('사용법: node scripts/stores.mjs <상가정보 CSV 폴더>'); process.exit(1); }
const want = new Map(GROUPS.flatMap((g) => g.subs.map((s) => [s, g.key])));

// 큰따옴표로 감싼 CSV 한 줄 (필드 안 쉼표 허용)
function split(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}

const gz = zlib.createGzip({ level: 9 }), file = fs.createWriteStream('data/stores.tsv.gz');
gz.pipe(file);
gz.write('상호명\t업종\t시도\t시군구코드\t시군구\t행정동코드\t행정동\t경도\t위도\n');
let n = 0, month = '';
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.csv')).sort()) {
  month ||= (f.match(/_(\d{6})\.csv$/) ?? [])[1] ?? '';
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, f), 'utf8'), crlfDelay: Infinity });
  for await (const line of rl) {
    const r = split(line.replace(/^\uFEFF/, ''));
    if (r.length < 39 || !want.has(r[8])) continue;
    const lon = Number(r[37]), lat = Number(r[38]);
    if (!(lon > 124 && lon < 132 && lat > 33 && lat < 39)) continue;
    const clean = (s) => s.replace(/[\t\n\r]/g, ' ').trim();
    gz.write([clean(r[1]), want.get(r[8]), r[12], r[13], r[14], r[15], r[16], lon.toFixed(5), lat.toFixed(5)].join('\t') + '\n');
    n++;
  }
}
gz.end();
await new Promise((ok) => file.on('finish', ok));
fs.writeFileSync('data/stores.json', JSON.stringify({ month, rows: n, source: '소상공인시장진흥공단_상가(상권)정보', url: 'https://www.data.go.kr/data/15083033/fileData.do' }, null, 1));
console.log(`data/stores.tsv.gz ${n}곳 (${month})`);
