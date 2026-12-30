// Watches the frame rate and trades scenery effects for speed when it drops below 60.
export const LEVELS = [
  { name: 'FULL', clouds: true, traffic: true, glints: true },
  { name: 'NO CLOUDS', clouds: false, traffic: true, glints: true },
  { name: 'NO TRAFFIC', clouds: false, traffic: false, glints: true },
  { name: 'BASIC', clouds: false, traffic: false, glints: false },
];
export const EFFECTS = ['clouds', 'traffic', 'glints'];
export class Quality {
  constructor() { this.prefs = { clouds: 'auto', traffic: 'auto', glints: 'auto' }; this.level = 0; this.fps = 60; this.reset(); this.trial = null; this.settled = false; }
  reset() { this.n = 0; this.t = 0; }
  /** What to draw now: the player's choice where they made one, otherwise the automatic level. */
  get fx() {
    const auto = LEVELS[this.level], fx = { name: EFFECTS.every((e) => this.prefs[e] === 'auto') ? auto.name : 'CUSTOM' };
    for (const e of EFFECTS) fx[e] = this.prefs[e] === 'auto' ? auto[e] : this.prefs[e] === 'on';
    return fx;
  }
  /** ms: time since the previous frame. */
  frame(ms) {
    if (ms > 250) return this.reset(); // tab was hidden or the machine paused
    this.n++; this.t += ms;
    if (this.t < 1500) return;
    this.fps = (this.n * 1000) / this.t; this.reset();
    if (this.trial !== null) {
      // If dropping effects didn't help, the limit is elsewhere (such as a 50 Hz display): put them back.
      if (this.fps < this.trial.fps * 1.04 && this.fps < 57) {
        if (this.level < LEVELS.length - 1) { this.level++; return; }
        this.level = this.trial.from; this.settled = true;
      }
      this.trial = null; return;
    }
    if (this.fps < 57 && !this.settled && this.level < LEVELS.length - 1) { this.trial = { fps: this.fps, from: this.level }; this.level++; }
  }
}
