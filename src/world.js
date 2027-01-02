// Loads a map pack and draws the scrolling map plus everything that lives on it.
import { SW, SH, VIEW_H, SAFE, TOUCH, rgb, hex, mix } from './screen.js';
import { latText, lonText } from './projection.js';
import { ART, OUTLINE, PERSON, PEOPLE } from './sprites.js';
import { HEADINGS, HS, SIZES } from './copters.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const INK = hex('#141a30'), WHITE = hex('#ffffff'), LABEL = hex('#a8e4f8'), DEEP = hex('#12305c'), HEAD = hex('#fff6d0'), TAIL = hex('#ff3a2a');
/** Palette entries that give off light: first, last, how much, and which kind of bulb is on them. */
const LAMPS = [[46, 53, 0.7, 2], [54, 55, 1.6, 0], [56, 65, 3, 1], [69, 69, 6, 1], [80, 81, 1.1, 3], [83, 83, 0.35, 0], [87, 92, 2.2, 0]];
/** For each kind (offices, homes, highways): the first number to switch on, and how many pixels in a thousand have one. */
const BULBS = [null, [1, 480], [60, 380], [90, 330]], SPARKS = [[255, 192, 88], [255, 224, 144], [255, 160, 56], [255, 240, 192]];
const CARS = ['#c8322c', '#2c4c9c', '#2a2a34', '#7a3a8c', '#ffffff'].map(hex);

/** Downloads a map, still packed up. */
export async function fetchPack(id) {
  const embedded = globalThis.MAP_PACKS?.[id]; // the single-file build carries its packs inside the page
  if (embedded) return { info: embedded.info, bytes: Uint8Array.from(atob(embedded.bin), (c) => c.charCodeAt(0)) };
  const [a, b] = await Promise.all([fetch(`packs/${id}.json`), fetch(`packs/${id}.bin`)]);
  if (!a.ok || !b.ok) throw new Error(`could not load map pack "${id}"`);
  return { info: await a.json(), bytes: new Uint8Array(await b.arrayBuffer()) };
}
/** Unpacks a downloaded map. This is the part that takes a lot of memory. */
export async function openPack({ info, bytes }) {
  const raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const n = info.width * info.height;
  return { ...info, map: raw.subarray(0, n), overviewMap: raw.subarray(n) };
}

export class World {
  constructor(pack) {
    this.pack = pack; this.pal = new Uint32Array(2048); this.dark = new Uint32Array(2048); this.clear = new Uint32Array(256); this.key = '';
    this.lanes = pack.lanes.map((p) => {
      const at = [0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      p.forEach(([x, y], i) => { if (i) at.push(at[i - 1] + Math.hypot(x - p[i - 1][0], y - p[i - 1][1])); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      return { p, at, len: at.at(-1), x0, y0, x1, y1 };
    });
    this.places = [...Object.entries(pack.targets).map(([id, p]) => ({ id, ...p })), ...Object.entries(pack.landmarks).map(([id, p]) => ({ id, ...p, landmark: true }))];
    this.cars = Array.from({ length: 46 }, (_, i) => ({ lane: null, rank: (i + 0.5) / 46 })); // low ranks drive anywhere, high ranks only in town
    this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: (i * 197) % 760, y: ((i * 131) % 520), art: makeCloud(i) }));
    this.lightCities(); this.palette(0, 0);
  }
  /** For states with neon: how much of it there is on each part of the map. Strong by the water in the biggest cities, a touch along other beaches. */
  neonMap(w, h) {
    const { map, width: W, neon, shallows, targets } = this.pack, s = new Float32Array(w * h); if (!neon) return null;
    for (let i = 0; i < map.length; i += 3) if (map[i] >= shallows[0] && map[i] <= shallows[1]) s[((i / W | 0) >> 2) * w + (i % W >> 2)] = 1;
    const beach = soften(s, w, h, 5), big = Object.values(targets).filter((t) => t.r >= 20);
    return beach.map((v, i) => { if (!v) return 0; const x = (i % w) * 4, y = ((i / w) | 0) * 4, d = Math.min(...big.map((t) => Math.hypot(t.x - x, t.y - y))); return 0.1 + 0.5 * Math.max(0, Math.min(1, (95 - d) / 55)); });
  }
  /**
   * Where city light falls, worked out once from the map itself. glowMap: how bright each pixel is lit, 0 to 255.
   * bulbMap: 0 for none, otherwise a lamp or window, where low numbers switch on first in the evening.
   */
  lightCities() {
    const { map, width: W, height: H } = this.pack, w = Math.ceil(W / 4) + 1, h = Math.ceil(H / 4) + 1, give = new Float32Array(128), kind = new Uint8Array(128), src = new Float32Array(w * h);
    for (const [from, to, light, k] of LAMPS) for (let i = from; i <= to; i++) { give[i] = light / 16; kind[i] = k; }
    const bulbMap = this.bulbMap = new Uint8Array(W * H), glowMap = this.glowMap = new Uint8Array(W * H);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const c = map[i] & 127; if (!give[c]) continue; src[(y >> 2) * w + (x >> 2)] += give[c]; const k = kind[c]; if (!k) continue;
      const [first, share] = BULBS[k], n = Math.imul(x * 73856093 ^ y * 19349663, 1540483477) >>> 0, z = (n >>> 8) % 1000; if (z < share) bulbMap[i] = first + Math.floor((z / share) * (255 - first));
    }
    const neon = this.neonMap(w, h); // the low two bits of a bulb choose its colour: 0 and 1 are neon, 2 and 3 are warm
    if (neon) for (let i = 0; i < bulbMap.length; i++) if (bulbMap[i]) { const n = Math.imul(i, 2654435761) >>> 0; bulbMap[i] = Math.max(4, bulbMap[i] & 252) | ((n >>> 8 & 255) / 256 < neon[((i / W | 0) >> 2) * w + (i % W >> 2)] ? 0 : 2) | (n >>> 20 & 1); }
    const near = soften(src, w, h, 1), wide = soften(src, w, h, 5), at = new Float32Array(w * h); for (let i = 0; i < at.length; i++) at[i] = Math.min(255, near[i] * 87 + wide[i] * 107);
    for (let y = 0, i = 0; y < H; y++) {
      const v = Math.max(0, y / 4 - 0.375), j = v | 0, f = v - j; // smooth between the coarse points
      for (let x = 0; x < W; x++, i++) { const u = Math.max(0, x / 4 - 0.375), q = u | 0, g = u - q, a = j * w + q; glowMap[i] = (at[a] * (1 - g) + at[a + 1] * g) * (1 - f) + (at[a + w] * (1 - g) + at[a + w + 1] * g) * f; }
    }
  }
  /** Rebuilds the display colours, 256 for each of 8 strengths of city light: water cycling, the time of day, dimmed neighbours, and the fade to grey. */
  palette(ms, grey, light = null) {
    const { palette: base, cycles } = this.pack, steps = cycles.map((c) => Math.floor(ms / c.ms) % c.len), g = Math.round(grey * 16) / 16, L = light && light.key !== 'day' ? light : null, key = `${steps}|${g}|${L?.key}`;
    this.light = L; this.night = Boolean(L?.glow); this.spread = Math.round((L?.glow ?? 0) * 256); this.on = Math.round((L?.bulbs ?? 0) * 255); this.wink = Math.floor(ms / 90) & 31;
    if (key === this.key) return; this.key = key;
    const src = base.slice(), tone = [0, 0, 0], N = 1 - g * 0.12;
    cycles.forEach((c, n) => { for (let i = 0; i < c.len; i++) src[c.start + i] = base[c.start + ((i + c.len - steps[n]) % c.len)]; });
    const put = (list, i, k) => { list[i] = rgb(...tone.map((v) => Math.max(0, Math.min(255, Math.round(v * k))))); };
    for (let lv = 0; lv < (L ? 8 : 1); lv++) src.forEach(([r, gr, b], i) => {
      const l = r * 0.3 + gr * 0.59 + b * 0.11;
      for (const out of [0, 1]) {
        const s = Math.max(g, out * 0.35), k = (out ? 0.7 : 1) * N, at = lv * 256 + i + out * 128; let m = 0;
        for (let q = 0; q < 3; q++) { const v = q ? (q === 1 ? gr : b) : r, c = v + (l - v) * s; tone[q] = c * k; if (L) { const d = c + (l - c) * L.sat, dim = d * L.base[q] + L.add[q]; tone[q] = Math.min(255, dim + (d * L.lit[q] + L.warm[q] - dim) * (lv / 7)) * k; } m += tone[q] * (q === 1 ? 0.59 : q ? 0.11 : 0.3); }
        if (L && g) for (let q = 0; q < 3; q++) tone[q] += (m - tone[q]) * g;
        put(this.pal, at, 1); this.dark[at] = rgb(...tone.map((v, q) => Math.max(0, Math.min(255, Math.round(v * (q === 2 ? 0.62 : 0.5))))));
        if (!lv) { for (let q = 0; q < 3; q++) { const v = q ? (q === 1 ? gr : b) : r; tone[q] = (v + (l - v) * s) * k; } put(this.clear, i + out * 128, 1); }
      }
    });
    this.sparks = [0.92, 0.55].flatMap((k) => (this.pack.neon?.map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16))) ?? SPARKS).map((c) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return rgb(...c.map((v) => Math.round((v + (l - v) * g) * k))); }));
    this.clouding = L ? [0, 3, 6].map((i) => rgb(...L.cloud.slice(i, i + 3).map(Math.round))) : null;
  }
  /** Camera position (top-left, whole pixels) that centres a point, kept on the map. */
  camera(x, y) {
    const { width, height } = this.pack;
    return { x: Math.round(Math.max(0, Math.min(width - SW, x - SW / 2))), y: Math.round(Math.max(0, Math.min(height - VIEW_H, y - VIEW_H / 2))) };
  }
  ground(s, cam, h = VIEW_H) {
    const { map, width } = this.pack, { px } = s, { pal, glowMap, bulbMap, sparks, spread, on, wink } = this;
    if (!this.night) { for (let y = 0, o = 0; y < h; y++) { let i = (cam.y + y) * width + cam.x; for (let x = 0; x < SW; x++) px[o++] = pal[map[i++]]; } return; }
    for (let y = 0, o = 0; y < h; y++) {
      let i = (cam.y + y) * width + cam.x; const row = ((cam.y + y) & 3) * 4;
      for (let x = 0; x < SW; x++, i++) {
        const v = map[i], b = bulbMap[i]; if (b && b <= on && (b & 31) !== wink) { px[o++] = sparks[(b & 3) + (v >> 7) * 4]; continue; }
        const lv = (((glowMap[i] * spread) >> 8) * 7 + BAYER[row + ((cam.x + x) & 3)] * 16) >> 8; px[o++] = pal[(lv > 7 ? 7 : lv) * 256 + v];
      }
    }
  }
  /** Darkens a map pixel, for shadows. Doing it twice changes nothing. Lamps shine through. */
  shade(s, cam, x, y) {
    if (x < 0 || y < 0 || x >= SW || y >= VIEW_H) return; const X = cam.x + x, Y = cam.y + y, i = Y * this.pack.width + X, v = this.pack.map[i]; let lv = 0;
    if (this.night) { const b = this.bulbMap[i]; if (b && b <= this.on) return; lv = Math.min(7, (((this.glowMap[i] * this.spread) >> 8) * 7 + BAYER[(Y & 3) * 4 + (X & 3)] * 16) >> 8); }
    if (this.light?.goggles) s.blend(x, y, INK, 0.4); else s.px[y * SW + x] = this.dark[lv * 256 + v];
  }
  /** The searchlight shows the map in its daytime colours. Visitors point theirs straight down. */
  beam(s, cam, h) {
    const power = this.light?.beam ?? 0; if (power < 0.05) return;
    const { map, width } = this.pack, { alt = 1 } = h, down = h.craft.machine.ufo, far = down ? 0 : 14 + 34 * alt, R = (down ? 24 : 17) + 10 * alt, dx = Math.sin(h.angle), dy = -Math.cos(h.angle), hx = Math.round(h.x) - cam.x, hy = Math.round(h.y) - cam.y, tint = down ? hex(h.craft.paint.colors[2]) : hex('#fff4d0'), n = Math.ceil(far + R + 4);
    for (let y = Math.max(0, hy - n); y <= Math.min(VIEW_H - 1, hy + n); y++) for (let x = Math.max(0, hx - n); x <= Math.min(SW - 1, hx + n); x++) {
      const i = x - hx, j = y - hy, e = Math.hypot(i - dx * far, j - dy * far) / R; let t = e < 1.15 ? Math.min(1, (1.15 - e) * 2.6) : 0;
      if (!down && t < 0.34) { const f = i * dx + j * dy, w = 3 + ((R * 0.92 - 3) * f) / far - Math.abs(j * dx - i * dy); if (f > 9 && f < far && w > 0) t = Math.max(t, 0.34 * Math.min(1, w / 3)); }
      const X = cam.x + x, Y = cam.y + y; t = Math.floor(t * 6 + (BAYER[(Y & 3) * 4 + (X & 3)] + 0.5) / 16) / 6; if (t > 0) s.blend(x, y, mix(this.clear[map[Y * width + X]], tint, down ? 0.3 : 0.1), Math.min(1, t * power));
    }
  }
  /** How many of the cars are out here, 0 to 1. Cities stay busy, country roads are quiet, and nearly empty late at night. */
  busy(x, y) {
    const g = this.glowMap[Math.floor(y) * this.pack.width + Math.floor(x)] ?? 0, town = Math.max(0, Math.min(1, (g - 45) / 130)), late = Math.min(1, (this.light?.glow ?? 0) / 1.35);
    return town * (1 - late * 0.25) + (1 - town) * (0.24 - late * 0.19);
  }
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
      const seen = Math.min(1, (this.busy(x + cam.x, y + cam.y) - c.rank) * 12); if (seen <= 0) continue; // fades as it leaves town
      if (!(this.light?.glow > 0.4)) { if (seen === 1) s.px[y * SW + x] = c.color; else s.blend(x, y, c.color, seen); continue; }
      const [ax, ay] = p[c.k], [bx, by] = p[c.k + 1], q = (Math.hypot(bx - ax, by - ay) || 1) * Math.sign(c.v), ux = (bx - ax) / q, uy = (by - ay) / q, lamp = (d, ink, t) => { const Y = Math.round(y + uy * d); if (Y < VIEW_H) s.blend(Math.round(x + ux * d), Y, ink, t * seen); };
      lamp(0, HEAD, 1); lamp(1, HEAD, 0.6); lamp(2, HEAD, 0.35); lamp(-1, TAIL, 0.9);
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
    const tone = this.clouding ? [0, ...this.clouding] : [0, hex('#9fb4d0'), hex('#d8e4f0'), WHITE], veil = this.light?.veil ?? 0.55;
    this.eachCloud(cam, ms, (c, x, y) => { for (let j = 0; j < c.h; j++) { if (y + j >= VIEW_H) break; for (let i = 0; i < c.w; i++) { const v = c.px[j * c.w + i]; if (v) s.blend(x + i, y + j, tone[v], veil); } } });
  }
  eachCloud(cam, ms, f) {
    const PW = Math.max(760, SW + 240), PH = Math.max(520, VIEW_H + 240); // clouds wrap around well off screen
    for (const c of this.clouds) {
      const x = ((((c.x + ms * 0.006 - cam.x * 1.25) % PW) + PW) % PW) - 100, y = ((((c.y - cam.y * 1.25) % PH) + PH) % PH) - 100;
      if (x < SW + 40 && y < VIEW_H + 40) f(c.art, Math.round(x), Math.round(y));
    }
  }
  /** h: x, y, angle, spin (rotor angle), alt 0 on the ground to 1 flying, power 0..1 rotor speed, craft: what to draw. */
  helicopter(s, cam, h, ms = 0) {
    const { alt = 1, power = 1, spin = 0, craft: c } = h, m = c.machine, r = m.rotor, u = m.ufo, bob = u ? alt * power : 0; // visitors never hold quite still
    const x = Math.round(h.x + bob * 1.8 * Math.sin(ms / 230)) - cam.x, y = Math.round(h.y + bob * 1.4 * Math.sin(ms / 170 + 1)) - cam.y, mid = (HS - 1) / 2, lift = Math.round(9 * alt), size = 0.72 + 0.28 * alt, sx = Math.max(1, lift - 2), sy = lift + 1;
    const angle = m.id === 'saucer' ? 0 : h.angle + bob * 0.1 * Math.sin(ms / 310), art = c.frame(Math.round(alt * (SIZES - 1)), ((Math.round((angle / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS), co = Math.cos(angle), si = Math.sin(angle);
    const at = (px, py) => [x + Math.round((px * co - py * si) * size), y + Math.round((px * si + py * co) * size)], dot = (i, j, col) => { if (j < VIEW_H) s.dot(i, j, col); }, blend = (i, j, col, t) => { if (j < VIEW_H) s.blend(i, j, col, t); };
    const blades = (cx, cy, R, n, turn, w, f) => { for (let b = 0; b < n; b++) { const a = turn + (b * Math.PI * 2) / n, dx = Math.cos(a), dy = Math.sin(a); for (let q = 2; q < R; q++) for (let e = 0; e < (w > 1.4 ? 2 : 1); e++) f(Math.round(cx + dx * q - dy * e), Math.round(cy + dy * q + dx * e), q > R - 3); } };
    const each = (f) => { if (r.n) { blades(0, 0, r.R * size, r.n, spin, r.w, f); if (r.twin) blades(0, 0, (r.R - 2) * size, r.n, 0.5 - spin, r.w, f); } for (const [fx, fy, R] of r.fans ?? []) blades((fx * co - fy * si) * size, (fx * si + fy * co) * size, (R - 0.5) * size, 4, fx > 0 ? spin : -spin, 1, f); };
    for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) if (art[j * HS + i]) this.shade(s, cam, x + i - mid + sx, y + j - mid + sy);
    if (r.n) each((i, j) => this.shade(s, cam, x + i + sx, y + j + sy));
    for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) { const v = art[j * HS + i]; if (v) dot(x + i - mid, y + j - mid, v); }
    if (m.lamp && ms % 1100 < 130) { const [i, j] = at(...m.lamp[0]); dot(i, j, hex('#ff4a3a')); blend(i + 1, j, hex('#ff4a3a'), 0.5); blend(i - 1, j, hex('#ff4a3a'), 0.5); blend(i, j + 1, hex('#ff4a3a'), 0.5); blend(i, j - 1, hex('#ff4a3a'), 0.5); if (this.light?.beam) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const d = Math.hypot(a, b); if (d > 1 && d < 4.4) blend(i + a, j + b, hex('#ff4a3a'), 0.4 * (1 - d / 4.4)); } }
    if (u) { this.visitor(s, h, ms, x, y, at, dot, blend, size, bob); return; }
    const tip = r.glow ? hex(c.paint.colors[2]) : hex('#ffd84a');
    if (r.n && power > 0.15) { const R = r.R * size, D = (R - 0.5) ** 2, E = (R - 1.9) ** 2, n = Math.ceil(R); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = i * i + j * j; if (d < D) blend(x + i, y + j, WHITE, (d > E ? 0.3 : 0.1) * power); } }
    each((i, j, end) => blend(x + i, y + j, end ? tip : INK, 0.75));
    if (r.bar) for (const k of [-1, 1]) for (let q = 1; q <= r.bar; q++) blend(x + Math.round(-Math.sin(spin) * q * k), y + Math.round(Math.cos(spin) * q * k), q > r.bar - 2 ? WHITE : INK, 0.9);
    if (r.n) s.rect(x - 1, y - 1, 2, 2, hex('#d3d5da'));
  }
  /** Lights of the machines that did not come from here. */
  visitor(s, h, ms, x, y, at, dot, blend, size, on) {
    const u = h.craft.machine.ufo, accent = hex(h.craft.paint.colors[2]), dim = hex('#3a3c50'), lit = on > 0.2;
    if (u.lights) {
      for (let i = 0; i < u.lights; i++) { const a = (i / u.lights) * Math.PI * 2 + ms / 2600, px = x + Math.round(Math.cos(a) * u.R * size), py = y + Math.round(Math.sin(a) * u.R * size); dot(px, py, lit ? rainbow(ms / 900 + i / u.lights) : dim); if (lit && (i + Math.floor(ms / 110)) % u.lights < 2) for (const [q, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blend(px + q, py + w, WHITE, 0.6); }
      const lean = [h.vx / 90 + Math.sin(ms / 230) * 0.9 * on, h.vy / 90 + Math.cos(ms / 270) * 0.9 * on], R = u.dome * size, col = lit ? mix(rainbow(ms / 2400), accent, 0.45) : accent; // the dome tips as it wobbles
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j) / R; if (d <= 1) { const g = (i + j) / R; dot(x + Math.round(lean[0]) + i, y + Math.round(lean[1]) + j, g < -0.75 ? WHITE : g < 0.1 ? mix(col, WHITE, 0.45) : g < 0.8 ? col : mix(col, INK, 0.35)); } }
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(ms / 420), lamp = (px, py, R, c, t) => { const n = Math.ceil(R) + 3; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const d = Math.hypot(i, j); if (d <= R) dot(px + i, py + j, d < R * 0.55 ? mix(c, WHITE, 0.75) : c); else if (d < R + 3) blend(px + i, py + j, c, t * (1 - (d - R) / 3)); } };
    u.corners.forEach((p, i) => { const [a, b] = at(...p); if (lit) lamp(a, b, 1.5, accent, 0.35 + 0.3 * Math.sin(ms / 420 + i * 2.1)); else dot(a, b, dim); });
    const [a, b] = at(0, 1.4); if (lit) lamp(a, b, u.core * size * (0.85 + 0.15 * pulse), mix(accent, hex('#ff7a3a'), 0.35 * pulse), 0.3 + 0.4 * pulse); else dot(a, b, dim);
  }
  /** Something came down here: a scorched furrow, a tilted saucer half in the dirt, smoke, and a light that is still on. */
  wreck(s, cam, site, ms, c) {
    const x = Math.round(site.x) - cam.x, y = Math.round(site.y) - cam.y; if (x < -60 || y < -60 || x > SW + 60 || y > VIEW_H + 60) return;
    const soil = hex('#6b4028'), burnt = hex('#2e1c18'), put = (i, j, v) => { if (j < VIEW_H) s.dot(i, j, v); }, noise = (i, j) => ((i * 73 + j * 151) ^ (i * j)) & 7;
    for (let q = 4; q < 46; q++) { const w = 7 - q * 0.12, cx = x + q * 0.88, cy = y - q * 0.47; for (let e = -Math.ceil(w); e <= w; e++) { const i = Math.round(cx + e * 0.47), j = Math.round(cy + e * 0.88), n = noise(i, j); if (Math.abs(e) > w - 1.6 ? n < 4 : n < 7) put(i, j, Math.abs(e) > w - 2 ? soil : n < 3 ? soil : burnt); } }
    const art = c.frame(2, 0), mid = (HS - 1) / 2;
    for (let j = 0; j < HS; j++) for (let i = 0; i < HS; i++) { const v = art[j * HS + i], a = i - mid, b = j - mid, bury = a * 0.88 - b * 0.47 + noise(i, j) * 0.35; if (!v) continue; const Y = y + Math.round(b * 0.82); if (bury < -8.6) put(x + a, Y, bury < -10.6 ? burnt : soil); else put(x + a, Y, v); }
    const g = 0.5 + 0.5 * Math.sin(ms / 260), on = Math.sin(ms / 1700) > -0.75 || ms % 190 < 90; if (on) for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d < 8 && y + j < VIEW_H) s.blend(x + i, y + j, hex('#7cff9a'), (1 - d / 8) * (0.3 + 0.4 * g)); }
    for (let k = 0; k < 6; k++) { const t = (ms / 2600 + k / 6) % 1, R = 1.5 + t * 4, cx = x - 5 + t * 15 + Math.sin(k * 2 + t * 5) * 2, cy = y - 4 - t * 26; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.hypot(i, j) < R && Math.round(cy) + j < VIEW_H) s.blend(Math.round(cx) + i, Math.round(cy) + j, hex('#4a4a58'), 0.42 * (1 - t)); }
  }
}
/** A colour going round the wheel; t from 0 to 1 is one lap. */
const rainbow = (t) => { const f = (o) => Math.round(150 + 105 * Math.cos((t + o) * Math.PI * 2)); return rgb(f(0), f(0.667), f(0.333)); };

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

/** Blurs a grid of numbers, twice over. */
function soften(a, w, h, R) {
  for (let pass = 0; pass < 2; pass++) for (const [step, len, line, lines] of [[1, w, w, h], [w, h, 1, w]]) {
    const out = new Float32Array(a.length);
    for (let n = 0; n < lines; n++) { let sum = 0; for (let i = -R; i < len; i++) { if (i + R < len) sum += a[n * line + (i + R) * step]; if (i > R) sum -= a[n * line + (i - R - 1) * step]; if (i >= 0) out[n * line + i * step] = sum / (2 * R + 1); } }
    a = out;
  }
  return a;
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
