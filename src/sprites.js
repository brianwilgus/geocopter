// The helicopter is modelled as a few shapes and rasterised at 32 headings on load,
// so it stays crisp and is lit from the north-west whichever way it faces.
import { hex } from './screen.js';

export const HEADINGS = 32, HS = 33; // sprite size
const ramp = (...c) => c.map(hex);
const PAL = {
  red: ramp('#6b1626', '#a8202c', '#e0383a', '#ff7a5c'), white: ramp('#8c93a8', '#c4cad6', '#f2f4f6', '#ffffff'),
  glass: ramp('#12405e', '#1f7296', '#48b4d0', '#d2f6fa'), grey: ramp('#2b2f40', '#50566a', '#838a9c', '#b9bfca'),
};
export const OUTLINE = hex('#1a1426');
const ell = (cx, cy, rx, ry) => (x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry; return u * u + v * v <= 1 ? [u, v] : null; };
const box = (x0, y0, x1, y1) => (x, y) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [((x - x0) / (x1 - x0)) * 2 - 1, 0] : null);
const SHAPES = [ // drawn in order, nose toward -y
  ['grey', box(-5.9, -6.5, -4.7, 5)], ['grey', box(4.7, -6.5, 5.9, 5)],
  ['grey', box(-5, -4.2, 5, -3.2)], ['grey', box(-5, 2.2, 5, 3.2)],
  ['white', box(-4, 11.2, 4, 13)],
  ['red', (x, y) => { const w = 1.9 - (y - 4) * 0.07; return y > 4 && y < 15.6 && Math.abs(x) < w ? [x / w, 0] : null; }],
  ['red', box(-0.9, 13, 0.9, 16.2)],
  ['red', ell(0, -1.6, 4.5, 8.2)],
  ['white', (x, y) => (y > 0.6 && y < 2.4 ? ell(0, -1.6, 4.5, 8.2)(x, y) : null)],
  ['glass', ell(0, -6.1, 3.2, 3.1)],
  ['grey', ell(0, 0.2, 2.1, 2.9)],
];

export const SIZES = 5; // drawn smaller near the ground, so height reads clearly
export const buildFleet = () => Array.from({ length: SIZES }, (_, i) => buildHelicopter(0.72 + (0.28 * i) / (SIZES - 1)));
function buildHelicopter(size) {
  const c = (HS - 1) / 2, frames = [];
  for (let a = 0; a < HEADINGS; a++) {
    const t = (a / HEADINGS) * Math.PI * 2, co = Math.cos(t), si = Math.sin(t), px = new Uint32Array(HS * HS);
    for (let y = 0; y < HS; y++) for (let x = 0; x < HS; x++) {
      const votes = new Map(); let hit = 0;
      for (let s = 0; s < 9; s++) {
        const dx = x - c + ((s % 3) - 1) / 3, dy = y - c + (((s / 3) | 0) - 1) / 3, u = (dx * co + dy * si) / size, v = (-dx * si + dy * co) / size;
        let col = 0;
        for (const [p, f] of SHAPES) {
          const n = f(u, v); if (!n) continue;
          const nx = n[0] * co - n[1] * si, ny = n[0] * si + n[1] * co, l = -(nx + ny) * 0.75; // light from the north-west
          col = PAL[p][l > 0.75 ? 3 : l > -0.15 ? 2 : l > -0.7 ? 1 : 0];
        }
        if (col) { hit++; votes.set(col, (votes.get(col) ?? 0) + 1); }
      }
      if (hit >= 4) px[y * HS + x] = [...votes].sort((p, q) => q[1] - p[1])[0][0];
    }
    const o = px.slice();
    for (let y = 1; y < HS - 1; y++) for (let x = 1; x < HS - 1; x++) { const i = y * HS + x; if (!px[i] && (px[i - 1] || px[i + 1] || px[i - HS] || px[i + HS])) o[i] = OUTLINE; }
    frames.push(o);
  }
  return frames;
}

// '.' clear, 'o' outline, others index the colours passed when drawing
export const ART = {
  interstate: ['.ooo.ooo.', 'orrrorrro', 'orrrrrrro', 'owwwwwwwo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', 'obbbbbbbo', '.obbbbbo.', '..obbbo..', '...ooo...'],
  flag: ['og...', 'oggg.', 'oGGGG', 'oGG..', 'o....', 'o....'],
};
