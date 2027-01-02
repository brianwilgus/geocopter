// The state picker: a rack of "Greetings from" postcards, with the real map showing through the letters.
import { SW, SH, SAFE, TOUCH, TALL, hex, rgb, mix, inside } from './screen.js';
import { FONT } from './font.js';
import { OUTLINE } from './sprites.js';

const LETTER_W = 28, LETTER_H = 49, STAMP_W = 27, STAMP_H = 25; // the sizes tools/lib/card.mjs cuts
const PAPER = hex('#fbf4dc'), DUSK = hex('#0e1226'), SHADE = hex('#0a0c18'), PAD = 8; // PAD: room around a card for its shadow
const BLANK_CARD = { scene: 'hills', sky: ['#1c2448', '#2c3464', '#4c5684'], ink: '#2c3870', letters: [] }; // until a card arrives, or if it can't
const DOTS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A dithered step between colours, the 16-bit way. f: 0..1 */
function dither(colors, f, x, y) { const q = Math.max(0, Math.min(colors.length - 1.001, f * (colors.length - 1))), i = Math.floor(q); return colors[q - i > (DOTS[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? i + 1 : i]; }
const unpack = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function loadCard(id) {
  let raw = globalThis.MAP_PACKS?.[id]?.card;
  if (!raw) { const r = await fetch(`packs/${id}-card.json`); if (!r.ok) throw new Error(`no postcard for "${id}"`); raw = await r.json(); }
  return { ...raw, palette: raw.palette.map((c) => rgb(...c)), letters: raw.letters.map(unpack), stamp: unpack(raw.stamp) };
}

/** Backgrounds a card can have. Each paints w by h pixels through put(x, y, color). */
const SCENES = {
  beach(w, h, sky, put) {
    const sea = ['#2a5aa8', '#2a8cc4', '#3cc4d0', '#8cecd8'].map(hex), sun = ['#fff4b0', '#ffd060', '#ff8a58'].map(hex), [foam, sand, grain, glint, palm] = ['#ffffff', '#f8dca0', '#e0b878', '#ffd68c', '#20184a'].map(hex);
    const line = Math.round(h * 0.7), sx = w / 2, sy = Math.round(h * 0.36), R = Math.round(h * 0.27);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let c = dither(sky, y / line, x, y); if (y < line && Math.hypot(x - sx, y - sy) < R) c = dither(sun, (y - sy + R) / (2 * R), x, y);
      if (y >= line) {
        const f = (y - line) / (h - line), shore = h - 7 - Math.round(3 * Math.sin(x / 23) + 2 * Math.sin(x / 9)); c = dither(sea, f * 1.25, x, y);
        if (Math.abs(x - sx) < R * (0.9 - f * 0.3) && ((x * 3 + y * 7) % 11 < 4 || (y % 3 === 0 && (x + y * 5) % 7 < 4))) c = glint;
        if (y >= shore - 1) c = y < shore ? foam : (x * 7 + y * 13) % 17 ? sand : grain;
      }
      put(x, y, c);
    }
    for (const [px, tall, lean] of w > 230 ? [[5, 0.69, 9], [20, 0.23, -4], [w - 3, 0.63, -9], [w - 20, 0.2, 4]] : [[11, 0.56, 6], [25, 0.38, -5], [w - 13, 0.58, -7], [w - 29, 0.4, 6]]) {
      const top = Math.round(tall * h); let tx = px; const ty = h - 5 - top;
      for (let q = 0; q <= top; q++) { tx = px + lean * (q / top) ** 2; for (const i of [0, 1]) put(Math.round(tx) + i, h - 5 - q, palm); }
      for (const a of [-2.9, -2.4, -1.9, -1.2, -0.7, -0.2, 0.3, 2.85]) for (let q = 0; q < 15; q++) for (let e = 0; e < (q > 2 && q < 13 ? 3 : 1); e++) put(Math.round(tx + Math.cos(a) * q), Math.round(ty + Math.sin(a) * q * 0.7 + (q * q) / 19) + e, palm);
    }
  },
  hills(w, h, sky, put) {
    const sun = ['#fff4b0', '#ffd060', '#ff8a58'].map(hex), ridge = ['#7a5a9c', '#5a4484', '#3a3468'].map(hex), [crop, soil, fruit, pine] = ['#4c9a3c', '#2e6e34', '#ff9c6c', '#1c2444'].map(hex), line = Math.round(h * 0.62), sy = line - 20, R = Math.round(h * 0.21);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let c = dither(sky, y / line, x, y); if (Math.hypot(x - w / 2, y - sy) < R) c = dither(sun, (y - sy + R) / (2 * R), x, y);
      const tops = [line - 16 + 9 * Math.sin(x / 31) + 5 * Math.sin(x / 13 + 1), line - 4 + 8 * Math.sin(x / 24 + 2) + 4 * Math.sin(x / 9), line + 9 + 6 * Math.sin(x / 19 + 4) + 3 * Math.sin(x / 7 + 2)], field = line + 23 + 3 * Math.sin(x / 27);
      tops.forEach((t, i) => { if (y > t) c = ridge[i]; });
      if (y > field) { const near = (y - field) / (h - field), row = Math.floor(((x - w / 2) / (0.35 + near * 1.3) + 500) / 7) % 2; c = row ? ((x * 5 + y * 3) % 13 < 2 ? fruit : crop) : soil; }
      put(x, y, c);
    }
    for (const [px, tall] of [[8, 0.43], [20, 0.31], [w - 9, 0.46], [w - 22, 0.34], [w - 35, 0.25]]) { const t = Math.round(tall * h); for (let q = 0; q < t; q++) { const wide = Math.floor(q < 5 ? 0 : ((q % 9) / 9) * 3 + ((q - 5) / t) * 7); for (let e = -wide; e <= wide; e++) put(px + e, h - 3 - t + q, pine); } }
  },
};

/** Paints a whole card once; after that it is only copied to the screen. */
export function paintCard(screen, card, w, h, seen = 0) {
  const px = new Uint32Array(w * h), blank = !card.letters.length, ink = hex(card.ink), W = w - 6, H = h - 6;
  const art = { dot(x, y, c) { if (x >= 0 && y >= 0 && x < W && y < H) px[(y + 3) * w + x + 3] = c; }, blend(x, y, c, t) { if (x >= 0 && y >= 0 && x < W && y < H) { const i = (y + 3) * w + x + 3; px[i] = mix(px[i], c, t); } } };
  const say = (...a) => screen.text.call(art, ...a), dot = (x, y, c) => art.dot(x, y, c);
  px.fill(PAPER); (SCENES[card.scene] ?? SCENES.hills)(W, H, card.sky.map(hex), dot);
  // The name, as big as it fits, on one line or one per word.
  const words = card.name.split(' '), wide = (s, k) => s.length * 7 * k + (s.length - 1) * (k >> 1), fits = (list, k) => Math.max(...list.map((s) => wide(s, k))) <= W - 22;
  const lines = words.length > 1 && !fits([card.name], 3) ? words : [card.name], sx = [4, 3, 2, 1].find((k) => fits(lines, k)) ?? 1, sy = lines.length > 1 ? Math.max(2, Math.min(5, Math.floor((H * 0.56) / (7 * lines.length)))) : Math.min(7, Math.floor((H * 0.54) / 7)), tall = 7 * sy, step = tall + 7;
  const solid = new Map(), ring = new Set(), at = (x, y) => (y + 64) * 1024 + x + 64, each = (keys, f) => { for (const k of keys) { const x = (k % 1024) - 64; f(x, Math.floor(k / 1024) - 64); } }; let n = 0;
  lines.forEach((line, l) => {
    const y0 = Math.round(H * (lines.length > 1 ? 0.53 : 0.59)) - ((lines.length * step - 7) >> 1) + l * step; let x = (W - wide(line, sx)) >> 1;
    [...line].forEach((ch, i) => {
      const g = FONT.big.glyphs[ch], arc = Math.round(5 * Math.cos(((i - (line.length - 1) / 2) / (line.length / 2)) * 1.35)), tile = card.letters[n % card.letters.length];
      if (g) { n++; for (const [gx, gy] of g.on) for (let a = 0; a < sx; a++) for (let b = 0; b < sy; b++) { const u = gx * sx + a, v = gy * sy + b; solid.set(at(x + u, y0 - arc + v), blank ? PAPER : card.palette[tile[(v + ((LETTER_H - tall) >> 1)) * LETTER_W + u + ((LETTER_W - 7 * sx) >> 1)]]); } }
      x += 7 * sx + (sx >> 1);
    });
  });
  each(solid.keys(), (x, y) => { for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) if (Math.abs(a) + Math.abs(b) < 4 && !solid.has(at(x + a, y + b))) ring.add(at(x + a, y + b)); });
  for (let d = sx > 2 ? 6 : 4, far = d; d > 0; d--) { const c = d === far ? mix(ink, SHADE, 0.5) : ink; each(ring, (x, y) => dot(x + d, y + d, c)); each(solid.keys(), (x, y) => dot(x + d, y + d, c)); }
  each(ring, (x, y) => dot(x, y, PAPER)); for (const [k, c] of solid) { const x = (k % 1024) - 64, y = Math.floor(k / 1024) - 64; dot(x, y, solid.has(at(x, y - 1)) && solid.has(at(x - 1, y)) ? c : mix(c, PAPER, 0.35)); }
  say('big', 'GREETINGS FROM', 11, 9, PAPER, { outline: ink, shadow: SHADE });
  if (blank) return px;
  const sw = STAMP_W + 6, sh = STAMP_H + 12, X = W - sw - 6, Y = 5, mark = hex('#fbf4dc');
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) if (i % (sw - 1) ? j % (sh - 1) || i % 4 < 2 : j % 4 < 2) dot(X + i, Y + j, PAPER);
  for (let j = 0; j < STAMP_H; j++) for (let i = 0; i < STAMP_W; i++) dot(X + 3 + i, Y + 3 + j, card.palette[card.stamp[j * STAMP_W + i]]);
  say('small', 'AIR MAIL', X + (sw >> 1) + 1, Y + sh - 7, ink, { align: 'center' });
  if (seen) { // the postmark says how many places have been seen
    const mx = X - 21, my = Y + 17; for (let a = 0; a < 120; a++) for (const r of [14, 12]) art.blend(Math.round(mx + r * Math.cos((a * Math.PI) / 60)), Math.round(my + r * Math.sin((a * Math.PI) / 60)), mark, 0.5);
    for (let q = 0; q < 4; q++) for (let i = 0; i < 9; i++) art.blend(mx + 14 + i, my - 6 + q * 4 + Math.round(1.5 * Math.sin(i / 3)), mark, 0.6);
    say('small', String(seen), mx + 1, my - 6, mark, { align: 'center' }); say('small', 'SEEN', mx + 1, my + 1, mark, { align: 'center' });
  }
  return px;
}

/** ids: every map there is. here: the one being played. stats(id, sets) gives { seen, best }. pick(i) is called with the card chosen. */
export function createPostcards({ screen, input, C, chrome, sfx, stats, pick }) {
  const cards = new Map(), painted = new Map(); let ids = [], at = 0, slide = 0, here = '', note = '', facts = {};
  const small = (t, x, y, c, align = 'left') => screen.text('small', t, x, y, c, { align }), cardOf = (id) => cards.get(id) ?? { id, name: id.toUpperCase(), places: 48, sets: [], ...BLANK_CARD };
  /** Fetches the cards not here yet. One that can't be had stays plain, and is tried again next time. */
  const collect = () => Promise.all(ids.filter((id) => !cards.has(id)).map((id) => loadCard(id).then((c) => { cards.set(id, c); count(id); }, () => {})));
  const count = (id) => { const c = cardOf(id); facts[id] = stats(id, c.sets); };
  function open(list, current, message = '') { ids = list; here = current; at = Math.max(0, ids.indexOf(current)); slide = 0; note = message; facts = {}; painted.clear(); ids.forEach(count); void collect(); }
  function layout() {
    const mid = (SAFE.l + SW - SAFE.r) >> 1, end = SH - SAFE.b;
    if (TALL) {
      const w = Math.min(SW - 12, 254), top = SAFE.t + 50, room = end - top - 24, per = Math.max(1, Math.min(ids.length, Math.floor(room / 122))), each = Math.min(162, Math.floor(room / per)), h = Math.min(w > 230 ? 138 : 126, each - 22), first = Math.floor(at / per) * per, y = top + ((room - each * per) >> 1);
      return { mid, per, first, w, h, title: SAFE.t + 9, boxes: ids.slice(first, first + per).map((_, i) => [mid - (w >> 1), y + i * each, w, h]), back: [mid - (w >> 1), end - 20, 60, 16], more: ids.length > per ? [mid + (w >> 1) - 100, end - 20, 100, 16] : null };
    }
    const w = 254, h = 138, y = SAFE.t + 22 + Math.max(0, (end - SAFE.t - 200) >> 1), x = mid - (w >> 1), gap = w + 12;
    return { mid, w, h, x, y, gap, title: y - 14, boxes: [[x, y, w, h]], info: y + h + 8, left: [0, y, x - 4, h], right: [x + w + 4, y, SW, h], back: TOUCH ? [x + w - 46, y + h + 24, 46, 14] : null };
  }
  function turn(d) { const to = at + d; if (to < 0 || to >= ids.length) return; at = to; note = ''; if (!TALL) slide += d; sfx.page(); }
  function choose(i) { at = i; note = ''; sfx.select(); pick(i); }
  /** Returns true when the player goes back without choosing. */
  function update(dt) {
    slide = Math.abs(slide) < 0.01 ? 0 : slide * Math.exp(-dt * 12); const L = layout(), p = input.click;
    const d = TALL ? input.take('down') - input.take('up') || input.take('right') - input.take('left') : input.take('right') - input.take('left') || input.take('down') - input.take('up'); if (d) turn(d);
    if (input.take('pause') || (L.back && inside(p, L.back, 3))) { sfx.tick(); return true; }
    if (L.more && inside(p, L.more, 3)) { at = (L.first + L.per) % (Math.ceil(ids.length / L.per) * L.per); if (at >= ids.length) at = 0; sfx.page(); return false; }
    const hit = L.boxes.findIndex((box) => inside(p, box)); if (hit >= 0) choose((L.first ?? at) + hit); else if (!TALL && inside(p, L.left)) turn(-1); else if (!TALL && inside(p, L.right)) turn(1); else if (input.take('go')) choose(at);
    return false;
  }
  /** Copies a painted card to the screen. dim: 0..1, how far back in the dark it is. */
  function put(i, x0, y0, w, h, dim = 0) {
    const id = ids[i], key = `${id}:${w}x${h}:${cards.has(id)}`; if (!painted.has(key)) painted.set(key, paintCard(screen, cardOf(id), w, h, facts[id].seen)); const px = painted.get(key);
    screen.shadeRect(x0 + 4, y0 + h, w, 4, SHADE, 0.6 * (1 - dim)); screen.shadeRect(x0 + w, y0 + 4, 4, h - 4, SHADE, 0.6 * (1 - dim));
    for (let y = 0; y < h; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < SW; x++) screen.dot(x0 + x, y0 + y, dim ? mix(px[y * w + x], DUSK, dim) : px[y * w + x]);
  }
  const meter = (x, y, w, f) => { screen.rect(x, y, w, 5, C.panelLo); screen.rect(x + 1, y + 1, Math.round((w - 2) * f), 3, f >= 1 ? C.gold : C.green); };
  const button = ([x, y, w, h], label, ink) => { screen.panel(x, y, w, h, C.panel, C.panelHi, C.panelLo); small(label, x + (w >> 1), y + ((h - 5) >> 1), ink, 'center'); };
  const sky = [DUSK, hex('#1c2448'), hex('#2c3464')];
  function backdrop() { for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) screen.dot(x, y, (x * 17 + y * 31) % 997 === 0 ? C.dim : dither(sky, y / SH, x, y)); }
  function draw(ms) {
    const L = layout(), title = (t, y, scale) => screen.text('big', t, L.mid, y, chrome, { scale, align: 'center', outline: OUTLINE }), blink = ms % 900 < 600; backdrop();
    const line = (id, x, y, w, best) => { const { seen } = facts[id], all = cardOf(id).places; small(`${seen} OF ${all} PLACES SEEN`, x, y, C.pale); meter(x, y + 8, w, seen / all); if (id === here) small('YOU ARE HERE', best, y + 8, C.green, 'right'); if (facts[id].best) small(`BEST SCORE ${facts[id].best.toLocaleString('en-US')}`, best, y, C.gold, 'right'); };
    if (TALL) {
      title('WHERE TO,', L.title, 2); title('PILOT?', L.title + 18, 2);
      L.boxes.forEach(([x, y, w, h], i) => { put(L.first + i, x, y, w, h); line(ids[L.first + i], x + 2, y + h + 6, 92, x + w - 2); });
      button(L.back, 'BACK', C.pale); if (L.more) button(L.more, 'MORE POSTCARDS', C.gold); small(note || (L.more ? '' : 'TAP A POSTCARD TO GO THERE'), L.more ? L.mid : L.back[0] + L.w, L.back[1] + 6, note ? C.red : blink ? C.gold : C.pale, L.more ? 'center' : 'right'); return;
    }
    title('WHERE TO, PILOT?', L.title, 1); const order = ids.map((_, i) => i).sort((a, b) => Math.abs(b - at + slide) - Math.abs(a - at + slide));
    for (const i of order) { const far = i - at + slide, x = Math.round(L.x + far * L.gap); if (x > -L.w - PAD && x < SW) put(i, x, L.y + Math.round(Math.min(1, Math.abs(far)) * 6), L.w, L.h, Math.min(0.62, Math.abs(far) * 0.62)); }
    const id = ids[at]; screen.text('big', cardOf(id).name, L.x + 4, L.info, C.white, { shadow: C.shadow });
    const wide = Math.max(78, screen.width('big', cardOf(id).name) + 12); line(id, L.x + wide, L.info + 1, 86, L.x + L.w - 2);
    if (TOUCH) { button(L.back, 'BACK', C.pale); small(note || 'TAP THE POSTCARD TO GO THERE', L.x + 4, L.back[1] + 5, note ? C.red : blink ? C.gold : C.pale); } else small(note || 'LEFT AND RIGHT: PICK A POSTCARD    ENTER: GO THERE    ESC: BACK', L.mid, L.info + 24, note ? C.red : blink ? C.gold : C.dim, 'center');
  }
  /** While the next map is on its way: its postcard, alone. */
  function drawTrip(ms) {
    const [x, y, w, h] = [(SW - Math.min(254, SW - 12)) >> 1, Math.max(SAFE.t + 24, (SH - 138) >> 1), Math.min(254, SW - 12), SW < 250 ? 126 : 138]; backdrop(); put(at, x, y, w, h);
    small(`FLYING TO ${cardOf(ids[at]).name}${'.'.repeat(1 + (Math.floor(ms / 300) % 3))}`, x + 4, y + h + 9, C.gold);
  }
  return { open, collect, update, draw, drawTrip, layout, get at() { return at; }, get ids() { return ids; }, get cards() { return cards; }, get note() { return note; } };
}
