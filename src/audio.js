// Small synthesised sound chip: no audio files. createSynth() works on any audio context,
// so sounds can also be rendered offline and measured.
/**
 * One voice per kind of helicopter. rate: blade passes per second. thump: pitch of each blade's beat. slap: how sharply it cracks.
 * bright, vol: of the blades. whine, whineVol: the turbine. pops: piston engine firing. hum: an electric or stranger tone (see rotor).
 */
export const VOICES = {
  scout: { rate: 11, thump: 62 }, buzz: { rate: 21, thump: 92, slap: 0.65, bright: 1.45, vol: 0.9, whine: 1.45, whineVol: 1.3 },
  heavy: { rate: 8, thump: 42, slap: 1.25, bright: 0.85, vol: 1.2, whine: 0.72, whineVol: 1.3 }, fan: { rate: 14, thump: 56, slap: 0.6, bright: 0.9, vol: 0.85, whine: 1.7, whineVol: 1.5 },
  chop: { rate: 9.4, thump: 58, slap: 1.5, bright: 1.15, vol: 0.85 }, smooth: { rate: 12.5, thump: 50, slap: 0.4, bright: 0.7, vol: 0.95, whine: 1.2, whineVol: 0.8 },
  piston: { rate: 7.4, thump: 54, slap: 0.9, bright: 1.1, vol: 0.95, whine: 0.3, whineVol: 0.5, pops: 5 },
  hum: { rate: 27, thump: 120, slap: 0.3, bright: 1.6, vol: 0.2, whineVol: 0, hum: { notes: [620, 933], vol: 0.034, rise: 0.35 } }, ducts: { rate: 34, thump: 105, slap: 0.4, bright: 1.5, vol: 0.3, whineVol: 0.3, hum: { notes: [410, 617], vol: 0.034, rise: 0.4 } },
  saucer: { rate: 6, vol: 0, whineVol: 0, wind: 0.3, hum: { notes: [392, 98], vol: 0.075, rise: 0.5, wail: 0.055, throb: 0.4 } }, drone: { rate: 6, vol: 0, whineVol: 0, wind: 0.3, hum: { notes: [110.6, 220.2], vol: 0.085, rise: 0.12, throb: 0.5 } },
};
const SWELL = 0.6; // how much the rotor drifts on a long flight: 0 is one steady note

/** Twenty-four blade passes: a low thump and slap per blade, with air rushing in before the next. No two passes match. */
function rotorLoop(ctx, { rate, thump: beat = 62, slap: crack = 1, pops = 0 }) {
  const sr = ctx.sampleRate, T = 1 / rate, quick = Math.max(1, rate / 11), n = Math.round(sr * T), passes = 24, buf = ctx.createBuffer(1, n * passes, sr), d = buf.getChannelData(0);
  const power = Array.from({ length: passes }, (_, i) => [1, 0.8, 0.94, 0.76][i % 4] * (0.88 + Math.random() * 0.24)), snap = power.map(() => 0.6 + Math.random() * 0.8);
  let low = 0, phase = 0;
  for (let i = 0; i < d.length; i++) {
    const t = (i % n) / sr, k = Math.floor(i / n), hit = Math.min(1, t / 0.004), left = T - t; if (i % n === 0) phase = 0;
    phase += (2 * Math.PI * (beat + 130 * Math.exp(-t * 34 * quick))) / sr;
    low += ((Math.random() * 2 - 1) - low) * 0.24;
    const pop = pops ? ((t * pops) / T) % 1 : 0, bang = pops ? Math.sin(pop * 26) * Math.exp(-pop * 5) * (0.2 + 0.12 * snap[k]) : 0;
    const thump = Math.sin(phase) * Math.exp(-t * 24 * quick), slap = low * 3.2 * crack * snap[k] * Math.exp(-t * 42 * quick), rush = low * 1.5 * (t / T) ** 3 * Math.min(1, left / 0.004);
    d[i] = (thump * 0.55 + slap) * hit * power[k] + rush + bang;
  }
  return buf;
}

export function createSynth(ctx, out) {
  // A short echo, the signature of 16-bit console sound
  const bus = ctx.createGain(); bus.gain.value = 1.6; // effects sit clearly above the rotor
  const echo = ctx.createDelay(0.5), again = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = 0.13; again.gain.value = 0.28; wet.gain.value = 0.22; bus.connect(out); bus.connect(echo); echo.connect(again).connect(echo); echo.connect(wet).connect(out);

  let V = VOICES.scout, blades; const loops = new Map();
  const tone = ctx.createBiquadFilter(), bladeVol = ctx.createGain();
  tone.type = 'lowpass'; tone.frequency.value = 300; bladeVol.gain.value = 0; tone.connect(bladeVol).connect(out);
  /** Changes to another helicopter's sound. */
  function voice(name) {
    const next = VOICES[name] ?? VOICES.scout; if (blades && next === V) return; V = next; if (blades) { blades.stop(); blades.disconnect(); }
    if (!loops.has(V)) loops.set(V, rotorLoop(ctx, V)); blades = ctx.createBufferSource(); blades.buffer = loops.get(V); blades.loop = true; blades.connect(tone); blades.start();
  }
  voice('scout');
  const tones2 = [ctx.createOscillator(), ctx.createOscillator()], humVol = ctx.createGain(); humVol.gain.value = 0; tones2[1].type = 'triangle'; for (const o of tones2) { o.connect(humVol); o.start(); } humVol.connect(out);
  const turbine = ctx.createOscillator(), hiss = ctx.createOscillator(), soft = ctx.createBiquadFilter(), whine = ctx.createGain();
  turbine.type = 'triangle'; hiss.type = 'sine'; soft.type = 'lowpass'; soft.frequency.value = 1500; whine.gain.value = 0; turbine.connect(soft); hiss.connect(soft); soft.connect(whine).connect(out); turbine.start(); hiss.start();

  const air = ctx.createBufferSource(), gap = ctx.createBiquadFilter(), wind = ctx.createGain(), long = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  { const d = long.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  air.buffer = long; air.loop = true; gap.type = 'bandpass'; gap.Q.value = 0.9; wind.gain.value = 0; air.connect(gap).connect(wind).connect(out); air.start();

  /**
   * power: rotor speed 0..1. speed: forward speed 0..1. bank: how hard you are turning 0..1.
   * Slow waves of different lengths keep a long straight flight from sounding like one held note.
   */
  function rotor(power, speed, bank = 0, at = ctx.currentTime) {
    const go = (p, v, lag) => p.setTargetAtTime(v, at, lag), on = Math.min(1, power * 6), move = 0.35 + 0.65 * speed; // audible as soon as the blades move
    const whoop = SWELL * Math.sin(at * 2.9 + 1.4 * Math.sin(at * 0.41)), swell = SWELL * (0.6 * Math.sin(at * 0.83) + 0.4 * Math.sin(at * 0.29 + 2)), gust = SWELL * Math.max(0, Math.sin(at * 0.53) * 0.6 + Math.sin(at * 0.37 + 2) * 0.6);
    go(blades.playbackRate, (0.22 + 0.78 * power + 0.1 * speed * power) * (1 + move * (0.025 * whoop + 0.05 * swell) - 0.1 * bank), 0.05);
    go(tone.frequency, (V.bright ?? 1) * (320 + 700 * power + 500 * speed) * (1 + move * (0.28 * whoop + 0.22 * swell)) + 900 * bank, 0.08);
    go(bladeVol.gain, (V.vol ?? 1) * on * (0.2 + 0.1 * power + 0.06 * speed) * (1 + move * (0.2 * whoop + 0.16 * swell) + 0.35 * bank), 0.05);
    const w = V.whine ?? 1; go(turbine.frequency, w * (90 + 560 * power ** 1.5 + 60 * speed + 26 * swell * power - 45 * bank), 0.1); go(hiss.frequency, w * (183 + 1135 * power ** 1.5 + 122 * speed + 52 * swell * power - 90 * bank), 0.1);
    go(whine.gain, (V.whineVol ?? 1) * on * (0.05 - 0.032 * power), 0.08); // the whine stands out during spin-up, then sits under the blades
    go(gap.frequency, 420 + 500 * speed + 480 * gust, 0.2); go(wind.gain, (V.wind ?? 1) * power * speed * (0.012 + 0.05 * gust + 0.03 * bank), 0.2);
    const h = V.hum; go(humVol.gain, h ? h.vol * on * (0.6 + 0.4 * power) * (1 + (h.throb ?? 0) * Math.sin(at * 9.5) + 0.1 * swell) : 0, 0.04);
    if (h) h.notes.forEach((f, i) => go(tones2[i].frequency, f * (0.35 + 0.65 * power) * (1 + h.rise * speed * 0.5 + (h.wail ?? 0.004) * Math.sin(at * 36 / 1.9) + 0.05 * swell - 0.06 * bank), 0.03));
  }

  const envelope = (vol, at, len, attack = 0.004) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(bus); return g; };
  /** f may be [from, to] for a slide. */
  function note(f, at, len, type = 'square', vol = 0.12, attack) {
    const o = ctx.createOscillator(), [a, b] = Array.isArray(f) ? f : [f, f]; o.type = type; o.frequency.setValueAtTime(a, at); if (a !== b) o.frequency.exponentialRampToValueAtTime(b, at + len * 0.8);
    o.connect(envelope(vol, at, len, attack)); o.start(at); o.stop(at + len + 0.02);
  }
  const hush = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.4), ctx.sampleRate); { const d = hush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function puff(at, len, freq, vol, type = 'bandpass', q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hush; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(envelope(vol, at, len, 0.002)); s.start(at); s.stop(at + len + 0.02); }
  const tune = (at, list, type, vol) => { for (const [f, len] of list) { note(f, at, len, type, vol); at += len * 0.8; } };
  const door = (at) => { puff(at, 0.16, 900, 0.25); note([150, 55], at + 0.13, 0.16, 'sine', 0.5); puff(at + 0.13, 0.07, 420, 0.6, 'lowpass'); }; // slide, then clunk
  const bell = (f, at, len, vol) => { note(f, at, len, 'sine', vol, 0.006); note(f * 2, at, len * 0.6, 'sine', vol * 0.3, 0.006); note(f * 3.01, at, len * 0.25, 'sine', vol * 0.12, 0.004); };

  const sounds = {
    found: (t) => tune(t, [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.26]], 'square', 0.13),
    missed: (t) => tune(t, [[311, 0.16], [262, 0.16], [196, 0.34]], 'square', 0.13),
    near: (t) => tune(t, [[880, 0.06], [1175, 0.1]], 'triangle', 0.2),
    warn: (t) => tune(t, [[440, 0.12], [330, 0.14]], 'sawtooth', 0.09),
    tick: (t) => note(988, t, 0.05, 'square', 0.07),
    select: (t) => tune(t, [[660, 0.06], [990, 0.1]], 'square', 0.11),
    end: (t) => tune(t, [[392, 0.14], [523, 0.14], [659, 0.14], [784, 0.14], [659, 0.14], [1047, 0.5]], 'square', 0.13),
    /** Aboard: door, then the cabin chime. */
    board: (t) => { door(t); bell(784, t + 0.36, 0.75, 0.3); bell(622, t + 0.68, 1.1, 0.3); },
    door,
    /** Fare paid: a cash register. */
    static: (t) => { for (let i = 0; i < 4; i++) puff(t + Math.random() * 0.3, 0.03 + Math.random() * 0.07, 1500 + Math.random() * 2500, 0.4, 'bandpass', 2); note([700 + Math.random() * 900, 300 + Math.random() * 900], t + 0.1, 0.16, 'sine', 0.09); },
    /** We are not alone. */
    visitor: (t) => { note([220, 880], t, 0.7, 'sine', 0.2, 0.05); note([880, 440], t + 0.55, 0.6, 'sine', 0.18, 0.05); tune(t + 1.05, [[494, 0.2], [740, 0.2], [622, 0.2], [932, 0.3], [311, 0.8]], 'triangle', 0.24); },
    unlock: (t) => { tune(t, [[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.16], [659, 0.1], [784, 0.45]], 'square', 0.12); bell(1568, t + 0.55, 0.9, 0.12); },
    /** A page turning. */
    page: (t) => { puff(t, 0.1, 2600, 0.16); puff(t + 0.06, 0.09, 1700, 0.13); note(1319, t + 0.07, 0.12, 'triangle', 0.07); },
    fare: (t) => { puff(t, 0.05, 3200, 0.35); puff(t + 0.08, 0.06, 2400, 0.4); for (const [f, d] of [[2093, 0.17], [2637, 0.17], [3136, 0.23]]) bell(f, t + d, 0.6, 0.13); tune(t + 0.2, [[523, 0.07], [784, 0.07], [1047, 0.2]], 'square', 0.07); },
  };
  return { rotor, voice, play: (name, at = ctx.currentTime + 0.005) => sounds[name](at), names: Object.keys(sounds) };
}

let ac, master, synth, on = true;
try { on = localStorage.getItem('sound') !== 'off'; } catch { /* storage unavailable */ }
export const soundOn = () => on;
export function unlock() { // browsers only allow sound after a key press or click
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const Context = window.AudioContext; if (!Context) return;
  ac = new Context(); master = ac.createGain(); master.gain.value = on ? 0.6 : 0;
  const limit = ac.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 6; master.connect(limit).connect(ac.destination);
  synth = createSynth(ac, master); synth.voice(voiceNow);
}
export function toggleSound() {
  on = !on; if (master) master.gain.value = on ? 0.6 : 0;
  try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* storage unavailable */ }
}
let voiceNow = 'scout';
/** Picks the sound of the helicopter being flown. */
export function setVoice(name) { voiceNow = name; synth?.voice(name); }
export const engine = (power, speed, bank) => synth?.rotor(power, speed, bank);
export const sfx = Object.fromEntries(['found', 'missed', 'near', 'warn', 'tick', 'select', 'end', 'board', 'door', 'fare', 'static', 'visitor', 'unlock', 'page'].map((n) => [n, () => synth?.play(n)]));
