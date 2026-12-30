// Minimal PNG reader (8-bit grey/RGB/RGBA/palette, non-interlaced) and RGB writer.
import { inflateSync, deflateSync, crc32 } from 'node:zlib';

export function decodePNG(buf) {
  let p = 8, w, h, type, pal, trns;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), kind = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9];
      if (d[8] !== 8 || d[12]) throw new Error(`unsupported PNG: depth ${d[8]} interlace ${d[12]}`);
    } else if (kind === 'PLTE') pal = d; else if (kind === 'tRNS') trns = d; else if (kind === 'IDAT') idat.push(d);
    p += len + 12;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], stride = w * ch;
  const raw = inflateSync(Buffer.concat(idat)), px = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], s = y * (stride + 1) + 1, o = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? px[o + i - ch] : 0, b = y ? px[o + i - stride] : 0, c = y && i >= ch ? px[o + i - stride - ch] : 0;
      let v = raw[s + i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[o + i] = v;
    }
  }
  return { w, h, ch, px, pal, trns };
}

export function encodePNG(w, h, rgb) {
  const chunk = (k, d) => {
    const b = Buffer.alloc(d.length + 12);
    b.writeUInt32BE(d.length); b.write(k, 4, 'latin1'); d.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length);
    return b;
  };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 3 })), chunk('IEND', Buffer.alloc(0))]);
}
