// Turns the downloaded datasets into the indexed pixel-art map a pack ships with.
// Usage: node tools/build-map.mjs <pack> [--fresh] [--draft]
// A draft can be missing some or all of its stories, and goes to data/work/<pack>, so an unfinished map can't reach the game.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { decodePNG, encodePNG } from './lib/png.mjs';
import { readShapes, albers, fillMask, inRings, blur, simplify } from './lib/geo.mjs';
import { drawMap } from './lib/draw.mjs';
import { ICONS } from './lib/icons.mjs';
import { makeCard } from './lib/card.mjs';
import { FONT, textWidth } from '../src/font.js';
import { mapFrame } from '../src/projection.js';

const id = process.argv[2] ?? 'georgia', fresh = process.argv.includes('--fresh'), draft = process.argv.includes('--draft');
const pack = (await import(`./packs/${id}.mjs`)).default;
const marks = pack.landmarks.filter((l) => l.id).length, cities = Object.keys(pack.towns).length;
if (marks !== cities) throw new Error(`${id} has ${cities} cities but ${marks} landmarks. Every map needs the same number of each.`);
const guide = join('tools/packs', `${id}-guide.mjs`), stories = draft && !existsSync(guide) ? {} : (await import(`./packs/${id}-guide.mjs`)).default, story = (key) => { if (draft && !stories[key]?.[1]) return { story: 'This story is still to be written.' }; if (!stories[key]?.[1]) throw new Error(`no story for ${key} in tools/packs/${id}-guide.mjs`); return { title: stories[key][0], story: stories[key][1] }; };
const raw = join('data', 'raw', id), work = join('data', 'work', id);
mkdirSync(work, { recursive: true });
const t0 = Date.now(), log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${m}`);

// ---- Projection and frame -------------------------------------------------
const proj = albers(pack.projection), mpp = pack.metersPerPixel;
const state = readShapes(join(raw, 'cb_2023_us_state_500k'), (p) => p.STATEFP === pack.fips)[0].parts;
let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
for (const r of state) for (const p of r) {
  const [x, y] = proj.fwd(p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
const ox = x0 / mpp - pack.margin.x, oy = y0 / mpp - pack.margin.y;
const W = Math.ceil((x1 - x0) / mpp + 2 * pack.margin.x), H = Math.ceil((y1 - y0) / mpp + 2 * pack.margin.y);
const { toPx, toLL } = mapFrame({ projection: pack.projection, originX: ox, originY: oy, metersPerPixel: mpp });
log(`map is ${W} x ${H} pixels at ${mpp} m per pixel`);

// ---- Stage 1: resample land cover and elevation (cached) -------------------
export const GROUPS = ['water', 'dev1', 'dev2', 'dev3', 'dev4', 'barren', 'decid', 'pine', 'scrub', 'pasture', 'crop', 'swamp', 'marsh'];
const NLCD = { '466b9f': 0, dec5c5: 1, d99282: 2, eb0000: 3, ab0000: 4, b3ac9f: 5, '68ab5f': 6, '1c5f2c': 7, b5c58f: 13, ccb879: 8, dfdfc2: 8, dcd939: 9, ab6c28: 10, b8d9eb: 11, '6c9fb8': 12 };
const cache = join(work, `grid_${W}x${H}.bin`), N = W * H, G = GROUPS.length;
let grid;
if (!fresh && existsSync(cache)) grid = readFileSync(cache);
else {
  const lc = new Map(), unknown = new Map();
  for (const f of readdirSync(join(raw, 'nlcd'))) {
    const im = decodePNG(readFileSync(join(raw, 'nlcd', f))), out = new Uint8Array(im.w * im.h);
    const code = (r, g, b, a) => {
      if (a === 0 || r + g + b > 735 || r + g + b === 0) return 0; // offshore no-data is open ocean
      let best = 1e9, c = 7;
      for (const [k, v] of Object.entries(NLCD)) {
        const n = parseInt(k, 16), d = Math.abs((n >> 16) - r) + Math.abs(((n >> 8) & 255) - g) + Math.abs((n & 255) - b);
        if (d < best) { best = d; c = v; }
      }
      if (best > 24) unknown.set([r, g, b].join(), best); // the server's shades drift slightly from the legend
      return c;
    };
    if (im.pal) {
      const lut = Array.from({ length: im.pal.length / 3 }, (_, i) => code(im.pal[i * 3], im.pal[i * 3 + 1], im.pal[i * 3 + 2], im.trns?.[i] ?? 255));
      for (let i = 0; i < out.length; i++) out[i] = lut[im.px[i]];
    } else for (let i = 0; i < out.length; i++) out[i] = code(im.px[i * im.ch], im.px[i * im.ch + 1], im.px[i * im.ch + 2], im.ch === 4 ? im.px[i * 4 + 3] : 255);
    lc.set(f.slice(0, -4), { ...im, out });
  }
  if (unknown.size) console.warn('unrecognised land cover colours', [...unknown]);
  const el = new Map();
  for (const f of readdirSync(join(raw, 'elev'))) el.set(f.slice(2, -4), decodePNG(readFileSync(join(raw, 'elev', f))));
  log('sources decoded');
  grid = Buffer.alloc(N * G + N * 2);
  const elev = new Int16Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    for (let s = 0; s < 9; s++) {
      const [lon, lat] = toLL(x + (s % 3) / 3 + 1 / 6, y + ((s / 3) | 0) / 3 + 1 / 6);
      const a = Math.floor(lon), b = Math.floor(lat), t = lc.get(`${a}_${b}`);
      const c = t ? t.out[Math.min(t.h - 1, Math.floor((b + 1 - lat) * t.h)) * t.w + Math.floor((lon - a) * t.w)] : 0;
      if (c === 13) { grid[(s & 1 ? 6 : 7) * N + i]++; } else grid[c * N + i]++;
      if (s === 4) {
        const u = ((lon + 180) / 360) * 512, v = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 512;
        const e = el.get(`${Math.floor(u)}_${Math.floor(v)}`);
        if (e) { const q = (Math.floor((v % 1) * 256) * 256 + Math.floor((u % 1) * 256)) * e.ch; elev[i] = Math.round(e.px[q] * 256 + e.px[q + 1] + e.px[q + 2] / 256 - 32768); }
      }
    }
  }
  Buffer.from(elev.buffer).copy(grid, N * G);
  writeFileSync(cache, grid);
}
const frac = Object.fromEntries(GROUPS.map((g, i) => [g, grid.subarray(i * N, (i + 1) * N)]));
const elev = Float32Array.from(new Int16Array(grid.buffer.slice(grid.byteOffset + N * G, grid.byteOffset + N * G + N * 2)));
log('land cover and elevation ready');

// ---- Vectors ---------------------------------------------------------------
const region = state.map((r) => r.map(toPx)), mask = fillMask(region, W, H);
// The outlines leave out the smallest islands. Each one belongs to whichever state is nearest.
const others = fillMask(readShapes(join(raw, 'cb_2023_us_state_500k'), (p) => p.STATEFP !== pack.fips).flatMap((s) => s.parts).map((r) => r.map(toPx)).filter((r) => r.some(([x, y]) => x > -50 && y > -50 && x < W + 50 && y < H + 50)), W, H);
const nearest = Uint8Array.from(mask, (m, i) => (m ? 1 : others[i] ? 2 : 0)), spread = []; for (let i = 0; i < N; i++) if (nearest[i]) spread.push(i);
for (let h = 0; h < spread.length; h++) { const i = spread[h], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !nearest[j]) { nearest[j] = nearest[i]; spread.push(j); } }
const home = nearest.map((v) => (v === 1 ? 1 : 0));
const b = pack.bounds, near = (part) => part.some(([lo, la]) => lo > b.west && lo < b.east && la > b.south && la < b.north);
const roadKind = (p) => (p.RTTYP === 'I' ? 'I' : p.RTTYP === 'U' ? 'U' : p.MTFCC === 'S1100' ? 'P' : 'S');
const roads = [
  ...readShapes(join(raw, 'tl_2023_us_primaryroads')),
  ...readShapes(join(raw, `tl_2023_${pack.fips}_prisecroads`), (p) => p.MTFCC !== 'S1100' || p.RTTYP !== 'I'),
].flatMap(({ props, parts }) => parts.filter(near).map((q) => ({ name: props.FULLNAME, kind: roadKind(props), pts: q.map(toPx) })));
const rivers = readdirSync(join(raw, 'rivers')).flatMap((f) => JSON.parse(readFileSync(join(raw, 'rivers', f))).features)
  .filter((f) => f.geometry).flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)
    .map((c) => ({ name: f.properties.GNIS_NAME, order: Math.max(f.properties.StreamOrde, pack.rivers.includes(f.properties.GNIS_NAME) ? 5 : 0), pts: c.map(toPx) })));
log(`${roads.length} road lines, ${rivers.length} river lines`);

// Extra shapes such as reefs, as the share of each pixel they cover, 0 to 9.
const covers = {}, pieces = new Map();
for (const { name } of pack.shapes ?? []) for (const f of readdirSync(join(raw, name))) for (const { geometry: g, properties } of JSON.parse(readFileSync(join(raw, name, f))).features) {
  const kind = pack.look.covers[Object.values(properties)[0]]; if (!kind || !g) continue;
  if (!pieces.has(kind)) pieces.set(kind, []); pieces.get(kind).push((g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat().map((r) => r.map((p) => toPx(p).map((v) => v * 3))));
}
for (const [kind, shapes] of pieces) {
  const out = covers[kind] = new Uint8Array(N), seen = new Set(); // a pixel's nine parts each count once, even where shapes overlap
  for (const rings of shapes) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const X = Math.floor(x0), Y = Math.floor(y0), w = Math.ceil(x1) - X + 1, h = Math.ceil(y1) - Y + 1, m = fillMask(rings.map((r) => r.map(([x, y]) => [x - X, y - Y])), w, h); let any = false;
    const mark = (x, y) => { const key = y * W * 3 + x; if (x < 0 || y < 0 || x >= W * 3 || y >= H * 3 || seen.has(key)) return; seen.add(key); out[Math.floor(y / 3) * W + Math.floor(x / 3)]++; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[j * w + i]) { any = true; mark(X + i, Y + j); }
    if (!any) mark(Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)); // too small to cover a part, but still there
  }
}
if (pieces.size) log(`covers: ${Object.entries(covers).map(([k, c]) => `${k} ${c.filter((v) => v > 4).length}`).join(', ')}`);

// ---- Stage 2: draw -----------------------------------------------------------
const towns = Object.entries(pack.towns).map(([key, [name, lon, lat, size]]) => { const [x, y] = toPx([lon, lat]); return { id: key, name, x: Math.round(x), y: Math.round(y), size }; });
const art = drawMap({
  W, H, frac, elev, mask, home, roads, rivers, blur, towns,
  skylines: [...towns, ...pack.scenery.map(([lon, lat, size]) => { const [x, y] = toPx([lon, lat]); return { x: Math.round(x), y: Math.round(y), size }; })],
  landmarks: pack.landmarks.map((l) => ({ kind: l.kind, p: toPx(l.at).map(Math.round) })),
  look: pack.look, covers, solid: Uint8Array.from(mask, (m, i) => (m || others[i] ? 1 : 0)), toLL, toPx,
  pivot: (x, y) => { const [lon, lat] = toLL(x, y); return pack.pivotFields(lon, lat); },
});
log('map drawn');

// ---- Labels ------------------------------------------------------------------
const names = []; // boxes taken up by place names
/** Greedily picks well-spaced points that sit inside the region. */
function spaced(pts, gap, avoid = [], clear = 0, clearX = clear) {
  const out = [];
  for (const [x, y] of pts.filter(([x, y]) => !names.some((n) => hits(n, [x - 9, y - 7, x + 9, y + 7])))) { // never under a place name
    const X = Math.round(x), Y = Math.round(y);
    if (X < 0 || Y < 0 || X >= W || Y >= H || !mask[Y * W + X]) continue;
    if (out.some((o) => Math.hypot(o[0] - X, o[1] - Y) < gap) || avoid.some((o) => Math.hypot((o[0] - X) / clearX, (o[1] - Y) / clear) < 1)) continue;
    out.push([X, Y]);
  }
  return out;
}
const group = (list, key) => { const m = new Map(); for (const l of list) { const k = key(l); if (k) m.set(k, (m.get(k) ?? []).concat(l.pts)); } return m; };
const sights = Object.fromEntries(pack.landmarks.filter((l) => l.id).map((l) => { if (!ICONS[l.kind]) throw new Error(`no icon for ${l.kind}`); const [x, y] = toPx(l.at).map(Math.round); return [l.id, { name: l.name, x, y, r: 18, lon: l.at[0], lat: l.at[1] }]; }));
const townPts = [...towns, ...Object.values(sights)].map((t) => [t.x, t.y]), shields = [], water = [];
for (const [text, lon, lat] of pack.waterLabels) { const [x, y] = toPx([lon, lat]); water.push({ text, x: Math.round(x), y: Math.round(y) }); }
for (const [, lon, lat, text] of pack.look?.sights ?? []) if (text) { const [x, y] = toPx([lon, lat]); water.push({ text, x: Math.round(x), y: Math.round(y) + 11 }); }
const fixed = water.map((w) => [w.x, w.y]);

// Where each place's name goes: just below it, or the nearest spot that is clear of other names and icons.
const nameBox = (text, x, y) => { const w = textWidth(FONT.small, text), l = x - (w >> 1); return [l - 2, y - 2, l + w + 2, y + 7]; };
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const iconBox = (l) => { const rows = ICONS[l.kind].trim().split('\n'), w = Math.max(...rows.map((r) => r.length)) >> 1, h = rows.length >> 1; return [-w, -h, w, h]; };
const spots = [
  ...towns.map((t) => ({ t, below: 5, body: [-7, -7, 7, 4] })),
  ...pack.landmarks.filter((l) => l.id).map((l) => ({ t: sights[l.id], below: 12, body: iconBox(l) })),
].map((s) => ({ ...s, box: [s.t.x + s.body[0], s.t.y + s.body[1], s.t.x + s.body[2], s.t.y + s.body[3]] }));
const taken = water.map((w) => nameBox(w.text, w.x, w.y - 2));
for (const s of spots) {
  const tries = []; for (const dy of [s.below, s.below + 7, s.body[1] - 8, s.body[1] - 15]) for (let dx = -48; dx <= 48; dx += 4) tries.push([dx, dy]);
  const cost = ([dx, dy]) => { const b = nameBox(s.t.name, s.t.x + dx, s.t.y + dy); return Math.abs(dx) + Math.abs(dy - s.below) + 1000 * taken.filter((q) => hits(b, q)).length + 60 * spots.filter((q) => q !== s && hits(b, q.box)).length; };
  s.t.tag = tries.reduce((a, c) => (cost(c) < cost(a) ? c : a)); taken.push(nameBox(s.t.name, s.t.x + s.t.tag[0], s.t.y + s.t.tag[1]));
  if (cost(s.t.tag) >= 2000) console.warn(`no clear spot for the name ${s.t.name}`); // counts itself once
}
names.push(...taken.slice(water.length));
const num = (l, re) => l.name.match(re)?.[1];
for (const [n, pts] of group(roads.filter((r) => r.kind === 'I'), (l) => num(l, /^I-\s*(\d+)$/)))
  for (const [x, y] of spaced(pts, n.length > 2 ? 110 : 150, [...townPts, ...fixed, ...shields.map((s) => [s.x, s.y])], 24)) shields.push({ kind: 'I', n, x, y });
for (const [n, pts] of group(roads.filter((r) => r.kind === 'U'), (l) => num(l, /^US Hwy (\d+)$/)))
  for (const [x, y] of spaced(pts, 230, [...townPts, ...fixed, ...shields.map((s) => [s.x, s.y])], 30)) shields.push({ kind: 'U', n, x, y });
for (const name of pack.rivers) {
  const pts = rivers.filter((r) => r.name === name && r.order >= 5).flatMap((r) => r.pts);
  const at = spaced(pts, 170, [...townPts, ...water.map((w) => [w.x, w.y]), ...shields.map((s) => [s.x, s.y])], 18, 52);
  if (!at.length) console.warn(`no label spot for ${name}`);
  for (const [x, y] of at) water.push({ text: name.toUpperCase().replace('SAINT', 'ST').replace(/ RIVER$/, ' R.'), x, y });
}

// ---- Latitude and longitude lines, sampled every GRID_STEP pixels ----------------
const GRID_STEP = 64, grid2 = [];
const solve = (f, want, lo, hi) => { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < want) lo = m; else hi = m; } return Math.round(((lo + hi) / 2) * 10) / 10; };
const range = (a, b) => Array.from({ length: Math.floor(b * 2) - Math.ceil(a * 2) + 1 }, (_, i) => (Math.ceil(a * 2) + i) / 2);
const corners = [toLL(0, 0), toLL(W, 0), toLL(0, H), toLL(W, H)];
for (const v of range(Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[1])))) grid2.push({ lat: v, at: Array.from({ length: Math.ceil(W / GRID_STEP) + 1 }, (_, i) => solve((y) => -toLL(i * GRID_STEP, y)[1], -v, -400, H + 400)) });
for (const v of range(Math.min(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[0])))) grid2.push({ lon: v, at: Array.from({ length: Math.ceil(H / GRID_STEP) + 1 }, (_, i) => solve((x) => toLL(x, i * GRID_STEP)[0], v, -400, W + 400)) });

// ---- Check towns against the Census place outlines ------------------------------
const places = readShapes(join(raw, `cb_2023_${pack.fips}_place_500k`));
for (const [key, [name, lon, lat]] of Object.entries(pack.towns)) {
  const hit = places.filter((p) => inRings(p.parts, lon, lat)).map((p) => p.props.NAME);
  if (!hit.some((h) => h.toUpperCase().replace(/[^A-Z]/g, '').startsWith(name.replace(/[^A-Z]/g, '')))) console.warn(`CHECK ${key}: point falls in ${hit.join('/') || 'no place'}`);
}

// ---- Write the pack ----------------------------------------------------------------
const r1 = (v) => Math.round(v * 10) / 10;
const outline = region.map((r) => simplify(r, 0.8).map((p) => p.map(r1))).filter((r) => r.length > 4);
const lanes = roads.filter((r) => r.kind === 'I').map((r) => simplify(r.pts, 0.6).map((p) => p.map(r1)))
  .filter((p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L > 40 && p.some(([x, y]) => x > 0 && y > 0 && x < W && y < H); });
const sets = [];
for (const s of pack.sets) sets.push({ id: s.id, name: s.name, blurb: s.blurb, time: s.time, passenger: s.passenger, targets: [...(sets.find((q) => q.id === s.extends)?.targets ?? []), ...s.cities] });
const [sx, sy] = toPx(pack.start).map(Math.round);
const out = draft ? work : 'packs';
const built = {
  id, name: pack.name, regionNoun: pack.regionNoun, width: W, height: H, start: { x: sx, y: sy }, metersPerPixel: mpp,
  projection: pack.projection, originX: ox, originY: oy, landmarks: Object.fromEntries(Object.entries(sights).map(([key, l]) => [key, { ...l, ...story(key) }])), grid: { step: GRID_STEP, lines: grid2 },
  neon: pack.look?.neon, shallows: art.shallows, palette: art.palette, cycles: art.cycles, terrain: art.terrain, overview: art.overviewInfo,
  targets: Object.fromEntries(towns.map((t) => [t.id, { name: t.name, x: t.x, y: t.y, r: 14 + t.size * 1.6, tag: t.tag, lon: pack.towns[t.id][1], lat: pack.towns[t.id][2], ...story(t.id) }])),
  sets, shields, water, outline, lanes,
};
writeFileSync(join(out, `${id}.json`), JSON.stringify(built));
writeFileSync(join(out, `${id}-card.json`), JSON.stringify(makeCard(built, art.map, pack.card)));
writeFileSync(join(out, `${id}.bin`), deflateRawSync(Buffer.concat([art.map, art.overview]), { level: 9 }));
const rgb = (idx, w, h) => { const o = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) { const c = art.palette[idx[i] & 127], d = idx[i] & 128 ? 0.72 : 1; for (let k = 0; k < 3; k++) o[i * 3 + k] = c[k] * d; } return encodePNG(w, h, o); };
writeFileSync(join(work, 'map.png'), rgb(art.map, W, H));
writeFileSync(join(work, 'overview.png'), rgb(art.overview, art.overviewInfo.w, art.overviewInfo.h));
log(`${shields.length} shields, ${water.length} water labels, ${outline.length} outline rings, ${lanes.length} traffic lanes, ${art.palette.length} colours`);
