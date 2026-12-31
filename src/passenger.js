// Rules of Passenger Mode: collect someone, take them where they ask, repeat until the clock wins.
import { RULES } from './session.js';
import { findGround } from './ground.js';

export const FARES = {
  minTrip: 130,     // map pixels; no trivially short hops
  catch: 19,        // how close to a waiting passenger counts as reaching them
  steering: 1.09,   // arrow keys steer in 8 directions, so the shortest path can be 8% longer
  spare: 3,         // seconds always left over after a direct flight
  memory: 6,        // places not repeated within this many stops
};

/** Seconds allowed for a trip. Generous at first, but never less than a direct flight plus a few seconds. */
export function tripTime(distance, stops, { spare, extra, fade }) {
  const direct = (FARES.steering * distance) / RULES.speed + 0.4, ease = fade ** stops; // 0.4 s to get up to speed
  return direct * (1 + extra * ease) + FARES.spare + spare * ease;
}

export class PassengerSession {
  /** Same surface as Session: items, index, target, phase, limit, left, score, found, done, glow. */
  constructor(pack, set, { rng = Math.random } = {}) {
    this.pack = pack; this.set = set; this.rng = rng; this.kind = 'passenger';
    const places = Object.fromEntries([...set.targets.map((id) => [id, pack.targets[id]]), ...(set.passenger.landmarks ? Object.entries(pack.landmarks) : [])]);
    this.pool = Object.entries(places).map(([id, p]) => ({ id, ...p }));
    this.items = []; this.index = -1; this.score = 0; this.phase = 'brief'; this.clock = 0; this.limit = this.left = 1; this.delivered = 0;
  }
  get target() { return this.items[this.index]; }
  get found() { return this.delivered; }
  get done() { return this.phase === 'done'; }
  get carrying() { return this.target?.job === 'dropoff'; }

  /** Picks the next stop: far enough to be a flight, and not somewhere just visited. */
  choose(from) {
    const recent = new Set(this.items.slice(-FARES.memory).map((i) => i.id)), far = this.pool.filter((p) => Math.hypot(p.x - from.x, p.y - from.y) >= FARES.minTrip);
    const fresh = far.filter((p) => !recent.has(p.id)), from2 = fresh.length ? fresh : far, p = from2[Math.floor(this.rng() * from2.length)];
    return { ...p, stand: findGround(this.pack, p.x, p.y, 22), status: 'open', job: this.items.length % 2 ? 'dropoff' : 'pickup' };
  }
  /** Starts the clock on a trip. `stop` defaults to a fresh choice. */
  begin(pos, stop = this.choose(pos)) {
    this.items.push(stop); this.index = this.items.length - 1; this.phase = 'brief'; this.clock = RULES.brief;
    const goal = this.goal; this.limit = this.left = tripTime(Math.hypot(goal.x - pos.x, goal.y - pos.y), this.index, this.set.passenger);
  }
  /** Where to fly: the passenger themself, or the place they asked for. */
  get goal() { const t = this.target; return t.job === 'pickup' ? { ...t.stand, r: FARES.catch } : t; }
  distance(pos) { const g = this.goal; return Math.hypot(g.x - pos.x, g.y - pos.y); }

  /** Returns 'arrived', 'missed', 'done' or null. After 'arrived', call depart() once the helicopter is back up. */
  update(dt, pos) {
    if (this.done || this.phase === 'stop') return null;
    if (this.phase === 'verdict') { this.clock -= dt; if (this.clock > 0) return null; this.phase = 'done'; return 'done'; }
    const t = this.target;
    if (this.distance(pos) <= this.goal.r) {
      t.status = 'found'; this.phase = 'stop';
      const base = t.job === 'pickup' ? 50 : 100; if (t.job === 'dropoff') this.delivered++;
      t.points = Math.round((base + (base * this.left) / this.limit) * (1 + 0.1 * Math.floor(this.index / 2))); // each passenger is worth more
      this.score += t.points; this.upcoming = this.choose(t); return 'arrived';
    }
    if (this.phase === 'brief') { this.clock -= dt; if (this.clock <= 0) this.phase = 'fly'; return null; }
    this.left -= dt;
    if (this.left <= 0) { this.left = 0; t.status = 'missed'; this.phase = 'verdict'; this.clock = RULES.verdict; return 'missed'; }
    return null;
  }
  depart(pos) { this.begin(pos, this.upcoming); this.upcoming = null; }
  glow(pos) {
    if (!this.target || this.done || this.phase === 'verdict' || this.phase === 'stop') return 0;
    const d = this.distance(pos) - this.goal.r; return d >= RULES.glow ? 0 : Math.min(1, 1 - d / RULES.glow);
  }
}
