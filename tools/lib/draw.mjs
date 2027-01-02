// The pixel artist: turns geographic grids and lines into an indexed 16-bit style map.
// Colours live in named ramps (dark to light). Bit 7 of a pixel marks "outside the region".

import { ICONS, ICON_INK } from './icons.mjs';

const RAMPS = {
  pine: ['0e2e2e', '163f34', '205338', '2c6b3e', '3f8646', '5ca350', '86c064'],
  decid: ['17301f', '213f24', '2f542a', '436d31', '5c883a', '7ca548', 'a3c25e'],
  swamp: ['1a3a3c', '284f4a', '3a6a58', '588768', '86a874'],
  marsh: ['6b7434', '8d9343', 'aeb158', 'cfcd7a'],
  grass: ['3f7a35', '56953f', '70b04c', '8fc75e', 'b2da78'],
  scrub: ['64803a', '809a48', '9cb35a'],
  wheat: ['b08a3e', 'cfa94e', 'e8cb70'],
  green: ['3c8a3e', '54a548', '78c05a'],
  soil: ['6e4630', '87583a', 'a0704a'],
  clay: ['96502f', 'b3673a', 'cc824e'],
  cotton: ['b9b598', 'dcd8bc', 'f2efdc'],
  roofR: ['8e3a34', 'c65a48'], roofB: ['7a5238', 'ab7a50'], roofS: ['4c6480', '7d9ab4'], roofW: ['a3a09c', 'dcd8d0'],
  street: ['77767e', '94939a'],
  urban: ['2c2f42', '474b60', '666a7e', '888b9a', 'adb0ba', 'd3d5da', 'f2f2f0'],
  glass: ['1f4a6e', '3a7ba4', '7cc0dc'],
  brick: ['6c3c34', '965444', 'ba7a60'],
  window: ['f6d878'],
  water: ['16386e', '1c4a86', '255f9e', '3478b4', '4e95c6', '7cb8d8'],
  sand: ['c4aa74', 'e0ca94', 'f4e6ba'],
  hwy: ['2a2a3a', 'f4e3b0', 'd49a3c'],
  us: ['5a4a40', 'd9c79a'],
  sr: ['9a8f74'],
  border: ['3a1f3c', 'fff2c8'],
  icon: ['dc2c2c', 'f08a28', 'f8d438', '48b0e8', '181824', 'ffffff'],
};
const CYCLES = {
  river: ['3478b4', '3478b4', '4e95c6', '7cb8d8', '4e95c6', '3478b4', '3478b4', '3478b4'],
  glint: ['255f9e', '255f9e', '255f9e', '3478b4', '7cb8d8', '3478b4', '255f9e', '255f9e'],
  swell: ['16386e', '16386e', '1c4a86', '3478b4', '255f9e', '1c4a86', '16386e', '16386e'],
  foam: ['7cb8d8', 'b8dcea', 'eef8fa', 'b8dcea'],
};
const palette = [], R = {}, cycles = [];
const rgb = (h) => [0, 2, 4].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) >> 3; return (v << 3) | (v >> 2); }); // 15-bit colour
for (const [k, v] of Object.entries(RAMPS)) { R[k] = palette.length; palette.push(...v.map(rgb)); }
for (const [k, v] of Object.entries(CYCLES)) { R[k] = palette.length; cycles.push({ start: palette.length, len: v.length, ms: k === 'foam' ? 260 : k === 'river' ? 110 : 170 }); palette.push(...v.map(rgb)); }
if (palette.length > 128) throw new Error(`palette has ${palette.length} colours, the limit is 128`);

const hash = (x, y, s = 0) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 2147483647 / 7 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const TREES = {
  round: ['.45.', '3543', '2432', '.21.'],
  big: ['.454.', '34543', '23432', '12321', '.111.'],
  small: ['44', '32'],
};

/** Things to spot far from land. Digits are inks that stay dark at night. */
const SEA = {
  buoy: ['....r....', '...k.k...', '..kyyyk..', '...y.y...', '..yyyyy..', '.yyyyyyy.', '.kkkkkkk.', 'i.iiiii.i'],
  cargo: ['...............ww...', '..rroo.ccyy.rr.wkw..', '.oorrccyyrrooccwww..', '.ccyyrroorrccyywkw.k', 'kkkkkkkkkkkkkkkkkkkk', '.rrrrrrrrrrrrrrrrrr.', '..i.iiii.iiii.iii.i.'],
  tanker: ['.ww.............', '.wkw....k....k..', 'kwwwk.n.k.n..k.k', 'kkkkkkkkkkkkkkkk', '.nnnnnnnnnnnnnn.', '..ii.iiii.iii.i.'],
  shrimper: ['......k......', 'k.....k.....k', '.k....k....k.', '..k...kww.k..', '...k..kwkk...', '..wwwwwwwww..', '...ccccccc...', '.i.iiiiiii.i.'],
  angler: ['....k.....', '...www....', 'wwwwkww...', '.wwwwwwwi.', 'i.i.iiii.i'],
  sloop: ['...w...', '..ww...', '..wwr..', '.wwwrr.', 'wwwwrrr', '...n...', '.nnnnn.', 'i.iii.i'],
  dolphins: ['.....1...........', '..444444....1....', '.44444444.44444..', '4444..5444444444.', '.5.....545..5444.', '........4....5444', '.5.55.4.4.55..4..', '55.555.555.555.55'],
  turtle: ['.t..nnnn..t.', '.tt.nNnNn.tt', '...nNnNnNn..', 'tt.nnNnNnnt.', '...nNnNnNn.t', '.tt.nNnNn.tt', '.t..nnnn..t.'],
  manta: ['......1.1......', '....1111111....', '..11151115111..', '.1111111111111.', '11...11111...11', '5.....111.....5', '.......1.......', '.......1.......', '........1......'],
  gulls: ['5...5.......', '.5.5..5...5.', '..5....5.5..', '........5...'],
  whale: ['....5.5............', '.....5..........1.1', '...1111111.......1.', '.111111111111...11.', '111151111111111111.', '.44444444411111....', '5..55555555.555..5.'],
  rightwhales: ['...4...4..........', '....4.4.........1.1', '..51111111.......1.', '.5511111111111..11.', '51111111111111111..', '.1111111111111.....', '4.444.4444.444.4...', '......5111111.1....', '.....111111111.....', '....4.44444.44.....'],
  barge: ['.......w.......', '.......w.......', '......www......', '......wkw......', '......www......', '......kkk......', '.....k.y.k.....', 'kkkkkkkkkkkkkkk', '.ddddddddddddd.', '.i.iiii.iiii.i.'],
};

export function drawMap({ W, H, frac, elev, mask, home, roads, rivers, blur, towns, skylines, landmarks, pivot, look, covers, solid, toLL, toPx }) {
  const own = palette.slice(), paint = (at, list) => list.forEach((c, n) => { own[at + n] = rgb(c); }); // this state's own colours
  if (look) {
    for (const [k, v] of Object.entries(look.ramps)) paint(R[k], v);
    for (const [k, [from, v]] of Object.entries(look.stands)) { R[k] = R[from]; paint(R[k], v); }
    for (const [k, v] of Object.entries(look.extra)) { R[k] = own.length; paint(own.length, v); }
    if (own.length > 128) throw new Error(`palette has ${own.length} colours, the limit is 128`);
  }
  const N = W * H, map = new Uint8Array(N);
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) map[y * W + x] = c; };
  const sum = (o, r) => { const t = new Float32Array(N); for (const [k, w] of Object.entries(o)) { const f = frac[k]; for (let i = 0; i < N; i++) t[i] += f[i] * w / 9; } return r ? blur(t, W, H, r) : t; };

  // ---- Fields: what each pixel mostly is, smoothed so shapes read as deliberate.
  const water = sum({ water: 1 }), waterS = sum({ water: 1 }, 1);
  const dens = sum({ dev1: 0.16, dev2: 0.5, dev3: 0.85, dev4: 1.15 }, 2);
  const L = { pine: sum({ pine: 1, scrub: 0.35 }, 1), decid: sum({ decid: 1 }, 1), swamp: sum({ swamp: 1.05 }, 1), marsh: sum({ marsh: 1.3 }, 1), scrub: sum({ scrub: 0.6 }, 1), farm: sum({ pasture: 1.25, crop: 1.35 }, 2) };
  const cropF = sum({ crop: 1 }, 3), pastF = sum({ pasture: 1 }, 3), names = Object.keys(L), barren = sum({ barren: 1 });
  const isWater = new Uint8Array(N), kind = new Uint8Array(N); // kind: index into names
  for (let i = 0; i < N; i++) {
    isWater[i] = water[i] * 0.6 + waterS[i] * 0.4 > 0.46 ? 1 : 0;
    let b = 0, v = -1; for (let k = 0; k < names.length; k++) if (L[names[k]][i] > v) { v = L[names[k]][i]; b = k; }
    kind[i] = b;
  }
  const K = Object.fromEntries(names.map((n, i) => [n, i])), plain = kind.slice(); K.mangrove = 20; K.glade = 21;
  // Smooth patches, for seagrass, creeks and water channels
  const noise = (x, y, s) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, e = (t) => t * t * (3 - 2 * t), m = (p, q, t) => p + (q - p) * t; return m(m(hash(a, b, s), hash(a + 1, b, s), e(u)), m(hash(a, b + 1, s), hash(a + 1, b + 1, s), e(u)), e(v)); };
  const LON = look && new Float32Array(N), LAT = look && new Float32Array(N), within = (i, [a, b, c, d]) => LON[i] > a && LON[i] < b && LAT[i] > c && LAT[i] < d;
  const shore = look && new Uint8Array(N).fill(255), depth = look && new Float32Array(N); // pixels from land to the sea; metres
  if (look) {
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const [lo, la] = toLL(x + 2, y + 2); for (let j = y; j < y + 4 && j < H; j++) for (let i = x; i < x + 4 && i < W; i++) { LON[j * W + i] = lo; LAT[j * W + i] = la; } }
    const firm = blur(Float32Array.from(solid), W, H, 2); for (let i = 0; i < N; i++) if (!isWater[i] && firm[i] < 0.01 && (kind[i] === K.marsh || kind[i] === K.swamp)) isWater[i] = 1; // shallow sea grass that the land cover map took for marsh
    for (let i = 0; i < N; i++) if (covers.mangrove[i] > 4 && isWater[i] && LAT[i] < 25.4) { isWater[i] = 0; kind[i] = plain[i] = K.swamp; } // mangrove islets it took for water
    const land = blur(Float32Array.from(isWater, (w) => 1 - w), W, H, 2); for (let i = 0; i < N; i++) dens[i] = isWater[i] ? dens[i] : Math.min(1.1, dens[i] / Math.max(0.3, land[i])); // narrow islands count as built up
    const wetD = blur(blur(Float32Array.from(isWater, (w, i) => (w ? Math.max(0, -elev[i]) : 0)), W, H, 2), W, H, 2), share = blur(blur(Float32Array.from(isWater), W, H, 2), W, H, 2);
    for (let i = 0; i < N; i++) depth[i] = wetD[i] / Math.max(0.05, share[i]);
  }

  // ---- Relief: light from the north-west, stronger where terrain is high.
  const eS = blur(blur(elev, W, H, 1), W, H, 1), shade = new Float32Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, dx = eS[i + 1] - eS[i - 1], dy = eS[i + W] - eS[i - W];
    shade[i] = clamp((dx + dy) / 62, -1.9, 1.9); // rising toward the south-east faces the light
  }

  // ---- Which water is sea, and how far the land is from it
  if (look) {
    const far = new Uint8Array(N).fill(255), q = []; for (let i = 0; i < N; i++) if (!isWater[i]) { far[i] = 0; q.push(i); }
    const each = (i, f) => { const x = i % W; if (x) f(i - 1); if (x < W - 1) f(i + 1); if (i >= W) f(i - W); if (i < N - W) f(i + W); };
    for (let h = 0; h < q.length; h++) { const i = q[h]; if (far[i] < 60) each(i, (j) => { if (far[j] === 255) { far[j] = far[i] + 1; q.push(j); } }); }
    const inland = (i) => look.fresh.some((b) => within(i, b)), sq = []; look.salt = new Uint8Array(N); for (let i = 0; i < N; i++) if (isWater[i] && ((far[i] >= 40 && elev[i] < 1 && !inland(i)) || look.salty.some((b) => within(i, b)))) { look.salt[i] = 1; sq.push(i); }
    for (let h = 0; h < sq.length; h++) each(sq[h], (j) => { if (isWater[j] && !look.salt[j] && elev[j] < 4 && !inland(j)) { look.salt[j] = 1; sq.push(j); } });
    const sh = []; for (let i = 0; i < N; i++) if (look.salt[i]) { shore[i] = 0; sh.push(i); }
    for (let h = 0; h < sh.length; h++) { const i = sh[h]; if (shore[i] < 40) each(i, (j) => { if (shore[j] === 255) { shore[j] = shore[i] + 1; sh.push(j); } }); }
    for (let i = 0; i < N; i++) {
      if (covers.mangrove[i] > 3 && dens[i] < 0.3) kind[i] = K.mangrove;
      else if ((kind[i] === K.marsh || kind[i] === K.scrub) && within(i, look.glades)) kind[i] = K.glade;
    }
  }

  function coast() {
    const steps = [0.8, 2, 4, 7, 11, 17, 27, 55, 140]; // metres
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!isWater[i]) continue;
      const b = bayer(x, y) - 0.5, g = hash(x >> 2, y, 17);
      if (!look.salt[i]) { const v = Math.min(60, distTo(i)); map[i] = R.water + (v === 1 ? 4 : v === 2 ? 3 : v > 14 + b * 6 ? 1 : 2); if (v > 2 && g > 0.9 && (x & 3) < 3) map[i] = R.river + Math.floor(hash(x >> 2, y, 18) * 8); continue; }
      const d = depth[i]; let n = 0; while (n < steps.length && d > steps[n]) n++;
      let v = n === 0 ? d / steps[0] : n < steps.length ? n + (d - steps[n - 1]) / (steps[n] - steps[n - 1]) : 9; v = clamp(v - 0.5, 0, 8);
      const near = distTo(i), swampy = near < 9 && muddy[i] > 0.25; if (near < 15 && !swampy) v = Math.min(v, (near - 1) * 0.55); // an emerald edge along every beach
      let c = clamp(Math.round(v + b * 0.62), 0, 8);
      if (look.charted.some((a) => within(i, a))) { // real beds, thick and thin in places so the shallows still glow
        const s = noise(x / 11, y / 8, 50) * 0.6 + noise(x / 4, y / 3.5, 51) * 0.4, bed = covers.grass[i] > 4 ? 1 : covers.patchy[i] > 4 ? 0 : -1;
        if (bed >= 0 && c < 6) c = Math.min(6, c + (s > 0.53 - bed * 0.03 ? 2 : s > 0.45 - bed * 0.09 ? 1 : 0));
      }
      else if (d < 4.2 && near > 2) { const s = noise(x / 13, y / 9, 50) * 0.65 + noise(x / 4.5, y / 3.5, 51) * 0.35; if (s > 0.56 + b * 0.05) c = Math.min(6, c + 2); } // seagrass
      if (swampy) c = Math.max(c, 4);
      map[i] = c < 7 ? R.shoal + c : R.water + 8 - c;
      const coral = covers.coral[i], rock = covers.rock[i];
      if (coral && near > 1 && noise(x / 2.6, y / 2.2, 53) < 0.2 + coral * 0.075) map[i] = coral > 4 && hash(x, y, 54) < 0.12 ? R.foam + 1 : R.reef + Math.floor(hash(x >> 1, y, 55) * 3);
      else if (coral > 1 && near > 1) map[i] = R.shoal + Math.min(c, 2); // bright sand between the corals
      else if (rock > 4 && near > 1 && c < 7) { const s = noise(x / 6, y / 4.5, 52); map[i] = s > 0.78 && hash(x, y, 53) < 0.3 ? R.reef + 2 : R.shoal + (s > 0.5 ? Math.max(1, c - 1) : c); }
      else if (c >= 7 && g > 0.94) map[i] = R.swell + Math.floor(hash(x >> 2, y, 18) * 8);
      else if (c >= 4 && c < 7 && g > 0.965 && (x & 3) < 3) map[i] = R.shoal + c - 1;
      else if (c < 4 && near > 2 && hash(x, y, 56) > 0.996) map[i] = R.foam + (x & 3);
      if (near === 1 && !swampy) map[i] = LAT[i] < 25.3 ? R.shoal : R.foam + ((x + y * 3) >> 1 & 3);
    }
  }
  let distTo = () => 60;
  const muddy = look && blur(Float32Array.from(kind, (k, i) => (!isWater[i] && (k === K.mangrove || k === K.marsh) && dens[i] < 0.2 ? 2.2 : 0)), W, H, 4);

  // ---- Ground
  const fieldAt = (x, y) => {
    const bx = Math.floor(x / 14), by = Math.floor((y + (bx & 1) * 5) / 12), lx = x - bx * 14, ly = y + (bx & 1) * 5 - by * 12, h = hash(bx, by, 1);
    const sx = 5 + Math.floor(hash(bx, by, 2) * 5), sy = 4 + Math.floor(hash(bx, by, 3) * 5);
    const whole = h > 0.82, i = whole || (h > 0.35 && h < 0.55) ? 0 : lx >= sx ? 1 : 0, j = whole || h <= 0.35 ? 0 : ly >= sy ? 1 : 0;
    const edge = lx === 0 || ly === 0 || (!whole && !(h > 0.35 && h < 0.55) && lx === sx) || (!whole && h > 0.35 && ly === sy);
    return { id: hash(bx * 2 + i, by * 2 + j, 4), edge, lx, ly, whole, bx, by, dir: hash(bx * 2 + i, by * 2 + j, 5) > 0.5 };
  };
  const crops = look ? ['green', 'green', 'soil', 'green', 'clay', 'green', 'grass', 'green'] : ['green', 'wheat', 'soil', 'green', 'clay', 'cotton', 'wheat', 'green'];
  const farmPixel = (x, y, i) => {
    const f = fieldAt(x, y), s = Math.round(shade[i]);
    const cropShare = cropF[i] / (cropF[i] + pastF[i] + 0.001);
    if (f.whole && cropShare > 0.45 && f.id < 0.8 && pivot(x, y)) { // irrigation circle
      const d = Math.hypot(f.lx - 7, f.ly - 6);
      if (d < 5.4) { const c = R[f.id < 0.5 ? 'green' : f.id < 0.65 ? 'wheat' : 'clay']; return d > 4.5 ? c : (f.lx - 7) * (f.id - 0.4) > (f.ly - 6) * 0.3 ? c + 1 : c + 2; }
      return R.grass + 1;
    }
    if (f.edge) return hash(x >> 1, y >> 1, 6) < 0.55 ? R.pine + 3 : R.grass;
    if (look && f.id < cropShare * 1.05 && LAT[i] > look.groves[0] && LAT[i] < look.groves[1]) { // orange groves
      const a = f.lx % 3, b = f.ly % 3; return a === 0 || b === 0 ? R.grass + 1 : a === 1 && b === 1 ? (hash(x, y, 40) > 0.62 ? R.icon + 1 : R.decid + 4) : R.decid + 2;
    }
    if (f.id < cropShare * 1.05) {
      const r = R[crops[Math.floor(hash(f.bx, f.by, 7 + Math.floor(f.id * 97)) * crops.length)]];
      return r + clamp(((f.dir ? x : y) & 1) + (f.id * 7 % 1 > 0.5 ? 1 : 0) + s, 0, 2);
    }
    const t = hash(x, y, 8);
    return R.grass + clamp((f.id * 13 % 1 > 0.5 ? 3 : 2) + (t > 0.93 ? 1 : t < 0.05 ? -1 : 0) + s, 0, 4);
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = kind[i], s = shade[i] + bayer(x, y) - 0.5;
    if (k === K.farm) map[i] = farmPixel(x, y, i);
    else if (k === K.mangrove) { const c = Math.abs(noise(x / 9, y / 9, 41) - 0.5); map[i] = c < 0.035 ? R.shoal + 5 : R.mangrove; }
    else if (k === K.glade) { // a river of grass, flowing south and a little west
      const u = x + y * 0.45, n = noise(u / 5.5, y / 46, 42) * 0.7 + noise(u / 2.5, y / 17, 43) * 0.3;
      map[i] = n > 0.66 ? R.water + 3 : n > 0.62 ? R.marsh : R.marsh + clamp(Math.floor(hash(Math.floor(u), y >> 1, 9) * 2.2 + (n < 0.4 ? 1.1 : 0.5)), 0, 3);
    }
    else if (k === K.marsh) map[i] = R.marsh + clamp(Math.floor(hash(x >> 1, y, 9) * 3.2) + ((x + y * 2) % 5 === 0 ? 1 : 0), 0, 3);
    else if (k === K.scrub) map[i] = R.scrub + clamp(Math.floor(hash(x >> 1, y >> 1, 10) * 3) + Math.round(s * 0.7), 0, 2);
    else if (k === K.swamp) map[i] = hash(x >> 2, y >> 1, 11) > 0.72 ? R.water + 2 : R.swamp + (hash(x >> 1, y, 11) > 0.6 ? 1 : 0);
    else map[i] = R[names[k]] + clamp(Math.round(1 + s), 0, 3);
    if (barren[i] > 0.55) map[i] = R.sand + (hash(x, y, 12) > 0.5 ? 1 : 0);
  }

  // ---- Trees, drawn back to front so canopies overlap
  for (let gy = 0; gy * 3 < H; gy++) for (let gx = 0; gx * 4 < W + 4; gx++) {
    const x = gx * 4 + ((gy & 1) << 1) + Math.floor(hash(gx, gy, 13) * 2) - 2, y = gy * 3 + Math.floor(hash(gx, gy, 14) * 2) - 1;
    const cx = clamp(x + 2, 0, W - 1), cy = clamp(y + 2, 0, H - 1), i = cy * W + cx, k = kind[i], r = hash(gx, gy, 15);
    let ramp, top, sp = r > 0.7 ? TREES.big : TREES.round;
    if (k === K.pine || k === K.decid) { ramp = names[k]; top = 6; if (r < 0.06) continue; if (r > 0.6 && r < 0.68) ramp = k === K.pine ? 'decid' : 'pine'; }
    else if (k === K.swamp) { ramp = 'swamp'; top = 4; if (r < 0.34) continue; }
    else if (k === K.mangrove) { if (map[i] !== R.mangrove || r < 0.08) continue; ['.22.', '1221', '.11.'].forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.') put(x + dx, y + dy, R.mangrove + +c); })); continue; }
    else if (k === K.farm && r > 0.955) { ramp = 'decid'; top = 6; sp = TREES.round; }
    else if (k === K.scrub && r > 0.7) { ramp = 'pine'; top = 6; sp = TREES.small; }
    else continue;
    const s = Math.round(shade[i] * 1.7 + (hash(gx, gy, 16) - 0.5) * (Math.abs(shade[i]) > 0.5 ? 0.4 : 0.9)) - (top === 4 ? 1 : 0);
    sp.forEach((row, dy) => { for (let dx = 0; dx < row.length; dx++) if (row[dx] !== '.') put(x + dx, y + dy, R[ramp] + clamp(+row[dx] - 1 + s, 0, top)); });
  }

  // Tree islands, shaped by the flow: round heads, long tails
  if (look) for (let gy = 0; gy * 19 < H; gy++) for (let gx = 0; gx * 23 < W; gx++) {
    const x = gx * 23 + Math.floor(hash(gx, gy, 44) * 17), y = gy * 19 + Math.floor(hash(gx, gy, 45) * 13), big = 2 + hash(gx, gy, 46) * 2; if (x >= W || y >= H || kind[y * W + x] !== K.glade || hash(gx, gy, 47) < 0.3) continue;
    for (let j = -3; j < big * 4; j++) { const w = j < 0 ? Math.sqrt(Math.max(0, 9 - j * j)) * big / 3 : big * (1 - j / (big * 4)); for (let i = Math.round(-w); i <= w; i++) { const X = Math.round(x + i - j * 0.45), p = (y + j) * W + X; if (kind[p] === K.glade && !isWater[p]) put(X, y + j, R.decid + (i < 0 && j < big ? 4 : i > w - 1.5 ? 1 : 2 + (hash(X, y + j, 48) > 0.6 ? 1 : 0))); } }
  }

  // ---- Water, with depth bands and cycling glints
  const dist = new Uint8Array(N).fill(255), q = [];
  for (let i = 0; i < N; i++) if (!isWater[i]) dist[i] = 0;
  for (let i = 0; i < N; i++) if (isWater[i]) { const x = i % W; if ((x && !isWater[i - 1]) || (x < W - 1 && !isWater[i + 1]) || (i >= W && !isWater[i - W]) || (i < N - W && !isWater[i + W])) { dist[i] = 1; q.push(i); } }
  for (let h = 0; h < q.length; h++) { const i = q[h], d = dist[i]; if (d >= 60) continue; const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && dist[j] === 255) { dist[j] = d + 1; q.push(j); } }
  // Open sea is the water connected to deep offshore pixels.
  const sea = new Uint8Array(N), sq = [];
  if (look) sea.set(look.salt); else for (let i = 0; i < N; i++) if (isWater[i] && dist[i] >= 40) { sea[i] = 1; sq.push(i); }
  for (let h = 0; h < sq.length; h++) { const i = sq[h], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && isWater[j] && !sea[j]) { sea[j] = 1; sq.push(j); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!isWater[i]) continue;
    const d = dist[i], v = d === 255 ? 60 : d, b = bayer(x, y);
    let c = sea[i] ? R.water + clamp(Math.floor(5 - Math.sqrt(v) * 0.75 + (b - 0.5) * 0.9), 0, 4) : R.water + (v === 1 ? 4 : v === 2 ? 3 : 2);
    if (!sea[i] && i >= W && !isWater[i - W]) c = R.water + 1; // bank shadow
    const g = hash(x >> 2, y, 17);
    if (v > 2 && !sea[i] && g > 0.86 && (x & 3) < 3) c = R.glint + Math.floor(hash(x >> 2, y, 18) * 8);
    if (sea[i] && v > 22 && g > 0.93) c = R.swell + Math.floor(hash(x >> 2, y, 18) * 8);
    else if (sea[i] && v > 6 && v <= 15 && g > 0.93 && (x & 3) < 3) c = R.glint + Math.floor(hash(x >> 2, y, 18) * 8);
    if (sea[i] && v === 1) c = R.foam + ((x + y * 3) >> 1 & 3);
    map[i] = c;
  }
  if (look) { distTo = (i) => dist[i]; coast(); }
  // Beaches where land meets open sea
  else for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (isWater[i]) continue;
    const open = (j) => isWater[j] && sea[j];
    if (open(i + 1) || open(i + W) || open(i + W + 1)) map[i] = R.sand + (open(i + 1) ? 2 : 1);
  }

  // ---- Towns: 6-pixel city blocks whose contents follow real building density
  const before = look && map.slice();
  const roofs = ['roofB', 'roofS', 'roofR', 'roofW', 'roofB', 'roofS'], isTown = new Uint8Array(N);
  const box = (x, y, w, h, light, dark) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, j === h - 1 || i === w - 1 ? dark : light); };
  for (let by = 0; by * 6 < H - 6; by++) for (let bx = 0; bx * 6 < W - 6; bx++) {
    const X = bx * 6, Y = by * 6, d = dens[(Y + 3) * W + X + 3], h = (s) => hash(bx, by, 20 + s);
    let wet = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) wet += isWater[(Y + j) * W + X + i];
    if (d < 0.17 || wet > (look ? 24 : 4)) continue;
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
      const k = (Y + j) * W + X + i; isTown[k] = d > 0.27 ? 1 : 0;
      if (d < 0.27) { if (i && j && i < 5 && j < 5) map[k] = R.grass + 2; continue; }
      map[k] = (i === 0 && (d > 0.42 || h(70) > 0.3)) || (j === 0 && (d > 0.42 || h(71) > 0.3)) ? R.street + (d > 0.62 ? 0 : 1) : d > 0.62 ? R.urban + 3 : R.grass + 1 + (h(i * 5 + j) > 0.6 ? 1 : 0);
    }
    const house = (x, y, s) => { const r = R[roofs[Math.floor(h(s) * 6)]]; put(x, y, r + 1); put(x + 1, y, r + 1); put(x, y + 1, r + 1); put(x + 1, y + 1, r); };
    const tree = (x, y) => { put(x, y, R.decid + 4); put(x + 1, y, R.decid + 3); put(x, y + 1, R.decid + 2); put(x + 1, y + 1, R.decid + 1); };
    if (d < 0.27) { house(X + 2, Y + 2, 1); if (h(2) > 0.5) tree(X + 4, Y + 1); }
    else if (d < 0.42) [[1, 1], [4, 1], [1, 4], [4, 4]].forEach(([i, j], n) => (h(n + 40) < 0.5 ? house : tree)(X + i, Y + j, n + 50));
    else if (d < 0.62) [[1, 1], [4, 1], [1, 4], [4, 4]].forEach(([i, j], n) => (h(n + 40) < 0.84 ? house : tree)(X + i, Y + j, n + 50));
    else {
      const c = h(60), [lt, dk] = c < 0.4 ? [R.urban + 5, R.urban + 2] : c < 0.65 ? [R.urban + 4, R.urban + 1] : c < 0.85 ? [R.brick + 2, R.brick] : [R.roofW + 1, R.roofW];
      if (h(61) > 0.5) box(X + 1, Y + 1, 5, 5, lt, dk); else { box(X + 1, Y + 1, 5, 2, lt, dk); box(X + 1, Y + 4, 5, 2, R.urban + 4, R.urban + 2); }
      if (h(62) > 0.6) put(X + 2, Y + 2, R.urban + 3);
    }
  }

  // ---- Wide public beaches, umbrellas and palms, drawn over the towns behind them
  if (look) {
    for (let i = 0; i < N; i++) if (isWater[i]) map[i] = before[i]; // towns on narrow islands stop at the water
    const openSea = blur(blur(Float32Array.from(look.salt), W, H, 4), W, H, 4), sandy = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (isWater[i] || shore[i] > 3 || openSea[i] < 0.36 || (muddy[i] > 0.25 && dens[i] < 0.2)) continue;
      const keys = LAT[i] < 25.3, wide = keys ? 1 : openSea[i] > 0.5 ? 3 : 2; if (keys && hash(i % W >> 2, (i / W | 0) >> 2, 66) > 0.45) continue; if (shore[i] > wide) continue;
      sandy[i] = 1; const x = i % W, y = (i / W) | 0; map[i] = R.sand + (shore[i] === 1 ? 1 : 2) - (hash(x, y, 57) > 0.93 ? 1 : 0);
      if (shore[i] === 2 && dens[i] > 0.24 && hash(x, y, 58) > 0.86) map[i] = [R.roofR + 1, R.roofB, R.icon + 2, R.icon][Math.floor(hash(x, y, 59) * 4)];
    }
    for (let gy = 0; gy * 6 < H; gy++) for (let gx = 0; gx * 7 < W; gx++) {
      const x = gx * 7 + Math.floor(hash(gx, gy, 60) * 5), y = gy * 6 + Math.floor(hash(gx, gy, 61) * 4), i = y * W + x; if (x > W - 6 || y > H - 6 || y < 3 || isWater[i] || shore[i] < 3 || shore[i] > 8 || openSea[i] < 0.14 || (muddy[i] > 0.25 && dens[i] < 0.2) || hash(gx, gy, 62) < 0.35) continue;
      ['.5.5.', '54645', '4.t.4', '..t..', '..t..'].forEach((row, j) => [...row].forEach((c, n) => { if (c !== '.') put(x + n - 2, y + j - 4, c === 't' ? R.soil + 1 : R.decid + +c - (c === '4' ? 2 : 0)); })); put(x + 1, y, R.decid);
    }
  }

  // ---- Rivers
  const line = (pts, f) => {
    for (let n = 1, s = 0; n < pts.length; n++) {
      const [ax, ay] = pts[n - 1], [bx, by] = pts[n], steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      if (Math.max(ax, bx) < -2 || Math.max(ay, by) < -2 || Math.min(ax, bx) > W + 2 || Math.min(ay, by) > H + 2) continue;
      for (let t = 0; t < steps; t++, s++) f(Math.floor(ax + ((bx - ax) * t) / steps), Math.floor(ay + ((by - ay) * t) / steps), s);
    }
  };
  const wet = (x, y) => x >= 0 && y >= 0 && x < W && y < H && isWater[y * W + x];
  const flow = (x, y, c) => { if (!wet(x, y)) put(x, y, c); };
  for (const r of rivers) if (r.order >= 7) line(r.pts, (x, y) => { flow(x - 1, y, R.water + 1); flow(x, y - 1, R.water + 1); });
  for (const o of [5, 6, 7]) for (const r of rivers) if (Math.min(7, r.order) === o)
    line(r.pts, (x, y) => { // glint phase follows the ground so separate segments join up
      flow(x, y, o === 5 ? R.water + 4 : R.river + ((x + y) >> 1 & 7));
      if (o > 5) flow(x + 1, y, R.water + 3);
      if (o > 6) { flow(x, y + 1, R.water + 3); flow(x + 1, y + 1, R.water + 2); }
    });

  // ---- Roads: outline first, surface second, so junctions merge cleanly
  const by = (k) => roads.filter((r) => k.includes(r.kind));
  for (const r of by('S')) line(r.pts, (x, y) => { if (!wet(x, y)) put(x, y, R.sr); });
  for (const r of by('U')) line(r.pts, (x, y) => { put(x, y + 1, R.us); put(x + 1, y, R.us); });
  for (const r of by('U')) line(r.pts, (x, y) => put(x, y, R.us + 1));
  for (const r of by('IP')) line(r.pts, (x, y) => { for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) if ((i + 1) % 3 || (j + 1) % 3) put(x + i, y + j, R.hwy); });
  for (const r of [...by('P'), ...by('I')]) line(r.pts, (x, y) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + i, y + j, R.hwy + (r.kind === 'I' ? 1 : 2)); });

  // ---- Bridges: a pale deck on legs, with its shadow on the water
  if (look) {
    const over = (x, y) => wet(x, y) && (look.salt[y * W + x] || dist[y * W + x] > 2), legs = [], deck = [];
    for (const r of roads) line(r.pts, (x, y, s) => { if (!over(x, y)) return; deck.push([x, y, r.kind]); if (s % 6 < 2) legs.push([x, y]); });
    for (const [x, y] of deck) for (const [i, j] of [[1, 4], [2, 4]]) if (over(x + i, y + j)) { const p = (y + j) * W + x + i; map[p] = R.shoal + 6; }
    for (const [x, y] of legs) for (let j = 2; j < 5; j++) if (over(x, y + j)) put(x, y + j, R.urban + 3);
    for (const [x, y, k] of deck) { const w = k === 'S' ? 1 : 2; for (let j = -1; j <= w; j++) for (let i = -1; i <= w; i++) put(x + i, y + j, R.urban + (j === w || i === w ? 1 : 6)); }
    for (const [x, y, k] of deck) { put(x, y, k === 'S' ? R.urban + 4 : R.hwy + (k === 'U' ? 1 : 2)); if (k !== 'S') put(x + 1, y, k === 'U' ? R.hwy + 1 : R.hwy + 2); }
    // Harbours: cruise ships at the big ports, docks full of boats at the small ones
    const ART = { ship: ['......r.r......', '...wwwwwwwww...', '..wcwcwcwcwcw..', 'wwwwwwwwwwwwwww', '.BBBBBBBBBBBBB.', '..iiiiiiiiiii..'], marina: ['w.w.w.w.w', 'w.w.w.w.w', 'nnnnnnnnn', 'w.w.w.w.w', 'w.w.w.w.w'], sail: ['.w.', '.ww', '.ww', 'nnn'] };
    const DIM = { 1: R.pine, 2: R.water + 2, 3: R.water + 4, 4: R.water + 5, 5: R.sand + 2 }; // inks that give off no light, for animals
    const ring = new Set(['dolphins', 'turtle', 'manta', 'whale', 'rightwhales']), glowed = (rows, X, Y) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(X + i + a, Y + j + b, R.shoal + 5); })); // paler water around animals
    const sprite = (rows, X, Y) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') put(X + i, Y + j, DIM[c] ?? R[ICON_INK[c][0]] + ICON_INK[c][1]); }));
    for (const [what, lo, la] of look.harbors) {
      const [X, Y] = toPx([lo, la]).map(Math.round), rows = ART[what], w = rows[0].length, h = rows.length; let best = 1e9, at;
      for (let j = -26; j <= 26; j++) for (let i = -26; i <= 26; i++) { const d = Math.hypot(i, j); if (d >= best) continue; let ok = true; for (let b = 0; b < h && ok; b++) for (let a = 0; a < w; a++) { const p = (Y + j + b) * W + X + i + a; if (!look.salt[p] || (map[p] >= R.urban && map[p] < R.urban + 7)) { ok = false; break; } } if (ok) { best = d; at = [X + i, Y + j]; } }
      if (at) sprite(rows, ...at); else console.warn('no water for a', what, 'at', lo, la);
    }
    for (let gy = 0; gy * 34 < H; gy++) for (let gx = 0; gx * 38 < W; gx++) { const x = gx * 38 + Math.floor(hash(gx, gy, 63) * 30), y = gy * 34 + Math.floor(hash(gx, gy, 64) * 26), i = y * W + x; if (hash(gx, gy, 65) < 0.5 && look.salt[i] && look.salt[i + 3 * W + 2] && dist[i] > 7 && dist[i] < 34) sprite(ART.sail, x, y); }
    // Out at sea: fixed milestones first, then boats and animals spread thinly between them
    const used = [], clear = (rows, X, Y) => rows.every((r, j) => [...r].every((c, i) => look.salt[(Y + j) * W + X + i])), near = (x, y, d) => used.some(([a, b]) => Math.hypot(a - x, b - y) < d);
    for (const [what, lo, la] of look.sights) {
      const [x, y] = toPx([lo, la]).map(Math.round); used.push([x, y]);
      if (what === 'middlegrounds') { for (let j = -24; j <= 24; j++) for (let i = -13; i <= 13; i++) { const e = (i / 13) ** 2 + (j / 24) ** 2, s = noise((x + i) / 3, (y + j) / 2.6, 70), p = (y + j) * W + x + i; if (e < 1 && s > 0.45 + e * 0.35) map[p] = s > 0.62 + e * 0.2 ? R.reef + Math.floor(hash(i, j, 71) * 3) : R.shoal + 3; } continue; }
      const rows = SEA[what], X = x - (rows[0].length >> 1), Y = y - (rows.length >> 1); if (clear(rows, X, Y)) { if (ring.has(what)) glowed(rows, X, Y); sprite(rows, X, Y); } else console.warn('no water for a', what, 'at', lo, la);
    }
    const common = ['shrimper', 'dolphins', 'cargo', 'weed', 'turtle', 'gulls', 'angler', 'manta', 'sloop', 'tanker', 'dolphins', 'gulls'];
    for (let gy = 0; gy * 100 < H; gy++) for (let gx = 0; gx * 132 < W; gx++) {
      const x = gx * 132 + Math.floor(hash(gx, gy, 72) * 104), y = gy * 100 + Math.floor(hash(gx, gy, 73) * 76), i = y * W + x, what = common[(gx * 5 + gy * 3 + (gx * gy) % 4) % common.length];
      if (x >= W - 24 || y >= H - 14 || dist[i] < 36 || depth[i] < 6 || near(x, y, 55) || hash(gx, gy, 75) < 0.2) continue;
      if (what === 'weed') { for (let n = 0; n < 4; n++) for (let k = 0; k < 34; k++) { const X = x + k + n * 5, Y = y + n * 4 + Math.round(Math.sin(k / 5 + n) * 1.6); if (look.salt[Y * W + X] && hash(k, n * 9 + gx, 76) > 0.3) put(X, Y, R.marsh + (hash(k, n, 77) > 0.6 ? 2 : 1)); } continue; }
      const rows = hash(gx, gy, 78) > 0.5 ? SEA[what] : SEA[what].map((r) => [...r].reverse().join('')); if (clear(rows, x, y)) { if (ring.has(what)) glowed(rows, x, y); sprite(rows, x, y); }
    }
  }

  // ---- Landmarks
  for (const { kind: k, p: [x, y] } of landmarks) {
    if (k === 'airport') {
      for (let j = -6; j <= 6; j++) for (let i = -11; i <= 11; i++) put(x + i, y + j, Math.abs(j) > 5 || Math.abs(i) > 10 ? R.grass + 1 : R.grass + 2);
      for (const j of [-4, -2, 3, 5]) for (let i = -10; i <= 10; i++) put(x + i, y + j, i % 4 === 0 ? R.urban + 6 : R.urban + 1);
      box(x - 6, y, 13, 2, R.urban + 6, R.urban + 4);
      for (let i = -5; i < 7; i += 3) put(x + i, y + 2, R.glass + 2);
    }
  }

  // ---- Skylines
  const towers = [];
  skylines.forEach((t, n) => {
    if (t.size === 1) { towers.push({ x: t.x - 3, y: t.y + 2, w: 3, h: 4, c: 'brick', s: 0 }, { x: t.x + 1, y: t.y + 2, w: 3, h: 3, c: 'urban', s: 0 }, { x: t.x - 1, y: t.y + 3, w: 3, h: 4, c: 'court', s: 0 }); return; }
    const count = [0, 0, 5, 9, 15, 26][t.size], rad = [0, 0, 4.5, 6.5, 8.5, 12][t.size], tall = [0, 0, 5, 7, 11, 17][t.size];
    for (let k = 0, tries = 0; k < count && tries < 400; tries++) {
      const a = hash(n, tries, 30) * 6.283, r = Math.sqrt(hash(n, tries, 31)) * rad, x = Math.round(t.x + Math.cos(a) * r), y = Math.round(t.y + Math.sin(a) * r * 0.75);
      if (towers.some((o) => Math.abs(o.x - x) < 3 && Math.abs(o.y - y) < 2)) continue;
      const cs = hash(n, tries, 32);
      towers.push({ x: x - 1, y, w: hash(n, tries, 33) > 0.6 ? 4 : 3, h: Math.max(3, Math.round(tall * (1 - r / rad / 1.5) * (0.65 + hash(n, tries, 34) * 0.45))), c: cs < 0.3 ? 'glass' : cs < 0.45 && t.size < 5 ? 'brick' : 'urban', s: hash(n, tries, 35), spire: t.size === 5 && k < 3 });
      k++;
    }
  });
  towers.sort((a, b) => a.y - b.y);
  for (const t of towers) {
    const [face, side, roof] = t.c === 'glass' ? [R.glass + 1, R.glass, R.glass + 2] : t.c === 'brick' ? [R.brick + 1, R.brick, R.brick + 2] : t.c === 'court' ? [R.urban + 6, R.urban + 4, R.window] : [R.urban + 4, R.urban + 2, R.urban + 6];
    for (let i = 0; i < t.w + 1; i++) put(t.x + i + 1, t.y + 1, R.urban);
    for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) {
      let c = i === t.w - 1 ? side : face;
      if (j > 0 && j % 2 === 0 && i < t.w - 1 && hash(t.x + i, t.y - j, 36) > 0.45) c = t.c === 'glass' ? R.glass + 2 : t.c === 'court' ? R.urban + 5 : hash(t.x + i, t.y - j, 37) > 0.7 ? R.window : R.urban + 1;
      put(t.x + i, t.y - j, c);
    }
    for (let i = 0; i < t.w; i++) put(t.x + i, t.y - t.h, roof);
    if (t.spire) for (let j = 1; j < 5; j++) put(t.x + 1, t.y - t.h - j, j < 3 ? R.urban + 5 : R.urban + 6);
    if (t.c === 'court') { put(t.x + 1, t.y - t.h - 1, R.urban + 6); put(t.x + 1, t.y - t.h - 2, R.window); }
  }

  // ---- State line, and mark everything beyond it
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (!mask[i]) continue;
    let out = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (!mask[j] && !(isWater[j] && sea[j])) out = 1;
    if (out) map[i] = R.border + ((x + y) % 6 < 4 ? 1 : 0);
  }
  // Landmark icons go over everything else and stay bright even where they overhang the border
  const icon = new Uint8Array(N);
  for (const { kind: k, p: [x, y] } of landmarks) {
    const rows = ICONS[k]?.trim().split('\n'); if (!rows) continue;
    const w = Math.max(...rows.map((r) => r.length)), X = x - (w >> 1), Y = y - (rows.length >> 1);
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '.') return; const [ramp, n] = ICON_INK[c]; put(X + i, Y + j, R[ramp] + n); icon[(Y + j) * W + X + i] = 1; }));
  }
  for (let i = 0; i < N; i++) if (!home[i] && !sea[i] && !icon[i]) map[i] |= 128;

  // ---- Overview: the whole region, small enough for the 176 by 196 frame on the results screen
  const k = Math.max(W / 176, H / 196), ow = Math.floor(W / k + 1e-9), oh = Math.floor(H / k + 1e-9), ov = new Uint8Array(ow * oh);
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    let wtr = 0, seaN = 0, inn = 0, town = 0, sh = 0, n = 0; const cnt = new Float32Array(names.length);
    for (let j = Math.floor(y * k); j < (y + 1) * k && j < H; j++) for (let i = Math.floor(x * k); i < (x + 1) * k && i < W; i++) { const p = j * W + i; n++; wtr += isWater[p]; seaN += sea[p]; inn += mask[p]; town += isTown[p]; sh += shade[p]; cnt[plain[p]]++; }
    const b = bayer(x, y); let best = 0; for (let j = 1; j < cnt.length; j++) if (cnt[j] > cnt[best]) best = j;
    const s = Math.round((sh / n) * 3 + (b - 0.5) * 0.6);
    let c = { pine: R.pine + clamp(4 + s, 1, 6), decid: R.decid + clamp(4 + s, 1, 6), swamp: R.swamp + 3, marsh: R.marsh + 2, scrub: R.scrub + 1, farm: b > 0.6 ? R.wheat + 1 : R.grass + 3 }[names[best]];
    if (town / n > 0.4) c = b > 0.5 ? R.urban + 5 : R.urban + 4;
    if (wtr / n > 0.5) c = seaN ? R.water + (b > 0.5 ? 2 : 1) : R.water + 3;
    ov[y * ow + x] = c | (inn / n < 0.5 && !seaN ? 128 : 0);
  }
  const small = (list, c) => { for (const r of list) line(r.pts, (X, Y) => { const x = Math.floor(X / k), y = Math.floor(Y / k); if (x >= 0 && y >= 0 && x < ow && y < oh) ov[y * ow + x] = c | (ov[y * ow + x] & 128); }); };
  small(rivers.filter((r) => r.order >= 6), R.water + 4);
  small(by('I'), R.hwy + 1);
  const ovIn = Uint8Array.from(ov, (_, i) => { const x = i % ow, y = (i / ow) | 0; return mask[Math.floor((y + 0.5) * k) * W + Math.floor((x + 0.5) * k)]; });
  for (let y = 1; y < oh - 1; y++) for (let x = 1; x < ow - 1; x++) { const i = y * ow + x; if (ovIn[i] && !(ovIn[i - 1] && ovIn[i + 1] && ovIn[i - ow] && ovIn[i + ow])) ov[i] = R.border; }
  if (look) for (let i = 0; i < ow * oh; i++) { const c = ov[i] & 127; if (c === R.wheat + 1) ov[i] += R.grass + 3 - c; }
  const colours = (...ks) => ks.flatMap((n) => (look?.extra[n] ?? look?.stands[n]?.[1] ?? RAMPS[n] ?? CYCLES[n]).map((_, i) => R[n] + i));
  const terrain = { water: colours('water', 'river', 'glint', 'swell', 'foam', ...(look ? ['shoal', 'reef'] : [])), open: colours('grass', 'scrub', ...(look ? [] : ['wheat']), 'green', 'soil', 'clay', ...(look ? [] : ['cotton']), 'sand') };
  return { map, palette: own, shallows: look ? [R.shoal, R.shoal + look.extra.shoal.length - 1] : undefined, cycles, terrain, overview: ov, overviewInfo: { w: ow, h: oh, scale: k } };
}
