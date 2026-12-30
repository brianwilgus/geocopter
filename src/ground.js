// Finds places the helicopter can stand, by reading the terrain colours of the map itself.
const kinds = new WeakMap(); // pack -> Uint8Array: 0 other land, 1 open ground, 2 water
function kindTable(pack) {
  let t = kinds.get(pack);
  if (!t) { t = new Uint8Array(128); for (const i of pack.terrain.open) t[i] = 1; for (const i of pack.terrain.water) t[i] = 2; kinds.set(pack, t); }
  return t;
}
/** { wet, open, inside } shares (0..1) of a small patch around a point. */
export function patch(pack, x, y) {
  const t = kindTable(pack); let wet = 0, open = 0, inside = 0, n = 0;
  for (let j = -6; j <= 6; j += 2) for (let i = -4; i <= 4; i += 2) {
    const X = Math.round(x) + i, Y = Math.round(y) + j; n++;
    if (X < 0 || Y < 0 || X >= pack.width || Y >= pack.height) { wet++; continue; }
    const v = pack.map[Y * pack.width + X], k = t[v & 127]; if (k === 2) wet++; else { if (k === 1) open++; if (v < 128) inside++; }
  }
  return { wet: wet / n, open: open / n, inside: inside / n };
}
/** Best landing spot near a point: dry, inside the region, on open ground if it isn't much further. */
export function findGround(pack, x, y, reach = 160) {
  let best = null, cost = Infinity;
  for (let j = -reach; j <= reach; j += 4) for (let i = -reach; i <= reach; i += 4) {
    const d = Math.hypot(i, j); if (d > reach || d >= cost) continue;
    const p = patch(pack, x + i, y + j); if (p.wet > 0) continue;
    const c = d + (1 - p.open) * 45 + (1 - p.inside) * 120; if (c < cost) { cost = c; best = { x: Math.round(x + i), y: Math.round(y + j) }; }
  }
  return best ?? { x, y }; // nothing dry in reach: settle where we are
}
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
