// 테스트용 가짜 카카오맵 SDK: 진짜 키 없이 가게 핀 그리기를 확인한다
window.kakao = { maps: {
  load: (f) => setTimeout(f, 10),
  LatLng: function (a, b) { this.a = a; this.b = b; },
  LatLngBounds: function () { this.extend = () => {}; },
  Map: function (el) { el.style.position = 'relative'; this.el = el; this.setBounds = () => {}; this.relayout = () => {}; },
  CustomOverlay: function (o) { o.map.el.append(o.content); },
} };
