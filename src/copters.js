// The helicopter fleet: how each machine looks, flies and sounds.
// Every machine is a list of simple shapes, drawn twice: from above for flying
// (nose toward -y) and from the side for the hangar (nose toward +x). Later shapes cover earlier ones.
import { hex, rgb } from './screen.js';

const lerp = (a, b, t) => a + (b - a) * t;
/** Smooth curve through [at, value, value...] rows; flat outside them. */
function curve(rows) {
  return (at, k = 1) => {
    if (at <= rows[0][0]) return rows[0][k]; if (at >= rows.at(-1)[0]) return rows.at(-1)[k];
    let i = 1; while (rows[i][0] < at) i++;
    const slope = (n) => { if (n < 1 || n >= rows.length - 1) return 0; const a = (rows[n][k] - rows[n - 1][k]) / (rows[n][0] - rows[n - 1][0]), b = (rows[n + 1][k] - rows[n][k]) / (rows[n + 1][0] - rows[n][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    const p = rows[i - 1], q = rows[i], h = q[0] - p[0], t = (at - p[0]) / h, m0 = i === 1 ? (q[k] - p[k]) / h : slope(i - 1), m1 = i === rows.length - 1 ? (q[k] - p[k]) / h : slope(i);
    return (2 * t ** 3 - 3 * t * t + 1) * p[k] + (t ** 3 - 2 * t * t + t) * h * m0 + (3 * t * t - 2 * t ** 3) * q[k] + (t ** 3 - t * t) * h * m1;
  };
}
// Each shape answers: is this point inside, and which way does the surface face there ([right, down], or null)?
const ell = (cx, cy, rx, ry = rx) => (x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry; return u * u + v * v <= 1 ? [u, v] : null; };
const ring = (cx, cy, r, w) => (x, y) => { const d = Math.hypot(x - cx, y - cy); return Math.abs(d - r) <= w / 2 ? [((x - cx) / d) * 0.6, ((y - cy) / d) * 0.6] : null; };
const box = (x0, y0, x1, y1) => (x, y) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [((x - x0) / (x1 - x0)) * 2 - 1, 0] : null);
const slab = (x0, y0, x1, y1) => (x, y) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 ? [0, ((y - y0) / (y1 - y0)) * 2 - 1] : null);
const line = (x0, y0, x1, y1, w = 1) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1; return (x, y) => { const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l)); return Math.hypot(x - x0 - t * dx, y - y0 - t * dy) <= w / 2 ? [0, 0] : null; }; };
const poly = (...p) => (x, y) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on ? [0, 0] : null; };
/** A body seen from above: rows of [y, half width]. */
const hull = (...rows) => { const w = curve(rows); return (x, y) => { if (y < rows[0][0] || y > rows.at(-1)[0]) return null; const h = w(y); return Math.abs(x) <= h ? [x / h, y < rows[0][0] + 3 ? -0.4 : 0] : null; }; };
/** A body seen from the side: rows of [x, top, bottom]. */
const body = (...rows) => { const c = curve(rows); return (x, y) => { if (x < rows[0][0] || x > rows.at(-1)[0]) return null; const t = c(x, 1), b = c(x, 2); return y >= t && y <= b ? [0, ((y - t) / (b - t || 1)) * 2 - 1] : null; }; };
const both = (f) => (x, y) => { const n = f(Math.abs(x), y); return n && [x < 0 ? -n[0] : n[0], n[1]]; }; // the same on the left and right
const cut = (f, keep) => (x, y) => { const n = f(x, y); return n && keep(x, y) ? n : null; };        // part of a shape
const any = (...fs) => (x, y) => { for (const f of fs) { const n = f(x, y); if (n) return n; } return null; };

// ---- Pieces shared by several machines, seen from the side ----
const skids = (x0, x1, y, top, a, b) => [['metal', line(a, top, a - 3, y, 1.5)], ['metal', line(b, top, b + 3, y, 1.5)], ['metal', any(line(x0, y, x1, y, 1.8), line(x1, y, x1 + 5, y - 3.5, 1.8))]];
/** A plain first-aid cross on a white panel. */
const cross = (x, y, k) => [['white', slab(x - k * 2, y - k * 2, x + k * 2, y + k * 2)], ['aid', any(slab(x - k * 0.55, y - k * 1.5, x + k * 0.55, y + k * 1.5), slab(x - k * 1.5, y - k * 0.55, x + k * 1.5, y + k * 0.55))]];
const mast = (x, y0, y1) => [['dark', slab(x - 1.2, y0, x + 1.2, y1)], ['metal', slab(x - 4, y0 - 1, x + 4, y0 + 1.4)]];
const wheel = (x, y, r) => [['dark', ell(x, y, r)], ['metal', ell(x, y, r * 0.45)]];
const lattice = (x0, t0, b0, x1, t1, b1, n) => { const f = [line(x0, t0, x1, t1, 1.3), line(x0, b0, x1, b1, 1.3)]; for (let i = 0; i < n; i++) { const p = i / n, q = (i + 1) / n, m = (p + q) / 2; f.push(line(lerp(x0, x1, p), lerp(b0, b1, p), lerp(x0, x1, m), lerp(t0, t1, m), 0.9), line(lerp(x0, x1, m), lerp(t0, t1, m), lerp(x0, x1, q), lerp(b0, b1, q), 0.9)); } return any(...f); };
const letters = { N: ['1001', '1101', '1011', '1001', '1001'], E: ['111', '100', '110', '100', '111'], W: ['10001', '10001', '10101', '11011', '10001'], 0: ['111', '101', '101', '101', '111'], 1: ['1', '1', '1', '1', '1'], 4: ['101', '101', '111', '001', '001'], 6: ['111', '100', '111', '101', '111'], P: ['111', '101', '111', '100', '100'], S: ['011', '100', '010', '001', '110'], 5: ['111', '100', '110', '001', '110'], 7: ['111', '001', '010', '010', '010'], C: ['011', '100', '100', '100', '011'], G: ['011', '100', '101', '101', '011'], U: ['101', '101', '101', '101', '111'], A: ['010', '101', '111', '101', '101'], T: ['111', '010', '010', '010', '010'], R: ['110', '101', '110', '101', '101'], O: ['010', '101', '101', '101', '010'], D: ['110', '101', '101', '101', '110'], Y: ['101', '101', '010', '010', '010'], V: ['101', '101', '101', '101', '010'], F: ['111', '100', '110', '100', '100'], L: ['100', '100', '100', '100', '111'], M: ['101', '111', '111', '101', '101'], 8: ['111', '101', '111', '101', '111'], ' ': ['0', '0', '0', '0', '0'] };
const words = (text, x, y, k = 1) => { const on = new Set(); let at = 0; for (const c of text) { letters[c].forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') on.add(`${at + i},${j}`); })); at += letters[c][0].length + 1; } return (px, py) => (on.has(`${Math.floor((px - x) / k)},${Math.floor((py - y) / k)}`) ? [0, 0] : null); };

const jet = hull([-12.5, 0.6], [-11.5, 2.4], [-8.5, 4], [-4, 4.6], [1, 4.3], [4, 2.9], [6.5, 1.6], [18, 0.9]);
const jetSide = body([14, 30, 33.5], [60, 27.5, 34], [80, 22, 41], [92, 19.5, 47], [112, 20, 49.5], [126, 24, 49], [136, 32, 47.5], [142, 40, 44]);
const egg = hull([-11, 0.8], [-10, 3], [-7.5, 5], [-3.5, 5.8], [0.5, 5.2], [4, 3], [6, 1.5], [15, 0.9]);
const eggSide = body([26, 29, 32.5], [70, 26, 33], [84, 20, 42], [98, 16.5, 49], [114, 17, 51], [128, 23, 49], [136, 31, 44.5], [139, 36, 40]);
const hawk = hull([-18, 1.2], [-17, 3], [-14, 4.8], [-10, 5.8], [5, 6], [8.5, 4.8], [12, 3], [23, 1.7]);
const hawkSide = body([8, 27, 33], [22, 28, 35], [52, 25.5, 42], [64, 20.5, 48], [80, 18, 50], [124, 18.5, 50], [138, 23, 50], [148, 32, 49], [156, 36, 47], [159, 40, 45]);
const dolphin = hull([-15.5, 0.6], [-13.5, 2.8], [-10, 4.7], [-5, 5.3], [3, 5], [7, 3.4], [11, 2], [21, 1.5]);
const dolphinSide = body([14, 25, 36], [28, 27, 35], [58, 25.5, 38], [74, 20, 46], [90, 17.5, 49], [116, 18, 50], [130, 24, 49.5], [142, 34, 48], [152, 41, 45.5]);
const star = hull([-13, 1.4], [-12, 3.6], [-9, 5.3], [-3, 5.6], [2, 5], [5, 3.2], [8, 1.8], [20, 1.1]);
const starSide = body([12, 28, 32.5], [60, 26, 34], [78, 20, 44], [92, 17.5, 49.5], [110, 18, 51], [124, 23, 50.5], [134, 31, 48.5], [140, 39, 45]);
const wolf = hull([-19, 0.3], [-16, 2], [-11, 4], [-5, 5], [4, 4.8], [8, 3], [12, 1.8], [22, 1.2]);
const wolfSide = body([8, 27, 32], [56, 25, 35], [74, 20, 44], [90, 17.5, 48], [112, 18.5, 48.5], [128, 25, 48], [144, 34, 46.5], [158, 41.5, 44]);
const dart = hull([-20, 0.3], [-10, 3.2], [-2, 5.4], [5, 4.8], [10, 3], [17, 2.2]);
const dartSide = body([16, 29, 36], [40, 25, 40], [70, 19, 45], [96, 18, 47], [120, 25, 47], [142, 35, 45], [162, 42, 43.5]);
const pod = hull([-15, 0.6], [-12.5, 2.8], [-8, 4.4], [0, 5], [7, 4.4], [12, 3], [17, 1.6]);
const podSide = body([22, 29, 36], [40, 24, 42], [66, 18.5, 47], [96, 17.5, 49], [120, 23, 48.5], [138, 33, 46], [148, 39, 43]);

/** What each family does better than the others. 1 is the helicopter everyone starts with, and nothing is worse than it at both. */
const SCOUT = { speed: 1, turn: 1.1 }, VINTAGE = { speed: 1.04, turn: 1.6 }, NEWS = { speed: 1.14, turn: 1.15 }, GUARD = { speed: 1.24, turn: 0.95 }, FUTURE = { speed: 1.36, turn: 1.35 }, UFO = { speed: 1.5, turn: 2.2 };

/**
 * paints: [name, main, trim, accent, options]. main, trim and accent are paint; other materials look the same on every machine.
 * lamp: the blinking tail light, from above and from the side. voice: see audio.js.
 */
export const FLEET = [
  { id: 'ranger', name: 'RANGER', family: 'SCOUT', stats: SCOUT, voice: 'scout', about: 'A nimble little ship and a friend to every new pilot.', lamp: [[0, 20.4], [7, 13]], rotor: { n: 2, R: 17, w: 1.6 },
    paints: [['CHERRY', '#d8342e', '#f4f1e8', '#f4b52c'], ['BLUEBIRD', '#2f7fd0', '#f4f1e8', '#ffd24a'], ['TREETOP', '#3a9a52', '#f4e9c0', '#e8742c']],
      top: [['metal', both(box(5.7, -8.5, 6.7, 6.5))], ['metal', both(line(5.8, -8.4, 5.1, -10, 1))], ['metal', slab(-6, -4.8, 6, -3.9)], ['metal', slab(-6, 2.4, 6, 3.3)],
        ['trim', slab(-5.6, 10.6, 5.6, 12.8)], ['main', both(slab(4.7, 9.9, 5.8, 13.4))], ['main', jet], ['trim', cut(jet, (x, y) => Math.abs(x) > 1.1 + (y + 6) * 0.13 && y > -4)], ['main', cut(jet, (x, y) => Math.abs(x) > 2 + (y + 6) * 0.13 && y > -4)],
        ['glass', cut(jet, (x, y) => y < -5.4 && y > -11.6 && Math.abs(x) > 0.45)], ['glass', cut(jet, (x, y) => y > -4.4 && y < -1 && Math.abs(x) > 3)], ['main', hull([-4.6, 0.8], [-2, 2.2], [3, 2.1], [6, 1])], ['dark', both(ell(1.3, 4.4, 0.7, 1.1))],
        ['accent', box(-0.55, 14.5, 0.55, 20)], ['dark', box(1.4, 14.6, 2.3, 20.4)]],
      side: [...skids(82, 130, 59, 47, 92, 118), ['main', poly([18, 32], [8, 12], [14, 12], [28, 29])], ['accent', poly([10.5, 18], [8, 12], [14, 12], [18, 18])], ['main', poly([16, 32], [10, 46], [15, 46], [26, 33])], ['main', jetSide], ['trim', cut(jetSide, (x, y) => y > 36 - (x - 60) * 0.02 && y < 40.5 && x > 60)], ['accent', cut(jetSide, (x, y) => y >= 40.5 && y < 42 && x > 72)],
        ['trim', cut(jetSide, (x, y) => x < 60 && y > 31)], ['trim', slab(38, 28.5, 50, 31)], ['main', body([74, 21, 24], [84, 14.5, 24], [100, 13.5, 24], [112, 18, 24], [116, 21, 24])], ['dark', slab(76, 18, 82, 21)], ...mast(98, 8, 14),
        ['glass', cut(jetSide, (x, y) => x > 117 && y < 40 && y > 22)], ['glass', cut(jetSide, (x, y) => x > 103 && x < 114.5 && y > 22.5 && y < 34.5)], ['glass', cut(jetSide, (x, y) => x > 88 && x < 100.5 && y > 22.5 && y < 34.5)], ['shade', any(line(101.8, 21, 101.8, 49, 0.9), line(115.8, 21, 115.8, 49, 0.9))], ['light', ell(140, 43, 1.4)]], hub: [98, 7, 66], tail: [13, 29, 9] },
  { id: 'bumblebee', name: 'BUMBLEBEE', family: 'SCOUT', stats: SCOUT, voice: 'buzz', about: 'Small, round and loud. Five blades make it buzz.', lamp: [[0, 17.4], [17, 13]], rotor: { n: 5, R: 14, w: 1 },
    paints: [['BUMBLEBEE', '#f6c22e', '#22242e', '#f4f1e8'], ['CLEMENTINE', '#e4562a', '#f6ecd2', '#22242e'], ['BEACH DAY', '#4cb8c4', '#f4f1e8', '#e8508c']],
      top: [['metal', both(box(5.9, -8, 6.8, 5))], ['metal', slab(-6, -4.6, 6, -3.8)], ['metal', slab(-6, 1.6, 6, 2.4)], ['main', egg], ['trim', cut(egg, (x, y) => y > 1.2 && y < 3)], ['trim', cut(egg, (x, y) => (y > 6.5 && y < 8.5) || (y > 10.5 && y < 12.5))],
        ['glass', cut(egg, (x, y) => y < -4.2 && Math.abs(x) > 0.5)], ['glass', cut(egg, (x, y) => y > -3.4 && y < -0.4 && Math.abs(x) > 3.6)], ['trim', hull([-3.4, 0.8], [-1, 2.4], [2.4, 2], [4.6, 1])], ['trim', slab(-5, 13.4, 5, 15.4)], ['accent', both(slab(4, 13.4, 5, 15.4))], ['main', box(-0.6, 12, 0.6, 17)], ['dark', box(-2.4, 12, -1.6, 17.4)]],
      side: [...skids(84, 128, 59, 48, 94, 116), ['main', poly([24, 31], [18, 10], [25, 10], [38, 29])], ['trim', slab(12, 8, 32, 11)], ['main', eggSide], ['trim', cut(eggSide, (x) => (x > 40 && x < 47) || (x > 54 && x < 61) || (x > 78 && x < 86))], ['trim', cut(eggSide, (x, y) => y > 45 && x > 86)],
        ['trim', body([78, 20, 24], [88, 11.5, 24], [104, 10.5, 24], [114, 16, 24], [117, 19, 24])], ...mast(100, 6, 11), ['glass', cut(eggSide, (x, y) => x > 116 && y < 45 && y > 20)], ['glass', cut(ell(105, 30, 8, 8.5), (x) => x > 98)], ['glass', cut(ell(94, 30, 6, 7.5), (x) => x < 96)], ['shade', any(line(97, 19, 97, 48, 0.9), line(114.6, 18, 114.6, 50, 0.9))], ['dark', slab(76, 27, 81, 30.5)], ['light', ell(133, 46, 1.4)]], hub: [100, 5, 52], tail: [24, 27, 8] },
  { id: 'seahawk', name: 'SEAHAWK', family: 'COAST GUARD', stats: GUARD, voice: 'heavy', about: 'The biggest ship in the hangar. Fast, but it needs room to turn.', lamp: [[0, 24.4], [3, 7]], rotor: { n: 4, R: 20, w: 1.7 },
    paints: [['CUTTER WHITE', '#f2f3f0', '#ee5a24', '#1f3f8c', { side: [['accent', words('COAST GUARD', 82, 37)]] }], ['NAVY GREY', '#8d99a8', '#3a4658', '#f0c040', { side: [['accent', words('NAVY', 90, 37)]] }], ['ARMY GREEN', '#66743c', '#3a4426', '#1c2018', { side: [['accent', words('ARMY', 90, 37)]] }], ['DESERT GOLD', '#e8a82c', '#1f2c44', '#f2f3f0', { side: [['accent', words('RESCUE', 88, 37)]] }]],
      top: [['metal', slab(-9, -4.2, 9, -2)], ['dark', both(ell(7.2, -8, 0.9, 1.8))], ['main', both(ell(9.4, -3.2, 1.7, 5.4))], ['trim', both(cut(ell(9.4, -3.2, 1.7, 5.4), (x, y) => y < -6))], ['main', slab(-8, 18.6, 8, 22)], ['trim', both(slab(6.3, 18.6, 8, 22))], ['main', hawk], ['dark', cut(hawk, (x, y) => y < -15.6)],
        ['glass', cut(hawk, (x, y) => y > -14.8 && y < -11 && Math.abs(x) > 0.5)], ['trim', cut(hawk, (x, y) => y + Math.abs(x) * 0.35 > 5.6 && y + Math.abs(x) * 0.35 < 10)], ['accent', cut(hawk, (x, y) => y + Math.abs(x) * 0.35 > 10.6 && y + Math.abs(x) * 0.35 < 11.8)],
        ['metal', both(hull2(3.1, [-7, 1], [-5, 1.7], [3, 1.7], [6, 1]))], ['dark', both(ell(3.1, -6.6, 1.1, 0.9))], ['main', hull([-8, 1], [-4, 1.9], [5, 1.8], [8, 1])], ['dark', both(ell(3.1, 5.6, 1, 0.9))], ['main', box(-0.8, 18, 0.8, 24)], ['dark', box(1.7, 19, 2.6, 24.6)]],
      side: [...wheel(124, 56, 4), ['metal', line(122, 48, 124, 56, 2)], ['metal', line(46, 38, 40, 57, 1.8)], ...wheel(40, 57, 3), ['main', poly([10, 32], [2, 6], [12, 6], [30, 28])], ['trim', poly([4.2, 13], [2, 6], [12, 6], [16.5, 13])], ['main', slab(8, 31, 30, 34)], ['main', hawkSide], ['trim', cut(hawkSide, (x, y) => x - (50 - y) * 0.5 > 62 && x - (50 - y) * 0.5 < 73)], ['accent', cut(hawkSide, (x, y) => x - (50 - y) * 0.5 > 57.5 && x - (50 - y) * 0.5 < 60)],
        ['main', body([70, 17, 22], [80, 10, 22], [108, 9, 22], [120, 14, 22], [126, 19, 22])], ['dark', ell(121, 16.5, 2.4, 2.8)], ['metal', slab(76, 12.5, 82, 16.5)], ...mast(98, 4, 10), ['dark', cut(hawkSide, (x) => x > 150)], ['glass', cut(hawkSide, (x, y) => x > 137 && x < 149 && y < 37)], ['glass', cut(hawkSide, (x, y) => x > 127 && x < 134.5 && y > 24 && y < 35)],
        ['glass', slab(101, 24, 109, 31)], ['glass', slab(89, 24, 97, 31)], ['shade', any(line(112, 20, 112, 49, 0.9), line(86, 20, 86, 49, 0.9), line(125.5, 21, 125.5, 49, 0.9))], ['main', body([84, 46, 47], [88, 43.5, 50], [112, 43.5, 50], [118, 46, 47.5])], ['trim', cut(body([84, 46, 47], [88, 43.5, 50], [112, 43.5, 50], [118, 46, 47.5]), (x) => x > 110)], ['metal', line(110, 14, 116, 21, 1.4)], ['accent', words('6048', 32, 28)], ['light', ell(140, 49, 1.4)]], hub: [98, 3, 78], tail: [8, 10, 12] },
  { id: 'dolphin', name: 'DOLPHIN', family: 'COAST GUARD', stats: GUARD, voice: 'fan', about: 'First class air travel, with a quiet fan in the tail.', lamp: [[0, 23.4], [3, 7]], rotor: { n: 4, R: 17, w: 1.2 },
    paints: [['EXECUTIVE', '#f4f4f0', '#24427c', '#d8a840'], ['BURGUNDY', '#7c1f38', '#e8dcc4', '#d8a840'], ['SEA RESCUE', '#e8432a', '#f4f4f0', '#1f2c44', { side: [['trim', words('RESCUE', 80, 39)]] }]],
      top: [['trim', slab(-7, 15, 7, 17.4)], ['main', both(slab(6, 13.6, 7.4, 19))], ['main', dolphin], ['trim', cut(dolphin, (x, y) => y - Math.abs(x) * 0.5 > 3 && y - Math.abs(x) * 0.5 < 6.4)], ['dark', cut(dolphin, (x, y) => y < -13)], ['glass', cut(dolphin, (x, y) => y > -12.4 && y < -7.4 && Math.abs(x) > 0.5)], ['glass', cut(dolphin, (x, y) => y > -6.4 && y < -2 && Math.abs(x) > 3.8)],
        ['trim', hull([-5.6, 0.8], [-2, 2.7], [3, 2.6], [7, 1])], ['dark', both(ell(1.5, 5, 0.8, 1.2))], ['accent', box(-0.8, 17, 0.8, 23)], ['main', cut(dolphin, (x, y) => y > 18.6 && Math.abs(x) > 0.8)]],
      side: [...wheel(132, 55, 3.2), ['metal', line(131, 48, 132, 55, 1.6)], ...wheel(84, 55, 3.6), ['metal', line(86, 47, 84, 55, 1.8)], ['main', poly([8, 30], [2, 6], [12, 6], [30, 27])], ['main', ell(18, 31, 11, 10.5)], ['main', dolphinSide], ['dark', ell(18, 31, 7.2)], ['metal', ring(18, 31, 7.2, 1.4)], ['metal', any(line(11.5, 31, 24.5, 31, 0.9), line(18, 24.5, 18, 37.5, 0.9), line(13.4, 26.4, 22.6, 35.6, 0.9), line(22.6, 26.4, 13.4, 35.6, 0.9))], ['metal', ell(18, 31, 1.8)],
        ['trim', cut(dolphinSide, (x, y) => x - (50 - y) * 0.7 > 60 && x - (50 - y) * 0.7 < 72)], ['trim', words('N41GC', 41, 28)], ['accent', slab(36, 24, 39.5, 37)], ['trim', body([68, 21, 24], [80, 11.5, 24], [102, 10.5, 24], [114, 16, 24], [120, 20, 24])], ['dark', slab(76, 15, 82, 18.5)], ...mast(98, 5, 11), ['dark', cut(dolphinSide, (x) => x > 146)], ['glass', cut(dolphinSide, (x, y) => x > 122 && x < 145 && y < 39)], ['glass', slab(108, 23.5, 119, 34)], ['glass', slab(94, 23.5, 104.5, 34)], ['shade', any(line(106, 19, 106, 49, 0.9), line(120.6, 21, 120.6, 49, 0.9), line(92, 19, 92, 49, 0.9))], ['light', ell(144, 46.5, 1.4)]], hub: [98, 4, 68] },
  { id: 'channel5', name: 'CHANNEL 5', family: 'NEWS CHOPPER', stats: NEWS, voice: 'chop', about: 'Live from the scene since 1983. Film at eleven.', lamp: [[0, 22], [6, 11]], rotor: { n: 3, R: 17, w: 1.5 },
    paints: [['SUNSET', '#f4efe0', '#ec6a24', '#a8283c'], ['PRIME TIME', '#24386e', '#f0b030', '#e8503c'], ['SEVENTIES', '#6e3a24', '#f0a030', '#f4e4b8']],
      top: [['metal', both(box(5.9, -8.8, 6.9, 6.4))], ['metal', slab(-6, -5, 6, -4.1)], ['metal', slab(-6, 2.4, 6, 3.3)], ['main', slab(-5.4, 12.6, 5.4, 14.8)], ['trim', both(slab(4, 12.6, 5.4, 14.8))], ['main', star], ['trim', cut(star, (x, y) => Math.abs(x) > 2.4 && Math.abs(x) < 3.5 && y > -5)], ['accent', cut(star, (x, y) => Math.abs(x) >= 3.5 && Math.abs(x) < 4.6 && y > -5)], ['trim', cut(star, (x, y) => y > 9 && y < 10.8)], ['accent', cut(star, (x, y) => y > 10.8 && y < 12)],
        ['glass', cut(star, (x, y) => y < -5.6 && y > -12 && Math.abs(x) > 0.5)], ['main', hull([-4.6, 1], [-2, 2.3], [3, 2.2], [6.6, 1])], ['dark', both(ell(1.2, 5, 0.7, 1.1))], ['dark', ell(-3, -13, 2)], ['glass', ell(-3, -13.6, 1)], ['metal', line(3.4, 4, 5.4, 8, 0.9)], ['main', box(-0.6, 15.6, 0.6, 21.6)], ['dark', box(1.5, 16, 2.4, 21.8)]],
      side: [...skids(82, 130, 60, 48, 92, 118), ['main', poly([16, 31], [6, 10], [13, 10], [28, 28])], ['trim', poly([8.4, 15], [6, 10], [13, 10], [16.6, 15])], ['accent', poly([10.3, 19], [8.4, 15], [16.6, 15], [19.6, 19])], ['main', poly([14, 31], [10, 43], [15, 43], [26, 33])], ['main', starSide],
        ['trim', cut(starSide, (x, y) => { const s = y - (x < 80 ? 27.5 + (80 - x) * 0.02 : 27.5 + (x - 80) * 0.36); return x < 117 && s > 0 && s < 3; })], ['accent', cut(starSide, (x, y) => { const s = y - (x < 80 ? 27.5 + (80 - x) * 0.02 : 27.5 + (x - 80) * 0.36); return x < 117 && s >= 3 && s < 6; })], ['trim', cut(starSide, (x, y) => x < 128 && x > 78 && y > 46.5)],
        ['main', body([72, 21, 24], [84, 12.5, 24], [100, 11.5, 24], [112, 16, 24], [117, 20, 24])], ['dark', slab(74, 17, 80, 20.5)], ...mast(97, 6, 12), ['glass', cut(starSide, (x, y) => x > 118 && y < 42 && y > 21)], ['glass', cut(starSide, (x, y) => x > 102 && x < 115.5 && y > 21.5 && y < 33)], ['shade', any(line(100.6, 19, 100.6, 50, 0.9), line(116.8, 20, 116.8, 50, 0.9))], ['accent', words('NEWS 5', 74, 23)], ['main', cut(starSide, (x) => x > 28 && x < 53)], ['accent', words('N85TV', 30, 28)], ['dark', ell(134, 53, 4.6)], ['glass', ell(136, 53, 2.2)], ['metal', line(130, 48, 133, 51, 2)], ['metal', line(66, 27, 60, 12, 1.1)], ['light', ell(60, 12, 1.4)]], hub: [97, 5, 66], tail: [13, 27, 9] },
  { id: 'nightline', name: 'NIGHTLINE', family: 'NEWS CHOPPER', stats: NEWS, voice: 'smooth', about: 'The private jet of helicopters. No one asks who is on board.', lamp: [[0, 22.4], [1, 7]], rotor: { n: 2, R: 18, w: 1.9 },
    paints: [['CHAIRMAN', '#f2f2ee', '#3a4c7c', '#d8a840'], ['FEDERAL', '#1c2a5a', '#f4f1e8', '#f2b42c', { side: [['trim', words('FEDERAL', 62, 27)]] }], ['BLACKOUT', '#23252d', '#2f323c', '#41444f', { glass: 'dark' }]],
      top: [['main', both(hull2(6.8, [-1, 0.6], [1, 2.2], [6, 2.2], [9, 1]))], ['trim', both(box(8, 1.6, 9, 6.6))], ['main', slab(-6, 13.4, 6, 15.8)], ['trim', both(slab(5.4, 11.8, 6.6, 17.4))], ['main', wolf], ['trim', cut(wolf, (x, y) => Math.abs(x) > 1.6 && Math.abs(x) < 2.6 && y > -4)], ['accent', cut(wolf, (x, y) => y < -15.4)], ['accent', cut(wolf, (x, y) => y > 18)], ['glass', cut(wolf, (x, y) => y > -13.4 && y < -6 && Math.abs(x) > 0.45)], ['glass', cut(wolf, (x, y) => y > -5 && y < -1 && Math.abs(x) > 3.5)],
        ['main', hull([-6, 0.6], [-2, 2.4], [4, 2.3], [8, 0.9])], ['dark', both(ell(1.8, -4.4, 0.7, 1.4))], ['dark', both(ell(1.4, 6, 0.7, 1.2))], ['dark', ell(0, -17, 1.1)], ['dark', box(1.5, 17.4, 2.4, 23)]],
      side: [...wheel(132, 55, 3), ['metal', line(131, 46, 132, 55, 1.6)], ...wheel(80, 55, 3.4), ['metal', line(82, 46, 80, 55, 1.8)], ['main', poly([12, 30], [0, 6], [9, 6], [28, 27])], ['accent', poly([3, 12], [0, 6], [9, 6], [14, 12])], ['main', poly([14, 30], [4, 42], [10, 42], [28, 32])], ['main', wolfSide], ['trim', cut(wolfSide, (x, y) => { const s = y - 36 - Math.max(0, x - 110) * 0.14; return s > 0 && s < 2.6; })], ['accent', cut(wolfSide, (x, y) => { const s = y - 39.6 - Math.max(0, x - 110) * 0.08; return s > 0 && s < 1.4 && x > 60; })],
        ['main', body([64, 22, 25], [80, 11.5, 25], [102, 10.5, 25], [116, 16, 25], [124, 21.5, 25])], ['dark', slab(108, 14.5, 113, 19)], ['dark', slab(70, 15.5, 76, 19.5)], ...mast(96, 5, 11), ['main', body([62, 42, 43], [70, 39.5, 48], [92, 39.5, 48], [100, 43, 44])], ['trim', cut(body([62, 42, 43], [70, 39.5, 48], [92, 39.5, 48], [100, 43, 44]), (x, y) => y > 42.4 && y < 44.2)], ['glass', cut(wolfSide, (x, y) => x > 121 && x < 142 && y < 36)], ['glass', slab(107, 23, 118, 32)], ['glass', slab(93, 23, 103.5, 32)], ['shade', any(line(105.2, 20, 105.2, 47, 0.9), line(119.6, 21, 119.6, 48, 0.9))], ['dark', ell(150, 47, 3.2)], ['glass', ell(151.4, 47, 1.5)], ['trim', words('N1VP', 34, 27)]], hub: [96, 4, 70], tail: [9, 23, 9.5] },
  { id: 'bubble', name: 'BUBBLE', family: 'VINTAGE 1960S', stats: VINTAGE, voice: 'piston', about: 'All window, no roof. Turns on a dime.', lamp: [[0, 23], [12, 27]], rotor: { n: 2, R: 17, w: 1.9, bar: 6 },
    paints: [['CROP DUSTER', '#f0c030', '#c83a2c', '#f4f1e8'], ['COUNTY FAIR', '#4a8ac8', '#f4f1e8', '#d8342e'], ['FIELD MEDIC', '#66743c', '#e8dcb0', '#f0c030', { side: [['main', body([84, 53, 54], [90, 50, 58], [124, 50, 58], [132, 53, 55])], ...cross(108, 54, 2)], top: [['main', both(hull2(9.4, [-9, 0.6], [-7, 1.7], [6, 1.7], [8, 0.8]))], ['white', both(slab(7.8, -3, 11, 1))], ['aid', both(any(slab(8.9, -2.6, 9.9, 0.6), slab(8, -1.5, 10.8, -0.5)))]] }]],
      top: vintageTop([['metal', both(box(6.9, -11, 8, 8.4))], ['metal', both(line(7.4, -10.8, 6.6, -12.4, 1.1))], ['metal', slab(-7.4, -6, 7.4, -5)], ['metal', slab(-7.4, 3, 7.4, 4)]]),
      side: vintageSide([['metal', line(94, 44, 86, 60, 1.7)], ['metal', line(112, 46, 122, 60, 1.7)], ['metal', line(94, 48, 118, 48, 1.4)], ['metal', any(line(76, 60, 136, 60, 2), line(136, 60, 142, 55, 2))]]), hub: [98, 6, 66], tail: [15, 23, 9.5] },
  { id: 'hopper', name: 'LAKE HOPPER', family: 'VINTAGE 1960S', stats: VINTAGE, voice: 'piston', floats: true, about: 'Big floats, so any lake is a landing pad.', lamp: [[0, 23], [12, 27]], rotor: { n: 2, R: 17, w: 1.9, bar: 6 },
    paints: [['LIFEGUARD', '#d8402c', '#f4f1e8', '#e8c040'], ['MALLARD', '#2a8a6a', '#f4f1e8', '#f0a030'], ['MARINA', '#e87a24', '#24386e', '#f4f1e8']],
      top: vintageTop([['metal', slab(-7.4, -6, 7.4, -5)], ['metal', slab(-7.4, 3, 7.4, 4)], ['trim', both(hull2(7.6, [-14, 0.5], [-12, 1.8], [-6, 2.3], [6, 2.1], [11, 1]))], ['accent', both(cut(hull2(7.6, [-14, 0.5], [-12, 1.8], [-6, 2.3], [6, 2.1], [11, 1]), (x, y) => y < -10.6))], ['shade', both(slab(5.4, -3, 9.8, -2.4))], ['shade', both(slab(5.4, 1.6, 9.8, 2.2))]]),
      side: vintageSide([['metal', line(94, 44, 88, 56, 1.7)], ['metal', line(112, 46, 118, 56, 1.7)], ['trim', body([62, 56, 57.5], [70, 53, 62.5], [100, 52.5, 64], [128, 53, 63], [140, 55, 60], [146, 56.5, 58])], ['accent', cut(body([62, 56, 57.5], [70, 53, 62.5], [100, 52.5, 64], [128, 53, 63], [140, 55, 60], [146, 56.5, 58]), (x) => x > 130)], ['shade', any(line(84, 53, 84, 63, 0.9), line(106, 53, 106, 64, 0.9))]]), hub: [98, 6, 66], tail: [15, 23, 9.5] },
  { id: 'arrow', name: 'ARROW', family: 'FUTURISTIC', stats: FUTURE, voice: 'hum', about: 'Polished aluminum and two silent rotors. You hear it after it has gone.', lamp: [[0, 18], [11, 11]], rotor: { n: 3, R: 17, w: 1.1, twin: true, glow: true },
    paints: [['ALUMINUM', '#a9b3c1', '#7f8ba1', '#38e0f0', { main: ['#39435a', '#66728a', '#a9b3c1', '#dde5ee', '#ffffff'], side: [['shine', cut(dartSide, (x, y) => x < 116 && x > 24 && y > 26.4 + (x - 24) * 0.018 && y < 28 + (x - 24) * 0.018)]], top: [['shine', cut(dart, (x, y) => y > 5 && Math.abs(x) < 0.55)]] }], ['EMBER', '#262a3c', '#4a5070', '#ff5a3c'], ['ULTRAVIOLET', '#7a48c8', '#241c40', '#b8ff50']],
      top: [['trim', both(poly([3, 0], [11.5, 5], [11.5, 8], [3, 6.4]))], ['accent', both(line(11.4, 4.4, 11.4, 8.4, 1.1))], ['main', dart], ['trim', cut(dart, (x, y) => Math.abs(x) > 3 && y > -4)], ['accent', cut(dart, (x, y) => Math.abs(Math.abs(x) - 2.7) < 0.42 && y > -6)], ['glass', cut(dart, (x, y) => y > -15 && y < -5.4 && Math.abs(x) < 2.6 - Math.max(0, -11 - y) * 0.2)], ['trim', both(poly([1.4, 11], [7.4, 16.4], [7.4, 19], [1.4, 16.6]))], ['accent', both(line(7.3, 16, 7.3, 19.4, 1))], ['trim', ell(0, 0.6, 2.4, 3.6)], ['accent', ell(0, 0.6, 1)], ['light', both(ell(1.1, 17.4, 0.9, 1.6))]],
      side: [['trim', poly([26, 34], [6, 12], [14, 11], [48, 27])], ['accent', line(6, 11.6, 14, 10.8, 1.6)], ['main', dartSide], ['trim', cut(dartSide, (x, y) => y > 39.5 - Math.max(0, x - 110) * -0.05)], ['accent', cut(dartSide, (x, y) => Math.abs(y - (38.6 + Math.max(0, x - 110) * 0.05)) < 0.8 && x > 30)], ['trim', body([66, 20, 22], [78, 12, 22], [102, 12, 22], [116, 20, 22])], ['accent', slab(84, 14.4, 96, 15.6)], ['dark', slab(91, 1.6, 93.4, 13)], ['metal', slab(87, 7.4, 97.4, 9.4)], ['metal', slab(87, 1, 97.4, 3)], ['glass', cut(dartSide, (x, y) => x > 104 && x < 150 && y < 38 - (150 - x) * 0.05 && y > 20)], ['shade', line(122, 20, 116, 38, 0.9)],
        ['main', poly([62, 36], [88, 35], [74, 45], [52, 45])], ['accent', line(52, 45, 74, 45, 1.4)], ['light', poly([10, 30], [17, 29.5], [17, 36], [10, 34.5])], ['shade', any(line(60, 24, 60, 40, 0.8), line(100, 20, 98, 40, 0.8))]], hub: [92, 0.6, 62], hub2: [92, 7, 62] },
  { id: 'skyfan', name: 'SKYFAN', family: 'FUTURISTIC', stats: FUTURE, voice: 'ducts', about: 'No rotor overhead. Two great fans do all the work.', lamp: [[0, 17.4], [16, 7]], rotor: { n: 0, R: 0, fans: [[-12, -1, 6.6], [12, -1, 6.6]], glow: true },
    paints: [['TANGERINE', '#f0a02c', '#2c3044', '#50e8ff'], ['MEDEVAC', '#e8ecf2', '#d8343c', '#50e8ff'], ['JADE', '#2c8a78', '#1c2434', '#f0ff60']],
      top: [['trim', slab(-8, -2.6, 8, 0.8)], ['dark', both(ell(12, -1, 7))], ['main', both(ring(12, -1, 7.2, 2.2))], ['accent', both(cut(ring(12, -1, 7.2, 2.2), (x, y) => y < -6.6 || y > 4.6))], ['main', pod], ['trim', cut(pod, (x, y) => Math.abs(x) < 1.7 && y > -4)], ['trim', cut(pod, (x, y) => y > 10)], ['glass', cut(pod, (x, y) => y > -13.6 && y < -5.4 && Math.abs(x) > 0.4)], ['accent', cut(pod, (x, y) => Math.abs(y - 3) < 0.6 && Math.abs(x) > 1.7)], ['main', both(poly([1.2, 11], [7, 15], [7, 18], [1.2, 16]))], ['accent', both(line(6.9, 14.6, 6.9, 18.2, 1))], ['light', both(ell(1, 17, 0.8, 1.3))], ['light', slab(-0.6, 4.6, 0.6, 5.8)]],
      side: [...wheel(122, 55, 3.2), ['metal', line(120, 47, 122, 55, 1.8)], ...wheel(58, 55, 3.6), ['metal', line(60, 44, 58, 55, 1.8)], ['main', poly([34, 30], [12, 8], [22, 7], [56, 23])], ['accent', line(12, 8, 22, 7, 1.8)], ['main', podSide], ['trim', cut(podSide, (x, y) => y > 41 || x < 36)], ['accent', cut(podSide, (x, y) => Math.abs(y - 40.2) < 0.8 && x > 36)], ['glass', cut(podSide, (x, y) => x > 108 && x < 142 && y < 37 && y > 19)], ['shade', line(124, 20, 120, 38, 0.9)], ['light', poly([14, 30], [23, 29.5], [23, 36], [14, 34.5])],
        ['trim', slab(68, 28, 100, 31)], ['main', body([58, 25, 34], [64, 23, 37], [102, 23, 37], [108, 25, 34])], ['accent', cut(body([58, 25, 34], [64, 23, 37], [102, 23, 37], [108, 25, 34]), (x, y) => y > 33.4 && y < 35)], ['dark', slab(64, 21.4, 102, 23.4)], ['trim', cut(body([58, 25, 34], [64, 23, 37], [102, 23, 37], [108, 25, 34]), (x) => x < 62 || x > 104)], ['shade', any(line(74, 23, 74, 37, 0.8), line(92, 23, 92, 37, 0.8))], ['light', ell(144, 43, 1.3)]] },
  { id: 'saucer', name: 'SAUCER', family: 'UNIDENTIFIED', stats: UFO, voice: 'saucer', secret: true, about: 'Owner unknown. The seat is very small and still warm.', rotor: { n: 0, R: 0 }, ufo: { lights: 10, R: 11.2, dome: 5 },
    paints: [['ROSWELL', '#a8b0c4', '#6a7290', '#7cff6a'], ['GOLDEN AGE', '#c8a04c', '#7a5a28', '#ff6adc'], ['DARK SIDE', '#48506c', '#2a2e44', '#ff5a3c']],
      top: [['main', ell(0, 0, 14)], ['trim', ell(0, 0, 9.4)], ['main', ell(0, 0, 7.6)], ['glow', ell(0, 0, 5)], ['shade', ring(0, 0, 12.4, 0.7)]],
      side: [['light', cut(ell(90, 58, 26, 4), () => false)], ['trim', ell(90, 47, 26, 7)], ['accent', ell(90, 51.6, 13, 2.8)], ['main', ell(90, 40, 66, 10.5)], ['trim', cut(ell(90, 40, 66, 10.5), (x, y) => y > 39.4 && y < 44.4)], ['main', ell(90, 32, 34, 6.4)], ['glow', cut(ell(90, 30, 19, 20), (x, y) => y < 31)], ['shade', cut(ell(90, 31, 5, 7), (x, y) => y < 31 && y > 22)], ['shade', cut(ell(90, 20.6, 4.4, 4), () => true)], ...[34, 48, 62, 76, 90, 104, 118, 132, 146].map((x, i) => [i % 3 === 0 ? 'light' : i % 3 === 1 ? 'accent' : 'red', ell(x, 42, 2)]), ['metal', any(line(90, 10, 90, 4, 1), ell(90, 4, 1.4))]] },
  { id: 'triangle', name: 'BLACK TRIANGLE', family: 'UNIDENTIFIED', stats: UFO, voice: 'drone', secret: true, about: 'Three lights, a low hum, no records. You saw nothing.', rotor: { n: 0, R: 0 }, ufo: { corners: [[0, -13.4], [-12.4, 9.4], [12.4, 9.4]], core: 3.4 },
    paints: [['NO COMMENT', '#24262f', '#15161d', '#fff0c0'], ['COLD FRONT', '#2c3a52', '#18202f', '#7ce8ff'], ['REDACTED', '#3a2030', '#1e1018', '#ff6a50']],
      top: [['main', tri(17.4)], ['trim', tri(13.6)], ['main', tri(12.2)], ['shade', any(line(0, 0, 0, -15, 0.8), line(0, 0, -13, 9, 0.8), line(0, 0, 13, 9, 0.8))], ['trim', ell(0, 1.4, 5)]],
      side: [['trim', body([22, 41, 42], [40, 39, 47], [142, 39, 47], [160, 41, 42])], ['main', body([18, 38.6, 41.6], [60, 33, 42], [120, 33, 42], [164, 38.6, 41.6])], ['shade', any(line(66, 33, 58, 42, 0.8), line(114, 33, 122, 42, 0.8), line(18, 40.4, 164, 40.4, 0.8))], ['light', ell(34, 45.4, 4, 2.2)], ['light', ell(148, 45.4, 4, 2.2)], ['accent', ell(91, 47.4, 13, 3.6)], ['light', ell(91, 47.2, 8, 2.2)]] },
].map((m) => ({ ...m, paints: m.paints.map(([name, main, trim, accent, more = {}]) => ({ name, colors: [main, trim, accent], ...more })) }));
function hull2(cx, ...rows) { const h = hull(...rows); return (x, y) => h(x - cx, y); }
/** A triangle with rounded corners, nose up. */
function tri(R) { const k = R / 17.4; return (x, y) => { const a = Math.abs(x), v = y / k, u = a / k, d = Math.max(v - 11.6, u * 0.866 - v * 0.5 - 8.6 + 0.8); if (d > 0) return null; if (v < -14.8 || (u > 13.6 && v > 9 && u - 13.6 + (v - 9) > 1.6)) return null; return [x / 17, y / 17]; }; }
/** Whatever is under there. */
export const TARP = { paints: [{ colors: ['#8a7c58', '#6c6044', '#c8b888'] }], side: (() => {
  const cover = body([18, 66, 69], [30, 47, 69], [48, 41, 69], [66, 25, 69], [84, 19, 69], [104, 22, 69], [120, 36, 69], [140, 42, 69], [154, 52, 69], [162, 66, 69]);
  return [['main', cover], ['trim', cut(cover, (x, y) => y > 65)], ['shade', any(line(48, 42, 38, 68, 1.4), line(66, 28, 60, 68, 1.6), line(84, 20, 88, 68, 1.2), line(104, 24, 114, 68, 1.6), line(122, 38, 136, 68, 1.4), line(142, 44, 152, 68, 1.2))], ['light', any(...[24, 44, 64, 84, 104, 124, 144, 158].map((x) => ell(x, 67, 0.9)))], ['accent', any(line(30, 52, 74, 48, 1), line(74, 48, 118, 50, 1), line(118, 50, 154, 55, 1), line(74, 22, 74, 68, 1), line(118, 36, 118, 68, 1))]];
})() };
function vintageTop(gear) {
  const bar = []; for (let i = 0; i < 6; i++) { const y0 = 5 + i * 2.6, y1 = y0 + 2.6, w = (y) => 2.5 - (y - 5) * 0.115; bar.push(line(-w(y0), y0, w(y1), y1, 0.6)); }
  return [...gear, ['metal', any(...bar)], ['main', both(line(2.6, 4, 0.7, 20.6, 1))], ['accent', slab(-4.6, 15.4, 4.6, 17)], ['dark', box(1.7, 17.6, 2.6, 23)], ['metal', slab(-3.2, -1, 3.2, 5)], ['dark', ell(0, 3.4, 2.4, 2.2)], ['main', both(ell(4, 1.4, 1.9, 3.6))], ['trim', both(slab(2.6, 0.9, 5.7, 2))],
    ['glass', ell(0, -7, 5.4, 5.8)], ['shade', any(line(0, -12.6, 0, -4.6, 0.7))], ['dark', both(ell(2.1, -4.4, 1.3, 1.1))], ['main', cut(ell(0, -7, 5.4, 5.8), (x, y) => y > -2.9)]];
}
function vintageSide(gear) {
  return [['metal', lattice(88, 27, 40, 14, 22, 26, 9)], ['metal', line(14, 26, 24, 40, 1.2)], ['accent', poly([20, 24], [12, 24], [10, 32], [17, 32])], ['trim', slab(26, 21.6, 38, 24)], ...gear, ['metal', slab(86, 28, 104, 44)], ['dark', any(slab(88, 33, 102, 35), slab(88, 37, 102, 39), slab(88, 41, 102, 43))], ['metal', line(98, 14, 98, 30, 3)], ['main', ell(90, 22, 11, 6.4)], ['trim', cut(ell(90, 22, 11, 6.4), (x) => x > 87 && x < 91)],
    ['dark', slab(95.6, 9, 100.4, 16)], ['metal', slab(92, 6.6, 104, 9)], ['glass', ell(120, 34, 17, 15.6)], ['main', cut(ell(120, 34, 17, 15.6), (x, y) => y > 44 || x < 106.5)], ['metal', line(110, 45, 128, 45, 1.4)], ['dark', any(slab(108, 32, 110.4, 44), slab(108, 41.6, 117, 44))], ['pilot', any(ell(113.6, 28.6, 2.8), slab(111, 31.6, 116.4, 41), line(115, 34, 122, 37, 1.6), line(115, 41, 122, 44, 2.2))], ['trim', cut(ell(113.6, 28, 3.2), (x, y) => y < 28.4)], ['dark', any(line(124, 34, 126, 44, 1.6))], ['shade', line(121, 19, 124, 44, 0.8)], ['light', ell(128, 49, 1.5)]];
}

// ---- Turning shapes into pixels ----
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Five steps from shadow to highlight. Shadows lean violet and highlights lean warm, as painted sprites do. */
function tones(h) {
  const c = rgbOf(h), to = (d, t) => c.map((v, i) => Math.round(lerp(v, d[i], t)));
  return [to([26, 16, 56], 0.62), to([34, 22, 70], 0.34), c, to([255, 236, 190], 0.34), to([255, 252, 236], 0.7)];
}
const FIXED = {
  metal: ['#262a3a', '#4a5064', '#7c8498', '#aab2c2', '#dfe4ec'], dark: ['#12121e', '#1c1e2c', '#2a2e40', '#40465c', '#626a84'], glass: ['#0e3450', '#175a80', '#2f94b8', '#7cd0e4', '#e4fbff'],
  light: Array(5).fill('#fff6c0'), shine: Array(5).fill('#ffffff'), white: ['#8c93a8', '#c4cad6', '#f4f4f0', '#ffffff', '#ffffff'], aid: Array(5).fill('#1f9a54'), red: Array(5).fill('#ff5040'), pilot: ['#5a2c1c', '#7c4428', '#b8683c', '#d88c54', '#f0b47c'], glow: ['#1c7a58', '#30b878', '#6cf0a0', '#b8ffc8', '#f4fff0'],
};
const KINDS = ['main', 'trim', 'accent', ...Object.keys(FIXED)], EDGE = hex('#1a1426');
function inks(paint) { // every colour a machine can show, five tones per material
  const own = { main: paint.main ?? tones(paint.colors[0]), trim: tones(paint.colors[1]), accent: tones(paint.colors[2]) };
  return KINDS.flatMap((k) => (own[k] ?? FIXED[k === 'glass' ? paint.glass ?? 'glass' : k]).map((c) => (typeof c === 'string' ? hex(c) : rgb(...c))));
}
const shades = (l) => (l > 0.62 ? 4 : l > 0.24 ? 3 : l > -0.34 ? 2 : l > -0.72 ? 1 : 0); // light comes from the upper left
/** The top material at a point: fills hit with [material, darker steps, right, down], or returns false. */
function probe(shapes, u, v, hit) {
  let on = false;
  for (const [k, f] of shapes) { const n = f(u, v); if (!n) continue; if (k === 'shade') { if (on) hit[1]++; continue; } on = true; hit[0] = KINDS.indexOf(k); hit[1] = 0; hit[2] = n[0]; hit[3] = n[1]; }
  return on;
}
/** The commonest of up to nine samples decides a pixel, which keeps edges clean without blurring them. */
function common(ids, n) { let best = 0, top = 0; for (let i = 0; i < n; i++) { let c = 0; for (let j = 0; j < n; j++) if (ids[j] === ids[i]) c++; if (c > top) { top = c; best = ids[i]; } } return best; }
function outlined(px, w, h) {
  const o = px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!px[i] && ((x && px[i - 1]) || (x < w - 1 && px[i + 1]) || (y && px[i - w]) || (y < h - 1 && px[i + w]))) o[i] = EDGE; }
  return o;
}

export const HEADINGS = 32, HS = 53, SIZES = 5; // drawn smaller near the ground, so height reads clearly
const FINE = 3, SPAN = HS * FINE; // the machine is measured once, finely, then turned to each heading as it is needed
/** One machine in one paint, drawn on demand and remembered. */
class Craft {
  constructor(machine, paint) { this.machine = machine; this.paint = machine.paints[paint]; this.ink = inks(this.paint); this.frames = []; }
  measure() {
    const shapes = [...this.machine.top, ...(this.paint.top ?? [])], kind = new Uint8Array(SPAN * SPAN), dark = new Uint8Array(SPAN * SPAN), nx = new Float32Array(SPAN * SPAN), ny = new Float32Array(SPAN * SPAN), hit = [0, 0, 0, 0];
    for (let j = 0; j < SPAN; j++) for (let i = 0; i < SPAN; i++) if (probe(shapes, (i + 0.5) / FINE - HS / 2, (j + 0.5) / FINE - HS / 2, hit)) { const p = j * SPAN + i; kind[p] = hit[0] + 1; dark[p] = hit[1]; nx[p] = hit[2]; ny[p] = hit[3]; }
    this.fine = { kind, dark, nx, ny };
  }
  /** From above. step: 0 on the ground to SIZES - 1 in the air. */
  frame(step, heading) {
    const key = step * HEADINGS + heading; return (this.frames[key] ??= this.turned(0.72 + (0.28 * step) / (SIZES - 1), heading));
  }
  /** A small picture for the garage shelf. */
  get icon() { return (this.tiny ??= this.turned(0.56, HEADINGS / 8)); }
  turned(size, heading) {
    if (!this.fine) this.measure();
    const { kind, dark, nx, ny } = this.fine, a = (heading / HEADINGS) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a), px = new Uint32Array(HS * HS), ids = new Uint8Array(9), c = HS / 2;
    for (let y = 0; y < HS; y++) for (let x = 0; x < HS; x++) {
      let n = 0;
      for (let s = 0; s < 9; s++) {
        const dx = x + 0.5 + ((s % 3) - 1) / 3 - c, dy = y + 0.5 + (((s / 3) | 0) - 1) / 3 - c, i = Math.floor(((dx * co + dy * si) / size + c) * FINE), j = Math.floor(((-dx * si + dy * co) / size + c) * FINE);
        if (i < 0 || j < 0 || i >= SPAN || j >= SPAN) continue; const p = j * SPAN + i; if (!kind[p]) continue;
        const l = -((nx[p] * co - ny[p] * si) * 0.62 + (nx[p] * si + ny[p] * co) * 0.78); ids[n++] = (kind[p] - 1) * 5 + Math.max(0, shades(l) - dark[p]);
      }
      if (n >= 4) px[y * HS + x] = this.ink[common(ids, n)];
    }
    return outlined(px, HS, HS);
  }
  /** From the side, 180 x 72, for the garage. */
  get portrait() {
    if (this.face) return this.face; const w = 180, h = 72, shapes = [...this.machine.side, ...(this.paint.side ?? [])], px = new Uint32Array(w * h), ids = new Uint8Array(4), hit = [0, 0, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0; for (let s = 0; s < 4; s++) if (probe(shapes, x + 0.25 + (s % 2) * 0.5, y + 0.25 + (s >> 1) * 0.5, hit)) ids[n++] = hit[0] * 5 + Math.max(0, shades(-(hit[2] * 0.62 + hit[3] * 0.78)) - hit[1]);
      if (n >= 2) px[y * w + x] = this.ink[common(ids, n)];
    }
    return (this.face = outlined(px, w, h));
  }
}
const made = new Map();
export function craft(machine, paint = 0) { const k = `${machine.id ?? 'tarp'}:${paint}`; if (!made.has(k)) made.set(k, new Craft(machine, paint)); return made.get(k); }
export const machineById = (id) => FLEET.find((m) => m.id === id);
