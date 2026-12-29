/* 아이콘 PNG를 코드로 그린다 — 외부 라이브러리 없이.
   실행: node tools/make-icons.mjs                                         */
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(OUT, { recursive: true });

const STONE = [14, 21, 24], GOLD = [255, 184, 61], LAND = [46, 92, 108], CORAL = [255, 125, 104];

/* ── 아주 작은 PNG 작성기 ─────────────────────────────────────────────── */
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function writePng(path, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  writeFileSync(path, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

/* ── 그리기 ───────────────────────────────────────────────────────────── */
function canvas(size) {
  const buf = Buffer.alloc(size * size * 4);
  const put = (x, y, [r, g, b], a = 1) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const dst = buf[i + 3] / 255;
    const out = a + dst * (1 - a);
    for (let k = 0; k < 3; k++) {
      const s = [r, g, b][k];
      buf[i + k] = Math.round((s * a + buf[i + k] * dst * (1 - a)) / (out || 1));
    }
    buf[i + 3] = Math.round(out * 255);
  };
  // 안티에일리어싱용 4×4 수퍼샘플
  const shape = (test, color) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let hit = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++)
        if (test(x + (sx + .5) / 4, y + (sy + .5) / 4)) hit++;
      if (hit) put(x, y, color, hit / 16);
    }
  };
  const roundRect = (x0, y0, w, h, r, color) => shape((x, y) => {
    if (x < x0 || y < y0 || x > x0 + w || y > y0 + h) return false;
    const dx = Math.max(x0 + r - x, 0, x - (x0 + w - r));
    const dy = Math.max(y0 + r - y, 0, y - (y0 + h - r));
    return dx * dx + dy * dy <= r * r;
  }, color);
  const circle = (cx, cy, r, color) => shape((x, y) =>
    (x - cx) ** 2 + (y - cy) ** 2 <= r * r, color);
  const bar = (x0, y0, w, h, color) => shape((x, y) =>
    x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + h, color);
  return { buf, roundRect, circle, bar };
}

/** 글자판 한가운데 지구, 위에 해. 붉은 바늘이 내 고장의 자오선이다. */
function draw(size, { bleed = 0 } = {}) {
  const c = canvas(size), u = size / 100, k = bleed ? .8 : 1, m = 50 * u;
  c.roundRect(0, 0, size, size, bleed ? 0 : 22 * u, STONE);
  c.circle(m, m + 5 * u * k, 33 * u * k, GOLD); c.circle(m, m + 5 * u * k, 30.4 * u * k, STONE);
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 15) * Math.PI / 180; c.circle(m + Math.cos(a) * 25 * u * k, m + 5 * u * k + Math.sin(a) * 25 * u * k, 1.7 * u * k, GOLD); }
  c.circle(m, m + 5 * u * k, 16 * u * k, LAND);
  const a = -62 * Math.PI / 180;                             // 해보다 조금 못 미친 바늘
  for (let r = 0; r < 30; r += .4) c.circle(m + Math.cos(a) * r * u * k, m + 5 * u * k + Math.sin(a) * r * u * k, 1.5 * u * k, CORAL);
  c.circle(m, m - 28 * u * k, 8.4 * u * k, STONE); c.circle(m, m - 28 * u * k, 6.6 * u * k, GOLD);
  return c.buf;
}

for (const [name, size, opt] of [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-512.png', 512, { bleed: 1 }],
]) {
  writePng(join(OUT, name), size, size, draw(size, opt));
  console.log('그림:', name);
}
