// Runs the real game in Node with a stand-in browser, for the playthrough tests and the README pictures.
import { readFileSync } from 'node:fs';

export const saved = new Map(); // stands in for localStorage
const listeners = {}, root = new URL('../../', import.meta.url);
let shown; // the last picture the game drew
const canvas = {
  style: {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 320, height: 200 }),
  getContext: () => ({ createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData(image) { shown = image; } }),
};
const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });

/** Starts the game and waits for the title screen. */
export async function boot() {
  set('window', globalThis); set('innerWidth', 1280); set('innerHeight', 800); set('devicePixelRatio', 1); set('navigator', {});
  set('addEventListener', (n, f) => (listeners[n] ??= []).push(f)); set('requestAnimationFrame', () => 0);
  set('document', { getElementById: () => canvas, addEventListener() {}, hidden: false });
  set('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) });
  set('fetch', async (path) => new Response(readFileSync(new URL(path, root))));
  await import('../../src/main.js');
  const g = globalThis.geocopter; for (let i = 0; i < 200 && g.state === 'loading'; i++) await new Promise((r) => setTimeout(r, 20));
  return g;
}
export { canvas };
export const picture = () => shown;
const send = (type, code) => listeners[type].forEach((f) => f({ code, preventDefault() {} }));
export const step = (n = 1) => { for (let i = 0; i < n; i++) globalThis.geocopter.step(1000 / 60); };
export const tap = (code) => { send('keydown', code); step(); send('keyup', code); };
const ARROWS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], release = () => ARROWS.forEach((c) => send('keyup', c));
/** Flies toward the goal with the arrow keys until the condition holds. */
export function flyUntil(done, seconds) {
  const g = globalThis.geocopter;
  for (let n = 0; n < seconds * 60; n++) {
    if (done()) { release(); return true; }
    if (g.stage === 'fly') { const t = g.session.goal, dx = t.x - g.heli.x, dy = t.y - g.heli.y; [dx > 3, dx < -3, dy > 3, dy < -3].forEach((on, i) => send(on ? 'keydown' : 'keyup', ARROWS[i])); } else release();
    step();
  }
  release(); return false;
}
