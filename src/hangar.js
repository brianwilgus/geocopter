// Which helicopters and paints a player has earned. Knows nothing about drawing, so it can be tested alone.
import { FLEET, machineById } from './copters.js';

export const EARN = {
  share: 0.8,                                 // of the cities, to win Find Cities
  deliver: { easy: 5, medium: 6, hard: 8 },   // passengers, to win Passengers
  streak: 2,                                  // times that many in one run counts as an outstanding flight
  wins: 5,                                    // wins of one mode for its second helicopter
  paint: [0, 1, 3, 5],                        // flights won in a helicopter for each of its paints
  pace: 1.4,                                  // seconds per city on top of a direct flight, for the time to beat
  wreck: { chance: 0.1, rise: 0.06, again: 0.05 }, // odds of a crash site each flight, rising until it is found
};
/** How each machine is earned. best: win the mode five times, or once outstandingly. */
const RULE = {
  ranger: {}, bubble: { kind: 'cities', set: 'easy' }, bumblebee: { kind: 'cities', set: 'easy', best: true },
  channel5: { kind: 'cities', set: 'medium' }, hopper: { kind: 'cities', set: 'medium', best: true }, seahawk: { kind: 'cities', set: 'hard' },
  dolphin: { kind: 'passenger', set: 'easy' }, nightline: { kind: 'passenger', set: 'medium' }, arrow: { kind: 'passenger', set: 'hard' }, skyfan: { kind: 'passenger', set: 'hard', best: true },
  saucer: { secret: 'wreck' }, triangle: { secret: 'saucer' },
};
const MODE = { cities: 'FIND CITIES', passenger: 'PASSENGERS' };
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export class Hangar {
  /** store: { get(key) => number, set(key, number) }. pack: the current map, for city counts and times. */
  constructor(store) { this.store = store; }
  use(pack) { this.pack = pack; }
  setOf(id) { return this.pack.sets.find((s) => s.id === id); }
  goal(kind, id) { return kind === 'cities' ? Math.ceil(this.setOf(id).targets.length * EARN.share) : EARN.deliver[id] ?? 6; }
  /** The time to beat for finding every city: a brisk flight over the average distance between them. */
  par(id) {
    const ts = this.setOf(id).targets.map((t) => this.pack.targets[t]); let sum = 0, n = 0;
    for (const a of ts) for (const b of ts) if (a !== b) { sum += Math.hypot(a.x - b.x, a.y - b.y); n++; }
    return Math.ceil((ts.length * (sum / n / 118 + 1.9 + EARN.pace)) / 5) * 5;
  }
  wins(kind, id) { return this.store.get(`won:${kind}:${id}`); }
  flown(id) { return this.store.get(`flown:${id}`); }
  owns(id) {
    const r = RULE[id]; if (this.store.get(`own:${id}`)) return true; if (r.secret) return false;
    if (!r.kind) return true; return this.wins(r.kind, r.set) >= (r.best ? EARN.wins : 1);
  }
  hasPaint(id, i) { return this.owns(id) && this.flown(id) >= EARN.paint[i]; }
  get owned() { return FLEET.filter((m) => this.owns(m.id)).length; }
  /** What the player flies: { machine, paint }. */
  get choice() {
    const id = FLEET[this.store.get('craft')]?.id ?? 'ranger', machine = machineById(this.owns(id) ? id : 'ranger'), paint = this.store.get(`paint:${machine.id}`);
    return { machine, paint: machine.paints[paint] && this.hasPaint(machine.id, paint) ? paint : 0 };
  }
  choose(id, paint = 0) { if (!this.hasPaint(id, paint)) return false; this.store.set('craft', FLEET.findIndex((m) => m.id === id)); this.store.set(`paint:${id}`, paint); return true; }
  /** How to get a helicopter you don't have yet. */
  hint(id) {
    const r = RULE[id]; if (r.secret === 'wreck') return 'SOMETHING FELL FROM THE SKY ONE NIGHT. KEEP YOUR EYES ON THE GROUND.';
    if (r.secret) return this.owns('saucer') ? 'WIN ANY HARD FLIGHT IN THE SAUCER.' : 'NOT EVERY VISITOR CRASHED.';
    const n = this.goal(r.kind, r.set), level = r.set.toUpperCase();
    if (!r.best) return r.kind === 'cities' ? `FIND ${n} OF ${this.setOf(r.set).targets.length} CITIES IN FIND CITIES: ${level}.` : `DELIVER ${n} IN PASSENGERS: ${level}.`;
    const extra = r.kind === 'cities' ? `FIND ALL ${this.setOf(r.set).targets.length} IN UNDER ${clock(this.par(r.set))}` : `DELIVER ${n * EARN.streak} IN ONE GO`;
    return `WIN ${MODE[r.kind]}: ${level} ${EARN.wins} TIMES (${Math.min(EARN.wins, this.wins(r.kind, r.set))} SO FAR) OR ${extra}.`;
  }
  paintHint(id) {
    const m = machineById(id), i = m.paints.findIndex((_, n) => !this.hasPaint(id, n)); if (i < 0) return '';
    const n = EARN.paint[i] - this.flown(id); return `NEXT PAINT: WIN ${n} MORE FLIGHT${n > 1 ? 'S' : ''} IN IT.`;
  }
  /** Did this flight win its mode? */
  won({ kind, set, found, total, delivered }) { return kind === 'cities' ? found >= Math.ceil(total * EARN.share) : kind === 'passenger' && delivered >= this.goal(kind, set); }
  /** Files a finished flight and returns what it unlocked: [{ machine, paint }], where paint 0 is the helicopter itself. */
  record(flight) {
    return this.watch(() => {
      const { kind, set, found, total, delivered, time, id } = flight; if (!this.won(flight)) return;
      this.store.set(`won:${kind}:${set}`, this.wins(kind, set) + 1); this.store.set(`flown:${id}`, this.flown(id) + 1);
      const star = kind === 'cities' ? found === total && time < this.par(set) : delivered >= this.goal(kind, set) * EARN.streak;
      if (star) for (const [m, r] of Object.entries(RULE)) if (r.best && r.kind === kind && r.set === set) this.store.set(`own:${m}`, 1);
      if (id === 'saucer' && set === 'hard') this.store.set('own:triangle', 1);
    });
  }
  /** Runs a change and reports everything newly earned by it. */
  watch(change) {
    const all = () => FLEET.flatMap((m) => m.paints.map((_, i) => (this.hasPaint(m.id, i) ? `${m.id}:${i}` : ''))).filter(Boolean), before = new Set(all()); change();
    return all().filter((k) => !before.has(k)).map((k) => { const [id, i] = k.split(':'); return { machine: machineById(id), paint: Number(i) }; });
  }
  // ---- The crash site ----
  /** Is there something out there on this flight? Each empty flight makes the next more likely. */
  wreckToday(rng = Math.random) {
    const w = EARN.wreck; if (this.owns('saucer')) return rng() < w.again;
    const quiet = this.store.get('quiet'), here = rng() < w.chance + w.rise * quiet; this.store.set('quiet', here ? quiet : quiet + 1); return here;
  }
  foundWreck() { return this.watch(() => { this.store.set('own:saucer', 1); this.store.set('quiet', 0); }); }
}
