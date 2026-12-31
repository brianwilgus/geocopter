// The time of day: what the light looks like at each hour, and what moves the sun. Knows nothing about drawing, so it can be tested alone.

/**
 * How each kind of light treats the map's colours. base and add recolour the land; lit and warm do the same where city light falls;
 * sat greys it; glow is how far that light spreads; bulbs is the share of windows and street lamps that are on; beam is the searchlight.
 * cloud holds three tones for clouds; high and low colour the sky in the little picture.
 */
const LIGHT = {
  day: { base: [1, 1, 1], add: [0, 0, 0], sat: 0, lit: [1, 1, 1], warm: [0, 0, 0], glow: 0, bulbs: 0, beam: 0, veil: 0.55, cloud: [159, 180, 208, 216, 228, 240, 255, 255, 255], high: [70, 150, 226], low: [170, 220, 246] },
  golden: { base: [1.04, 0.84, 0.66], add: [18, 6, 8], sat: 0.03, lit: [1.08, 0.9, 0.7], warm: [14, 8, 2], glow: 0.3, bulbs: 0.12, beam: 0, veil: 0.52, cloud: [200, 140, 120, 248, 190, 140, 255, 226, 180], high: [96, 128, 196], low: [255, 190, 104] },
  sunset: { base: [0.78, 0.47, 0.52], add: [26, 4, 36], sat: 0.1, lit: [1.05, 0.84, 0.6], warm: [34, 18, 4], glow: 0.7, bulbs: 0.54, beam: 0, veil: 0.45, cloud: [138, 58, 106, 224, 112, 90, 255, 192, 122], high: [84, 44, 116], low: [255, 116, 72] },
  moon: { base: [0.3, 0.4, 0.62], add: [4, 8, 30], sat: 0.25, lit: [1, 0.86, 0.62], warm: [34, 20, 0], glow: 0.95, bulbs: 0.69, beam: 0.9, veil: 0.42, cloud: [42, 56, 96, 74, 92, 140, 112, 136, 184], high: [14, 22, 64], low: [48, 76, 142] },
  lights: { base: [0.1, 0.13, 0.22], add: [3, 5, 16], sat: 0.25, lit: [0.98, 0.66, 0.34], warm: [46, 16, 0], glow: 1.35, bulbs: 1, beam: 1, veil: 0.42, cloud: [16, 20, 42, 28, 36, 68, 48, 60, 100], high: [4, 6, 20], low: [22, 24, 52] },
  sunrise: { base: [0.8, 0.62, 0.72], add: [30, 12, 34], sat: 0.1, lit: [1.05, 0.85, 0.68], warm: [26, 14, 8], glow: 0.45, bulbs: 0.33, beam: 0, veil: 0.48, cloud: [150, 110, 160, 240, 160, 170, 255, 214, 200], high: [92, 112, 184], low: [255, 168, 150] },
};
/** The light at each hour; between two entries one melts into the other. */
const HOURS = [[0, 'lights'], [4, 'lights'], [6.2, 'sunrise'], [8, 'day'], [16.5, 'day'], [18, 'golden'], [19.5, 'sunset'], [21, 'moon'], [22.5, 'moon'], [24, 'lights']];
const melt = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
/** The light at an hour of the day. Hours past 24 are the next day. */
export function lightAt(hour) {
  const h = (Math.round((((hour % 24) + 24) % 24) * 40) / 40) % 24; let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1][0] <= h) i++; // steps too small to see
  const [h0, a] = HOURS[i], [h1, b] = HOURS[i + 1], t = Math.min(1, (h - h0) / (h1 - h0)), out = { key: a === b || !t ? a : `${h}` };
  for (const k in LIGHT[a]) out[k] = melt(LIGHT[a][k], LIGHT[b][k], t); return out;
}
/** Night vision sees by moonlight, turned up. The screen turns it green. */
const GOGGLES = { ...LIGHT.moon, key: 'goggles', base: [0.62, 0.62, 0.62], add: [10, 10, 10], sat: 1, beam: 0, veil: 0.3, cloud: [20, 70, 32, 40, 120, 56, 90, 190, 106], goggles: true };

export const TIME = {
  start: 10,      // every flight takes off at ten in the morning
  last: 30.2,     // the last city of Find Cities is flown to at sunrise
  home: 32,       // and the landing is in daylight
  stop: 1,        // hours for each stop in Passengers, so a drop-off is two
  lap: 900,       // seconds for a whole day in Free Fly
  demo: 150,      // and behind the title screen
};
export const SKIES = [
  { id: 'full', name: 'FULL DAY', note: 'FROM MORNING THROUGH THE NIGHT, AS YOU PLAY' }, { id: 'day', name: 'DAY', note: 'ALWAYS BRIGHT AND CLEAR', hour: 12 }, { id: 'sunset', name: 'SUNSET', note: 'THE LAST LIGHT OF THE DAY', hour: 19.3 },
  { id: 'moon', name: 'MOONLIGHT', note: 'A BLUE NIGHT WITH A SEARCHLIGHT', hour: 22 }, { id: 'lights', name: 'CITY LIGHTS', note: 'FIND EVERY CITY IN THE DARK FOR A SURPRISE', hour: 25 }, { id: 'goggles', name: 'NIGHT VISION', note: 'WHO TURNED THE WORLD GREEN?', secret: true },
];

export class Sky {
  /** disk: { read(key) => string or null, write(key, value) } */
  constructor(disk) { this.disk = disk; this.id = disk.read('sky') ?? 'full'; this.begin(); }
  get goggles() { return this.disk.read('own:goggles') === '1'; }
  get choices() { return SKIES.filter((s) => !s.secret || this.goggles); }
  get choice() { return this.choices.find((s) => s.id === this.id) ?? SKIES[0]; }
  change(d) { const all = this.choices, n = all.length; this.id = all[(all.indexOf(this.choice) + d + n) % n].id; this.disk.write('sky', this.id); }
  /** A new flight. dark stays true while all of it is flown under city lights. */
  begin() { this.hour = TIME.start; this.dark = true; }
  /** The hour this point of the flight belongs to. */
  aim(session) {
    if (session.kind === 'passenger') return TIME.start + Math.max(0, session.index) * TIME.stop;
    return session.done ? TIME.home : TIME.start + ((TIME.last - TIME.start) * Math.max(0, session.index)) / Math.max(1, session.items.length - 1);
  }
  /** Lets time pass. The sun never jumps and never goes back. */
  update(dt, session) {
    if (this.choice.id !== 'lights') this.dark = false;
    if (session.practice) this.hour += (dt * 24) / TIME.lap; else { const gap = Math.max(0, this.aim(session) - this.hour); this.hour += Math.min(gap, (0.25 + gap * 0.35) * dt); }
  }
  /** Finding every city in the dark earns the goggles. Returns true the first time. */
  finish(session) {
    if (this.goggles || !this.dark || session.kind !== 'cities' || session.found < session.items.length) return false;
    this.disk.write('own:goggles', '1'); return true;
  }
  /** Nights flown right through to sunrise. */
  get nights() { return this.choice.id === 'full' ? Math.max(0, Math.floor((this.hour - 6) / 24)) : 0; }
  get light() { const c = this.choice; return c.secret ? GOGGLES : lightAt(c.hour ?? this.hour); }
}
