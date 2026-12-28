// 패키지 없이 PNG를 쓰는 아주 작은 그리기 도구 (점 지도와 공유 그림에 씀)
import zlib from 'node:zlib';

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export class Canvas {
  constructor(w, h, bg = '#ffffff') { this.w = w; this.h = h; this.px = Buffer.alloc(w * h * 3); const [r, g, b] = hex(bg); for (let i = 0; i < w * h; i++) { this.px[i * 3] = r; this.px[i * 3 + 1] = g; this.px[i * 3 + 2] = b; } }
  // 부드러운 가장자리를 가진 원 (알파 섞기)
  dot(cx, cy, r, color, alpha = 1) {
    const [R, G, B] = hex(color);
    for (let y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(this.h - 1, Math.ceil(cy + r + 1)); y++)
      for (let x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(this.w - 1, Math.ceil(cx + r + 1)); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.max(0, Math.min(1, r - d + 0.5)) * alpha;
        if (a <= 0) continue;
        const i = (y * this.w + x) * 3;
        this.px[i] += (R - this.px[i]) * a; this.px[i + 1] += (G - this.px[i + 1]) * a; this.px[i + 2] += (B - this.px[i + 2]) * a;
      }
  }
  // 가는 선: 1px 간격으로 작은 점을 찍어 긋는다 (겹칠수록 밝아짐)
  line(x0, y0, x1, y1, color, alpha = 0.1, r = 0.6) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, color, alpha);
  }
  png() {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) { raw[y * (this.w * 3 + 1)] = 0; this.px.copy(raw, y * (this.w * 3 + 1) + 1, y * this.w * 3, (y + 1) * this.w * 3); }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
  }
}

// 한반도 남쪽 (제주·울릉 포함) 좌표 → 그림 좌표
export const BOX = { lon0: 124.55, lon1: 130.05, lat0: 33.1, lat1: 38.65 };
// 울릉도·독도는 동쪽으로 멀어 지도가 작아지므로 서쪽으로 옮겨 그린다 (그림 설명에 적음)
export const shift = (lon) => (lon > 130.3 ? lon - 0.75 : lon);
export function projector(w, pad = 12) {
  const k = Math.cos((36 * Math.PI) / 180), sx = (BOX.lon1 - BOX.lon0) * k, sy = BOX.lat1 - BOX.lat0;
  const s = Math.min((w - pad * 2) / sx, Infinity), h = Math.round(sy * s + pad * 2);
  return { h, xy: (lon, lat) => [pad + (shift(lon) - BOX.lon0) * k * s, pad + (BOX.lat1 - lat) * s] };
}
