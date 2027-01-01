// Rules of one round, free of drawing and input so they can be tested alone.
export const RULES = {
  speed: 118,       // helicopter top speed, map pixels per second
  glow: 54,         // how far outside a target's catch radius it starts to glow
  reveal: 44,       // how close you fly to any city or landmark for its name to appear, and stay
  brief: 1.6,       // seconds to read the new destination before the clock starts
  verdict: 1.9,     // seconds the found/missed banner stays up
  edgeGrace: 7,     // how far past the border before the warning
  seaGrace: 52,     // how far out to sea before the warning, measured from the rubber band around the region
  edgeLimit: 62,    // furthest the helicopter can stray, measured from the rubber band around the region
};

export function shuffled(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export class Session {
  /** pack: a loaded map pack. set: one of pack.sets. practice: no clock, no score, places can be skipped. */
  constructor(pack, set, { practice = false, rng = Math.random } = {}) {
    this.set = set; this.practice = practice; this.kind = practice ? 'practice' : 'cities';
    this.items = shuffled(set.targets, rng).map((id) => ({ id, ...pack.targets[id], status: 'open' }));
    this.index = -1; this.score = 0; this.phase = 'brief'; this.clock = 0; this.limit = 1; this.left = 1;
  }
  get target() { return this.items[this.index]; }
  get goal() { return this.target; }
  get found() { return this.items.filter((i) => i.status === 'found').length; }
  get done() { return this.phase === 'done'; }

  begin(pos) { this.next(pos); }
  next(pos) {
    if (this.index + 1 >= this.items.length) { this.phase = 'done'; return 'done'; }
    this.index++; this.phase = 'brief'; this.clock = RULES.brief;
    const t = this.target, { base, factor } = this.set.time;
    this.limit = this.left = base + (factor * Math.hypot(t.x - pos.x, t.y - pos.y)) / RULES.speed; // far places get more time
    return 'next';
  }
  /** Practice only: puts the current place at the back of the list. */
  skip(pos) {
    if (!this.practice || this.done || this.phase === 'verdict' || this.index >= this.items.length - 1) return false;
    this.items.push(...this.items.splice(this.index, 1)); this.index--; this.next(pos); return true;
  }
  /** Advances the clock; returns 'found', 'missed', 'next', 'done' or null. */
  update(dt, pos) {
    if (this.done) return null;
    if (this.phase === 'verdict') { this.clock -= dt; return this.clock <= 0 ? this.next(pos) : null; }
    const t = this.target;
    if (Math.hypot(t.x - pos.x, t.y - pos.y) <= t.r) {
      t.status = 'found'; t.points = this.practice ? 0 : 100 + Math.round((100 * this.left) / this.limit);
      this.score += t.points; this.phase = 'verdict'; this.clock = RULES.verdict; return 'found';
    }
    if (this.phase === 'brief') { this.clock -= dt; if (this.clock <= 0) this.phase = 'fly'; return null; }
    if (this.practice) return null;
    this.left -= dt;
    if (this.left <= 0) { this.left = 0; t.status = 'missed'; this.phase = 'verdict'; this.clock = RULES.verdict; return 'missed'; }
    return null;
  }
  /** 0 when far away, rising to 1 at the target. */
  glow(pos) {
    const t = this.target; if (!t || this.phase === 'verdict' || this.done) return 0;
    const d = Math.hypot(t.x - pos.x, t.y - pos.y) - t.r;
    return d >= RULES.glow ? 0 : Math.min(1, 1 - d / RULES.glow);
  }
}

/** Where a point is relative to the region: { outside: distance, x, y: nearest point on the border }. */
export function borderCheck(rings, x, y) {
  let inside = false, best = Infinity, bx = x, by = y;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [cx, cy] = r[i], dx = cx - ax, dy = cy - ay;
    if (cy > y !== ay > y && x < ((ax - cx) * (y - cy)) / (ay - cy) + cx) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), px = ax + t * dx, py = ay + t * dy, d = (px - x) ** 2 + (py - y) ** 2;
    if (d < best) { best = d; bx = px; by = py; }
  }
  return { outside: inside ? 0 : Math.sqrt(best), x: bx, y: by };
}

/** The border with its bays bridged, as if a rubber band were stretched round it. */
export function rubberBand(rings) {
  const pts = rings.flat().sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (list) => {
    const h = [];
    for (const q of list) { while (h.length > 1) { const o = h[h.length - 2], a = h[h.length - 1]; if ((a[0] - o[0]) * (q[1] - o[1]) - (a[1] - o[1]) * (q[0] - o[0]) > 0) break; h.pop(); } h.push(q); }
    return h.slice(0, -1);
  };
  const ring = [...side(pts), ...side([...pts].reverse())]; return [...ring, ring[0]];
}
/** The wind that stops the helicopter straying too far. The band has no bays to get caught in, so pushing against it slides you along. */
export function holdBack(h, band) {
  const b = borderCheck([band], h.x, h.y); if (b.outside <= RULES.edgeLimit) return false;
  const nx = (h.x - b.x) / b.outside, ny = (h.y - b.y) / b.outside, out = Math.max(0, h.vx * nx + h.vy * ny);
  h.x = b.x + nx * RULES.edgeLimit; h.y = b.y + ny * RULES.edgeLimit; h.vx -= nx * out; h.vy -= ny * out; return true;
}
