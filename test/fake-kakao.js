// 검사용 가짜 카카오맵: 진짜 키와 바깥 서버 없이 지도 핀과 '내 위치'를 확인한다
// window.__near = [경도, 위도] 둘레에 찾는 이름 그대로의 가게가 있다고 답한다
(() => {
  let n = 0;
  const maps = {
    load: (f) => setTimeout(f, 10),
    LatLng: function (lat, lng) { Object.assign(this, { lat, lng }); },
    LatLngBounds: function () { this.extend = () => {}; },
    Map: function (el) { this.el = el; this.relayout = this.setBounds = this.setCenter = this.setLevel = () => {}; },
    event: { addListener: () => {} },
    CustomOverlay: function (o) {
      this.setMap = (m) => { if (!m) return o.content.remove(); o.content.style.cssText = `position:absolute;left:${60 + (n % 4) * 60}px;top:${70 + (n++ % 4) * 40}px`; m.el.style.position = 'relative'; m.el.append(o.content); };
    },
    services: {
      Places: function () {
        this.keywordSearch = (name, done) => setTimeout(() => {
          const [x, y] = window.__near ?? [126.92, 37.55];
          done([{ place_name: name, category_name: '음식점 카페 미용 네일 스포츠 학원 스터디 세차 세탁', x: x + (name.length % 7) * 0.002, y, place_url: `http://place.map.kakao.com/${name.length}`, road_address_name: '검사로 1' }], 'OK');
        }, 5);
      },
    },
  };
  window.kakao = { maps };
})();
