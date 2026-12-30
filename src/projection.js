// Converts between longitude/latitude and map pixels. Used by the map builder and the game.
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

/** frame: { projection, originX, originY, metersPerPixel } as stored in a map pack. */
export function mapFrame({ projection, originX, originY, metersPerPixel: m }) {
  const p = albers(projection);
  return { toPx: (ll) => { const [x, y] = p.fwd(ll); return [x / m - originX, y / m - originY]; }, toLL: (x, y) => p.inv((x + originX) * m, (y + originY) * m) };
}
export const latText = (v) => `${Math.abs(v).toFixed(1)}${v < 0 ? 'S' : 'N'}`;
export const lonText = (v) => `${Math.abs(v).toFixed(1)}${v < 0 ? 'W' : 'E'}`;
