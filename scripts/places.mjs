// 상가정보(data/stores.tsv.gz) → data/places.json : 시·군·구와 행정동의 이름과 가운데 위치
//   node scripts/places.mjs   (상가정보를 새로 받았을 때만 다시 만든다)
// 한 줄 = [이름, 시·도(동이면 '시·도 시·군·구'), 시군구코드, 행정동코드, 경도, 위도]
import fs from 'node:fs';
import zlib from 'node:zlib';

const rows = zlib.gunzipSync(fs.readFileSync('data/stores.tsv.gz')).toString('utf8').split('\n').slice(1).filter(Boolean);
const sgg = new Map(), dong = new Map();
for (const line of rows) {
  const [, , sido, sggCode, sggName, dongCode, dongName, lon, lat] = line.split('\t');
  if (!sgg.has(sggCode)) sgg.set(sggCode, [sggName, sido, sggCode, '']);
  if (!dong.has(dongCode)) dong.set(dongCode, { name: dongName, area: `${sido} ${sggName}`, sggCode, x: 0, y: 0, n: 0 });
  const d = dong.get(dongCode);
  d.x += +lon; d.y += +lat; d.n++;
}
const places = [
  ...[...sgg.values()].sort((a, b) => a[2] - b[2]),
  ...[...dong].sort((a, b) => a[0] - b[0]).map(([code, d]) => [d.name, d.area, d.sggCode, code, +(d.x / d.n).toFixed(5), +(d.y / d.n).toFixed(5)]),
];
fs.writeFileSync('data/places.json', JSON.stringify(places));
console.log(`data/places.json 시·군·구 ${sgg.size}곳, 행정동 ${dong.size}곳`);
