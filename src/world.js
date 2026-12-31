// Loads a map pack and draws the scrolling map plus everything that lives on it.
import { SW, SH, VIEW_H, SAFE, TOUCH, rgb, hex, mix } from './screen.js';
import { latText, lonText } from './projection.js';
import { ART, HEADINGS, HS, OUTLINE, SIZES, PERSON, PEOPLE } from './sprites.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const INK = hex('#141a30'), WHITE = hex('#ffffff'), LABEL = hex('#a8e4f8'), DEEP = hex('#12305c');
const CARS = ['#c8322c', '#2c4c9c', '#2a2a34', '#7a3a8c', '#ffffff'].map(hex);

export async function loadPack(id) {
  const embedded = globalThis.MAP_PACKS?.[id]; // the single-file build carries its packs inside the page
  let info, bytes;
  if (embedded) { info = embedded.info; bytes = Uint8Array.from(atob(embedded.bin), (c) => c.charCodeAt(0)); }
  else {
    const [a, b] = await Promise.all([fetch(`packs/${id}.json`), fetch(`packs/${id}.bin`)]);
    if (!a.ok || !b.ok) throw new Error(`could not load map pack "${id}"`);
    info = await a.json(); bytes = new Uint8Array(await b.arrayBuffer());
  }
  const raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const n = info.width * info.height;
  return { ...info, map: raw.subarray(0, n), overviewMap: raw.subarray(n) };
}

export class World {
  constructor(pack) {
    this.pack = pack; this.pal = new Uint32Array(256); this.dark = new Uint32Array(256); this.key = '';
    this.lanes = pack.lanes.map((p) => {
      const at = [0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      p.forEach(([x, y], i) => { if (i) at.push(at[i - 1] + Math.hypot(x - p[i - 1][0], y - p[i - 1][1])); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      return { p, at, len: at.at(-1), x0, y0, x1, y1 };
    });
    this.places = [...Object.entries(pack.targets).map(([id, p]) => ({ id, ...p })), ...Object.entries(pack.landmarks).map(([id, p]) => ({ id, ...p, landmark: true }))];
    this.cars = Array.from({ length: 46 }, () => ({ lane: null }));
    this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: (i * 197) % 760, y: ((i * 131) % 520), art: makeCloud(i) }));
    this.palette(0, 0);
  }
  /** Rebuilds the 256 display colours: water cycling, dimmed neighbours, and the fade to grey. */
  palette(ms, grey) {
    const { palette: base, cycles } = this.pack, steps = cycles.map((c) => Math.floor(ms / c.ms) % c.len), g = Math.round(grey * 16) / 16, key = `${steps}|${g}`;
    if (key === this.key) return; this.key = key;
    const src = base.slice();
    cycles.forEach((c, n) => { for (let i = 0; i < c.len; i++) src[c.start + i] = base[c.start + ((i + c.len - steps[n]) % c.len)]; });
    src.forEach(([r, gr, b], i) => {
      const l = r * 0.3 + gr * 0.59 + b * 0.11;
      for (const out of [0, 1]) {
        const s = Math.max(g, out * 0.35), k = (out ? 0.7 : 1) * (1 - g * 0.12), f = (v) => Math.round((v + (l - v) * s) * k), c = [f(r), f(gr), f(b)];
        this.pal[i + out * 128] = rgb(...c); this.dark[i + out * 128] = rgb(...c.map((v, q) => Math.round(v * (q === 2 ? 0.62 : 0.5))));
      }
    });
  }
  /** Camera position (top-left, whole pixels) that centres a point, kept on the map. */
  camera(x, y) {
    const { width, height } = this.pack;
    return { x: Math.round(Math.max(0, Math.min(width - SW, x - SW / 2))), y: Math.round(Math.max(0, Math.min(height - VIEW_H, y - VIEW_H / 2))) };
  }
  ground(s, cam, h = VIEW_H) {
    const { map, width } = this.pack, { px } = s, { pal } = this;
    for (let y = 0, o = 0; y < h; y++) { let i = (cam.y + y) * width + cam.x; for (let x = 0; x < SW; x++) px[o++] = pal[map[i++]]; }
  }
  shade(s, cam, x, y) { if (x >= 0 && y >= 0 && x < SW && y < VIEW_H) s.px[y * SW + x] = this.dark[this.pack.map[(cam.y + y) * this.pack.width + cam.x + x]]; }

  traffic(s, cam, dt) {
    const near = (l) => l.x1 > cam.x - 20 && l.x0 < cam.x + SW + 20 && l.y1 > cam.y - 20 && l.y0 < cam.y + VIEW_H + 20;
    let local;
    for (const c of this.cars) {
      if (!c.lane || c.gone > 1.5) {
        local ??= this.lanes.filter(near); if (!local.length) continue;
        c.lane = local[Math.floor(Math.random() * local.length)]; c.d = Math.random() * c.lane.len; c.v = (7 + Math.random() * 6) * (Math.random() < 0.5 ? -1 : 1); c.k = 0; c.gone = 0; c.color = CARS[Math.floor(Math.random() * CARS.length)];
      }
      c.d += c.v * dt; if (c.d < 0 || c.d > c.lane.len) { c.lane = null; continue; }
      const { p, at } = c.lane; while (c.k > 0 && at[c.k] > c.d) c.k--; while (at[c.k + 1] < c.d) c.k++;
      const t = (c.d - at[c.k]) / (at[c.k + 1] - at[c.k] || 1), side = c.v > 0 ? 1 : 0;
      const x = Math.floor(p[c.k][0] + (p[c.k + 1][0] - p[c.k][0]) * t) + side - cam.x, y = Math.floor(p[c.k][1] + (p[c.k + 1][1] - p[c.k][1]) * t) + side - cam.y;
      if (x < 0 || y < 0 || x >= SW || y >= VIEW_H) { c.gone += dt; continue; }
      s.px[y * SW + x] = c.color;
    }
  }
  labels(s, cam) {
    const seen = (o, m) => o.x > cam.x - m && o.x < cam.x + SW + m && o.y > cam.y - 10 && o.y < cam.y + VIEW_H + 10;
    for (const w of this.pack.water) if (seen(w, 45)) s.text('small', w.text, w.x - cam.x, w.y - cam.y - 2, LABEL, { align: 'center', outline: DEEP });
    for (const h of this.pack.shields) if (seen(h, 10)) shield(s, h.kind, h.n, h.x - cam.x, h.y - cam.y);
  }
  /** Dashed latitude and longitude lines, labelled where they meet the left and top edges. */
  grid(s, cam) {
    const { step, lines } = this.pack.grid, size = { lat: SW, lon: VIEW_H };
    for (const l of lines) {
      const across = l.lat !== undefined, v = l.lat ?? l.lon, whole = Number.isInteger(v), off = across ? cam.x : cam.y, base = across ? cam.y : cam.x, end = size[across ? 'lat' : 'lon'], other = size[across ? 'lon' : 'lat'];
      if (l.at.every((p) => p < base - 20 || p > base + other + 20)) continue;
      for (let i = 0; i < end; i++) {
        const p = (off + i) / step, k = Math.floor(p), q = Math.floor(l.at[k] + (l.at[k + 1] - l.at[k]) * (p - k)) - base;
        if (q < 0 || q >= other || ((off + i) & 7) >= (whole ? 5 : 3)) continue;
        if (across) s.blend(i, q, WHITE, whole ? 0.62 : 0.46); else s.blend(q, i, WHITE, whole ? 0.62 : 0.46);
      }
      const at = l.at[Math.floor((off + 8) / step)] - base; if (at < 9 || at > other - (across ? 40 : 12)) continue;
      if (across) s.text('small', latText(v), SAFE.l + (TOUCH && at < SAFE.t + 62 ? 31 : 3), Math.round(at) - 6, WHITE, { outline: INK }); else s.text('small', lonText(v), Math.round(at) + 3, 3 + SAFE.t, WHITE, { outline: INK });
    }
  }
  /** Names of every city and landmark for which show(place) is true. */
  names(s, cam, show) {
    for (const p of this.places) if (p.x > cam.x - 90 && p.x < cam.x + SW + 90 && p.y > cam.y - 30 && p.y < cam.y + SH + 30 && show(p)) this.name(s, cam, p, p.landmark ? hex('#ffe07a') : WHITE);
  }
  /** rider: { x, y, who, pose: 'wave' | 'walk' } */
  person(s, cam, rider, ms) {
    const art = PERSON[rider.pose][Math.floor(ms / (rider.pose === 'wave' ? 260 : 130)) % 2], ink = PEOPLE[rider.who % PEOPLE.length], X = Math.round(rider.x) - cam.x - 3, Y = Math.round(rider.y) - cam.y - 6;
    const each = (f) => art.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') f(X + i, Y + j, ink[c]); }));
    const dot = (x, y, c) => { if (y < VIEW_H) s.dot(x, y, c); };
    each((x, y) => { for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(x + i, y + j, OUTLINE); }); each(dot);
    if (rider.pose === 'wave' && rider.waiting) { const b = Math.round(Math.sin(ms / 170) * 2) - 9; for (let j = 0; j < 4; j++) for (let i = -3 + j; i <= 3 - j; i++) dot(X + 3 + i, Y + b + j, hex('#ffd84a')); }
  }
  bubble(s, cam, at, small, big) {
    const w = Math.max(s.width('small', small), big ? s.width('big', big) : 0) + 10, h = big ? 22 : 12, x = Math.max(3, Math.min(SW - w - 3, Math.round(at.x) - cam.x - (w >> 1))), y = Math.max(38, Math.round(at.y) - cam.y - h - 22);
    s.rect(x + 1, y, w - 2, h, OUTLINE); s.rect(x, y + 1, w, h - 2, OUTLINE); s.rect(x + 1, y + 1, w - 2, h - 2, WHITE);
    const tx = Math.round(at.x) - cam.x; for (let j = 0; j < 5; j++) { s.rect(tx - 4 + j, y + h - 1 + j, 9 - j * 2, 1, OUTLINE); if (j < 4) s.rect(tx - 3 + j, y + h - 1 + j, 7 - j * 2, 1, WHITE); }
    s.text('small', small, x + (w >> 1), y + 3, INK, { align: 'center' }); if (big) s.text('big', big, x + (w >> 1), y + 11, hex('#c8322c'), { align: 'center' });
  }
  /** Pulsing light over the destination, blended in dithered steps like 16-bit colour maths. */
  glow(s, cam, t, amount, ms) {
    const cx = t.x - cam.x, cy = t.y - cam.y, R = Math.round(t.r + 9), ring = (ms / 800) % 1, pulse = 0.5 + 0.5 * Math.sin(ms / 130), gold = hex('#ffe878');
    for (let y = -R - 9; y <= R + 9; y++) for (let x = -R - 9; x <= R + 9; x++) {
      const d = Math.hypot(x, y), sx = cx + x, sy = cy + y; if (sy >= VIEW_H) continue;
      let v = d < R ? (1 - d / R) * (0.7 + 0.5 * pulse) : 0;
      for (const q of [ring, (ring + 0.5) % 1]) if (Math.abs(d - q * (R + 8)) < 1.1) v = Math.max(v, 1.15 * (1 - q * 0.45));
      v = Math.floor(v * amount * 6 + BAYER[(sy & 3) * 4 + (sx & 3)] / 16) / 6;
      if (v > 0) s.blend(sx, sy, gold, Math.min(0.9, v));
    }
  }
  flag(s, cam, t, found) {
    const x = t.x - cam.x, y = t.y - cam.y - 9, c = found ? [hex('#46d05a'), hex('#1f8a3c')] : [hex('#ff5a4a'), hex('#a8202c')];
    ART.flag.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && y + j < VIEW_H) s.dot(x + i, y + j, ch === 'o' ? OUTLINE : ch === 'g' ? c[0] : c[1]); }));
  }
  /** t.tag is where the name goes, measured from the place; the map builder picks it so that names never overlap. */
  name(s, cam, t, color) { s.text('small', t.name, t.x - cam.x + t.tag[0], t.y - cam.y + t.tag[1], color, { align: 'center', outline: INK }); }

  cloudShadows(s, cam, ms) { this.eachCloud(cam, ms, (c, x, y) => { for (let j = 0; j < c.h; j += 1) for (let i = 0; i < c.w; i++) if (c.px[j * c.w + i]) this.shade(s, cam, x + i - 26, y + j + 34); }); }
  cloudTops(s, cam, ms) {
    const tone = [0, hex('#9fb4d0'), hex('#d8e4f0'), WHITE];
    this.eachCloud(cam, ms, (c, x, y) => { for (let j = 0; j < c.h; j++) { if (y + j >= VIEW_H) break; for (let i = 0; i < c.w; i++) { const v = c.px[j * c.w + i]; if (v) s.blend(x + i, y + j, tone[v], 0.55); } } });
  }
  eachCloud(cam, ms, f) {
    const PW = Math.max(760, SW + 240), PH = Math.max(520, VIEW_H + 240); // clouds wrap around well off screen
    for (const c of this.clouds) {
      const x = ((((c.x + ms * 0.006 - cam.x * 1.25) % PW) + PW) % PW) - 100, y = ((((c.y - cam.y * 1.25) % PH) + PH) % PH) - 100;
      if (x < SW + 40 && y < VIEW_H + 40) f(c.art, Math.round(x), Math.round(y));
    }
  }
  /** h: x, y, angle, spin (rotor angle), alt 0 on the ground to 1 flying, power 0..1 rotor speed. */
  helicopter(s, cam, h, fleet) {
    const { alt = 1, power = 1, spin = 0 } = h, x = Math.round(h.x) - cam.x, y = Math.round(h.y) - cam.y, c = (HS - 1) / 2, lift = Math.round(9 * alt), size = 0.72 + 0.28 * alt, R = 15 * size;
    const art = fleet[Math.round(alt * (SIZES - 1))][((Math.round((h.angle / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS], sx = Math.max(1, lift - 2), sy = lift + 1;
    const blades = (f) => { for (let b = 0; b < 4; b++) { const a = spin + (b * Math.PI) / 2, dx = Math.cos(a), dy = Math.sin(a); for (let r = 2; r < R; r++) f(Math.round(dx * r), Math.round(dy * r), r); } };
    for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) if (art[j * HS + i]) this.shade(s, cam, x + i - c + sx, y + j - c + sy);
    blades((i, j) => this.shade(s, cam, x + i + sx, y + j + sy));
    for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) { const v = art[j * HS + i]; if (v && y + j - c < VIEW_H) s.dot(x + i - c, y + j - c, v); }
    const D = (R - 0.5) ** 2, E = (R - 1.9) ** 2;
    if (power > 0.15) for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const d = i * i + j * j; if (y + j < VIEW_H && d < D) s.blend(x + i, y + j, WHITE, (d > E ? 0.3 : 0.1) * power); }
    blades((i, j, r) => { if (y + j < VIEW_H) s.blend(x + i, y + j, r > R - 3 ? hex('#ffd84a') : INK, 0.75); });
    s.rect(x - 1, y - 1, 2, 2, hex('#d3d5da'));
  }
}

export function shield(s, kind, n, x, y) {
  const w = s.width('small', n);
  if (kind === 'U') {
    const W = w + 4, l = x - (W >> 1), t = y - 4;
    s.rect(l + 1, t, W - 2, 9, INK); s.rect(l, t + 1, W, 7, INK); s.rect(l + 1, t + 1, W - 2, 7, WHITE); s.text('small', n, l + 2, t + 2, INK); return;
  }
  const add = Math.max(0, w - 5), W = 9 + add, l = x - (W >> 1), t = y - 6, col = { o: hex('#f4f4f0'), r: hex('#d8342e'), w: WHITE, b: hex('#24489c') };
  ART.interstate.forEach((row, j) => { const r = row.slice(0, 4) + row[4].repeat(add + 1) + row.slice(5); [...r].forEach((ch, i) => { if (ch !== '.') s.dot(l + i, t + j, col[ch]); }); });
  s.text('small', n, l + ((W - w + 1) >> 1), t + 4, WHITE);
}

function makeCloud(seed) {
  const w = 76, h = 40, px = new Uint8Array(w * h), rnd = (i) => { const v = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v); };
  const puffs = Array.from({ length: 9 }, (_, i) => ({ x: 14 + rnd(i) * 48, y: 13 + rnd(i + 20) * 14, r: 6 + rnd(i + 40) * 7 }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0, l = 0; for (const p of puffs) { const d = Math.hypot(x - p.x, (y - p.y) * 1.25) / p.r; if (d < 1 && 1 - d > v) { v = 1 - d; l = -((x - p.x) + (y - p.y) * 1.6) / p.r; } }
    if (v > 0) { const b = BAYER[(y & 3) * 4 + (x & 3)] / 16; px[y * w + x] = v < 0.14 && b > 0.5 ? 0 : 1 + Math.max(0, Math.min(2, Math.floor(1.2 + l * 0.9 + (b - 0.5) * 0.7))); }
  }
  return { w, h, px };
}
