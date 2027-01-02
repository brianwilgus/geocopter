// The pilot's logbook: places flown over, each with a page to read, and totals for every flight. Knows nothing about drawing.
const RANKS = [[0, 'NEW PILOT'], [0.05, 'SIGHTSEER'], [0.2, 'WANDERER'], [0.4, 'EXPLORER'], [0.6, 'TRAILBLAZER'], [0.8, 'PATHFINDER']]; // share of the places seen; seeing them all has its own title
const TOTALS = { flights: 0, seconds: 0, miles: 0, delivered: 0, found: 0 };
const parsed = (text) => { try { const v = JSON.parse(text); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };

export class Logbook {
  /** disk: { read(key) => text or null, write(key, text) } */
  constructor(disk) {
    this.disk = disk; const saved = parsed(disk.read('pilot'));
    this.totals = Object.fromEntries(Object.keys(TOTALS).map((k) => [k, Number.isFinite(saved[k]) ? saved[k] : 0])); // the same pilot on every map
  }
  use(pack) {
    this.pack = pack; const level = (id) => pack.sets.find((s) => s.targets.includes(id))?.name ?? '';
    const cities = Object.entries(pack.targets).filter(([id]) => !(id in pack.landmarks)).map(([id, t], i, all) => ({ id, kind: 'city', level: level(id), n: i + 1, of: all.length, ...t }));
    const sights = Object.entries(pack.landmarks).map(([id, t], i, all) => ({ id, kind: 'landmark', n: i + 1, of: all.length, ...t }));
    this.places = [...cities, ...sights]; this.pages = [{ id: 'pilot', kind: 'pilot' }, ...this.places, { id: 'wreck', kind: 'secret' }];
    this.seen = Object.fromEntries(Object.entries(parsed(this.disk.read(`log:${pack.id}`))).filter(([, v]) => v && typeof v === 'object'));
  }
  save() { this.disk.write(`log:${this.pack.id}`, JSON.stringify(this.seen)); this.disk.write('pilot', JSON.stringify(this.totals)); }
  /** Lets go of the map, so that another can be loaded. */
  close() { this.pack = null; this.places = this.pages = []; this.seen = {}; }
  /** How many places have been seen on any map, open or not. */
  seenOn(id) { return Object.entries(parsed(this.disk.read(`log:${id}`))).filter(([k, v]) => k !== 'wreck' && v && typeof v === 'object').length; }
  /** Writes a place down, once per flight. day: 2026-12-31. craft: the helicopter's id. Returns true for a new page. */
  see(id, craft, day, more = {}) {
    const old = this.seen[id]; if (old) old.times = (old.times || 0) + 1; else this.seen[id] = { day, craft, times: 1, ...more };
    this.save(); return !old;
  }
  read(id) { const s = this.seen[id]; if (s && !s.read) { s.read = 1; this.save(); } }
  isNew(id) { return Boolean(this.seen[id] && !this.seen[id].read); }
  get unread() { return this.pages.filter((p) => this.isNew(p.id)).length; }
  get count() { return this.places.filter((p) => this.seen[p.id]).length; }
  get rank() { const f = this.count / this.places.length; return f === 1 ? `${this.pack.name} EXPERT` : RANKS.findLast(([at]) => f >= at)[1]; }
  /** What it takes to get the next rank: { more, name }, or nothing once every place is seen. */
  get next() {
    const n = this.places.length, up = [...RANKS.slice(1).map(([at, name]) => [Math.ceil(at * n), name]), [n, `${this.pack.name} EXPERT`]].find(([at]) => at > this.count);
    return up && { more: up[0] - this.count, name: up[1] };
  }
}
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** 2026-12-31 becomes DEC 31, 2026. */
export const longDate = (day) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day ?? ''); return m && MONTHS[m[2] - 1] ? `${MONTHS[m[2] - 1]} ${Number(m[3])}, ${m[1]}` : ''; };
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
