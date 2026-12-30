// A 320x200 software framebuffer. Every pixel on screen is written here, one at a time.
import { FONT, textWidth } from './font.js';

export const SW = 320, SH = 200;
const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
export const rgb = (r, g, b) => (little ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0);
export const hex = (h) => rgb(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const S = little ? [0, 8, 16] : [24, 16, 8], A = little ? 0xff000000 : 0xff;
export const mix = (a, b, t) => {
  let o = A;
  for (const s of S) { const p = (a >>> s) & 255, q = (b >>> s) & 255; o |= Math.round(p + (q - p) * t) << s; }
  return o >>> 0;
};

export class Screen {
  constructor(canvas) {
    canvas.width = SW; canvas.height = SH;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.image = this.ctx.createImageData(SW, SH);
    this.px = new Uint32Array(this.image.data.buffer);
    addEventListener('resize', () => this.fit()); this.fit();
  }
  /** Scales by a whole number of device pixels so every game pixel is the same square size. */
  fit() {
    const d = devicePixelRatio || 1, k = Math.min((innerWidth * d) / SW, (innerHeight * d) / SH), n = k >= 1 ? Math.floor(k) : k;
    this.canvas.style.width = `${(SW * n) / d}px`; this.canvas.style.height = `${(SH * n) / d}px`;
  }
  present() { this.ctx.putImageData(this.image, 0, 0); }
  fill(c) { this.px.fill(c); }
  dot(x, y, c) { if (x >= 0 && y >= 0 && x < SW && y < SH) this.px[y * SW + x] = c; }
  blend(x, y, c, t) { if (x >= 0 && y >= 0 && x < SW && y < SH) { const i = y * SW + x; this.px[i] = mix(this.px[i], c, t); } }
  rect(x, y, w, h, c) {
    const x0 = Math.max(0, x), x1 = Math.min(SW, x + w);
    for (let j = Math.max(0, y); j < Math.min(SH, y + h); j++) if (x1 > x0) this.px.fill(c, j * SW + x0, j * SW + x1);
  }
  shadeRect(x, y, w, h, c, t) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, c, t); }
  /** Bevelled 16-bit panel. */
  panel(x, y, w, h, face, light, dark) {
    this.rect(x, y, w, h, face); this.rect(x, y, w, 1, light); this.rect(x, y, 1, h, light);
    this.rect(x, y + h - 1, w, 1, dark); this.rect(x + w - 1, y, 1, h, dark);
  }
  /** color may be a value or (rowFraction) => value for gradients. opts: scale, outline, shadow, align */
  text(font, str, x, y, color, o = {}) {
    const f = FONT[font], k = o.scale ?? 1, w = textWidth(f, str, k), H = font === 'big' ? 7 : 5;
    if (o.align === 'center') x -= w >> 1; else if (o.align === 'right') x -= w;
    const pass = (dx, dy, c) => {
      let cx = x + dx;
      for (const ch of str) {
        const g = f.glyphs[ch];
        if (g) for (const [gx, gy] of g.on) {
          for (let j = 0; j < k; j++) { const v = typeof c === 'function' ? c((gy * k + j) / (H * k)) : c; for (let i = 0; i < k; i++) this.dot(cx + gx * k + i, y + dy + gy * k + j, v); }
        }
        cx += ((g?.w ?? f.space) + f.gap) * k;
      }
    };
    if (o.shadow !== undefined) pass(k, k, o.shadow);
    if (o.outline !== undefined) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) pass(i, j, o.outline);
    pass(0, 0, color);
    return w;
  }
  width(font, str, k = 1) { return textWidth(FONT[font], str, k); }
}
