// 브랜드 이름과 상가 상호명을 맞추는 규칙. 테스트(test/brand.test.mjs)가 예시로 지킨다.

// 띄어쓰기·괄호 안 설명·기호를 빼고 소문자로: "작심 스터디카페 (Zaksim)" → "작심스터디카페"
export const norm = (s) => String(s ?? '').replace(/\(.*?\)|\[.*?\]/g, '').replace(/[\s&·.\-_,'’!#/+]/g, '').toLowerCase();

// 이름표로 쓰기엔 너무 흔한 말 (이것만으로는 어느 브랜드인지 알 수 없다)
const GENERIC = new Set(['커피', '카페', '스터디카페', '독서실', '헬스', '헬스장', '피트니스', '짐', 'gym', '헤어', '미용실', '세탁', '세탁소', '크리닝', '치킨', '피자', '버거', '분식', '마라탕', '어학원', '영어', '스터디', '빵', '베이커리', '본점', '순수', '채움', '미소', '다짐', '시작']);
const ok = (a) => a.length >= 2 && !GENERIC.has(a) && /[가-힣]{2}|[a-z]{3}/.test(a);

// 순위 이름 + GenRank 별칭(한글 이름 포함) + "○○ 강남점"처럼 지점이 붙은 이름은 지점을 뗀 것
export function aliasesOf(x) {
  const names = [x.name, ...(x.ent?.aliases ?? [])];
  const out = new Set();
  for (const n of names) {
    const w = String(n).replace(/\(.*?\)/g, ' ').trim().split(/\s+/);
    // 마지막 낱말이 지점 이름이면 뗀다: "크린토피아 번동꿈의숲점" → "크린토피아"
    const base = w.length >= 2 && /점$/.test(w.at(-1)) ? w.slice(0, -1).join(' ') : n;
    for (const a of [norm(n), norm(base)]) if (ok(a)) out.add(a);
  }
  return [...out];
}

// 가게가 아닌 것(앱·예약 서비스·SNS·운동기구 제조사·해외 체육관 등)은 "동네 매장" 비교에서 뺀다
const NOT_STORE = /platform|app\b|application|software|website|social|marketplace|booking|reservation|equipment|manufacturer|machine|brand of fitness equipment|delivery service|service platform|플랫폼|앱|예약|제조/i;
export function isStoreBrand(x) {
  const t = `${x.ent?.type ?? ''}`;
  if (t && NOT_STORE.test(t)) return false;
  if (/^(네이버|인스타그램|카카오|숨고|배달의민족|쿠팡|요기요)/.test(x.name)) return false;
  if (/^CrossFit [A-Z]/.test(x.name) && !/[가-힣]/.test(x.name)) return false; // 해외 크로스핏 박스
  return true;
}
