// Shapefile reading, Albers projection, and small raster helpers.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Reads a shapefile folder into [{props, parts: [[ [lon,lat], ... ], ...]}]. `keep(props)` filters. */
export function readShapes(dir, keep = () => true) {
  const base = join(dir, readdirSync(dir).find((f) => f.endsWith('.shp')).slice(0, -4));
  const dbf = readFileSync(`${base}.dbf`), shp = readFileSync(`${base}.shp`);
  const hdr = dbf.readUInt16LE(8), rec = dbf.readUInt16LE(10), fields = [];
  for (let p = 32, off = 1; dbf[p] !== 13; p += 32) {
    fields.push({ name: dbf.toString('latin1', p, p + 11).replace(/\0.*$/s, ''), off, len: dbf[p + 16] });
    off += dbf[p + 16];
  }
  const out = [];
  for (let p = 100, i = 0; p < shp.length; i++) {
    const len = shp.readUInt32BE(p + 4) * 2, s = p + 8;
    p = s + len;
    const r = hdr + i * rec, props = {};
    for (const f of fields) props[f.name] = dbf.toString('utf8', r + f.off, r + f.off + f.len).trim();
    if (!shp.readInt32LE(s) || !keep(props)) continue;
    const np = shp.readInt32LE(s + 36), n = shp.readInt32LE(s + 40), pts = s + 44 + np * 4, parts = [];
    for (let k = 0; k < np; k++) {
      const a = shp.readInt32LE(s + 44 + k * 4), b = k + 1 < np ? shp.readInt32LE(s + 48 + k * 4) : n, part = [];
      for (let j = a; j < b; j++) part.push([shp.readDoubleLE(pts + j * 16), shp.readDoubleLE(pts + j * 16 + 8)]);
      parts.push(part);
    }
    out.push({ props, parts });
  }
  return out;
}

/** Spherical Albers equal-area; keeps shapes and areas true across a region. Metres, y pointing south. */
export function albers({ lat1, lat2, lat0, lon0 }) {
  const D = Math.PI / 180, R = 6371007, s1 = Math.sin(lat1 * D);
  const n = (s1 + Math.sin(lat2 * D)) / 2, C = Math.cos(lat1 * D) ** 2 + 2 * n * s1;
  const rho = (lat) => (R * Math.sqrt(C - 2 * n * Math.sin(lat * D))) / n, r0 = rho(lat0);
  return {
    fwd: ([lon, lat]) => { const r = rho(lat), t = n * (lon - lon0) * D; return [r * Math.sin(t), -(r0 - r * Math.cos(t))]; },
    inv: (x, y) => {
      const q = r0 + y, r = Math.hypot(x, q);
      return [lon0 + Math.atan2(x, q) / n / D, Math.asin((C - ((r * n) / R) ** 2) / (2 * n)) / D];
    },
  };
}

/** Even-odd scanline fill of pixel-space rings into a Uint8 mask. */
export function fillMask(rings, w, h) {
  const m = new Uint8Array(w * h), rows = Array.from({ length: h }, () => []);
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    let [x0, y0] = r[j], [x1, y1] = r[i];
    if (y0 === y1) continue;
    if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
    for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y < h && y + 0.5 < y1; y++) rows[y].push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0));
  }
  rows.forEach((xs, y) => {
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < w && x + 0.5 < xs[i + 1]; x++) m[y * w + x] = 1;
  });
  return m;
}

export const inRings = (rings, x, y) => {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};

/** Separable box blur, returns a new Float32Array. */
export function blur(src, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h), k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    let s = 0; const q = y * w;
    for (let x = -r; x <= r; x++) s += src[q + Math.max(0, x)];
    for (let x = 0; x < w; x++) { t[q + x] = s * k; s += src[q + Math.min(w - 1, x + r + 1)] - src[q + Math.max(0, x - r)]; }
  }
  const s = new Float32Array(w);
  for (let y = -r; y <= r; y++) for (let x = 0; x < w; x++) s[x] += t[Math.max(0, y) * w + x];
  for (let y = 0; y < h; y++) {
    const a = Math.min(h - 1, y + r + 1) * w, b = Math.max(0, y - r) * w;
    for (let x = 0; x < w; x++) { o[y * w + x] = s[x] * k; s[x] += t[a + x] - t[b + x]; }
  }
  return o;
}

/** Douglas-Peucker line simplification. */
export function simplify(pts, tol) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, L = dx * dx + dy * dy;
    let m = tol, k = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] - ax, py = pts[i][1] - ay, t = L ? Math.max(0, Math.min(1, (px * dx + py * dy) / L)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > m) { m = d; k = i; }
    }
    if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
