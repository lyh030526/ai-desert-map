// 검사용 가짜 카카오맵: 진짜 키와 바깥 서버 없이 핀, 가게 위치, 주소 찾기를 확인한다
(() => {
  let n = 0;
  const none = () => {};
  const at = new Map(); // 동네 이름 → 좌표. meet.json의 지역 이름을 쓴다
  const ready = fetch(`${document.documentElement.dataset.base}/data/meet.json`).then((r) => r.json()).then((d) => Object.values(d.areas).forEach((a) => at.set(a.n, a.at)));
  const maps = {
    load: (f) => ready.then(f),
    LatLng: function (lat, lng) { Object.assign(this, { lat, lng }); },
    LatLngBounds: function () { this.extend = none; },
    Map: function (el) { this.el = el; this.relayout = this.setBounds = this.setCenter = this.setLevel = none; },
    Polyline: function (o) { this.setMap = (m) => { window.__lines = (window.__lines ?? []).filter((x) => x !== o); if (m) window.__lines.push(o); }; },
    event: { addListener: none },
    CustomOverlay: function (o) {
      this.setMap = (m) => { if (!m) return o.content.remove(); o.content.style.cssText = `position:absolute;left:${60 + (n % 4) * 60}px;top:${70 + (n++ % 4) * 40}px`; m.el.style.position = 'relative'; m.el.append(o.content); };
    },
    services: {
      Places: function () {
        this.keywordSearch = (text, done) => setTimeout(() => {
          const [area, ...rest] = text.split(' '), p = at.get(area);
          if (!p || !rest.length) return done([], 'ZERO_RESULT');
          const name = rest.join(' ');
          done([{ place_name: name, category_name: '음식점 카페 스터디', category_group_code: '', address_name: '검사시 검사구 검사동', x: p[0] + (name.length % 7) * 0.001, y: p[1], place_url: `http://place.map.kakao.com/${name.length}`, road_address_name: '검사로 1' }], 'OK');
        }, 5);
      },
      Geocoder: function () {
        this.addressSearch = (text, done) => setTimeout(() => done([{ x: 127.0165, y: 37.2825, address_name: text, address: { region_3depth_name: '신풍동' }, road_address: { address_name: `경기 ${text}` } }], 'OK'), 5);
      },
    },
  };
  window.kakao = { maps };
})();
