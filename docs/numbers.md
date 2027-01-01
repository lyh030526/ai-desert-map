# 숫자를 센 방법

`node scripts/build.mjs`가 저장된 답(`data/raw/region/`)과 전철 자료(`data/rail.json`)로 다시 세어 쓰는 파일입니다. 손으로 고치지 않습니다. GenRank.com 2026년 12월 27일 주 측정.

| 숫자 | 값 | 센 방법 | 자료 |
|---|---|---|---|
| 두 AI의 첫 카페가 다른 비율 | 93% | 75개 지역에서 AI를 둘씩 견준 1125번 중 1047번 | GenRank.com, 아래 표 |
| 이름이 일부만 같아도 같은 집으로 칠 때 | 92.1% | 위와 같음 | GenRank.com |
| GPT 추천 중 이번 주 처음 나온 이름 | 48% | 질문 472개에서 GPT가 이번 주 추천한 1,901번 중, 앞선 3주에 GPT가 부른 적 없는 921번. 이름이 일부만 같아도 같은 집으로 침 | GenRank.com 최근 4주 언급 |
| 여섯 AI를 합치면 | 32% | 추천 19,220번 중 6,141번 | GenRank.com 최근 4주 언급 |
| AI 한 곳의 맨 처음 추천이 새 이름 | 18% | 2,822번 중 494번 | GenRank.com 최근 4주 언급 |
| 여러 AI를 합친 1위가 새 이름 | 0% | 질문 472개의 1위 중, 앞선 3주에 어느 AI도 부르지 않던 이름 0개 | GenRank.com 최근 4주 언급 |
| 네이버 AI 둘의 첫 카페가 다른 지역 | 75곳 중 72곳 | AI 탭과 브리핑의 첫 카페. 이름이 일부만 같아도 같은 집으로 침 | GenRank.com |
| 지도 가운데와 시간 가운데가 다른 짝 | 68% | 수도권 45개 동네의 990쌍 중 676쌍 | 전철 자료 |
| 지도만 보고 정할 때 더 걸리는 시간 | 9.7분 | 위 676쌍에서 오래 걸리는 사람의 평균 | 전철 자료 |
| 친구보다 더 오래 가는 짝이 가장 많은 동네 | 송도, 44곳 중 36곳 | AI 5곳 이상이 꼽은 카페가 있는 11곳 가운데 가장 가까운 곳에서 만날 때, 5분 넘게 더 걸리는 친구의 동네 수. 가장 적은 곳은 구리 4곳 | GenRank.com과 전철 자료 |
| 열 번 만난 뒤 남는 빚 | 가운데에서만 81분, SixPick 33분 | 990쌍이 열 번씩 만난다고 치고 계산 | GenRank.com과 전철 자료 |
| 여섯 AI가 모두 꼽은 가게 | 20곳 | AI가 추천한 12,297곳 중 | GenRank.com |

이동 시간은 시간표로 어림한 값이고, 실제 사람들의 이동 기록이 아닙니다.

## 지역마다 여섯 AI가 맨 처음 부른 카페

지역 이름을 누르면 GenRank.com 근거가 열립니다.

| 지역 | Claude | 제미나이 | GPT | 구글 AI 개요 | 네이버 AI 탭 | 네이버 브리핑 |
|---|---|---|---|---|---|---|
| [강동](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gangdong) | 카페 오텀 | 스윗솔트 | 테라로사 길동점 | 애크로매틱 커피 | 타이즈커피 | 토미커피서울 |
| [광명](https://www.genrank.com/ko-kr/q/places-cafes--gg-gwangmyeong) | 몽트리베이커리 | 소하고택 | 스너그 로스터리 | BLCTD 자경 | 담백한 밀라노 | 좋은아침페스츄리 광명점 |
| [광주](https://www.genrank.com/ko-kr/q/places-cafes--gwangju) | 필로소피아 무등산 | 동명동 테넌트커피 | 리리커피로스터리 (동명동) | 슬라이폭스 상무본점 | 크림집 수완점 | 어썸바이츠 |
| [김해](https://www.genrank.com/ko-kr/q/places-cafes--gimhae) | 명월 | 아나타 카페 | 카페 탱자 | 유유유 | 포븐 | 카페 달리아 |
| [대구](https://www.genrank.com/ko-kr/q/places-cafes--daegu) | 성당못빌 | 스타벅스 대구종로고택점 | 루시드 | 오디너리하우스 | 슬로우벗베럴 대구점 | 휴애시 |
| [대전](https://www.genrank.com/ko-kr/q/places-cafes--daejeon) | 붕카페 | 소제동 카페거리 | 여기소제 | 곰에스프레소 둔산법원점 | 글리하우스 | 한밭카페 (한밭서재) |
| [도봉](https://www.genrank.com/ko-kr/q/places-cafes--seoul-dobong) | 메종드쌍문 | 오이오 (oio) | 카페도영 | 우이사계 | 카페152길 | 카페24시 |
| [목포](https://www.genrank.com/ko-kr/q/places-cafes--mokpo) | 카페델마르 | 대반동201 | 나리옥 | SUKSAN | 그레이레이지 목포 | 송자르트 |
| [부산](https://www.genrank.com/ko-kr/q/places-cafes--busan) | 라온 (카페) | 모모스커피 | 커피아이와 | 모모스커피 마린시티점 | 사상 오르디 | 라이크댓커피 로스터즈 |
| [부천](https://www.genrank.com/ko-kr/q/places-cafes--gg-bucheon) | 베어라오 | 더옥길 베이커리&브런치카페 | 킷사텐 | 클로버 베이커리카페 부천점 | 카페 몽드 | 카페 판타지아 |
| [서초](https://www.genrank.com/ko-kr/q/places-cafes--seoul-seocho) | 서울브레드 팔레트 서래본점 | 카페 이로 (서초역) | 이로 (EERO) | 리플렉트커피 로스팅 랩 | 깁미스모어 | 로아 그라운드 |
| [세종](https://www.genrank.com/ko-kr/q/places-cafes--sejong) | 카페45 | 메타45 (세종 나성동) | 카페 노호 | 카페 그리너리 | 아넥스카페 | Coffee D |
| [송파](https://www.genrank.com/ko-kr/q/places-cafes--seoul-songpa) | 앤티크커피 잠실점 | 아키비스트 송파점 | 제이바웃(Jbout) | VGG | 케키하우스 케이크카페 잠실 | 카페레프 송파 잠실점 |
| [수성구](https://www.genrank.com/ko-kr/q/places-cafes--daegu-suseong) | 리시트 헤리티지 | 룰리커피 고모점 | 우즈베이커리카페수성호수점 | 브리튼헨지 | 라부아뜨엘 | 커피맛을 조금아는 남자 |
| [수원](https://www.genrank.com/ko-kr/q/places-cafes--gg-suwon) | 헤올커피로스터즈 | 정지영 커피로스터즈 | 모로커피 | 카페인포커스 | 도나스데이 본점 | 오렌지베이글 |
| [시흥](https://www.genrank.com/ko-kr/q/places-cafes--gg-siheung) | 어흥당 | 빅트리 | 풍경 | 레이크우드 | 해걸음 | 카페더피치 |
| [신림](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gwanak) | 디자이너리 카페 | 신림아래로 | 마티스커피 신림점 | 폼앤노말 | 인썸머 | 블러커피 |
| [영등포](https://www.genrank.com/ko-kr/q/places-cafes--seoul-yeongdeungpo) | 카페1953 위드 오드리 | 로우더 문래 | 모리 | 바이웨이 베이커스 영등포점 | 맨홀커피웨스턴책방 | 카페 버킷리스트 |
| [용인](https://www.genrank.com/ko-kr/q/places-cafes--gg-yongin) | 리앤호이스 | 묵리459 | 포레스트아웃딩즈 용인점 | 아리랑도원 | 라임그라스 | 크웰브 용인본점 |
| [을지로](https://www.genrank.com/ko-kr/q/places-cafes--seoul-jung) | 파인즈 | 호텔수선화 | 호랑이 | 커피한약방 | 을지로 문덕카페 을지로3가점 | 로스터리카페 요정 |
| [인천](https://www.genrank.com/ko-kr/q/places-cafes--incheon) | 동양염전 베이커리카페 | 메이드림 | 팟알 | 베토벤하우스 | 사일런트 | 티쏘커피 |
| [전주](https://www.genrank.com/ko-kr/q/places-cafes--jeonju) | 카페달곰 | 카페 전망 | 차경 | 시화 커피 하우스 | 평화와평화 | 누에그 |
| [종로](https://www.genrank.com/ko-kr/q/places-cafes--seoul-jongno) | 한옥찻집(인사동) | 청수당 | 서울커피 익선 | 식물 익선동 | 스탠다드브레드 익선 | 평평 로스터리 앤 커피바 |
| [중랑](https://www.genrank.com/ko-kr/q/places-cafes--seoul-jungnang) | 252카페 | 시즌모먼트 | 허밍버드 | 빈스로드 | 오눅 | 컴플리트커피 |
| [창원](https://www.genrank.com/ko-kr/q/places-cafes--changwon) | 렉커커피 | 1997영국집 | 위츠 | 기운상자 | 호노보노 | 할리스 귀산점 |
| [청주](https://www.genrank.com/ko-kr/q/places-cafes--cheongju) | 트리브링 | 에이커 (Acre) | 코우즈 | 베이커리카페 공간 | 뵈르뵈르하우스 청주점 | 태그원 청주점 |
| [춘천](https://www.genrank.com/ko-kr/q/places-cafes--chuncheon) | 카페 드 220볼트 | 어스17 | 구봉산 카페거리 | 소울로스터리 | 리버레인 | 멋갤러리카페 |
| [평촌](https://www.genrank.com/ko-kr/q/places-cafes--gg-anyang) | 반다이크 | M365 | 나무 로스터리 카페 | 블루버드로스터스 평촌CGV점 | 콩만한커피알만한케익 | 오브닉커피 |
| [평택](https://www.genrank.com/ko-kr/q/places-cafes--gg-pyeongtaek) | 그롯 | 카페 아카이브 | 백희제과 | 시모네 | 토프 | 플린 |
| [포항](https://www.genrank.com/ko-kr/q/places-cafes--pohang) | 어레인지먼트 | 아우로라 (AURORA) | 카페 오일일 | 오딘 | 오브레멘 | 예나루 |
| [건대](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gwangjin) | 모츠커피 | 카페 아르무아 | 쎈느 건국 | 도우터 건대점 | 레스또 커피 | 카페 아르무아 |
| [구로](https://www.genrank.com/ko-kr/q/places-cafes--seoul-guro) | 구로업 | 커펙스브루 본점 | 비포어 커피 로스터스 | 비포어 커피 로스터스 | 홀데이 | 카페만월경 구로디지털점 |
| [구리](https://www.genrank.com/ko-kr/q/places-cafes--gg-guri) | 아뜰리에05 (수택본점·장자호수점) | 마루빈 | 어퍼하우스 | 마루빈 | 아뜰리에05 장자호수점 | 카페시소 |
| [구미](https://www.genrank.com/ko-kr/q/places-cafes--gumi) | 백운옥 | 모에누베이커리 | 마켓메이 | 너와숲 | 모에누베이커리 | 비아보스코커피 |
| [김포](https://www.genrank.com/ko-kr/q/places-cafes--gg-gimpo) | 포지티브스페이스 566 | 포지티브스페이스 566 | 뱀부포레스트 | 언캐니 | 오월당 | 가혜리 |
| [노원](https://www.genrank.com/ko-kr/q/places-cafes--seoul-nowon) | 마카모예 브레드바 | 커피베스코 노원점 | 시드누아 노원본점 | 시드누아 노원본점 | 쿠방플러스 | 감각 |
| [동탄](https://www.genrank.com/ko-kr/q/places-cafes--gg-dongtan) | 테라로사 동탄호수점 | 라크드미엘 | 오페라빈 로스터스 | 라크드미엘 | 아쌍트베이커리 동탄점 | 카페인중리 |
| [둔산](https://www.genrank.com/ko-kr/q/places-cafes--daejeon-dunsan) | 리셉션 | 슬리피타운 | 서로히 | 슬리피타운 | 프랭크커핀바 대전둔산점 | 키츠에 커피하우스 |
| [목동](https://www.genrank.com/ko-kr/q/places-cafes--seoul-yangcheon) | 떼르드카페 | 에피소드 | 빵카페 목동점 | 유어스베이크샵 목동본점 | 유어스베이크샵 목동본점 | 애틱인서울하우스 |
| [부평](https://www.genrank.com/ko-kr/q/places-cafes--incheon-bupyeong) | 몰린커피로스트 | 론트커피 | 묵음 | 론트로스터스클럽 | 빵고 베이커리카페 | 몰린커피로스트 |
| [분당](https://www.genrank.com/ko-kr/q/places-cafes--gg-bundang) | K헤밍웨이카페 분당점 | K헤밍웨이카페 분당점 | 100% 오리지날 | 카페 운중동 | 무궁화 파이브 | 레이드 |
| [사당](https://www.genrank.com/ko-kr/q/places-cafes--seoul-dongjak) | 달의둥지 | 오쎄 | 오쎄 | 페니 커피 로스터스 | 카페 달링허스트 | 카페 좋아진다 |
| [산본](https://www.genrank.com/ko-kr/q/places-cafes--gg-gunpo) | 파피오 | 카페 녹던 | 카페 팜 | 카페행선지 | 리띵커피 | 리띵커피 |
| [서면](https://www.genrank.com/ko-kr/q/places-cafes--busan-seomyeon) | 블랙업커피 서면본점 | 다운트 (DAUNT) | 차선책 서면점 | 블랙업커피 서면본점 | 어퍼이스트베이커리 | 사랑은 연필로 쓰세요 |
| [성북](https://www.genrank.com/ko-kr/q/places-cafes--seoul-seongbuk) | 수연산방 | 해로커피 | 아이코 | 해로커피 | 시샘달 아뜰리에 | 소렐로 |
| [성수](https://www.genrank.com/ko-kr/q/places-cafes--seoul-seongdong) | Daelim Changgo (대림창고) | 베통 성수 플래그십 | 어니언 성수 | 어니언 성수 | 시즈니 | 사운드프로바이더 |
| [송도](https://www.genrank.com/ko-kr/q/places-cafes--incheon-songdo) | 포레스트아웃팅스 송도점 | 기노스코 (Kinosko) | 기노스코 송도점 | 기노스코 송도점 | 젠젠 본점 | 사일런트 |
| [수유](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gangbuk) | 수유리조트 | 더숲 아카데미하우스 | 수유가배당 | 수유리조트 | 커피문화사 수유 | 남양주 후탄 카페 |
| [순천](https://www.genrank.com/ko-kr/q/places-cafes--suncheon) | 아삐에노 | 카페와온 | 만대재 | 밀림슈퍼커피집 | 아삐에노 | 스윽(SEUEUK) |
| [아산](https://www.genrank.com/ko-kr/q/places-cafes--asan) | 카페 안낙 | 모나무르 | 틸블룸 | 카페 안낙 | 구루미 | 아마르라운지 신정호카페 |
| [안산](https://www.genrank.com/ko-kr/q/places-cafes--gg-ansan) | 쏘럭 | 카페유일 | 카페유일 | 데미안 본점 | 아트스트릿11 안산중앙본점 | 소로 |
| [양산](https://www.genrank.com/ko-kr/q/places-cafes--yangsan) | 도시정원 | 해월당 호포점 | 무이 (MOOEE) | 성림목장 | 마고플레인 양산 | 무이 (MOOEE) |
| [여수](https://www.genrank.com/ko-kr/q/places-cafes--yeosu) | 모이핀 (여수 카페) | 모이핀 (MOIFIN) | 카페 포 | 모이핀 오션점 | 골목길 식탁 | 파란시(PARANSI) |
| [울산](https://www.genrank.com/ko-kr/q/places-cafes--ulsan) | 나인유 | 호피폴라 | 포이즈 | 호피폴라 | 프랭크커핀바 울산점 | 카페 우리집 |
| [익산](https://www.genrank.com/ko-kr/q/places-cafes--iksan) | 블랜드미 | 카페덕기 | 어스언더파크 익산 | 어스언더파크 익산 | 뭉송 | 노크커피 |
| [제주](https://www.genrank.com/ko-kr/q/places-cafes--jeju) | 카페 레이어드 제주점 | 카페 델문도 | 팀블로우 | 카페 델문도 | 비밀역 | 제주 카페 더라이트 |
| [천안](https://www.genrank.com/ko-kr/q/places-cafes--cheonan) | 카페더그린 성성점 | 마젠타 | 밀화당 천안성성점 | 브루어스커피 | 랜드마크195 | 랜드마크195 |
| [파주](https://www.genrank.com/ko-kr/q/places-cafes--gg-paju) | 모쿠슈라 프렌치카페 | 문지리535 | 카페 루버월 | 문지리535 | 레드파이프 | 에델바움 |
| [하남](https://www.genrank.com/ko-kr/q/places-cafes--gg-hanam) | 카페 웨더 | 하우스플랜트 | 카페 웨더 | 미사장 | 온더브레드 하남점 | 플로스 |
| [해운대](https://www.genrank.com/ko-kr/q/places-cafes--busan-haeundae) | 랑데자뷰 해운대점 | 랑데자뷰 해운대점 | 바다당 청사포점 | 모모스커피 마린시티점 | 듀플릿 부산 해운대 해리단길점 | 모또 |
| [가산](https://www.genrank.com/ko-kr/q/places-cafes--seoul-geumcheon) | 인크커피 가산점 | 인크커피 가산점 | 애월빵공장 가산점 | 인크커피 가산점 | 메종크로키 | 리부트파크 가산점 |
| [강남](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gangnam) | 셀렉티드닉스 | 알베르 | 셀렉티드닉스 | 알베르 | 한과와락 | 노크 커피바 선릉 |
| [강릉](https://www.genrank.com/ko-kr/q/places-cafes--gangneung) | 보사노바 커피로스터스 강릉점 | 곳 (사천해변) | 보사노바 커피로스터스 강릉점 | 보사노바 커피로스터스 강릉점 | 강릉카페 체크이스트 | 카페 곳 |
| [강서](https://www.genrank.com/ko-kr/q/places-cafes--seoul-gangseo) | 어나더사이드 | 고드니 (Godni) | 카페 공명 마곡책빵 | 어나더사이드 | 어나더사이드 | 부타캣강서점 |
| [다산](https://www.genrank.com/ko-kr/q/places-cafes--gg-namyangju) | 인크커피 (다산 현대프리미어캠퍼스몰) | 인크커피 다산점 | 인크커피 다산점 | 인크커피 다산점 | 그로브나인 다산 | 시즈널컵 로스터즈 다산 |
| [마포](https://www.genrank.com/ko-kr/q/places-cafes--seoul-mapo) | 잼잼 | 프릳츠 도화점 | 커피냅 로스터스 | 프릳츠 도화점 | 버터앤쉘터 연남점 | 프릳츠 도화점 |
| [상무지구](https://www.genrank.com/ko-kr/q/places-cafes--gwangju-sangmu) | 그로어스 상무 | 퍼니스 카페앤라운지 | 카페304 상무본점 | 퍼니스 카페앤라운지 | 카페304 상무본점 | 애프터파크 |
| [신촌](https://www.genrank.com/ko-kr/q/places-cafes--seoul-seodaemun) | 클로리스 신촌본점 | 클로리스 신촌본점 | 웻커피 신촌 | 클로리스 신촌본점 | 버터앤쉘터 신촌점 | 가에서울 |
| [용산](https://www.genrank.com/ko-kr/q/places-cafes--seoul-yongsan) | 올딧세 | 테디뵈르하우스 | 올딧세 | 테디뵈르하우스 | 에치그 | 도토리 용산점 |
| [일산](https://www.genrank.com/ko-kr/q/places-cafes--gg-ilsan) | 파르코니도 | 포레스트 아웃팅스 | 커피통 로스터스 | 포레스트 아웃팅스 | 포레스트 아웃팅스 | 휘우커피 |
| [진주](https://www.genrank.com/ko-kr/q/places-cafes--jinju) | 로스팅웨어 | 로스팅웨어 | 아오라 | 수류헌 | 하르르커피 | 하르르커피 |
| [청량리](https://www.genrank.com/ko-kr/q/places-cafes--seoul-dongdaemun) | 마리 베이커리 카페 | 커피한약방 청량리점 | 커피한약방 청량리점 | 스타벅스 경동1960점 | 아마츄어작업실 청량리점 | 커피한약방 청량리점 |
| [원주](https://www.genrank.com/ko-kr/q/places-cafes--wonju) | 스톤크릭 | 스톤크릭 | 카페이로 | 스톤크릭 | 팡그라미 | 스톤크릭 |
| [은평](https://www.genrank.com/ko-kr/q/places-cafes--seoul-eunpyeong) | 1인1잔 | 1인1잔 | 1인1잔 | 스페이스헬레나 | 오밀베이커리 | 1인1잔 |
| [의정부](https://www.genrank.com/ko-kr/q/places-cafes--gg-uijeongbu) | 파크프리베 | 아나키아 | 아나키아 | 파크프리베 | 아나키아 | 퍼스트커피랩 양주카페점 |
