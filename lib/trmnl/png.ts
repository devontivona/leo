// 16-gray conversion and a 4-bit grayscale PNG encoder. The X's firmware copies
// 4-bit gray pixels straight to the panel, so what we write is what it shows.
// Pure functions; no server-only imports so they can be tested directly.
import { crc32, deflateSync } from "node:zlib";

export interface Rect { x: number; y: number; width: number; height: number }

/**
 * 8-bit gray → levels 0–15. Pixels snap to the nearest level (crisp type and
 * flat fills), except inside `dither` rects, which get Floyd–Steinberg so
 * gradients and photos don't band.
 */
export function toLevels(gray: Uint8Array, w: number, h: number, dither: Rect[] = []): Uint8Array {
  if (gray.length !== w * h) throw new Error(`expected ${w * h} gray pixels, got ${gray.length}`);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) out[i] = Math.round(gray[i] / 17);
  for (const r of dither) {
    const x0 = Math.max(0, Math.round(r.x)), x1 = Math.min(w, Math.round(r.x + r.width));
    const y0 = Math.max(0, Math.round(r.y)), y1 = Math.min(h, Math.round(r.y + r.height));
    const rw = x1 - x0;
    if (rw <= 0) continue;
    let cur = new Float32Array(rw + 2), next = new Float32Array(rw + 2);
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < rw; x++) {
        const i = y * w + x0 + x;
        // Solid black/white stays solid: no stray specks around art.
        if (gray[i] === 0 || gray[i] === 255) continue;
        const v = gray[i] + cur[x + 1];
        const q = Math.max(0, Math.min(15, Math.round(v / 17)));
        out[i] = q;
        const e = v - q * 17;
        cur[x + 2] += (e * 7) / 16;
        next[x] += (e * 3) / 16;
        next[x + 1] += (e * 5) / 16;
        next[x + 2] += e / 16;
      }
      [cur, next] = [next, cur];
      next.fill(0);
    }
  }
  return out;
}

function chunk(type: string, body: Uint8Array): Buffer {
  const b = Buffer.alloc(12 + body.length);
  b.writeUInt32BE(body.length, 0);
  b.write(type, 4, "latin1");
  b.set(body, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + body.length)), 8 + body.length);
  return b;
}

export function encodeGray4(levels: Uint8Array, w: number, h: number): Buffer {
  const stride = Math.ceil(w / 2);
  const plain = Buffer.alloc((stride + 1) * h); // filter 0
  const up = Buffer.alloc((stride + 1) * h); // filter 2: better for tall flat shapes
  for (let y = 0; y < h; y++) {
    const o = y * (stride + 1);
    up[o] = 2;
    for (let x = 0; x < w; x += 2) {
      const i = y * w + x;
      const v = (levels[i] << 4) | (x + 1 < w ? levels[i + 1] : 15);
      const p = o + 1 + x / 2;
      plain[p] = v;
      up[p] = y ? v - plain[p - stride - 1] : v;
    }
  }
  const a = deflateSync(plain, { level: 9 }), b = deflateSync(up, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 4; // bit depth; colour type 0 = grayscale
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", a.length < b.length ? a : b), chunk("IEND", new Uint8Array()),
  ]);
}
