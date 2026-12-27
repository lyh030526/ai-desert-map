// 업종 묶음: 상가정보의 소분류(subs)와 GenRank.com 분야(cat)를 잇는다.
// key는 주소에 쓰이고, word는 문장 속 이름("AI가 추천하는 ○○")이다.
export const GROUPS = [
  { key: 'cafe', name: '카페·빵집', word: '카페', subs: ['카페', '빵/도넛'], cat: 'places-cafes', ask: '근처 카페 추천해 줘' },
  { key: 'food', name: '치킨·버거·피자·분식', word: '치킨·피자집', subs: ['치킨', '버거', '피자', '김밥/만두/분식'], cat: 'services-restaurant-brands', ask: '치킨이나 피자 어디서 시킬까?' },
  { key: 'mala', name: '마라탕', word: '마라탕집', subs: ['마라탕/훠궈'], cat: 'places-dining-chinese', ask: '마라탕 맛집 추천해 줘' },
  { key: 'study', name: '스터디카페·독서실', word: '스터디카페', subs: ['독서실/스터디 카페'], cat: 'places-study-cafes', ask: '공부하기 좋은 스터디카페 알려 줘' },
  { key: 'gym', name: '헬스장', word: '헬스장', subs: ['헬스장'], cat: 'services-fitness-gyms', ask: '다닐 만한 헬스장 추천해 줘' },
  { key: 'hair', name: '미용실', word: '미용실', subs: ['미용실'], cat: 'services-beauty-hair', ask: '머리 잘하는 미용실 어디야?' },
  { key: 'laundry', name: '세탁소', word: '세탁소', subs: ['세탁소'], cat: 'services-home-laundry', ask: '세탁 맡길 곳 추천해 줘' },
  { key: 'sushi', name: '일식·초밥', word: '일식집', subs: ['일식 회/초밥', '일식 카레/돈가스/덮밥', '일식 면 요리', '기타 일식 음식점'], cat: 'places-dining-japanese', ask: '초밥 맛집 추천해 줘' },
  { key: 'western', name: '양식·패밀리레스토랑', word: '양식당', subs: ['경양식', '파스타/스테이크', '패밀리레스토랑', '기타 서양식 음식점'], cat: 'places-dining-western', ask: '가족 외식하기 좋은 레스토랑 추천해 줘' },
  { key: 'academy', name: '입시·교과학원', word: '학원', subs: ['입시·교과학원'], cat: 'services-education-math', ask: '수학학원 추천해 줘' },
  { key: 'nail', name: '네일숍', word: '네일숍', subs: ['네일숍'], cat: 'services-beauty-nails', ask: '네일 잘하는 곳 추천해 줘' },
  { key: 'wash', name: '세차장', word: '세차장', subs: ['자동차 세차장'], cat: 'services-auto-wash', ask: '세차 잘하는 곳 추천해 줘' },
];
export const TOP = 10; // "AI가 추천하는 브랜드" = GenRank.com 분야 순위 1~10위
export const byKey = Object.fromEntries(GROUPS.map((g) => [g.key, g]));
