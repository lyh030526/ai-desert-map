// "옆 동네까지 견주면 추천이 는다"가 우연으로도 나오는 숫자인지 본다: 동네의 추천 수를 무작위로 섞어 다시 센다. node scripts/chance.mjs (빌드한 뒤에)
import fs from 'node:fs';
import { votes } from '../src/meet.mjs';
import { rails, mins } from '../src/rail.mjs';
rails(JSON.parse(fs.readFileSync('data/rail.json')));
const { areas } = JSON.parse(fs.readFileSync('dist/data/meet.json'));
const keys = Object.keys(areas).filter((k) => /^(seoul|gg|incheon)-/.test(k) && areas[k].q.k?.length), real = keys.map((k) => votes(areas[k].q.k[0][1]));
const count = (v) => {
  let n = 0;
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const reach = keys.map((k) => Math.max(mins(areas[keys[i]].at, areas[k].at), mins(areas[keys[j]].at, areas[k].at)));
    const mid = reach.indexOf(Math.min(...reach));
    if (reach.some((r, q) => r <= reach[mid] + 5 && v[q] > v[mid])) n++;
  }
  return n;
};
const shuffled = (v) => v.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const runs = Array.from({ length: 60 }, () => count(shuffled(real)));
console.log(`실제 ${count(real)}쌍, 섞으면 평균 ${Math.round(runs.reduce((a, b) => a + b, 0) / runs.length)}쌍`);
