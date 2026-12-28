// 테스트용 가짜 카카오맵 SDK: 진짜 키 없이 지도 위 길·점·누르기를 확인한다
(() => { const L = []; let clickF = null;
window.kakao = { maps: {
  load: (f) => setTimeout(f, 10),
  LatLng: function (a, b) { this.a = a; this.b = b; this.getLat = () => a; this.getLng = () => b; },
  Map: function (el) { el.style.position = 'relative'; el.dataset.fake = '1'; this.el = el; this.setBounds = () => {}; this.relayout = () => {}; this.setZoomable = () => {}; this.addControl = () => {};
    el.addEventListener('click', (e) => { if (!clickF) return; const r = el.getBoundingClientRect(), c = window.__kc ?? [127.03, 37.5]; clickF({ latLng: new kakao.maps.LatLng(c[1] + (0.5 - (e.clientY - r.top) / r.height) * 0.1, c[0] + ((e.clientX - r.left) / r.width - 0.5) * 0.1) }); }); },
  ZoomControl: function () {}, ControlPosition: { RIGHT: 1 },
  event: { addListener: (m, ev, f) => { if (ev === 'click') clickF = f; } },
  Circle: function () { this.setMap = () => {}; this.getBounds = () => ({}); },
  Polyline: function () { this.setMap = (m) => { if (m) L.push(this); else L.splice(L.indexOf(this), 1); window.__kl = L.length; }; this.setPath = () => {}; },
  CustomOverlay: function (o) { this.setMap = (m) => { if (m) m.el.append(o.content); else o.content.remove(); }; },
} }; })();
