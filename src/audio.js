// Small synthesised sound chip: no audio files.
let ac, master, rotor, on = true;
try { on = localStorage.getItem('sound') !== 'off'; } catch { /* storage unavailable */ }
export const soundOn = () => on;

export function unlock() { // browsers only allow sound after a key press or click
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const C = window.AudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ac.destination);
  const osc = ac.createOscillator(), chop = ac.createOscillator(), depth = ac.createGain(), low = ac.createBiquadFilter();
  rotor = ac.createGain(); rotor.gain.value = 0;
  const am = ac.createGain(); am.gain.value = 0.5; depth.gain.value = 0.5;
  osc.type = 'sawtooth'; osc.frequency.value = 46; chop.type = 'square'; chop.frequency.value = 13; low.type = 'lowpass'; low.frequency.value = 240;
  osc.connect(low).connect(am).connect(rotor).connect(master); chop.connect(depth).connect(am.gain); osc.start(); chop.start();
  rotor.set = (level, speed) => { rotor.gain.setTargetAtTime(level, ac.currentTime, 0.08); chop.frequency.setTargetAtTime(12 + speed * 6, ac.currentTime, 0.1); };
}
export function toggleSound() {
  on = !on; if (master) master.gain.value = on ? 0.5 : 0;
  try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* storage unavailable */ }
}
export const engine = (level, speed) => rotor?.set(level, speed);
function notes(seq, type, vol) {
  if (!ac) return;
  let t = ac.currentTime;
  for (const [f, d] of seq) {
    if (f) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d); }
    t += d * 0.8;
  }
}
export const sfx = {
  found: () => notes([[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.26]], 'square', 0.16),
  missed: () => notes([[311, 0.16], [262, 0.16], [196, 0.34]], 'square', 0.15),
  near: () => notes([[880, 0.06], [1175, 0.1]], 'triangle', 0.2),
  warn: () => notes([[440, 0.12], [330, 0.14]], 'sawtooth', 0.1),
  tick: () => notes([[988, 0.05]], 'square', 0.07),
  select: () => notes([[660, 0.06], [990, 0.1]], 'square', 0.12),
  end: () => notes([[392, 0.14], [523, 0.14], [659, 0.14], [784, 0.14], [659, 0.14], [1047, 0.5]], 'square', 0.15),
};
