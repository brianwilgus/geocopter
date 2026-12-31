// The software framebuffer. Every pixel on screen is written here, one at a time.
// It is 320x200 on a computer. Phones and tablets get a screen of their own shape, made of equally chunky pixels.
import { FONT, textWidth } from './font.js';

export let SW = 320, SH = 200;          // screen size in game pixels
export let HUD_H = 26, VIEW_H = 174;    // height of the status bar, and of the map above it
export let TOUCH = false, TALL = false; // on a touch screen; taller than it is wide
export const SAFE = { l: 0, r: 0, t: 0, b: 0 }; // edges hidden by a notch or rounded corners
const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
export const rgb = (r, g, b) => (little ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0);
export const hex = (h) => rgb(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const S = little ? [0, 8, 16] : [24, 16, 8], A = little ? 0xff000000 : 0xff;
export const mix = (a, b, t) => {
  let o = A;
  for (const s of S) { const p = (a >>> s) & 255, q = (b >>> s) & 255; o |= Math.round(p + (q - p) * t) << s; }
  return o >>> 0;
};

/** Is a click or tap in this box? pad widens it. */
export const inside = (p, box, pad = 0) => Boolean(p && box && p.x >= box[0] - pad && p.x < box[0] + box[2] + pad && p.y >= box[1] - pad && p.y < box[1] + box[3] + pad);

export class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fit();
  }
  /** Matches the window, which changes when a phone is turned or the browser hides its bars. Cheap to call every frame. */
  fit() {
    const d = devicePixelRatio || 1, w = innerWidth * d, h = innerHeight * d, coarse = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false, key = `${w}|${h}|${d}|${coarse}`;
    if (key === this.fitted || !(w > 0 && h > 0)) return; this.fitted = key;
    TOUCH = coarse; TALL = TOUCH && h > w;
    const least = TALL ? [214, 340] : [320, 200], raw = Math.min(w / least[0], h / least[1]);
    const n = raw >= (TOUCH ? 2 : 1) ? Math.floor(raw) : raw; // whole device pixels, so every game pixel is the same square size
    SW = TOUCH ? Math.floor(w / n) : 320; SH = TOUCH ? Math.floor(h / n) : 200;
    const css = TOUCH && globalThis.getComputedStyle?.(document.documentElement);
    for (const [k, side] of [['l', '--left'], ['r', '--right'], ['t', '--top'], ['b', '--bottom']]) SAFE[k] = css ? Math.ceil(((parseFloat(css.getPropertyValue(side)) || 0) * d) / n) : 0;
    HUD_H = (TALL ? 36 : 26) + SAFE.b; VIEW_H = SH - HUD_H;
    this.canvas.style.width = `${(SW * n) / d}px`; this.canvas.style.height = `${(SH * n) / d}px`;
    if (this.image?.width === SW && this.image.height === SH) return;
    this.canvas.width = SW; this.canvas.height = SH; this.image = this.ctx.createImageData(SW, SH); this.px = new Uint32Array(this.image.data.buffer);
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
  /** Turns part of the picture into the view through night vision goggles: green, grainy, with scan lines and dark corners. */
  goggles(x, y, w, h, ms) {
    this.green ??= Uint32Array.from({ length: 256 }, (_, i) => { const v = Math.min(255, 10 + i * 1.12), hot = Math.max(0, i - 190) * 1.6; return rgb(Math.min(255, Math.round(v * 0.28 + hot)), Math.round(v), Math.min(255, Math.round(v * 0.38 + hot))); });
    const { px, green } = this, [r, g, b] = S, t = Math.floor(ms / 60) * 7919, cx = w / 2, cy = h / 2;
    for (let j = 0; j < h; j++) {
      const v = ((j - cy) / cy) ** 2, line = j & 1 ? 0.86 : 1; let i = (y + j) * SW + x, n = Math.imul(j * 3571 + t, 1540483477);
      for (let q = 0; q < w; q++, i++) { const u = (q - cx) / cx, d = u * u + v, c = px[i]; n = Math.imul(n, 1103515245) + 12345; const l = ((((c >>> r) & 255) * 77 + ((c >>> g) & 255) * 150 + ((c >>> b) & 255) * 29) >> 8) + ((n >>> 27) - 15) * 0.6; px[i] = green[Math.max(0, Math.min(255, (l * line * (d > 0.9 ? Math.max(0.3, 1.45 - d * 0.5) : 1)) | 0))]; }
    }
  }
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
  /** Splits a sentence into capital-letter lines no wider than width. */
  wrap(font, str, width) { const out = ['']; for (const w of str.toUpperCase().split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (this.width(font, next) > width) out.push(w); else out[out.length - 1] = next; } return out; }
  width(font, str, k = 1) { return textWidth(FONT[font], str, k); }
}
