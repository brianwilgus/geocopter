// Cuts the pictures for a map's postcard out of the finished map: one tile per letter, and a stamp.
export const TILE = [28, 49], STAMP = [27, 25]; // the sizes src/postcards.js expects

/** pack: the map's JSON. map: its pixels. card: the pack's `card` block. Small enough to load before the map itself. */
export function makeCard(pack, map, card) {
  const spot = (id) => { const p = pack.landmarks[id] ?? pack.targets[id]; if (!p) throw new Error(`the ${pack.id} postcard shows "${id}", which is not on the map`); return p; };
  const cut = (id, [w, h], lift) => {
    const p = spot(id), out = Buffer.alloc(w * h), x0 = Math.round(p.x) - (w >> 1), y0 = Math.round(p.y) - (h >> 1) - lift;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = map[Math.max(0, Math.min(pack.height - 1, y0 + y)) * pack.width + Math.max(0, Math.min(pack.width - 1, x0 + x))] & 127;
    return out.toString('base64');
  };
  return { id: pack.id, name: pack.name, places: Object.keys({ ...pack.targets, ...pack.landmarks }).length, sets: pack.sets.map((s) => s.id), scene: card.scene, sky: card.sky, ink: card.ink, palette: pack.palette, letters: card.letters.map((id) => cut(id, TILE, 2)), stamp: cut(card.stamp, STAMP, 0) };
}
