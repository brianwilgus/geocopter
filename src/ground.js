// Finds places the helicopter can stand, by reading the terrain colours of the map itself.
import { RULES, borderCheck, rubberBand } from './session.js';

const kinds = new WeakMap(); // pack -> Uint8Array: 0 other land, 1 open ground, 2 water
function kindTable(pack) {
  let t = kinds.get(pack);
  if (!t) { t = new Uint8Array(128); for (const i of pack.terrain.open) t[i] = 1; for (const i of pack.terrain.water) t[i] = 2; kinds.set(pack, t); }
  return t;
}
/** { wet, open, inside } shares (0..1) of a small patch around a point. gap 1 looks at a patch half the size. */
export function patch(pack, x, y, gap = 2) {
  const t = kindTable(pack); let wet = 0, open = 0, inside = 0, n = 0;
  for (let j = -3 * gap; j <= 3 * gap; j += gap) for (let i = -2 * gap; i <= 2 * gap; i += gap) {
    const X = Math.round(x) + i, Y = Math.round(y) + j; n++;
    if (X < 0 || Y < 0 || X >= pack.width || Y >= pack.height) { wet++; continue; }
    const v = pack.map[Y * pack.width + X], k = t[v & 127]; if (k === 2) wet++; else { if (k === 1) open++; if (v < 128) inside++; }
  }
  return { wet: wet / n, open: open / n, inside: inside / n };
}
const PUDDLE = 0.12; // how much of a small pad may be wet
/** Is there room to land here, on a full pad or a small one? */
export const dry = (pack, x, y) => !patch(pack, x, y).wet || patch(pack, x, y, 1).wet <= PUDDLE;
/** Is most of what's below another state's land? Open sea belongs to nobody, and a stray islet doesn't count. */
function abroad(pack, x, y) {
  let n = 0;
  for (let j = -10; j <= 10; j += 10) for (let i = -10; i <= 10; i += 10) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X >= 0 && Y >= 0 && X < pack.width && Y < pack.height && pack.map[Y * pack.width + X] >= 128) n++; }
  return n > 4;
}
/** borderCheck for a flight, plus away: over another state, or too far out to sea. Crossing open water is fine. */
export function edgeAt(pack, x, y) {
  const edge = borderCheck(pack.outline, x, y), band = (pack.band ??= rubberBand(pack.outline));
  return { ...edge, away: edge.outside > RULES.edgeGrace && (abroad(pack, x, y) || borderCheck([band], x, y).outside > RULES.seaGrace) };
}
/** Best landing spot near a point: dry, inside the region, on open ground if it isn't much further. Small islands get a smaller pad. */
export function findGround(pack, x, y, reach = 160, gap = 2) {
  let best = null, cost = Infinity; const hop = gap * 2;
  for (let j = -reach; j <= reach; j += hop) for (let i = -reach; i <= reach; i += hop) {
    const d = Math.hypot(i, j); if (d > reach || d >= cost) continue;
    const p = patch(pack, x + i, y + j, gap); if (p.wet > (gap > 1 ? 0 : PUDDLE)) continue;
    const c = d + p.wet * 200 + (1 - p.open) * 45 + (1 - p.inside) * 120; if (c < cost) { cost = c; best = { x: Math.round(x + i), y: Math.round(y + j) }; }
  }
  return best ?? (gap > 1 ? findGround(pack, x, y, reach, 1) : { x, y }); // nothing dry in reach: settle where we are
}
/** Where a flight that ends at sea or abroad comes down: near the closest shore, looking wider while there are only islets too small to land on. */
export function findShore(pack, x, y) {
  const b = borderCheck(pack.outline, x, y), from = b.outside ? b : { x, y }; let at;
  for (let reach = 160; reach <= 640; reach *= 2) { at = findGround(pack, from.x, from.y, reach); if (dry(pack, at.x, at.y)) break; }
  return at;
}
/** Where a passenger waits: beside the place, or on the nearest land if it stands in the water. */
export function findStop(pack, x, y) { const at = findGround(pack, x, y, 22); return dry(pack, at.x, at.y) ? at : findGround(pack, x, y, 60); }
/** A random open spot well inside the region and away from the given places. */
export function randomStart(pack, avoid = [], rng = Math.random) {
  for (let n = 0; n < 4000; n++) {
    const x = Math.floor(rng() * pack.width), y = Math.floor(rng() * pack.height), p = patch(pack, x, y);
    if (p.wet || p.inside < 1 || p.open < 0.6) continue;
    if ([[26, 0], [-26, 0], [0, 26], [0, -26], [19, 19], [-19, 19], [19, -19], [-19, -19]].some(([i, j]) => pack.map[(y + j) * pack.width + x + i] >= 128)) continue;
    if (avoid.some((a) => Math.hypot(a.x - x, a.y - y) < a.gap)) continue;
    return { x, y };
  }
  return findGround(pack, pack.start.x, pack.start.y);
}
